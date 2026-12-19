import { DUES_BUCKETS, diffDays, type Dues } from '@dsms/shared';
import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import { getInstallmentsOf } from '@/modules/enrollments';
import { assertLearnerVisible, learnerAccessCondition } from '@/modules/learners';
import * as repo from './billing.repository';
import { summaryOf, today } from './invoices.service';

type Bucket = (typeof DUES_BUCKETS)[number];
type Schedule = {
  sequenceNo: number;
  trigger: string;
  dueDate: string | null;
  amountPaise: number;
  status: string;
}[];

export function bucketFor(daysOverdue: number): Bucket {
  if (daysOverdue <= 0) return 'not_due';
  if (daysOverdue <= 30) return '0_30';
  if (daysOverdue <= 60) return '31_60';
  return '60_plus';
}

/**
 * How much of an invoice's balance is due now, and since when.
 *
 * A course invoice is for the whole course, but the learner agreed to pay it in instalments ("half on joining, the rest
 * before the test"). Money covers the instalments in order. The instalments that have fallen due (their trigger has
 * happened, or their date has come) and are not yet covered make up the amount due now; the rest is not yet due.
 * An invoice with no schedule (an extra lesson, a licence fee) is due in full on its due date.
 */
export function dueAmounts(
  inv: Pick<
    repo.InvoiceRow,
    'balancePaise' | 'amountPaidPaise' | 'creditedPaise' | 'issueDate' | 'dueDate'
  >,
  schedule: Schedule | undefined,
  todayDate: string,
): { dueNowPaise: number; notYetDuePaise: number; dueDate: string | null; daysOverdue: number } {
  const balance = inv.balancePaise ?? 0;
  const fallback = inv.dueDate ?? inv.issueDate;
  if (!schedule || schedule.length === 0) {
    const days = fallback ? Math.max(0, diffDays(fallback, todayDate)) : 0;
    const isDue = fallback ? fallback <= todayDate : true;
    return {
      dueNowPaise: isDue ? balance : 0,
      notYetDuePaise: isDue ? 0 : balance,
      dueDate: fallback,
      daysOverdue: isDue ? days : 0,
    };
  }
  const settled = inv.amountPaidPaise + inv.creditedPaise;
  const fallenDue = schedule.filter((s) => ['paid', 'due', 'overdue'].includes(s.status));
  const dueTotal = fallenDue.reduce((s, i) => s + i.amountPaise, 0);
  const dueNow = Math.max(0, Math.min(balance, dueTotal - settled));

  // since when: the oldest instalment that has fallen due and is not yet covered (money covers them in order,
  // but the age of the debt is the age of its oldest unpaid part)
  let cumulative = 0;
  let since: string | null = null;
  for (const s of schedule) {
    cumulative += s.amountPaise;
    if (cumulative > settled && ['due', 'overdue'].includes(s.status)) {
      const when = s.dueDate ?? inv.issueDate;
      if (when && (!since || when < since)) since = when;
    }
  }
  if (dueNow === 0) {
    const next = schedule.find((s) => s.status === 'upcoming');
    return {
      dueNowPaise: 0,
      notYetDuePaise: balance,
      dueDate: next?.dueDate ?? null,
      daysOverdue: 0,
    };
  }
  return {
    dueNowPaise: dueNow,
    notYetDuePaise: balance - dueNow,
    dueDate: since,
    daysOverdue: since ? Math.max(0, diffDays(since, todayDate)) : 0,
  };
}

/** Everyone who owes money, with how much is due now and how late it is. Oldest dues first. */
export async function dues(
  tx: Tx,
  actor: Actor,
  q: { bucket?: Bucket; learnerId?: string; limit: number },
): Promise<Dues> {
  const t = actor.tenantId;
  const todayDate = await today(tx, t);
  const rows = await repo.outstandingInvoices(tx, t, {
    learnerId: q.learnerId,
    access: learnerAccessCondition(actor),
  });
  const schedules = await getInstallmentsOf(
    tx,
    t,
    rows.map((r) => r.enrollmentId).filter((x): x is string => !!x),
  );
  const items = rows
    .map((r) => {
      const d = dueAmounts(
        r,
        r.enrollmentId ? schedules.get(r.enrollmentId) : undefined,
        todayDate,
      );
      return {
        invoiceId: r.id,
        invoiceNumber: r.invoiceNumber ?? '',
        learner: {
          id: r.learnerId,
          code: r.learnerCode ?? '',
          fullName: r.learnerName,
          phone: r.learnerPhone,
        },
        totalPaise: r.totalPaise,
        balancePaise: r.balancePaise ?? 0,
        ...d,
        bucket: d.dueNowPaise > 0 ? bucketFor(d.daysOverdue) : ('not_due' as Bucket),
      };
    })
    .filter((i) => !q.bucket || i.bucket === q.bucket)
    .sort((a, b) => b.daysOverdue - a.daysOverdue || b.dueNowPaise - a.dueNowPaise)
    .slice(0, q.limit);

  const byBucket = Object.fromEntries(DUES_BUCKETS.map((b) => [b, 0])) as Record<Bucket, number>;
  for (const i of items) byBucket[i.bucket] += i.dueNowPaise;
  return {
    items,
    totals: {
      balancePaise: items.reduce((s, i) => s + i.balancePaise, 0),
      dueNowPaise: items.reduce((s, i) => s + i.dueNowPaise, 0),
      byBucket,
    },
  };
}

/** One learner's money at a glance, for the learner or parent app and the desk. */
export async function learnerSummary(tx: Tx, actor: Actor, learnerId: string) {
  const t = actor.tenantId;
  await assertLearnerVisible(tx, actor, learnerId);
  const totals = await repo.learnerTotals(tx, t, learnerId);
  const report = await dues(tx, actor, { learnerId, limit: 200 });
  const open = await repo.outstandingInvoices(tx, t, {
    learnerId,
    access: learnerAccessCondition(actor),
  });
  return {
    learnerId,
    invoicedPaise: totals.invoiced,
    paidPaise: totals.paid,
    creditedPaise: totals.credited,
    balancePaise: totals.outstanding,
    dueNowPaise: report.totals.dueNowPaise,
    openInvoices: open.map((r) =>
      summaryOf(r, { code: r.learnerCode ?? '', fullName: r.learnerName }),
    ),
  };
}
