import { z } from 'zod';
import { ENUMS } from '../enums';
import { GST_STATES } from '../india';
import { dateSchema, isoDateTimeSchema, paiseSchema, phoneInputSchema } from './common';

/** GST slabs an invoice line may use (the database enforces the same list). */
export const GST_SLABS_BPS = [0, 500, 1200, 1800, 2800] as const;
const gstRateSchema = z
  .number()
  .int()
  .refine((v) => (GST_SLABS_BPS as readonly number[]).includes(v), 'Not a GST slab');

type LineType = (typeof ENUMS.invoice_line_type)[number];
type TaxTreatment = (typeof ENUMS.tax_treatment)[number];

/**
 * Government fees (RTO, test fees) are collected on the learner's behalf and passed on: no GST, shown apart from the
 * school's own fee. Everything else is taxable unless the line says otherwise.
 */
export const defaultTaxTreatment = (type: LineType): TaxTreatment =>
  type === 'government_fee' ? 'pure_agent' : 'taxable';

// ── invoices ────────────────────────────────────────────────────────────────
export const invoiceLineInputSchema = z
  .object({
    lineType: z.enum(ENUMS.invoice_line_type),
    description: z.string().trim().min(2).max(200),
    quantity: z.number().positive().max(1000).default(1),
    /** price of one unit. Includes GST when the school's prices include GST (a setting) */
    unitPricePaise: paiseSchema,
    discountPaise: paiseSchema.default(0),
    taxTreatment: z.enum(ENUMS.tax_treatment).optional(),
    /** defaults to the school's GST rate */
    gstRateBps: gstRateSchema.optional(),
    enrollmentId: z.uuid().nullable().default(null),
    /** the lesson this line bills (a lesson can be billed once) */
    lessonId: z.uuid().nullable().default(null),
  })
  .superRefine((l, ctx) => {
    const treatment = l.taxTreatment ?? defaultTaxTreatment(l.lineType);
    if (l.lineType === 'government_fee' && treatment !== 'pure_agent') {
      ctx.addIssue({
        code: 'custom',
        path: ['taxTreatment'],
        message: 'Government fees are collected as a pure agent: no GST.',
      });
    }
    if (treatment !== 'taxable' && l.gstRateBps) {
      ctx.addIssue({
        code: 'custom',
        path: ['gstRateBps'],
        message: 'Only taxable lines carry a GST rate.',
      });
    }
  });
export type InvoiceLineInput = z.infer<typeof invoiceLineInputSchema>;

const billToSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: phoneInputSchema.nullable().default(null),
  address: z.string().trim().max(300).nullable().default(null),
  /** a business buying the service can give its GSTIN */
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'That is not a valid GSTIN.')
    .nullable()
    .default(null),
});

const placeOfSupply = z
  .string()
  .refine(
    (c) => c in GST_STATES,
    'Use the 2-digit GST state code, for example 27 for Maharashtra.',
  );

export const createInvoiceSchema = z.object({
  learnerId: z.uuid(),
  enrollmentId: z.uuid().nullable().default(null),
  lines: z.array(invoiceLineInputSchema).min(1).max(30),
  /** defaults to the issue date */
  dueDate: dateSchema.nullable().default(null),
  /** defaults to the learner's details */
  billTo: billToSchema.optional(),
  /** 2-digit GST state code; defaults to the school's own state (CGST + SGST). Another state means IGST */
  placeOfSupplyState: placeOfSupply.optional(),
  notes: z.string().trim().max(500).nullable().default(null),
  /** issue straight away instead of saving a draft */
  issue: z.boolean().default(false),
});
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;

/** Drafts only. Only what is sent changes; `lines` replaces all the lines. */
export const updateInvoiceSchema = z
  .object({
    lines: z.array(invoiceLineInputSchema).min(1).max(30),
    dueDate: dateSchema.nullable(),
    billTo: billToSchema,
    placeOfSupplyState: placeOfSupply,
    notes: z.string().trim().max(500).nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update.');
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;

export const invoiceListQuerySchema = z.object({
  learnerId: z.uuid().optional(),
  enrollmentId: z.uuid().optional(),
  status: z.enum(ENUMS.invoice_status).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const voidInvoiceSchema = z.object({ reason: z.string().trim().min(3).max(300) });

export const invoiceLineSchema = z.object({
  id: z.uuid(),
  lineType: z.enum(ENUMS.invoice_line_type),
  description: z.string(),
  sacCode: z.string().nullable(),
  quantity: z.number(),
  unitPricePaise: z.number().int(),
  discountPaise: z.number().int(),
  taxTreatment: z.enum(ENUMS.tax_treatment),
  gstRateBps: z.number().int(),
  taxableValuePaise: z.number().int(),
  cgstPaise: z.number().int(),
  sgstPaise: z.number().int(),
  igstPaise: z.number().int(),
  lineTotalPaise: z.number().int(),
});

export const invoiceSummarySchema = z.object({
  id: z.uuid(),
  invoiceNumber: z.string().nullable(),
  status: z.enum(ENUMS.invoice_status),
  learner: z.object({ id: z.uuid(), code: z.string(), fullName: z.string() }),
  enrollmentId: z.uuid().nullable(),
  issueDate: z.string().nullable(),
  dueDate: z.string().nullable(),
  totalPaise: z.number().int(),
  paidPaise: z.number().int(),
  creditedPaise: z.number().int(),
  balancePaise: z.number().int(),
  createdAt: isoDateTimeSchema,
});
export const invoiceListSchema = z.object({
  data: z.array(invoiceSummarySchema),
  nextCursor: z.string().nullable(),
});

export const allocationViewSchema = z.object({
  paymentId: z.uuid(),
  receiptNumber: z.string(),
  method: z.enum(ENUMS.payment_method),
  amountPaise: z.number().int(),
  receivedAt: isoDateTimeSchema,
});

export const creditNoteSchema = z.object({
  id: z.uuid(),
  creditNoteNumber: z.string(),
  invoiceId: z.uuid(),
  reason: z.string(),
  taxableValuePaise: z.number().int(),
  cgstPaise: z.number().int(),
  sgstPaise: z.number().int(),
  igstPaise: z.number().int(),
  nonTaxablePaise: z.number().int(),
  totalPaise: z.number().int(),
  refundedPaise: z.number().int(),
  issuedAt: isoDateTimeSchema,
});
export type CreditNote = z.infer<typeof creditNoteSchema>;

export const invoiceSchema = invoiceSummarySchema.extend({
  financialYear: z.string().nullable(),
  billTo: z.object({
    name: z.string(),
    phone: z.string().nullable(),
    address: z.string().nullable(),
    gstin: z.string().nullable(),
  }),
  placeOfSupplyState: z.string(),
  placeOfSupplyName: z.string(),
  lines: z.array(invoiceLineSchema),
  taxableValuePaise: z.number().int(),
  cgstPaise: z.number().int(),
  sgstPaise: z.number().int(),
  igstPaise: z.number().int(),
  /** government fees and other lines with no GST */
  nonTaxablePaise: z.number().int(),
  roundOffPaise: z.number().int(),
  notes: z.string().nullable(),
  issuedAt: isoDateTimeSchema.nullable(),
  voidedAt: isoDateTimeSchema.nullable(),
  voidReason: z.string().nullable(),
  payments: z.array(allocationViewSchema),
  creditNotes: z.array(creditNoteSchema),
  /** send back as If-Match when editing a draft */
  version: z.number().int(),
});
export type Invoice = z.infer<typeof invoiceSchema>;

// ── credit notes ────────────────────────────────────────────────────────────
export const createCreditNoteSchema = z.object({
  reason: z.string().trim().min(3).max(300),
  /** what to take off the invoice, including GST */
  amountPaise: paiseSchema.refine((n) => n > 0, 'The amount must be more than zero.'),
  /** how the money goes back when the invoice was already paid (defaults to how each payment was made) */
  refundMethod: z.enum(ENUMS.payment_method).optional(),
  refundReference: z.string().trim().max(80).nullable().default(null),
});
export type CreateCreditNoteInput = z.infer<typeof createCreditNoteSchema>;

// ── payments ────────────────────────────────────────────────────────────────
export const recordPaymentSchema = z
  .object({
    learnerId: z.uuid(),
    amountPaise: paiseSchema.refine((n) => n > 0, 'The amount must be more than zero.'),
    method: z.enum(ENUMS.payment_method),
    /** UPI transaction id, cheque number, bank reference, card slip number */
    reference: z.string().trim().min(2).max(80).nullable().default(null),
    /** when the money arrived (defaults to now) */
    receivedAt: isoDateTimeSchema.optional(),
    /** defaults to the learner's name */
    payerName: z.string().trim().min(2).max(120).optional(),
    payerGuardianId: z.uuid().nullable().default(null),
    /** which invoices this pays. Leave out to pay the oldest first. Must add up to `amountPaise` */
    allocations: z
      .array(z.object({ invoiceId: z.uuid(), amountPaise: paiseSchema.refine((n) => n > 0) }))
      .min(1)
      .max(20)
      .optional(),
    notes: z.string().trim().max(300).nullable().default(null),
  })
  .superRefine((p, ctx) => {
    if (p.method === 'upi' && !p.reference) {
      ctx.addIssue({
        code: 'custom',
        path: ['reference'],
        message: 'A UPI payment needs its transaction id.',
      });
    }
    if (p.method === 'cheque' && !p.reference) {
      ctx.addIssue({ code: 'custom', path: ['reference'], message: 'A cheque needs its number.' });
    }
    if (p.allocations) {
      const seen = new Set<string>();
      for (const a of p.allocations) {
        if (seen.has(a.invoiceId))
          ctx.addIssue({
            code: 'custom',
            path: ['allocations'],
            message: 'Each invoice can appear once.',
          });
        seen.add(a.invoiceId);
      }
      if (p.allocations.reduce((s, a) => s + a.amountPaise, 0) !== p.amountPaise) {
        ctx.addIssue({
          code: 'custom',
          path: ['allocations'],
          message: 'The allocations must add up to the payment.',
        });
      }
    }
  });
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

export const paymentListQuerySchema = z.object({
  learnerId: z.uuid().optional(),
  method: z.enum(ENUMS.payment_method).optional(),
  /** school-local dates, inclusive */
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const paymentSchema = z.object({
  id: z.uuid(),
  receiptNumber: z.string(),
  learner: z.object({ id: z.uuid(), code: z.string(), fullName: z.string() }),
  payerName: z.string(),
  method: z.enum(ENUMS.payment_method),
  status: z.enum(ENUMS.payment_status),
  amountPaise: z.number().int(),
  refundedPaise: z.number().int(),
  receivedAt: isoDateTimeSchema,
  reference: z.string().nullable(),
  notes: z.string().nullable(),
  allocations: z.array(
    z.object({ invoiceId: z.uuid(), invoiceNumber: z.string(), amountPaise: z.number().int() }),
  ),
});
export type Payment = z.infer<typeof paymentSchema>;
export const paymentListSchema = z.object({
  data: z.array(paymentSchema),
  nextCursor: z.string().nullable(),
});

// ── dues ────────────────────────────────────────────────────────────────────
export const DUES_BUCKETS = ['not_due', '0_30', '31_60', '60_plus'] as const;

export const duesQuerySchema = z.object({
  bucket: z.enum(DUES_BUCKETS).optional(),
  learnerId: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const dueItemSchema = z.object({
  invoiceId: z.uuid(),
  invoiceNumber: z.string(),
  learner: z.object({ id: z.uuid(), code: z.string(), fullName: z.string(), phone: z.string() }),
  totalPaise: z.number().int(),
  balancePaise: z.number().int(),
  /** the part of the balance that has fallen due (instalments whose time has come) */
  dueNowPaise: z.number().int(),
  /** the rest of the balance, for instalments not yet due */
  notYetDuePaise: z.number().int(),
  dueDate: z.string().nullable(),
  daysOverdue: z.number().int(),
  bucket: z.enum(DUES_BUCKETS),
});
export const duesSchema = z.object({
  items: z.array(dueItemSchema),
  totals: z.object({
    balancePaise: z.number().int(),
    dueNowPaise: z.number().int(),
    byBucket: z.record(z.enum(DUES_BUCKETS), z.number().int()),
  }),
});
export type Dues = z.infer<typeof duesSchema>;

export const learnerBillingSummarySchema = z.object({
  learnerId: z.uuid(),
  invoicedPaise: z.number().int(),
  paidPaise: z.number().int(),
  creditedPaise: z.number().int(),
  balancePaise: z.number().int(),
  dueNowPaise: z.number().int(),
  openInvoices: z.array(invoiceSummarySchema),
});
