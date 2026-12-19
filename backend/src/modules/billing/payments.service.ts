import { dayRange, type Payment, type RecordPaymentInput } from '@dsms/shared';
import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import { audit } from '@/core/audit/audit';
import { AppError, businessRule, notFound } from '@/core/errors/app-error';
import { decodeCursor, pageOf } from '@/core/http/pagination';
import { settleInstallments } from '@/modules/enrollments';
import { getLearnerForEnrollment, learnerAccessCondition } from '@/modules/learners';
import { getTenantTimezone } from '@/modules/tenants';
import * as repo from './billing.repository';
import { statusFor, today } from './invoices.service';

const FUTURE_SLACK_MS = 5 * 60_000; // clocks differ a little between a phone and the server

// ── reading ─────────────────────────────────────────────────────────────────
export async function load(tx: Tx, actor: Actor, id: string): Promise<repo.PaymentRow> {
  const row = await repo.findPayment(tx, actor.tenantId, id, {
    access: learnerAccessCondition(actor),
  });
  if (!row) throw notFound('Payment not found.');
  return row;
}

async function toPayments(
  tx: Tx,
  tenantId: string,
  rows: repo.PaymentRow[],
  names?: Map<string, { code: string; fullName: string }>,
): Promise<Payment[]> {
  const learnerMap =
    names ?? (await repo.learnerNames(tx, tenantId, [...new Set(rows.map((r) => r.learnerId))]));
  const allocations = await repo.allocationsOfPayments(
    tx,
    tenantId,
    rows.map((r) => r.id),
  );
  return rows.map((r) => ({
    id: r.id,
    receiptNumber: r.receiptNumber,
    learner: {
      id: r.learnerId,
      code: learnerMap.get(r.learnerId)?.code ?? '',
      fullName: learnerMap.get(r.learnerId)?.fullName ?? '',
    },
    payerName: r.payerName,
    method: r.method,
    status: r.status,
    amountPaise: r.amountPaise,
    refundedPaise: r.refundedPaise,
    receivedAt: r.receivedAt.toISOString(),
    reference: r.reference,
    notes: r.notes,
    allocations: allocations
      .filter((a) => a.paymentId === r.id)
      .map((a) => ({
        invoiceId: a.invoiceId,
        invoiceNumber: a.invoiceNumber ?? '',
        amountPaise: a.amountPaise,
      })),
  }));
}

export async function get(tx: Tx, actor: Actor, id: string): Promise<Payment> {
  const row = await load(tx, actor, id);
  return (await toPayments(tx, actor.tenantId, [row]))[0]!;
}

export async function list(
  tx: Tx,
  actor: Actor,
  q: {
    learnerId?: string;
    method?: repo.PaymentRow['method'];
    from?: string;
    to?: string;
    cursor?: string;
    limit: number;
  },
) {
  const tz = await getTenantTimezone(tx, actor.tenantId);
  const rows = await repo.listPayments(tx, actor.tenantId, {
    learnerId: q.learnerId,
    method: q.method,
    from: q.from ? dayRange(q.from, tz).start : undefined,
    to: q.to ? dayRange(q.to, tz).end : undefined,
    cursor: decodeCursor(q.cursor),
    limit: q.limit,
    access: learnerAccessCondition(actor),
  });
  const page = pageOf(rows, q.limit);
  const names = new Map(
    page.data.map((r) => [r.learnerId, { code: r.learnerCode ?? '', fullName: r.learnerName }]),
  );
  return {
    data: await toPayments(tx, actor.tenantId, page.data, names),
    nextCursor: page.nextCursor,
  };
}

// ── recording a payment ─────────────────────────────────────────────────────
/**
 * Money received at the desk (cash, card, UPI, bank, cheque). It is always spent on invoices: either the ones the
 * caller names, or the learner's oldest unpaid ones first. A payment bigger than what is owed is refused (OVERPAYMENT),
 * so there is never money sitting unexplained. With an idempotency key, sending the same request twice records it once.
 */
export async function record(
  tx: Tx,
  actor: Actor,
  input: RecordPaymentInput,
  idempotencyKey: string | undefined,
): Promise<{ payment: Payment; replayed: boolean }> {
  const t = actor.tenantId;
  if (idempotencyKey) {
    const prior = await repo.findPaymentByKey(tx, t, idempotencyKey);
    if (prior) {
      const same =
        prior.learnerId === input.learnerId &&
        prior.amountPaise === input.amountPaise &&
        prior.method === input.method &&
        (prior.reference ?? null) === (input.reference ?? null);
      if (!same) throw new AppError('IDEMPOTENCY_CONFLICT');
      return { payment: (await toPayments(tx, t, [prior]))[0]!, replayed: true };
    }
  }

  const learner = await getLearnerForEnrollment(tx, t, input.learnerId);
  if (!learner) throw notFound('Learner not found.');
  if (
    input.payerGuardianId &&
    !learner.guardians.some((g) => g.guardianId === input.payerGuardianId)
  ) {
    throw businessRule('That person is not linked to this learner as a parent or guardian.');
  }
  const receivedAt = input.receivedAt ? new Date(input.receivedAt) : new Date();
  if (receivedAt.getTime() > Date.now() + FUTURE_SLACK_MS)
    throw businessRule('The payment date cannot be in the future.');

  // which invoices does it pay?
  let invoices: repo.InvoiceRow[];
  const allocs: { invoice: repo.InvoiceRow; amount: number }[] = [];
  if (input.allocations) {
    invoices = await repo.invoicesByIds(
      tx,
      t,
      input.allocations.map((a) => a.invoiceId),
    );
    for (const a of input.allocations) {
      const inv = invoices.find((i) => i.id === a.invoiceId);
      if (!inv || inv.learnerId !== input.learnerId)
        throw notFound('Invoice not found for this learner.');
      if (!repo.PAYABLE.includes(inv.status))
        throw businessRule(
          `Invoice ${inv.invoiceNumber ?? ''} is ${inv.status} and cannot be paid.`,
        );
      if (a.amountPaise > (inv.balancePaise ?? 0)) {
        throw new AppError('OVERPAYMENT', {
          message: `That is more than the balance of invoice ${inv.invoiceNumber}.`,
          details: {
            invoiceId: inv.id,
            balancePaise: inv.balancePaise,
            amountPaise: a.amountPaise,
          },
        });
      }
      allocs.push({ invoice: inv, amount: a.amountPaise });
    }
  } else {
    invoices = await repo.payableForLearner(tx, t, input.learnerId);
    const owed = invoices.reduce((s, i) => s + (i.balancePaise ?? 0), 0);
    if (owed === 0)
      throw new AppError('OVERPAYMENT', {
        message: 'Nothing is due from this learner.',
        details: { outstandingPaise: 0 },
      });
    if (input.amountPaise > owed) {
      throw new AppError('OVERPAYMENT', {
        message: 'That is more than this learner owes.',
        details: { outstandingPaise: owed, amountPaise: input.amountPaise },
      });
    }
    let left = input.amountPaise;
    for (const inv of invoices) {
      if (left === 0) break;
      const take = Math.min(left, inv.balancePaise ?? 0);
      if (take > 0) allocs.push({ invoice: inv, amount: take });
      left -= take;
    }
  }

  const issueDate = await today(tx, t);
  const payment = await repo.insertPayment(tx, {
    tenantId: t,
    receiptNumber: await repo.nextNumber(tx, t, 'RCT', issueDate),
    learnerId: input.learnerId,
    payerName: input.payerName ?? learner.fullName,
    payerGuardianId: input.payerGuardianId,
    method: input.method,
    status: 'completed',
    amountPaise: input.amountPaise,
    receivedAt,
    reference: input.reference,
    receivedBy: actor.userId,
    idempotencyKey: idempotencyKey ?? null,
    notes: input.notes,
    createdBy: actor.userId,
    updatedBy: actor.userId,
  });

  for (const { invoice, amount } of allocs) {
    await repo.insertAllocation(tx, {
      tenantId: t,
      paymentId: payment.id,
      invoiceId: invoice.id,
      amountPaise: amount,
      createdBy: actor.userId,
    });
    const paid = invoice.amountPaidPaise + amount;
    await repo.updateInvoice(tx, t, invoice.id, {
      amountPaidPaise: paid,
      status: statusFor(invoice.totalPaise, paid, invoice.creditedPaise),
      updatedBy: actor.userId,
    });
    if (invoice.enrollmentId)
      await settleInstallments(
        tx,
        t,
        invoice.enrollmentId,
        paid + invoice.creditedPaise,
        issueDate,
      );
  }
  await audit(tx, {
    action: 'create',
    entityType: 'payment',
    entityId: payment.id,
    changes: {
      receiptNumber: payment.receiptNumber,
      learnerId: input.learnerId,
      amountPaise: input.amountPaise,
      method: input.method,
      invoices: allocs.map((a) => a.invoice.invoiceNumber),
    },
  });
  return { payment: (await toPayments(tx, t, [payment]))[0]!, replayed: false };
}
