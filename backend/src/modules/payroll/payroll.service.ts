import { dayRange } from '@dsms/shared';
import type { Tx } from '@/db/client';
import { rows, one, sql } from '@/db/sql';
import type { Actor } from '@/core/http/tenant-tx';
import { audit } from '@/core/audit/audit';
import { AppError, businessRule, notFound } from '@/core/errors/app-error';
import { renderPayslipPdf } from '@/integrations/pdf/payslip';
import { getSetting } from '@/modules/settings';
import { getSchoolIdentity, getTenantTimezone } from '@/modules/tenants';

type Status = 'draft' | 'finalized' | 'paid';
const num = (v: unknown) => Number(v ?? 0);

interface PeriodRow extends Record<string, unknown> {
  id: string;
  period_start: string;
  period_end: string;
  status: Status;
  finalized_at: Date | null;
}

async function loadPeriod(tx: Tx, t: string, id: string): Promise<PeriodRow> {
  const p = await one<PeriodRow>(
    tx,
    sql`select id, period_start::text, period_end::text, status, finalized_at from payroll_periods where tenant_id = ${t}::uuid and id = ${id}::uuid`,
  );
  if (!p) throw notFound('Pay period not found.');
  return p;
}

// ── periods ─────────────────────────────────────────────────────────────────
export async function createPeriod(
  tx: Tx,
  actor: Actor,
  v: { periodStart: string; periodEnd: string },
) {
  // two periods can never overlap: the database refuses it (409)
  const p = await one<PeriodRow>(
    tx,
    sql`insert into payroll_periods (tenant_id, period_start, period_end, created_by, updated_by)
        values (${actor.tenantId}::uuid, ${v.periodStart}::date, ${v.periodEnd}::date, ${actor.userId}::uuid, ${actor.userId}::uuid)
        returning id, period_start::text, period_end::text, status, finalized_at`,
  );
  await audit(tx, { action: 'create', entityType: 'payroll_period', entityId: p!.id, changes: v });
  return periodView(p!);
}

const periodView = (p: PeriodRow) => ({
  id: p.id,
  periodStart: p.period_start,
  periodEnd: p.period_end,
  status: p.status,
  finalizedAt: p.finalized_at ? new Date(p.finalized_at).toISOString() : null,
});

export async function listPeriods(tx: Tx, actor: Actor) {
  const list = await rows<PeriodRow & { total: string; entries: string }>(
    tx,
    sql`select p.id, p.period_start::text, p.period_end::text, p.status, p.finalized_at,
               coalesce(sum(e.net_paise), 0) as total, count(e.id) as entries
        from payroll_periods p left join payroll_entries e on e.period_id = p.id and e.tenant_id = p.tenant_id
        where p.tenant_id = ${actor.tenantId}::uuid group by p.id order by p.period_start desc`,
  );
  return {
    data: list.map((p) => ({
      ...periodView(p),
      totalNetPaise: num(p.total),
      entries: num(p.entries),
    })),
  };
}

/** A period with every instructor's pay, line by line. With `mineOnly`, only the signed-in instructor's own entry. */
export async function getPeriod(tx: Tx, actor: Actor, id: string, mineOnly = false) {
  const t = actor.tenantId;
  const p = await loadPeriod(tx, t, id);
  const entries = await rows<{
    id: string;
    instructor_id: string;
    name: string;
    minutes: number;
    gross: string;
    adj: string;
    net: string;
    paid_at: Date | null;
    ref: string | null;
  }>(
    tx,
    sql`select e.id, e.instructor_id, u.full_name as name, e.minutes_taught as minutes, e.gross_paise as gross,
               e.adjustments_paise as adj, e.net_paise as net, e.paid_at, e.payment_reference as ref
        from payroll_entries e
        join instructors i on i.id = e.instructor_id and i.tenant_id = e.tenant_id
        join users u on u.id = i.user_id
        where e.tenant_id = ${t}::uuid and e.period_id = ${id}::uuid
          ${mineOnly ? sql`and i.user_id = ${actor.userId}::uuid` : sql``}
        order by u.full_name`,
  );
  const lines = entries.length
    ? await rows<{
        entry_id: string;
        id: string;
        line_type: string;
        minutes: number | null;
        rate: string | null;
        amount: string;
        description: string;
      }>(
        tx,
        sql`select entry_id, id, line_type, minutes, rate_per_hour_paise as rate, amount_paise as amount, description
            from payroll_entry_lines where tenant_id = ${t}::uuid and entry_id in (${sql.join(
              entries.map((e) => sql`${e.id}::uuid`),
              sql`, `,
            )}) order by line_type, description`,
      )
    : [];
  return {
    ...periodView(p),
    entries: entries.map((e) => ({
      id: e.id,
      instructorId: e.instructor_id,
      instructorName: e.name,
      minutesTaught: e.minutes,
      grossPaise: num(e.gross),
      adjustmentsPaise: num(e.adj),
      netPaise: num(e.net),
      paidAt: e.paid_at ? new Date(e.paid_at).toISOString() : null,
      paymentReference: e.ref,
      lines: lines
        .filter((l) => l.entry_id === e.id)
        .map((l) => ({
          id: l.id,
          type: l.line_type,
          minutes: l.minutes,
          ratePerHourPaise: l.rate === null ? null : num(l.rate),
          amountPaise: num(l.amount),
          description: l.description,
        })),
    })),
  };
}

// ── compute ─────────────────────────────────────────────────────────────────
/**
 * Works out each instructor's pay for the period from what they actually taught:
 *  - a lesson (completed, or the learner did not turn up) is paid by the minute at the instructor's rate on that day;
 *  - a class they took is paid the same way;
 *  - a test-day lesson is paid a flat duty amount (a school setting) instead.
 * Bonuses and deductions the office added are kept. Run it again after a late correction: it only touches a draft period.
 * Instructors with work but no pay rate for those days are listed in `withoutRate` and left out until a rate is set.
 */
export async function compute(tx: Tx, actor: Actor, id: string) {
  const t = actor.tenantId;
  const p = await loadPeriod(tx, t, id);
  if (p.status !== 'draft')
    throw businessRule('This period is already finalised, so it cannot be recalculated.');
  const tz = await getTenantTimezone(tx, t);
  const start = dayRange(p.period_start, tz).start;
  const end = dayRange(p.period_end, tz).end;
  const duty = await getSetting(tx, t, 'payroll.test_day_duty_paise');

  const work = await rows<{
    instructor_id: string;
    kind: string;
    ref_id: string;
    minutes: number;
    rate: string | null;
    label: string;
    on_day: string;
  }>(
    tx,
    sql`select * from (
          select l.instructor_id, case when l.lesson_type = 'test_day' then 'test_day_duty' else 'lesson' end as kind,
                 l.id as ref_id, (extract(epoch from (l.ends_at - l.starts_at)) / 60)::int as minutes,
                 (select r.hourly_rate_paise from instructor_pay_rates r where r.instructor_id = l.instructor_id and r.tenant_id = l.tenant_id
                    and r.effective_from <= (l.starts_at at time zone ${tz})::date
                    and (r.effective_to is null or r.effective_to >= (l.starts_at at time zone ${tz})::date)) as rate,
                 initcap(replace(l.lesson_type::text, '_', ' ')) || ' lesson' as label,
                 (l.starts_at at time zone ${tz})::date::text as on_day
          from lessons l
          where l.tenant_id = ${t}::uuid and l.status in ('completed', 'no_show') and l.starts_at >= ${start} and l.starts_at < ${end}
          union all
          select c.instructor_id, 'class_session', c.id, (extract(epoch from (c.ends_at - c.starts_at)) / 60)::int,
                 (select r.hourly_rate_paise from instructor_pay_rates r where r.instructor_id = c.instructor_id and r.tenant_id = c.tenant_id
                    and r.effective_from <= (c.starts_at at time zone ${tz})::date
                    and (r.effective_to is null or r.effective_to >= (c.starts_at at time zone ${tz})::date)),
                 'Class: ' || c.title, (c.starts_at at time zone ${tz})::date::text
          from class_sessions c
          where c.tenant_id = ${t}::uuid and c.status = 'completed' and c.starts_at >= ${start} and c.starts_at < ${end}
        ) w order by instructor_id, on_day`,
  );

  // start again from the earned lines; manual adjustments stay
  await tx.execute(sql`delete from payroll_entry_lines where tenant_id = ${t}::uuid and line_type in ('lesson', 'class_session', 'test_day_duty')
                       and entry_id in (select id from payroll_entries where tenant_id = ${t}::uuid and period_id = ${id}::uuid)`);
  const withoutRate = new Set<string>();
  const byInstructor = new Map<string, typeof work>();
  for (const w of work) {
    if (w.kind !== 'test_day_duty' && w.rate === null) {
      withoutRate.add(w.instructor_id);
      continue;
    }
    byInstructor.set(w.instructor_id, [...(byInstructor.get(w.instructor_id) ?? []), w]);
  }
  for (const [instructorId, items] of byInstructor) {
    const entry = await one<{ id: string }>(
      tx,
      sql`insert into payroll_entries (tenant_id, period_id, instructor_id, created_by, updated_by)
          values (${t}::uuid, ${id}::uuid, ${instructorId}::uuid, ${actor.userId}::uuid, ${actor.userId}::uuid)
          on conflict (tenant_id, period_id, instructor_id) do update set updated_by = excluded.updated_by returning id`,
    );
    let gross = 0;
    let minutes = 0;
    for (const w of items) {
      const isDuty = w.kind === 'test_day_duty';
      const amount = isDuty ? duty : Math.round((w.minutes * num(w.rate)) / 60);
      gross += amount;
      if (!isDuty) minutes += w.minutes;
      await tx.execute(sql`
        insert into payroll_entry_lines (tenant_id, entry_id, line_type, lesson_id, class_session_id, minutes, rate_per_hour_paise, amount_paise, description)
        values (${t}::uuid, ${entry!.id}::uuid, ${w.kind}::payroll_line_type,
                ${w.kind === 'class_session' ? null : w.ref_id}::uuid, ${w.kind === 'class_session' ? w.ref_id : null}::uuid,
                ${w.minutes}, ${isDuty ? null : num(w.rate)}, ${amount}, ${`${w.on_day}: ${w.label}`})`);
    }
    await tx.execute(sql`update payroll_entries e set minutes_taught = ${minutes}, gross_paise = ${gross},
        adjustments_paise = coalesce((select sum(amount_paise) from payroll_entry_lines where tenant_id = e.tenant_id and entry_id = e.id
                                       and line_type in ('bonus', 'deduction', 'fine_recovery')), 0),
        updated_by = ${actor.userId}::uuid
      where e.id = ${entry!.id}::uuid and e.tenant_id = ${t}::uuid`);
  }
  // an instructor with no work any more (a lesson was corrected) and no adjustments has nothing to show
  await tx.execute(sql`delete from payroll_entries e where e.tenant_id = ${t}::uuid and e.period_id = ${id}::uuid
      and not exists (select 1 from payroll_entry_lines l where l.entry_id = e.id and l.tenant_id = e.tenant_id)`);
  await audit(tx, {
    action: 'update',
    entityType: 'payroll_period',
    entityId: id,
    changes: { computed: true, instructors: byInstructor.size },
  });
  const result = await getPeriod(tx, actor, id);
  return { ...result, withoutRate: [...withoutRate] };
}

// ── adjustments, finalise, pay ──────────────────────────────────────────────
export async function addAdjustment(
  tx: Tx,
  actor: Actor,
  entryId: string,
  v: { type: 'bonus' | 'deduction' | 'fine_recovery'; amountPaise: number; description: string },
) {
  const t = actor.tenantId;
  const e = await one<{ id: string; period_id: string; status: Status }>(
    tx,
    sql`select e.id, e.period_id, p.status from payroll_entries e join payroll_periods p on p.id = e.period_id and p.tenant_id = e.tenant_id
        where e.tenant_id = ${t}::uuid and e.id = ${entryId}::uuid`,
  );
  if (!e) throw notFound('Pay entry not found.');
  if (e.status !== 'draft')
    throw businessRule('This period is finalised: its pay can no longer change.');
  const signed = v.type === 'bonus' ? v.amountPaise : -v.amountPaise;
  await tx.execute(sql`insert into payroll_entry_lines (tenant_id, entry_id, line_type, amount_paise, description)
                       values (${t}::uuid, ${entryId}::uuid, ${v.type}::payroll_line_type, ${signed}, ${v.description})`);
  await tx.execute(sql`update payroll_entries set adjustments_paise = adjustments_paise + ${signed}, updated_by = ${actor.userId}::uuid
                       where tenant_id = ${t}::uuid and id = ${entryId}::uuid`);
  await audit(tx, {
    action: 'update',
    entityType: 'payroll_entry',
    entityId: entryId,
    changes: { adjustment: v.type, amountPaise: signed },
  });
  return getPeriod(tx, actor, e.period_id);
}

export async function finalize(tx: Tx, actor: Actor, id: string) {
  const p = await loadPeriod(tx, actor.tenantId, id);
  if (p.status !== 'draft') return getPeriod(tx, actor, id); // safe to repeat
  const [n] = await rows<{ n: string }>(
    tx,
    sql`select count(*) as n from payroll_entries where tenant_id = ${actor.tenantId}::uuid and period_id = ${id}::uuid`,
  );
  if (num(n?.n) === 0)
    throw businessRule('There is no pay to finalise yet: calculate the period first.');
  await tx.execute(sql`update payroll_periods set status = 'finalized', finalized_at = now(), finalized_by = ${actor.userId}::uuid, updated_by = ${actor.userId}::uuid
                       where tenant_id = ${actor.tenantId}::uuid and id = ${id}::uuid`);
  await audit(tx, {
    action: 'status_change',
    entityType: 'payroll_period',
    entityId: id,
    changes: { status: ['draft', 'finalized'] },
  });
  return getPeriod(tx, actor, id);
}

/** Record that an instructor has been paid. When everyone in the period is paid, the period is marked paid. */
export async function pay(tx: Tx, actor: Actor, entryId: string, reference: string | null) {
  const t = actor.tenantId;
  const e = await one<{ id: string; period_id: string; status: Status; paid_at: Date | null }>(
    tx,
    sql`select e.id, e.period_id, p.status, e.paid_at from payroll_entries e join payroll_periods p on p.id = e.period_id and p.tenant_id = e.tenant_id
        where e.tenant_id = ${t}::uuid and e.id = ${entryId}::uuid`,
  );
  if (!e) throw notFound('Pay entry not found.');
  if (e.status === 'draft') throw businessRule('Finalise the period before paying.');
  if (e.paid_at)
    throw new AppError('CONFLICT', { message: 'This instructor is already marked as paid.' });
  await tx.execute(sql`update payroll_entries set paid_at = now(), payment_reference = ${reference}, updated_by = ${actor.userId}::uuid
                       where tenant_id = ${t}::uuid and id = ${entryId}::uuid`);
  await tx.execute(sql`update payroll_periods p set status = 'paid', updated_by = ${actor.userId}::uuid
                       where p.tenant_id = ${t}::uuid and p.id = ${e.period_id}::uuid
                         and not exists (select 1 from payroll_entries x where x.tenant_id = p.tenant_id and x.period_id = p.id and x.paid_at is null)`);
  await audit(tx, {
    action: 'update',
    entityType: 'payroll_entry',
    entityId: entryId,
    changes: { paid: true, reference },
  });
  return getPeriod(tx, actor, e.period_id);
}

/** The signed-in instructor's own pay, newest period first. */
export async function mine(tx: Tx, actor: Actor) {
  const ps = await rows<{ id: string }>(
    tx,
    sql`select p.id from payroll_periods p
        where p.tenant_id = ${actor.tenantId}::uuid and p.status <> 'draft'
          and exists (select 1 from payroll_entries e join instructors i on i.id = e.instructor_id and i.tenant_id = e.tenant_id
                      where e.period_id = p.id and e.tenant_id = p.tenant_id and i.user_id = ${actor.userId}::uuid)
        order by p.period_start desc`,
  );
  const out = [];
  for (const p of ps) out.push(await getPeriod(tx, actor, p.id, true));
  return { data: out };
}

/**
 * One instructor's payslip as a PDF. An instructor can only open their own, and only once the period is finalised;
 * the office can open any (a draft is marked as one).
 */
export async function payslip(
  tx: Tx,
  actor: Actor,
  entryId: string,
): Promise<{ bytes: Buffer; fileName: string }> {
  const t = actor.tenantId;
  const e = await one<{ period_id: string; user_id: string }>(
    tx,
    sql`select e.period_id, i.user_id from payroll_entries e join instructors i on i.id = e.instructor_id and i.tenant_id = e.tenant_id
        where e.tenant_id = ${t}::uuid and e.id = ${entryId}::uuid`,
  );
  const own = actor.scope === 'own';
  if (!e || (own && e.user_id !== actor.userId)) throw notFound('Pay entry not found.'); // someone else's looks the same as none
  const period = await getPeriod(tx, actor, e.period_id, own);
  if (own && period.status === 'draft') throw notFound('Pay entry not found.');
  const entry = period.entries.find((x) => x.id === entryId);
  if (!entry) throw notFound('Pay entry not found.');
  const bytes = await renderPayslipPdf({
    school: await getSchoolIdentity(tx, t),
    instructorName: entry.instructorName,
    periodStart: period.periodStart,
    periodEnd: period.periodEnd,
    periodStatus: period.status,
    minutesTaught: entry.minutesTaught,
    grossPaise: entry.grossPaise,
    adjustmentsPaise: entry.adjustmentsPaise,
    netPaise: entry.netPaise,
    paidAt: entry.paidAt,
    paymentReference: entry.paymentReference,
    lines: entry.lines.map((l) => ({
      type: l.type,
      description: l.description,
      minutes: l.minutes,
      ratePerHourPaise: l.ratePerHourPaise,
      amountPaise: l.amountPaise,
    })),
  });
  const slug =
    entry.instructorName
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || 'instructor';
  return { bytes, fileName: `payslip-${slug}-${period.periodStart}-to-${period.periodEnd}.pdf` };
}
