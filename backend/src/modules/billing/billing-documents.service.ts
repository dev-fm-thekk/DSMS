import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import { notFound } from '@/core/errors/app-error';
import { renderCreditNotePdf, renderInvoicePdf, type PdfSchool } from '@/integrations/pdf/invoice';
import { renderReceiptPdf } from '@/integrations/pdf/receipt';
import { getSchoolIdentity } from '@/modules/tenants';
import * as repo from './billing.repository';
import * as invoices from './invoices.service';
import * as payments from './payments.service';

export interface PdfFile {
  bytes: Buffer;
  fileName: string;
}

const safeName = (n: string) => n.replace(/[^A-Za-z0-9._-]+/g, '-');

async function school(tx: Tx, tenantId: string): Promise<PdfSchool> {
  return getSchoolIdentity(tx, tenantId);
}

/** The invoice as a PDF, made fresh from the stored invoice so the payment lines are current. */
export async function invoicePdf(tx: Tx, actor: Actor, id: string): Promise<PdfFile> {
  const invoice = await invoices.get(tx, actor, id);
  return {
    bytes: await renderInvoicePdf(await school(tx, actor.tenantId), invoice),
    fileName: `${safeName(invoice.invoiceNumber ?? `draft-${invoice.id.slice(0, 8)}`)}.pdf`,
  };
}

export async function creditNotePdf(tx: Tx, actor: Actor, creditNoteId: string): Promise<PdfFile> {
  const note = await repo.findCreditNote(tx, actor.tenantId, creditNoteId);
  if (!note) throw notFound('Credit note not found.');
  const invoice = await invoices.get(tx, actor, note.invoiceId); // the invoice's own visibility rule applies
  const full = invoice.creditNotes.find((n) => n.id === note.id)!;
  return {
    bytes: await renderCreditNotePdf(await school(tx, actor.tenantId), full, invoice),
    fileName: `${safeName(note.creditNoteNumber)}.pdf`,
  };
}

export async function receiptPdf(tx: Tx, actor: Actor, paymentId: string): Promise<PdfFile> {
  const payment = await payments.get(tx, actor, paymentId);
  const date = payment.receivedAt.slice(0, 10);
  return {
    bytes: await renderReceiptPdf({
      school: await school(tx, actor.tenantId),
      receiptNumber: payment.receiptNumber,
      date,
      payerName: payment.payerName,
      learnerName: payment.learner.fullName,
      learnerCode: payment.learner.code,
      method: payment.method,
      reference: payment.reference,
      amountPaise: payment.amountPaise,
      refundedPaise: payment.refundedPaise,
      invoices: payment.allocations.map((a) => ({
        invoiceNumber: a.invoiceNumber,
        amountPaise: a.amountPaise,
      })),
    }),
    fileName: `${safeName(payment.receiptNumber)}.pdf`,
  };
}
