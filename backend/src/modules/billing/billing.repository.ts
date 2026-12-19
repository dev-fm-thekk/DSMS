import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  gte,
  inArray,
  isNull,
  lt,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { Tx } from '@/db/client';
import {
  creditNotes,
  enrollments,
  invoiceLines,
  invoices,
  learners,
  paymentAllocations,
  payments,
  refunds,
} from '@/db/tables';
import { createdAtText, cursorCondition, type Cursor } from '@/core/http/pagination';

export type InvoiceRow = typeof invoices.$inferSelect;
export type InvoiceInsert = typeof invoices.$inferInsert;
export type LineRow = typeof invoiceLines.$inferSelect;
export type LineInsert = typeof invoiceLines.$inferInsert;
export type PaymentRow = typeof payments.$inferSelect;
export type PaymentInsert = typeof payments.$inferInsert;
export type AllocationRow = typeof paymentAllocations.$inferSelect;
export type CreditNoteRow = typeof creditNotes.$inferSelect;
export type RefundRow = typeof refunds.$inferSelect;

/** Invoices that can still be paid. */
export const PAYABLE: InvoiceRow['status'][] = ['issued', 'partially_paid'];

// ── numbering ───────────────────────────────────────────────────────────────
/** 'FG/2026-27/INV/000123': one counter per school, per series, per financial year, gap-free inside the transaction. */
export async function nextNumber(
  tx: Tx,
  tenantId: string,
  series: 'INV' | 'RCT' | 'CN',
  date: string,
): Promise<string> {
  const res = await tx.execute<{ n: string }>(
    sql`select app.issue_document_number(${tenantId}::uuid, ${series}, ${date}::date) as n`,
  );
  return res.rows[0]!.n;
}

// ── invoices ────────────────────────────────────────────────────────────────
/** `access` is the caller's visibility rule on the learner (own / linked); the learner join makes it apply. */
export async function findInvoice(
  tx: Tx,
  tenantId: string,
  id: string,
  opts: { access?: SQL; lock?: boolean } = {},
): Promise<InvoiceRow | undefined> {
  const [row] = await tx
    .select(getTableColumns(invoices))
    .from(invoices)
    .innerJoin(
      learners,
      and(eq(learners.id, invoices.learnerId), eq(learners.tenantId, invoices.tenantId)),
    )
    .where(
      and(
        eq(invoices.tenantId, tenantId),
        eq(invoices.id, id),
        isNull(learners.deletedAt),
        opts.access,
      ),
    )
    .limit(1);
  if (!row || !opts.lock) return row;
  // Lock just the invoice row (a join would lock the learner too) and read it again: it may have changed while we waited.
  const [locked] = await tx
    .select()
    .from(invoices)
    .where(and(eq(invoices.tenantId, tenantId), eq(invoices.id, id)))
    .for('update');
  return locked;
}

export function listInvoices(
  tx: Tx,
  tenantId: string,
  o: {
    learnerId?: string;
    enrollmentId?: string;
    status?: InvoiceRow['status'];
    cursor: Cursor | undefined;
    limit: number;
    access?: SQL;
  },
) {
  return tx
    .select({
      ...getTableColumns(invoices),
      learnerCode: learners.code,
      learnerName: learners.fullName,
      ts: createdAtText(invoices.createdAt),
    })
    .from(invoices)
    .innerJoin(
      learners,
      and(eq(learners.id, invoices.learnerId), eq(learners.tenantId, invoices.tenantId)),
    )
    .where(
      and(
        eq(invoices.tenantId, tenantId),
        isNull(learners.deletedAt),
        o.learnerId ? eq(invoices.learnerId, o.learnerId) : undefined,
        o.enrollmentId ? eq(invoices.enrollmentId, o.enrollmentId) : undefined,
        o.status ? eq(invoices.status, o.status) : undefined,
        o.access,
        cursorCondition(invoices.createdAt, invoices.id, o.cursor),
      ),
    )
    .orderBy(desc(invoices.createdAt), desc(invoices.id))
    .limit(o.limit + 1);
}

export async function insertInvoice(tx: Tx, row: InvoiceInsert): Promise<InvoiceRow> {
  const [created] = await tx.insert(invoices).values(row).returning();
  return created!;
}

export async function updateInvoice(
  tx: Tx,
  tenantId: string,
  id: string,
  patch: Partial<InvoiceInsert>,
  expectedVersion?: number,
): Promise<InvoiceRow | undefined> {
  const [row] = await tx
    .update(invoices)
    .set(patch)
    .where(
      and(
        eq(invoices.tenantId, tenantId),
        eq(invoices.id, id),
        expectedVersion != null ? eq(invoices.version, expectedVersion) : undefined,
      ),
    )
    .returning();
  return row;
}

export const deleteInvoice = (tx: Tx, tenantId: string, id: string) =>
  tx
    .delete(invoices)
    .where(and(eq(invoices.tenantId, tenantId), eq(invoices.id, id), eq(invoices.status, 'draft')));

export const linesFor = (tx: Tx, tenantId: string, invoiceIds: string[]) =>
  invoiceIds.length === 0
    ? Promise.resolve([] as LineRow[])
    : tx
        .select()
        .from(invoiceLines)
        .where(
          and(eq(invoiceLines.tenantId, tenantId), inArray(invoiceLines.invoiceId, invoiceIds)),
        )
        .orderBy(asc(invoiceLines.sortOrder));

export async function insertLines(tx: Tx, rows: LineInsert[]): Promise<void> {
  if (rows.length > 0) await tx.insert(invoiceLines).values(rows);
}

export const deleteLines = (tx: Tx, tenantId: string, invoiceId: string) =>
  tx
    .delete(invoiceLines)
    .where(and(eq(invoiceLines.tenantId, tenantId), eq(invoiceLines.invoiceId, invoiceId)));

/** The invoice raised for an enrollment's course fee (not voided). */
export async function findEnrollmentInvoice(tx: Tx, tenantId: string, enrollmentId: string) {
  const [row] = await tx
    .select()
    .from(invoices)
    .where(
      and(
        eq(invoices.tenantId, tenantId),
        eq(invoices.enrollmentId, enrollmentId),
        inArray(invoices.status, ['draft', 'issued', 'partially_paid', 'paid']),
      ),
    )
    .orderBy(asc(invoices.createdAt))
    .limit(1);
  return row;
}

/** A learner's payable invoices, oldest first, locked so two payments cannot both spend the same balance. */
export const payableForLearner = (tx: Tx, tenantId: string, learnerId: string) =>
  tx
    .select()
    .from(invoices)
    .where(
      and(
        eq(invoices.tenantId, tenantId),
        eq(invoices.learnerId, learnerId),
        inArray(invoices.status, PAYABLE),
      ),
    )
    .orderBy(asc(invoices.issueDate), asc(invoices.createdAt))
    .for('update');

export const invoicesByIds = (tx: Tx, tenantId: string, ids: string[]) =>
  ids.length === 0
    ? Promise.resolve([] as InvoiceRow[])
    : tx
        .select()
        .from(invoices)
        .where(and(eq(invoices.tenantId, tenantId), inArray(invoices.id, ids)))
        .for('update');

// ── payments and allocations ────────────────────────────────────────────────
export async function insertPayment(tx: Tx, row: PaymentInsert): Promise<PaymentRow> {
  const [created] = await tx.insert(payments).values(row).returning();
  return created!;
}

export async function findPayment(
  tx: Tx,
  tenantId: string,
  id: string,
  opts: { access?: SQL } = {},
): Promise<PaymentRow | undefined> {
  const [row] = await tx
    .select(getTableColumns(payments))
    .from(payments)
    .innerJoin(
      learners,
      and(eq(learners.id, payments.learnerId), eq(learners.tenantId, payments.tenantId)),
    )
    .where(
      and(
        eq(payments.tenantId, tenantId),
        eq(payments.id, id),
        isNull(learners.deletedAt),
        opts.access,
      ),
    )
    .limit(1);
  return row;
}

export async function findPaymentByKey(
  tx: Tx,
  tenantId: string,
  key: string,
): Promise<PaymentRow | undefined> {
  const [row] = await tx
    .select()
    .from(payments)
    .where(and(eq(payments.tenantId, tenantId), eq(payments.idempotencyKey, key)))
    .limit(1);
  return row;
}

export function listPayments(
  tx: Tx,
  tenantId: string,
  o: {
    learnerId?: string;
    method?: PaymentRow['method'];
    from?: Date;
    to?: Date;
    cursor: Cursor | undefined;
    limit: number;
    access?: SQL;
  },
) {
  return tx
    .select({
      ...getTableColumns(payments),
      learnerCode: learners.code,
      learnerName: learners.fullName,
      ts: createdAtText(payments.createdAt),
    })
    .from(payments)
    .innerJoin(
      learners,
      and(eq(learners.id, payments.learnerId), eq(learners.tenantId, payments.tenantId)),
    )
    .where(
      and(
        eq(payments.tenantId, tenantId),
        isNull(learners.deletedAt),
        o.learnerId ? eq(payments.learnerId, o.learnerId) : undefined,
        o.method ? eq(payments.method, o.method) : undefined,
        o.from ? gte(payments.receivedAt, o.from) : undefined,
        o.to ? lt(payments.receivedAt, o.to) : undefined,
        o.access,
        cursorCondition(payments.createdAt, payments.id, o.cursor),
      ),
    )
    .orderBy(desc(payments.createdAt), desc(payments.id))
    .limit(o.limit + 1);
}

export const updatePayment = (
  tx: Tx,
  tenantId: string,
  id: string,
  patch: Partial<PaymentInsert>,
) =>
  tx
    .update(payments)
    .set(patch)
    .where(and(eq(payments.tenantId, tenantId), eq(payments.id, id)));

export async function insertAllocation(
  tx: Tx,
  row: typeof paymentAllocations.$inferInsert,
): Promise<void> {
  await tx.insert(paymentAllocations).values(row);
}

/** Allocations with the payment (for the invoice page and for refunds): latest payment first. */
export const allocationsOfInvoice = (tx: Tx, tenantId: string, invoiceId: string) =>
  tx
    .select({
      allocationId: paymentAllocations.id,
      paymentId: payments.id,
      receiptNumber: payments.receiptNumber,
      method: payments.method,
      amountPaise: paymentAllocations.amountPaise,
      receivedAt: payments.receivedAt,
    })
    .from(paymentAllocations)
    .innerJoin(
      payments,
      and(
        eq(payments.id, paymentAllocations.paymentId),
        eq(payments.tenantId, paymentAllocations.tenantId),
      ),
    )
    .where(
      and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.invoiceId, invoiceId)),
    )
    .orderBy(desc(payments.receivedAt), desc(payments.createdAt));

export const allocationsOfPayments = (tx: Tx, tenantId: string, paymentIds: string[]) =>
  paymentIds.length === 0
    ? Promise.resolve(
        [] as {
          paymentId: string;
          invoiceId: string;
          invoiceNumber: string | null;
          amountPaise: number;
        }[],
      )
    : tx
        .select({
          paymentId: paymentAllocations.paymentId,
          invoiceId: paymentAllocations.invoiceId,
          invoiceNumber: invoices.invoiceNumber,
          amountPaise: paymentAllocations.amountPaise,
        })
        .from(paymentAllocations)
        .innerJoin(
          invoices,
          and(
            eq(invoices.id, paymentAllocations.invoiceId),
            eq(invoices.tenantId, paymentAllocations.tenantId),
          ),
        )
        .where(
          and(
            eq(paymentAllocations.tenantId, tenantId),
            inArray(paymentAllocations.paymentId, paymentIds),
          ),
        )
        .orderBy(asc(invoices.issueDate), asc(invoices.createdAt));

export const reduceAllocation = (tx: Tx, tenantId: string, id: string, newAmount: number) =>
  newAmount > 0
    ? tx
        .update(paymentAllocations)
        .set({ amountPaise: newAmount })
        .where(and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.id, id)))
    : tx
        .delete(paymentAllocations)
        .where(and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.id, id)));

// ── credit notes and refunds ────────────────────────────────────────────────
export async function insertCreditNote(
  tx: Tx,
  row: typeof creditNotes.$inferInsert,
): Promise<CreditNoteRow> {
  const [created] = await tx.insert(creditNotes).values(row).returning();
  return created!;
}

export const creditNotesOfInvoices = (tx: Tx, tenantId: string, invoiceIds: string[]) =>
  invoiceIds.length === 0
    ? Promise.resolve([] as (CreditNoteRow & { refundedPaise: number })[])
    : tx
        .select({
          ...getTableColumns(creditNotes),
          refundedPaise: sql<number>`coalesce((select sum(${refunds.amountPaise}) from ${refunds} where ${refunds.creditNoteId} = ${creditNotes.id} and ${refunds.tenantId} = ${creditNotes.tenantId}), 0)::int`,
        })
        .from(creditNotes)
        .where(and(eq(creditNotes.tenantId, tenantId), inArray(creditNotes.invoiceId, invoiceIds)))
        .orderBy(asc(creditNotes.issuedAt));

export async function findCreditNote(
  tx: Tx,
  tenantId: string,
  id: string,
): Promise<CreditNoteRow | undefined> {
  const [row] = await tx
    .select()
    .from(creditNotes)
    .where(and(eq(creditNotes.tenantId, tenantId), eq(creditNotes.id, id)))
    .limit(1);
  return row;
}

export async function insertRefund(tx: Tx, row: typeof refunds.$inferInsert): Promise<void> {
  await tx.insert(refunds).values(row);
}

// ── names, balances, dues ───────────────────────────────────────────────────
export async function learnerNames(tx: Tx, tenantId: string, ids: string[]) {
  if (ids.length === 0)
    return new Map<
      string,
      { code: string; fullName: string; phone: string; address: string | null }
    >();
  const rows = await tx
    .select({
      id: learners.id,
      code: learners.code,
      fullName: learners.fullName,
      phone: learners.phone,
    })
    .from(learners)
    .where(and(eq(learners.tenantId, tenantId), inArray(learners.id, ids)));
  return new Map(
    rows.map((r) => [
      r.id,
      { code: r.code ?? '', fullName: r.fullName, phone: r.phone, address: null },
    ]),
  );
}

export async function enrollmentCodes(tx: Tx, tenantId: string, ids: string[]) {
  if (ids.length === 0) return new Map<string, string>();
  const rows = await tx
    .select({ id: enrollments.id, code: enrollments.code })
    .from(enrollments)
    .where(and(eq(enrollments.tenantId, tenantId), inArray(enrollments.id, ids)));
  return new Map(rows.map((r) => [r.id, r.code ?? '']));
}

/** Everything owed: payable invoices with their learner, oldest first (for the dues report). */
export const outstandingInvoices = (
  tx: Tx,
  tenantId: string,
  o: { learnerId?: string; access?: SQL },
) =>
  tx
    .select({
      ...getTableColumns(invoices),
      learnerCode: learners.code,
      learnerName: learners.fullName,
      learnerPhone: learners.phone,
    })
    .from(invoices)
    .innerJoin(
      learners,
      and(eq(learners.id, invoices.learnerId), eq(learners.tenantId, invoices.tenantId)),
    )
    .where(
      and(
        eq(invoices.tenantId, tenantId),
        isNull(learners.deletedAt),
        inArray(invoices.status, PAYABLE),
        sql`${invoices.balancePaise} > 0`,
        o.learnerId ? eq(invoices.learnerId, o.learnerId) : undefined,
        o.access,
      ),
    )
    .orderBy(asc(invoices.issueDate), asc(invoices.createdAt));

export async function learnerTotals(tx: Tx, tenantId: string, learnerId: string) {
  const res = await tx.execute<{
    invoiced: string;
    paid: string;
    credited: string;
    outstanding: string;
  }>(sql`
    select coalesce(invoiced_paise, 0)::text as invoiced, coalesce(paid_paise, 0)::text as paid,
           coalesce(credited_paise, 0)::text as credited, coalesce(outstanding_paise, 0)::text as outstanding
    from v_learner_balances
    where tenant_id = ${tenantId}::uuid and learner_id = ${learnerId}::uuid
  `);
  const r = res.rows[0];
  return {
    invoiced: Number(r?.invoiced ?? 0),
    paid: Number(r?.paid ?? 0),
    credited: Number(r?.credited ?? 0),
    outstanding: Number(r?.outstanding ?? 0),
  };
}

// ── for the learner timeline ────────────────────────────────────────────────
export const invoicesOfLearner = (tx: Tx, tenantId: string, learnerId: string) =>
  tx
    .select()
    .from(invoices)
    .where(
      and(
        eq(invoices.tenantId, tenantId),
        eq(invoices.learnerId, learnerId),
        sql`${invoices.status} <> 'draft'`,
      ),
    )
    .orderBy(asc(invoices.createdAt));

export const paymentsOfLearner = (tx: Tx, tenantId: string, learnerId: string) =>
  tx
    .select()
    .from(payments)
    .where(and(eq(payments.tenantId, tenantId), eq(payments.learnerId, learnerId)))
    .orderBy(asc(payments.receivedAt));

export const creditNotesOfLearner = (tx: Tx, tenantId: string, learnerId: string) =>
  tx
    .select(getTableColumns(creditNotes))
    .from(creditNotes)
    .innerJoin(
      invoices,
      and(eq(invoices.id, creditNotes.invoiceId), eq(invoices.tenantId, creditNotes.tenantId)),
    )
    .where(and(eq(creditNotes.tenantId, tenantId), eq(invoices.learnerId, learnerId)))
    .orderBy(asc(creditNotes.issuedAt));
