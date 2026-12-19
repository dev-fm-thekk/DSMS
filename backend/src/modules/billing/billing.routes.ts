import { Router } from 'express';
import { z } from 'zod';
import {
  createCreditNoteSchema,
  createInvoiceSchema,
  duesQuerySchema,
  invoiceListQuerySchema,
  paymentListQuerySchema,
  recordPaymentSchema,
  updateInvoiceSchema,
  voidInvoiceSchema,
} from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { limit } from '@/core/middleware/rate-limit';
import { validate } from '@/core/middleware/validate';
import * as controller from './billing.controller';

/** Mounted at /api/v1/t/:tenantSlug: invoices, payments, credit notes, dues. */
export const billingRouter: Router = Router();

const idParam = z.object({ id: z.uuid() });
const read = requirePermission('invoice:read');
const write = requirePermission('invoice:write');

// invoices
billingRouter.get(
  '/invoices',
  read,
  validate({ query: invoiceListQuerySchema }),
  controller.listInvoices,
);
billingRouter.post(
  '/invoices',
  write,
  validate({ body: createInvoiceSchema }),
  controller.createInvoice,
);
billingRouter.get('/invoices/:id', read, validate({ params: idParam }), controller.getInvoice);
billingRouter.patch(
  '/invoices/:id',
  write,
  validate({ params: idParam, body: updateInvoiceSchema }),
  controller.updateInvoice,
);
billingRouter.delete(
  '/invoices/:id',
  write,
  validate({ params: idParam }),
  controller.deleteInvoice,
);
billingRouter.post(
  '/invoices/:id/issue',
  write,
  validate({ params: idParam }),
  controller.issueInvoice,
);
billingRouter.post(
  '/invoices/:id/void',
  write,
  validate({ params: idParam, body: voidInvoiceSchema }),
  controller.voidInvoice,
);
billingRouter.post(
  '/invoices/:id/credit-notes',
  write,
  validate({ params: idParam, body: createCreditNoteSchema }),
  controller.createCreditNote,
);
billingRouter.get('/invoices/:id/pdf', read, validate({ params: idParam }), controller.invoicePdf);
billingRouter.get(
  '/credit-notes/:id/pdf',
  read,
  validate({ params: idParam }),
  controller.creditNotePdf,
);

// payments
billingRouter.get(
  '/payments',
  read,
  validate({ query: paymentListQuerySchema }),
  controller.listPayments,
);
billingRouter.post(
  '/payments',
  requirePermission('payment:record'),
  limit({ windowMs: 15 * 60_000, max: 300 }),
  validate({ body: recordPaymentSchema }),
  controller.recordPayment,
);
billingRouter.get('/payments/:id', read, validate({ params: idParam }), controller.getPayment);
billingRouter.get(
  '/payments/:id/receipt',
  read,
  validate({ params: idParam }),
  controller.receiptPdf,
);

// who owes what
billingRouter.get(
  '/billing/dues',
  write,
  validate({ query: duesQuerySchema }),
  controller.duesReport,
);
billingRouter.get(
  '/billing/learners/:learnerId/summary',
  read,
  validate({ params: z.object({ learnerId: z.uuid() }) }),
  controller.learnerSummary,
);
