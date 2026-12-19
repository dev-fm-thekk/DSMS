import { z } from 'zod';
import {
  createCreditNoteSchema,
  createInvoiceSchema,
  creditNoteSchema,
  duesQuerySchema,
  duesSchema,
  invoiceListQuerySchema,
  invoiceListSchema,
  invoiceSchema,
  learnerBillingSummarySchema,
  paymentListQuerySchema,
  paymentListSchema,
  paymentSchema,
  recordPaymentSchema,
  updateInvoiceSchema,
  voidInvoiceSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

export function registerBillingOpenApi(): void {
  const tenantSlug = z.string();
  const base = { tags: ['Billing'], security: [{ bearerAuth: [] }] };
  const slug = z.object({ tenantSlug });
  const params = z.object({ tenantSlug, id: z.uuid() });
  const json = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });
  const path = (suffix: string) => `/api/v1/t/{tenantSlug}${suffix}`;
  const pdf = (description: string) => ({
    200: {
      description,
      content: { 'application/pdf': { schema: z.string().meta({ format: 'binary' }) } },
    },
    404: errors[404],
  });

  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/invoices'),
    summary: 'Invoices, newest first. Learners see their own, parents their children’s',
    request: { params: slug, query: invoiceListQuerySchema },
    responses: { 200: ok('A page of invoices', invoiceListSchema), 403: errors[403] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/invoices'),
    summary:
      'Create an invoice (a draft, or issued straight away with issue: true). GST, rounding and government-fee lines are worked out here',
    request: { params: slug, ...json(createInvoiceSchema) },
    responses: { 201: ok('Created', invoiceSchema), 404: errors[404], 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/invoices/{id}'),
    summary: 'One invoice with its lines, payments and credit notes',
    request: { params },
    responses: { 200: ok('Invoice', invoiceSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'patch',
    path: path('/invoices/{id}'),
    summary:
      'Edit a draft (lines are replaced as a set). An issued invoice cannot change: issue a credit note. Send If-Match: <version>',
    request: { params, ...json(updateInvoiceSchema) },
    responses: { 200: ok('Updated', invoiceSchema), 409: errors[409], 412: errors[412] },
  });
  registry.registerPath({
    ...base,
    method: 'delete',
    path: path('/invoices/{id}'),
    summary: 'Delete a draft',
    request: { params },
    responses: { 204: { description: 'Deleted' }, 409: errors[409] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/invoices/{id}/issue'),
    summary: 'Issue a draft: assigns the next invoice number and makes it permanent',
    request: { params },
    responses: { 200: ok('Issued', invoiceSchema), 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/invoices/{id}/void'),
    summary: 'Void an invoice nobody has paid (owner, manager)',
    request: { params, ...json(voidInvoiceSchema) },
    responses: { 200: ok('Voided', invoiceSchema), 403: errors[403], 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/invoices/{id}/credit-notes'),
    summary:
      'Take an amount off an issued invoice (owner, manager). If it was already paid the excess is refunded from the latest payments',
    request: { params, ...json(createCreditNoteSchema) },
    responses: { 201: ok('Credit note', creditNoteSchema), 403: errors[403], 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/invoices/{id}/pdf'),
    summary: 'The invoice as a PDF (made fresh, so payments shown are current)',
    request: { params },
    responses: pdf('PDF'),
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/credit-notes/{id}/pdf'),
    summary: 'A credit note as a PDF',
    request: { params },
    responses: pdf('PDF'),
  });

  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/payments'),
    summary: 'Payments received, newest first',
    request: { params: slug, query: paymentListQuerySchema },
    responses: { 200: ok('A page of payments', paymentListSchema) },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/payments'),
    summary:
      'Record money received at the desk. Pays the named invoices, or the learner’s oldest unpaid first. More than is owed is refused (OVERPAYMENT). Send an Idempotency-Key header to make a retry safe',
    request: {
      params: slug,
      headers: z.object({ 'Idempotency-Key': z.string().min(8).max(80).optional() }),
      ...json(recordPaymentSchema),
    },
    responses: {
      201: ok('Recorded', paymentSchema),
      200: ok('The same request was already recorded', paymentSchema),
      409: errors[409],
      422: errors[422],
    },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/payments/{id}'),
    summary: 'One payment and what it paid',
    request: { params },
    responses: { 200: ok('Payment', paymentSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/payments/{id}/receipt'),
    summary: 'The receipt as a PDF',
    request: { params },
    responses: pdf('PDF'),
  });

  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/billing/dues'),
    summary: 'Who owes money: amount due now, amount not yet due, days late, ageing bucket',
    request: { params: slug, query: duesQuerySchema },
    responses: { 200: ok('Dues', duesSchema), 403: errors[403] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/billing/learners/{learnerId}/summary'),
    summary: 'One learner’s billed, paid, credited and owed amounts',
    request: { params: z.object({ tenantSlug, learnerId: z.uuid() }) },
    responses: { 200: ok('Summary', learnerBillingSummarySchema), 404: errors[404] },
  });
}
