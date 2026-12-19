import type { Request, Response } from 'express';
import type {
  CreateCreditNoteInput,
  CreateInvoiceInput,
  RecordPaymentInput,
  UpdateInvoiceInput,
} from '@dsms/shared';
import { AppError } from '@/core/errors/app-error';
import { ifMatchVersion, tenantTx } from '@/core/http/tenant-tx';
import * as documents from './billing-documents.service';
import * as dues from './dues.service';
import * as invoices from './invoices.service';
import * as payments from './payments.service';

const idOf = (req: Request) => (req.valid.params as { id: string }).id;

function sendPdf(res: Response, file: documents.PdfFile): void {
  res
    .status(200)
    .set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${file.fileName}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    .send(file.bytes);
}

// ── invoices ────────────────────────────────────────────────────────────────
export async function listInvoices(req: Request, res: Response): Promise<void> {
  const q = req.valid.query as Parameters<typeof invoices.list>[2];
  res.json(await tenantTx(req, (tx, actor) => invoices.list(tx, actor, q)));
}

export async function createInvoice(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as CreateInvoiceInput;
  const created = await tenantTx(req, (tx, actor) => invoices.create(tx, actor, input));
  res.status(201).location(`${req.baseUrl}/invoices/${created.id}`).json(created);
}

export async function getInvoice(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => invoices.get(tx, actor, idOf(req))));
}

export async function updateInvoice(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as UpdateInvoiceInput;
  const version = ifMatchVersion(req);
  res.json(
    await tenantTx(req, (tx, actor) => invoices.update(tx, actor, idOf(req), input, version)),
  );
}

export async function deleteInvoice(req: Request, res: Response): Promise<void> {
  await tenantTx(req, (tx, actor) => invoices.removeDraft(tx, actor, idOf(req)));
  res.status(204).end();
}

export async function issueInvoice(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => invoices.issue(tx, actor, idOf(req))));
}

export async function voidInvoice(req: Request, res: Response): Promise<void> {
  const { reason } = req.valid.body as { reason: string };
  res.json(await tenantTx(req, (tx, actor) => invoices.voidInvoice(tx, actor, idOf(req), reason)));
}

export async function createCreditNote(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as CreateCreditNoteInput;
  const note = await tenantTx(req, (tx, actor) =>
    invoices.createCreditNote(tx, actor, idOf(req), input),
  );
  res.status(201).json(note);
}

export async function invoicePdf(req: Request, res: Response): Promise<void> {
  sendPdf(res, await tenantTx(req, (tx, actor) => documents.invoicePdf(tx, actor, idOf(req))));
}

export async function creditNotePdf(req: Request, res: Response): Promise<void> {
  sendPdf(res, await tenantTx(req, (tx, actor) => documents.creditNotePdf(tx, actor, idOf(req))));
}

// ── payments ────────────────────────────────────────────────────────────────
export async function listPayments(req: Request, res: Response): Promise<void> {
  const q = req.valid.query as Parameters<typeof payments.list>[2];
  res.json(await tenantTx(req, (tx, actor) => payments.list(tx, actor, q)));
}

export async function recordPayment(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as RecordPaymentInput;
  const key = req.header('idempotency-key')?.trim();
  if (key !== undefined && (key.length < 8 || key.length > 80)) {
    throw new AppError('VALIDATION_ERROR', {
      message: 'The Idempotency-Key header must be 8 to 80 characters.',
    });
  }
  const { payment, replayed } = await tenantTx(req, (tx, actor) =>
    payments.record(tx, actor, input, key),
  );
  if (replayed) res.set('Idempotent-Replayed', 'true');
  res
    .status(replayed ? 200 : 201)
    .location(`${req.baseUrl}/payments/${payment.id}`)
    .json(payment);
}

export async function getPayment(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => payments.get(tx, actor, idOf(req))));
}

export async function receiptPdf(req: Request, res: Response): Promise<void> {
  sendPdf(res, await tenantTx(req, (tx, actor) => documents.receiptPdf(tx, actor, idOf(req))));
}

// ── dues and balances ───────────────────────────────────────────────────────
export async function duesReport(req: Request, res: Response): Promise<void> {
  const q = req.valid.query as Parameters<typeof dues.dues>[2];
  res.json(await tenantTx(req, (tx, actor) => dues.dues(tx, actor, q)));
}

export async function learnerSummary(req: Request, res: Response): Promise<void> {
  const { learnerId } = req.valid.params as { learnerId: string };
  res.json(await tenantTx(req, (tx, actor) => dues.learnerSummary(tx, actor, learnerId)));
}
