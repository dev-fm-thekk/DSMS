import {
  businessDate,
  defaultTaxTreatment,
  financialYear,
  priceLine,
  proportionalSplit,
  stateNameForCode,
  summariseInvoice,
  type CreateCreditNoteInput,
  type CreateInvoiceInput,
  type CreditNote,
  type Invoice,
  type InvoiceLineInput,
  type UpdateInvoiceInput,
} from '@dsms/shared';
import { sql } from 'drizzle-orm';
import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import { audit } from '@/core/audit/audit';
import { AppError, businessRule, notFound } from '@/core/errors/app-error';
import { decodeCursor, pageOf } from '@/core/http/pagination';
import { settleInstallments } from '@/modules/enrollments';
import { getLearnerForEnrollment, learnerAccessCondition } from '@/modules/learners';
import { getSetting } from '@/modules/settings';
import { getSchoolIdentity, getTenantTimezone } from '@/modules/tenants';
import * as repo from './billing.repository';

type Status = repo.InvoiceRow['status'];

export const isManagement = (actor: Pick<Actor, 'roles'>) =>
  actor.roles.includes('owner') || actor.roles.includes('manager');

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export async function today(tx: Tx, tenantId: string): Promise<string> {
  return businessDate(new Date(), await getTenantTimezone(tx, tenantId));
}

/** paid / part-paid / unpaid from what has been settled so far */
export function statusFor(total: number, paid: number, credited: number): Status {
  const settled = paid + credited;
  if (settled >= total) return 'paid';
  return settled > 0 ? 'partially_paid' : 'issued';
}

// ── pricing the lines ───────────────────────────────────────────────────────
interface PricedInvoice {
  lines: Omit<repo.LineInsert, 'tenantId' | 'invoiceId'>[];
  totals: ReturnType<typeof summariseInvoice>;
}

async function priceLines(
  tx: Tx,
  tenantId: string,
  inputs: InvoiceLineInput[],
  intraState: boolean,
): Promise<PricedInvoice> {
  const defaultRate = await getSetting(tx, tenantId, 'billing.gst_rate_bps');
  const sac = await getSetting(tx, tenantId, 'billing.sac_code');
  const pricesIncludeGst = await getSetting(tx, tenantId, 'billing.prices_include_gst');
  const results: ReturnType<typeof priceLine>[] = [];
  const lines: PricedInvoice['lines'] = [];
  for (const [n, l] of inputs.entries()) {
    const treatment = l.taxTreatment ?? defaultTaxTreatment(l.lineType);
    const rate = treatment === 'taxable' ? (l.gstRateBps ?? defaultRate) : 0;
    let r: ReturnType<typeof priceLine>;
    try {
      r = priceLine(
        {
          unitPricePaise: l.unitPricePaise,
          quantity: l.quantity,
          discountPaise: l.discountPaise,
          taxTreatment: treatment,
          gstRateBps: rate,
        },
        { pricesIncludeGst, intraState },
      );
    } catch (e) {
      if (e instanceof RangeError) throw businessRule(`Line ${n + 1}: ${e.message}.`);
      throw e;
    }
    results.push(r);
    lines.push({
      lineType: l.lineType,
      description: l.description,
      sacCode: treatment === 'taxable' ? sac : null,
      quantity: String(l.quantity),
      unitPricePaise: l.unitPricePaise,
      discountPaise: l.discountPaise,
      taxTreatment: treatment,
      gstRateBps: rate,
      // a line with no GST keeps its whole amount here: the database requires line total = taxable + taxes
      taxableValuePaise: treatment === 'taxable' ? r.taxableValue : r.nonTaxable,
      cgstPaise: r.cgst,
      sgstPaise: r.sgst,
      igstPaise: r.igst,
      lineTotalPaise: r.lineTotal,
      enrollmentId: l.enrollmentId,
      lessonId: l.lessonId,
      sortOrder: n,
    });
  }
  return { lines, totals: summariseInvoice(results) };
}

// ── reading ─────────────────────────────────────────────────────────────────
export async function load(
  tx: Tx,
  actor: Actor,
  id: string,
  opts: { lock?: boolean } = {},
): Promise<repo.InvoiceRow> {
  const row = await repo.findInvoice(tx, actor.tenantId, id, {
    access: learnerAccessCondition(actor),
    lock: opts.lock,
  });
  if (!row) throw notFound('Invoice not found.');
  return row;
}

export function summaryOf(r: repo.InvoiceRow, learner: { code: string; fullName: string }) {
  return {
    id: r.id,
    invoiceNumber: r.invoiceNumber,
    status: r.status,
    learner: { id: r.learnerId, code: learner.code, fullName: learner.fullName },
    enrollmentId: r.enrollmentId,
    issueDate: r.issueDate,
    dueDate: r.dueDate,
    totalPaise: r.totalPaise,
    paidPaise: r.amountPaidPaise,
    creditedPaise: r.creditedPaise,
    balancePaise: r.balancePaise ?? r.totalPaise - r.amountPaidPaise - r.creditedPaise,
    createdAt: r.createdAt.toISOString(),
  };
}

export async function hydrate(tx: Tx, tenantId: string, row: repo.InvoiceRow): Promise<Invoice> {
  const names = await repo.learnerNames(tx, tenantId, [row.learnerId]);
  const learner = names.get(row.learnerId) ?? { code: '', fullName: row.billToName };
  const lines = await repo.linesFor(tx, tenantId, [row.id]);
  const allocations = await repo.allocationsOfInvoice(tx, tenantId, row.id);
  const notes = await repo.creditNotesOfInvoices(tx, tenantId, [row.id]);
  return {
    ...summaryOf(row, learner),
    financialYear: row.financialYear,
    billTo: {
      name: row.billToName,
      phone: row.billToPhone,
      address: row.billToAddress,
      gstin: row.billToGstin,
    },
    placeOfSupplyState: row.placeOfSupplyState,
    placeOfSupplyName: stateNameForCode(row.placeOfSupplyState) ?? row.placeOfSupplyState,
    lines: lines.map((l) => ({
      id: l.id,
      lineType: l.lineType,
      description: l.description,
      sacCode: l.sacCode,
      quantity: Number(l.quantity),
      unitPricePaise: l.unitPricePaise,
      discountPaise: l.discountPaise,
      taxTreatment: l.taxTreatment,
      gstRateBps: l.gstRateBps,
      taxableValuePaise: l.taxableValuePaise,
      cgstPaise: l.cgstPaise,
      sgstPaise: l.sgstPaise,
      igstPaise: l.igstPaise,
      lineTotalPaise: l.lineTotalPaise,
    })),
    taxableValuePaise: row.taxableValuePaise,
    cgstPaise: row.cgstPaise,
    sgstPaise: row.sgstPaise,
    igstPaise: row.igstPaise,
    nonTaxablePaise: row.nonTaxablePaise,
    roundOffPaise: row.roundOffPaise,
    notes: row.notes,
    issuedAt: iso(row.issuedAt),
    voidedAt: iso(row.voidedAt),
    voidReason: row.voidReason,
    payments: allocations.map((a) => ({
      paymentId: a.paymentId,
      receiptNumber: a.receiptNumber,
      method: a.method,
      amountPaise: a.amountPaise,
      receivedAt: a.receivedAt.toISOString(),
    })),
    creditNotes: notes.map(toCreditNote),
    version: row.version,
  };
}

export function toCreditNote(n: repo.CreditNoteRow & { refundedPaise?: number }): CreditNote {
  return {
    id: n.id,
    creditNoteNumber: n.creditNoteNumber,
    invoiceId: n.invoiceId,
    reason: n.reason,
    taxableValuePaise: n.taxableValuePaise,
    cgstPaise: n.cgstPaise,
    sgstPaise: n.sgstPaise,
    igstPaise: n.igstPaise,
    nonTaxablePaise: n.nonTaxablePaise,
    totalPaise: n.totalPaise,
    refundedPaise: n.refundedPaise ?? 0,
    issuedAt: n.issuedAt.toISOString(),
  };
}

export async function get(tx: Tx, actor: Actor, id: string): Promise<Invoice> {
  return hydrate(tx, actor.tenantId, await load(tx, actor, id));
}

export async function list(
  tx: Tx,
  actor: Actor,
  q: { learnerId?: string; enrollmentId?: string; status?: Status; cursor?: string; limit: number },
) {
  const rows = await repo.listInvoices(tx, actor.tenantId, {
    ...q,
    cursor: decodeCursor(q.cursor),
    access: learnerAccessCondition(actor),
  });
  const page = pageOf(rows, q.limit);
  return {
    data: page.data.map((r) =>
      summaryOf(r, { code: r.learnerCode ?? '', fullName: r.learnerName }),
    ),
    nextCursor: page.nextCursor,
  };
}

// ── drafts ──────────────────────────────────────────────────────────────────
async function billToDefaults(tx: Tx, tenantId: string, learnerId: string) {
  const learner = await getLearnerForEnrollment(tx, tenantId, learnerId);
  if (!learner) throw notFound('Learner not found.');
  return { name: learner.fullName, phone: learner.phone };
}

export async function create(tx: Tx, actor: Actor, input: CreateInvoiceInput): Promise<Invoice> {
  const t = actor.tenantId;
  const school = await getSchoolIdentity(tx, t);
  const defaults = await billToDefaults(tx, t, input.learnerId);
  const placeOfSupply = input.placeOfSupplyState ?? school.stateCode;
  const priced = await priceLines(tx, t, input.lines, placeOfSupply === school.stateCode);
  const row = await repo.insertInvoice(tx, {
    tenantId: t,
    learnerId: input.learnerId,
    enrollmentId: input.enrollmentId,
    status: 'draft',
    billToName: input.billTo?.name ?? defaults.name,
    billToPhone: input.billTo ? input.billTo.phone : defaults.phone,
    billToAddress: input.billTo?.address ?? null,
    billToGstin: input.billTo?.gstin ?? null,
    placeOfSupplyState: placeOfSupply,
    dueDate: input.dueDate,
    notes: input.notes,
    taxableValuePaise: priced.totals.taxableValue,
    cgstPaise: priced.totals.cgst,
    sgstPaise: priced.totals.sgst,
    igstPaise: priced.totals.igst,
    nonTaxablePaise: priced.totals.nonTaxable,
    roundOffPaise: priced.totals.roundOff,
    totalPaise: priced.totals.total,
    createdBy: actor.userId,
    updatedBy: actor.userId,
  });
  await repo.insertLines(
    tx,
    priced.lines.map((l) => ({ ...l, tenantId: t, invoiceId: row.id })),
  );
  await audit(tx, {
    action: 'create',
    entityType: 'invoice',
    entityId: row.id,
    changes: {
      learnerId: input.learnerId,
      enrollmentId: input.enrollmentId,
      totalPaise: row.totalPaise,
      lines: input.lines.length,
    },
  });
  return input.issue ? issue(tx, actor, row.id) : hydrate(tx, t, row);
}

export async function update(
  tx: Tx,
  actor: Actor,
  id: string,
  input: UpdateInvoiceInput,
  expectedVersion: number | undefined,
): Promise<Invoice> {
  const t = actor.tenantId;
  const current = await load(tx, actor, id, { lock: true });
  if (current.status !== 'draft') {
    throw new AppError('INVOICE_IMMUTABLE', {
      message: 'An issued invoice cannot be changed. Issue a credit note instead.',
    });
  }
  const school = await getSchoolIdentity(tx, t);
  const patch: Partial<repo.InvoiceInsert> = { updatedBy: actor.userId };
  if (input.dueDate !== undefined) patch.dueDate = input.dueDate;
  if (input.notes !== undefined) patch.notes = input.notes;
  if (input.billTo) {
    patch.billToName = input.billTo.name;
    patch.billToPhone = input.billTo.phone;
    patch.billToAddress = input.billTo.address;
    patch.billToGstin = input.billTo.gstin;
  }
  if (input.placeOfSupplyState !== undefined) patch.placeOfSupplyState = input.placeOfSupplyState;

  const placeOfSupply = input.placeOfSupplyState ?? current.placeOfSupplyState;
  if (input.lines || input.placeOfSupplyState !== undefined) {
    // prices follow the place of supply (IGST vs CGST + SGST), so reprice the existing lines when only that changed
    const inputs: InvoiceLineInput[] =
      input.lines ??
      (await repo.linesFor(tx, t, [id])).map((l) => ({
        lineType: l.lineType,
        description: l.description,
        quantity: Number(l.quantity),
        unitPricePaise: l.unitPricePaise,
        discountPaise: l.discountPaise,
        taxTreatment: l.taxTreatment,
        gstRateBps: l.taxTreatment === 'taxable' ? l.gstRateBps : undefined,
        enrollmentId: l.enrollmentId,
        lessonId: l.lessonId,
      }));
    const priced = await priceLines(tx, t, inputs, placeOfSupply === school.stateCode);
    await repo.deleteLines(tx, t, id);
    await repo.insertLines(
      tx,
      priced.lines.map((l) => ({ ...l, tenantId: t, invoiceId: id })),
    );
    Object.assign(patch, {
      taxableValuePaise: priced.totals.taxableValue,
      cgstPaise: priced.totals.cgst,
      sgstPaise: priced.totals.sgst,
      igstPaise: priced.totals.igst,
      nonTaxablePaise: priced.totals.nonTaxable,
      roundOffPaise: priced.totals.roundOff,
      totalPaise: priced.totals.total,
    });
  }
  const updated = await repo.updateInvoice(tx, t, id, patch, expectedVersion);
  if (!updated) throw new AppError('VERSION_MISMATCH');
  const { lines: _lines, ...loggable } = input;
  await audit(tx, {
    action: 'update',
    entityType: 'invoice',
    entityId: id,
    changes: { ...loggable, ...(input.lines ? { lines: input.lines.length } : {}) },
  });
  return hydrate(tx, t, updated);
}

export async function removeDraft(tx: Tx, actor: Actor, id: string): Promise<void> {
  const current = await load(tx, actor, id, { lock: true });
  if (current.status !== 'draft') {
    throw new AppError('INVOICE_IMMUTABLE', {
      message: 'Only a draft can be deleted. Void an issued invoice or issue a credit note.',
    });
  }
  await repo.deleteLines(tx, actor.tenantId, id);
  await repo.deleteInvoice(tx, actor.tenantId, id);
  await audit(tx, {
    action: 'delete',
    entityType: 'invoice',
    entityId: id,
    changes: { totalPaise: current.totalPaise },
  });
}

// ── issue ───────────────────────────────────────────────────────────────────
export async function issue(tx: Tx, actor: Actor, id: string): Promise<Invoice> {
  const t = actor.tenantId;
  const current = await load(tx, actor, id, { lock: true });
  if (current.status !== 'draft') return hydrate(tx, t, current); // safe to repeat
  const lines = await repo.linesFor(tx, t, [id]);
  if (lines.length === 0) throw businessRule('An invoice needs at least one line.');

  const issueDate = await today(tx, t);
  const number = await repo.nextNumber(tx, t, 'INV', issueDate);
  const updated = await repo.updateInvoice(tx, t, id, {
    status: current.totalPaise === 0 ? 'paid' : 'issued',
    invoiceNumber: number,
    financialYear: financialYear(issueDate),
    issueDate,
    dueDate: current.dueDate ?? issueDate,
    issuedAt: new Date(),
    issuedBy: actor.userId,
    updatedBy: actor.userId,
  });
  await audit(tx, {
    action: 'status_change',
    entityType: 'invoice',
    entityId: id,
    changes: {
      status: ['draft', updated!.status],
      invoiceNumber: number,
      totalPaise: updated!.totalPaise,
    },
  });
  return hydrate(tx, t, updated!);
}

// ── void ────────────────────────────────────────────────────────────────────
export async function voidInvoice(
  tx: Tx,
  actor: Actor,
  id: string,
  reason: string,
): Promise<Invoice> {
  if (!isManagement(actor))
    throw new AppError('FORBIDDEN', { message: 'Only an owner or manager can void an invoice.' });
  const current = await load(tx, actor, id, { lock: true });
  if (current.status === 'void') return hydrate(tx, actor.tenantId, current);
  if (current.status === 'draft') throw businessRule('A draft is deleted, not voided.');
  if (current.amountPaidPaise > 0 || current.creditedPaise > 0) {
    throw businessRule(
      'This invoice has payments or credit notes. Issue a credit note (with a refund) instead of voiding it.',
    );
  }
  const updated = await repo.updateInvoice(tx, actor.tenantId, id, {
    status: 'void',
    voidedAt: new Date(),
    voidReason: reason,
    updatedBy: actor.userId,
  });
  await audit(tx, {
    action: 'status_change',
    entityType: 'invoice',
    entityId: id,
    changes: { status: [current.status, 'void'], reason },
  });
  return hydrate(tx, actor.tenantId, updated!);
}

// ── credit notes (and the refund that may go with them) ─────────────────────
export async function createCreditNote(
  tx: Tx,
  actor: Actor,
  invoiceId: string,
  input: CreateCreditNoteInput,
): Promise<CreditNote> {
  if (!isManagement(actor))
    throw new AppError('FORBIDDEN', {
      message: 'Only an owner or manager can issue a credit note.',
    });
  const t = actor.tenantId;
  const inv = await load(tx, actor, invoiceId, { lock: true });
  if (inv.status === 'draft' || inv.status === 'void') {
    throw businessRule(
      inv.status === 'draft'
        ? 'A draft has nothing to credit: edit or delete it.'
        : 'A void invoice cannot be credited.',
    );
  }
  const creditable = inv.totalPaise - inv.creditedPaise;
  if (input.amountPaise > creditable) {
    throw new AppError('BUSINESS_RULE', {
      message: 'The credit is more than what is left on the invoice.',
      details: { amountPaise: input.amountPaise, creditablePaise: creditable },
    });
  }

  // Once credit is taken off, what was paid must not exceed what is still owed: the excess goes back to the payer.
  const newCredited = inv.creditedPaise + input.amountPaise;
  const refundNeeded = Math.max(0, inv.amountPaidPaise + newCredited - inv.totalPaise);

  // GST of the credit note: the invoice's own mix of taxable value and taxes, rounded so the pieces add up exactly
  const invoiceTax = inv.cgstPaise + inv.sgstPaise + inv.igstPaise;
  const [taxable, tax, nonTaxable] = proportionalSplit(input.amountPaise, [
    inv.taxableValuePaise,
    invoiceTax,
    inv.nonTaxablePaise,
  ]) as [number, number, number];
  // the tax is shared out the way the invoice did it: IGST whole, or CGST and SGST in halves (an odd paisa goes to SGST)
  const igst = inv.igstPaise > 0 ? tax : 0;
  const cgst = inv.igstPaise > 0 ? 0 : Math.floor(tax / 2);
  const sgst = inv.igstPaise > 0 ? 0 : tax - cgst;

  const issueDate = await today(tx, t);
  const note = await repo.insertCreditNote(tx, {
    tenantId: t,
    creditNoteNumber: await repo.nextNumber(tx, t, 'CN', issueDate),
    invoiceId,
    reason: input.reason,
    taxableValuePaise: taxable,
    cgstPaise: cgst,
    sgstPaise: sgst,
    igstPaise: igst,
    nonTaxablePaise: nonTaxable,
    totalPaise: input.amountPaise,
    issuedBy: actor.userId,
  });

  let refunded = 0;
  if (refundNeeded > 0) {
    // take it back from the latest payments first
    for (const a of await repo.allocationsOfInvoice(tx, t, invoiceId)) {
      if (refunded >= refundNeeded) break;
      const take = Math.min(a.amountPaise, refundNeeded - refunded);
      const payment = (await repo.findPayment(tx, t, a.paymentId))!;
      const nowRefunded = payment.refundedPaise + take;
      await repo.reduceAllocation(tx, t, a.allocationId, a.amountPaise - take);
      await repo.updatePayment(tx, t, payment.id, {
        refundedPaise: nowRefunded,
        status: nowRefunded >= payment.amountPaise ? 'refunded' : 'partially_refunded',
        updatedBy: actor.userId,
      });
      await repo.insertRefund(tx, {
        tenantId: t,
        paymentId: payment.id,
        creditNoteId: note.id,
        amountPaise: take,
        method: input.refundMethod ?? payment.method,
        reference: input.refundReference,
        reason: input.reason,
        processedBy: actor.userId,
      });
      refunded += take;
    }
  }

  const newPaid = inv.amountPaidPaise - refunded;
  await repo.updateInvoice(tx, t, invoiceId, {
    creditedPaise: newCredited,
    amountPaidPaise: newPaid,
    status: statusFor(inv.totalPaise, newPaid, newCredited),
    updatedBy: actor.userId,
  });
  if (inv.enrollmentId)
    await settleInstallments(tx, t, inv.enrollmentId, newPaid + newCredited, issueDate);
  await audit(tx, {
    action: 'create',
    entityType: 'credit_note',
    entityId: note.id,
    changes: {
      invoiceId,
      totalPaise: input.amountPaise,
      refundedPaise: refunded,
      reason: input.reason,
    },
  });
  return toCreditNote({ ...note, refundedPaise: refunded });
}

// ── for other modules ───────────────────────────────────────────────────────
/**
 * Bill a lesson that is charged on its own (an extra lesson after the package, a refresher, a paid trial): one invoice,
 * one line, and the lesson is marked as invoiced so it is never billed twice.
 */
export async function invoiceLesson(
  tx: Tx,
  actor: Actor,
  v: {
    lessonId: string;
    learnerId: string;
    enrollmentId: string | null;
    lessonType: string;
    startsAt: string;
    unitPricePaise: number;
  },
): Promise<void> {
  const lineType =
    v.lessonType === 'trial'
      ? 'trial_lesson'
      : v.lessonType === 'refresher'
        ? 'refresher_lesson'
        : 'extra_lesson';
  const label =
    v.lessonType === 'trial'
      ? 'Trial lesson'
      : v.lessonType === 'refresher'
        ? 'Refresher lesson'
        : 'Extra lesson';
  const when = new Date(v.startsAt).toISOString().slice(0, 10);
  await createIssuedInvoice(tx, actor, {
    learnerId: v.learnerId,
    enrollmentId: v.enrollmentId,
    lines: [
      {
        lineType,
        description: `${label} on ${when}`,
        quantity: 1,
        unitPricePaise: v.unitPricePaise,
        discountPaise: 0,
        enrollmentId: v.enrollmentId,
        lessonId: v.lessonId,
      },
    ],
  });
  await tx.execute(
    sql`update lessons set billing_status = 'invoiced' where tenant_id = ${actor.tenantId}::uuid and id = ${v.lessonId}::uuid`,
  );
}

/**
 * Raise (and issue) an invoice from a list of lines: extra lessons, licence services with government fees, fines.
 * GST, numbering and rounding are done here, so every module bills the same way.
 */
export async function createIssuedInvoice(
  tx: Tx,
  actor: Actor,
  v: {
    learnerId: string;
    enrollmentId?: string | null;
    lines: InvoiceLineInput[];
    dueDate?: string | null;
    notes?: string | null;
  },
): Promise<Invoice> {
  return create(tx, actor, {
    learnerId: v.learnerId,
    enrollmentId: v.enrollmentId ?? null,
    lines: v.lines,
    dueDate: v.dueDate ?? null,
    notes: v.notes ?? null,
    issue: true,
  });
}
