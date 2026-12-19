import {
  addDays,
  businessDate,
  dayRange,
  type ReportName,
  type ShareReportInput,
} from '@dsms/shared';
import { and, eq } from 'drizzle-orm';
import type { Tx } from '@/db/client';
import { rows as query, sql } from '@/db/sql';
import { withTenant } from '@/db/client';
import { accessTokens } from '@/db/tables';
import type { Actor } from '@/core/http/tenant-tx';
import { audit } from '@/core/audit/audit';
import { env } from '@/config/env';
import { AppError, notFound } from '@/core/errors/app-error';
import { lookupTenantBySlug } from '@/core/tenancy/tenant-directory';
import { newOpaqueToken, sha256 } from '@/core/security/tokens';
import { getDues } from '@/modules/billing';
import { renderReportPdf } from '@/integrations/pdf/report';
import { getSchoolIdentity, getTenantTimezone, type SchoolIdentity } from '@/modules/tenants';

const num = (v: unknown) => Number(v ?? 0);

// ── dates ───────────────────────────────────────────────────────────────────
/** The local dates a dashboard period covers: today, this week (Monday to Sunday), this month. */
export function periodRange(
  period: 'today' | 'week' | 'month',
  today: string,
): { from: string; to: string } {
  if (period === 'today') return { from: today, to: today };
  if (period === 'week') {
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday
    const monday = addDays(today, -((weekday + 6) % 7));
    return { from: monday, to: addDays(monday, 6) };
  }
  const first = `${today.slice(0, 8)}01`;
  const next = new Date(`${first}T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { from: first, to: addDays(next.toISOString().slice(0, 10), -1) };
}

// ── the owner's dashboard ───────────────────────────────────────────────────
export async function dashboard(tx: Tx, actor: Actor, period: 'today' | 'week' | 'month') {
  const t = actor.tenantId;
  const tz = await getTenantTimezone(tx, t);
  const today = businessDate(new Date(), tz);
  const { from, to } = periodRange(period, today);
  const start = dayRange(from, tz).start;
  const end = dayRange(to, tz).end;
  const month = periodRange('month', today);

  const [billed] = await query<{ invoiced: string; invoices: string; gst: string }>(
    tx,
    sql`select coalesce(sum(total_paise), 0) as invoiced, count(*) as invoices,
               coalesce(sum(cgst_paise + sgst_paise + igst_paise), 0) as gst
        from invoices
        where tenant_id = ${t}::uuid and status in ('issued','partially_paid','paid') and issue_date between ${from}::date and ${to}::date`,
  );
  const byStream = await query<{ line_type: string; taxable: string; government: string }>(
    tx,
    sql`select line_type, sum(taxable_paise) as taxable, sum(government_fee_paise) as government
        from v_daily_revenue where tenant_id = ${t}::uuid and day between ${from}::date and ${to}::date
        group by line_type order by sum(taxable_paise) desc`,
  );
  const byCourse = await query<{ course: string | null; taxable: string }>(
    tx,
    sql`select c.name as course, sum(r.taxable_paise) as taxable
        from v_daily_revenue r left join courses c on c.id = r.course_id and c.tenant_id = r.tenant_id
        where r.tenant_id = ${t}::uuid and r.day between ${from}::date and ${to}::date
        group by c.name order by sum(r.taxable_paise) desc`,
  );
  const byMethod = await query<{ method: string; collected: string; payments: string }>(
    tx,
    sql`select method, sum(collected_paise) as collected, sum(payments) as payments
        from v_daily_collections where tenant_id = ${t}::uuid and day between ${from}::date and ${to}::date
        group by method order by sum(collected_paise) desc`,
  );
  const dues = await getDues(tx, actor, { limit: 200 });

  const [lessons] = await query<{
    completed: string;
    scheduled: string;
    no_show: string;
    cancelled: string;
  }>(
    tx,
    sql`select count(*) filter (where status = 'completed') as completed,
               count(*) filter (where status in ('scheduled','in_progress')) as scheduled,
               count(*) filter (where status in ('no_show','late_cancelled')) as no_show,
               count(*) filter (where status = 'cancelled') as cancelled
        from lessons where tenant_id = ${t}::uuid and starts_at >= ${start} and starts_at < ${end}`,
  );
  const [learners] = await query<{ active: string; joined: string }>(
    tx,
    sql`select count(*) filter (where status = 'active') as active,
               count(*) filter (where created_at >= ${start} and created_at < ${end}) as joined
        from learners where tenant_id = ${t}::uuid and deleted_at is null`,
  );
  const [enquiries] = await query<{ created: string; converted: string }>(
    tx,
    sql`select count(*) filter (where created_at >= ${start} and created_at < ${end}) as created,
               count(*) filter (where converted_at >= ${start} and converted_at < ${end}) as converted
        from enquiries where tenant_id = ${t}::uuid`,
  );
  const [fleet] = await query<{ cost: string }>(
    tx,
    sql`select coalesce(sum(total_paise), 0) as cost from v_vehicle_costs_monthly
        where tenant_id = ${t}::uuid and month = ${month.from}::date`,
  );
  const [breakdowns] = await query<{ n: string }>(
    tx,
    sql`select coalesce(sum(breakdowns_30d), 0) as n from v_vehicle_breakdowns where tenant_id = ${t}::uuid`,
  );
  const [pass] = await query<{ passed: string; decided: string }>(
    tx,
    sql`select coalesce(sum(passed), 0) as passed, coalesce(sum(decided), 0) as decided
        from v_first_attempt_pass_rate
        where tenant_id = ${t}::uuid and test_type = 'dl_driving_test' and month = ${month.from}::date`,
  );

  const decided = num(pass?.decided);
  const created = num(enquiries?.created);
  return {
    period,
    from,
    to,
    revenue: {
      invoicedPaise: num(billed?.invoiced),
      invoices: num(billed?.invoices),
      gstPaise: num(billed?.gst),
      byStream: byStream.map((r) => ({
        lineType: r.line_type,
        taxablePaise: num(r.taxable),
        governmentFeesPaise: num(r.government),
      })),
      byCourse: byCourse.map((r) => ({
        course: r.course ?? 'Other',
        taxablePaise: num(r.taxable),
      })),
    },
    collections: {
      collectedPaise: byMethod.reduce((s, r) => s + num(r.collected), 0),
      byMethod: byMethod.map((r) => ({
        method: r.method,
        collectedPaise: num(r.collected),
        payments: num(r.payments),
      })),
    },
    dues: {
      balancePaise: dues.totals.balancePaise,
      dueNowPaise: dues.totals.dueNowPaise,
      byBucket: dues.totals.byBucket,
    },
    lessons: {
      completed: num(lessons?.completed),
      upcoming: num(lessons?.scheduled),
      noShows: num(lessons?.no_show),
      cancelled: num(lessons?.cancelled),
    },
    learners: { active: num(learners?.active), joined: num(learners?.joined) },
    enquiries: {
      created,
      converted: num(enquiries?.converted),
      // converted in the period out of enquiries created in the period (a simple pulse, not a cohort)
      conversionPct:
        created === 0 ? null : Math.round((1000 * num(enquiries?.converted)) / created) / 10,
    },
    fleet: { costThisMonthPaise: num(fleet?.cost), breakdowns30d: num(breakdowns?.n) },
    licensing: {
      firstAttemptPassRatePct:
        decided === 0 ? null : Math.round((1000 * num(pass?.passed)) / decided) / 10,
      firstAttemptsDecided: decided,
    },
  };
}

// ── reports ─────────────────────────────────────────────────────────────────
export interface Report {
  report: ReportName;
  from: string;
  to: string;
  columns: string[];
  rows: (string | number)[][];
}

const rupees = (paise: unknown) => (num(paise) / 100).toFixed(2);

export async function buildReport(
  tx: Tx,
  actor: Actor,
  report: ReportName,
  range: { from?: string; to?: string },
): Promise<Report> {
  const t = actor.tenantId;
  const tz = await getTenantTimezone(tx, t);
  const to = range.to ?? businessDate(new Date(), tz);
  const from = range.from ?? addDays(to, -29);
  const start = dayRange(from, tz).start;
  const end = dayRange(to, tz).end;

  if (report === 'revenue') {
    const rows = await query<{
      day: string;
      line_type: string;
      taxable: string;
      gst: string;
      government: string;
    }>(
      tx,
      sql`select day::text as day, line_type, sum(taxable_paise) as taxable, sum(gst_paise) as gst, sum(government_fee_paise) as government
          from v_daily_revenue where tenant_id = ${t}::uuid and day between ${from}::date and ${to}::date
          group by day, line_type order by day, line_type`,
    );
    return {
      report,
      from,
      to,
      columns: ['Date', 'Type', 'Taxable value (Rs)', 'GST (Rs)', 'Government fees (Rs)'],
      rows: rows.map((r) => [
        r.day,
        r.line_type,
        rupees(r.taxable),
        rupees(r.gst),
        rupees(r.government),
      ]),
    };
  }
  if (report === 'payments') {
    const rows = await query<{
      at: Date;
      receipt: string;
      code: string;
      name: string;
      payer: string;
      method: string;
      amount: string;
      refunded: string;
      ref: string | null;
    }>(
      tx,
      sql`select p.received_at as at, p.receipt_number as receipt, l.code, l.full_name as name, p.payer_name as payer,
                 p.method, p.amount_paise as amount, p.refunded_paise as refunded, p.reference as ref
          from payments p join learners l on l.id = p.learner_id and l.tenant_id = p.tenant_id
          where p.tenant_id = ${t}::uuid and p.received_at >= ${start} and p.received_at < ${end}
          order by p.received_at`,
    );
    return {
      report,
      from,
      to,
      columns: [
        'Date',
        'Receipt',
        'Learner code',
        'Learner',
        'Paid by',
        'Method',
        'Amount (Rs)',
        'Refunded (Rs)',
        'Reference',
      ],
      rows: rows.map((r) => [
        businessDate(new Date(r.at), tz),
        r.receipt,
        r.code ?? '',
        r.name,
        r.payer,
        r.method,
        rupees(r.amount),
        rupees(r.refunded),
        r.ref ?? '',
      ]),
    };
  }
  const dues = await getDues(tx, actor, { limit: 200 });
  return {
    report,
    from,
    to,
    columns: [
      'Learner code',
      'Learner',
      'Phone',
      'Invoice',
      'Total (Rs)',
      'Balance (Rs)',
      'Due now (Rs)',
      'Not yet due (Rs)',
      'Days overdue',
      'Ageing',
    ],
    rows: dues.items.map((i) => [
      i.learner.code,
      i.learner.fullName,
      i.learner.phone,
      i.invoiceNumber,
      rupees(i.totalPaise),
      rupees(i.balancePaise),
      rupees(i.dueNowPaise),
      rupees(i.notYetDuePaise),
      i.daysOverdue,
      i.bucket,
    ]),
  };
}

const REPORT_TITLES: Record<ReportName, string> = {
  revenue: 'Revenue report',
  payments: 'Payments received',
  dues: 'Dues: who owes what',
};

/** The same report as a printable PDF (landscape table). */
export function reportPdf(report: Report, school: SchoolIdentity): Promise<Buffer> {
  return renderReportPdf({
    school,
    title: REPORT_TITLES[report.report],
    from: report.from,
    to: report.to,
    columns: report.columns,
    rows: report.rows,
  });
}

export const schoolFor = (tx: Tx, tenantId: string): Promise<SchoolIdentity> =>
  getSchoolIdentity(tx, tenantId);

/**
 * CSV a spreadsheet can open safely: values that start with = + - @ would be run as a formula in Excel, so they are
 * marked as text; quotes, commas and line breaks are escaped.
 */
export function toCsv(columns: string[], rows: (string | number)[][]): string {
  const cell = (v: string | number): string => {
    let s = String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [columns, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

// ── share links ─────────────────────────────────────────────────────────────
/** A link anyone holding it can open, for a fixed report and dates, until it expires (for the accountant, say). */
export async function shareReport(tx: Tx, actor: Actor, input: ShareReportInput, slug: string) {
  const token = newOpaqueToken();
  const expiresAt = new Date(Date.now() + input.ttlHours * 3_600_000);
  await tx.insert(accessTokens).values({
    tenantId: actor.tenantId,
    purpose: 'report_share',
    tokenHash: sha256(token),
    subjectId: actor.userId,
    payload: { report: input.report, from: input.from ?? null, to: input.to ?? null },
    expiresAt,
    createdBy: actor.userId,
  });
  await audit(tx, {
    action: 'create',
    entityType: 'report_share',
    changes: {
      report: input.report,
      from: input.from,
      to: input.to,
      expiresAt: expiresAt.toISOString(),
    },
  });
  return {
    url: `${env().PUBLIC_API_URL}/api/v1/public/schools/${slug}/reports/${token}`,
    expiresAt: expiresAt.toISOString(),
  };
}

/** Open a shared report (no sign-in). The link is always for this school only, and read-only. */
export async function openSharedReport(
  slug: string,
  token: string,
): Promise<Report & { school: SchoolIdentity }> {
  const tenant = await lookupTenantBySlug(slug);
  if (!tenant || tenant.status === 'suspended' || tenant.status === 'cancelled')
    throw notFound('This link is not valid any more.');
  return withTenant(tenant.id, async (tx) => {
    const [row] = await tx
      .select()
      .from(accessTokens)
      .where(
        and(
          eq(accessTokens.tenantId, tenant.id),
          eq(accessTokens.purpose, 'report_share'),
          eq(accessTokens.tokenHash, sha256(token)),
        ),
      )
      .limit(1);
    if (!row || row.revokedAt || row.expiresAt.getTime() < Date.now())
      throw notFound('This link is not valid any more.');
    const p = row.payload as { report: ReportName; from: string | null; to: string | null };
    if (!tenant.features.report_sharing)
      throw new AppError('FEATURE_NOT_IN_PLAN', { details: { feature: 'report_sharing' } });
    await tx
      .update(accessTokens)
      .set({ useCount: row.useCount + 1, lastUsedAt: new Date() })
      .where(and(eq(accessTokens.tenantId, tenant.id), eq(accessTokens.id, row.id)));
    // runs as the person who shared it, with read access only through the report builders
    const actor: Actor = {
      tenantId: tenant.id,
      userId: row.subjectId,
      roles: ['owner'],
      scope: 'any',
    };
    const report = await buildReport(tx, actor, p.report, {
      from: p.from ?? undefined,
      to: p.to ?? undefined,
    });
    return { ...report, school: await getSchoolIdentity(tx, tenant.id) };
  });
}
