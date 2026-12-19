import { z } from 'zod';
import { ENUMS } from '../enums';
import { dateSchema, paiseSchema } from './common';

const nonEmpty = (v: Record<string, unknown>) => Object.keys(v).length > 0;
export const ENROLLMENT_STATUSES = ENUMS.enrollment_status;
type EnrollmentStatus = (typeof ENUMS.enrollment_status)[number];

/** Allowed moves. A draft becomes active only through activation (agreement + readiness checks). */
export const ENROLLMENT_TRANSITIONS: Record<EnrollmentStatus, readonly EnrollmentStatus[]> = {
  draft: ['active', 'cancelled'],
  active: ['on_hold', 'completed', 'cancelled'],
  on_hold: ['active', 'cancelled'],
  completed: [],
  cancelled: [],
};

/** Plans that can be derived from the net price without further input. */
export const AUTO_PAYMENT_PLANS = ['full_upfront', 'split_50_50'] as const;

// ── installments ────────────────────────────────────────────────────────────
export const installmentInputSchema = z
  .object({
    label: z.string().trim().min(1).max(60),
    amountPaise: paiseSchema.refine((n) => n > 0, 'An installment must be more than zero.'),
    trigger: z.enum(ENUMS.installment_trigger),
    /** required for a fixed date; for "before the test" the date is set when the test is booked */
    dueDate: dateSchema.nullable().default(null),
  })
  .refine((i) => i.trigger !== 'fixed_date' || i.dueDate, {
    message: 'A fixed-date installment needs a date.',
    path: ['dueDate'],
  });
export type InstallmentInput = z.infer<typeof installmentInputSchema>;

export const installmentSchema = z.object({
  sequenceNo: z.number().int(),
  label: z.string(),
  trigger: z.enum(ENUMS.installment_trigger),
  dueDate: z.string().nullable(),
  amountPaise: z.number().int(),
  status: z.enum(ENUMS.installment_status),
});
export type Installment = z.infer<typeof installmentSchema>;

// ── create / update (draft) ─────────────────────────────────────────────────
const enrollmentBase = {
  paymentPlan: z.enum(ENUMS.payment_plan),
  /** only for paymentPlan = custom: must add up to the net price exactly */
  installments: z.array(installmentInputSchema).min(1).max(12),
  discountPaise: paiseSchema,
  discountReason: z.string().trim().min(3).max(200).nullable(),
  startsOn: dateSchema.nullable(),
  primaryInstructorId: z.uuid().nullable(),
  primaryVehicleId: z.uuid().nullable(),
  pickupAddressId: z.uuid().nullable(),
};

function enrollmentRules<T extends z.ZodType<Record<string, unknown>>>(schema: T): T {
  return schema.superRefine((e, ctx) => {
    const v = e as {
      paymentPlan?: string;
      installments?: unknown[];
      discountPaise?: number;
      discountReason?: string | null;
    };
    if (v.discountPaise && v.discountPaise > 0 && !v.discountReason) {
      ctx.addIssue({
        code: 'custom',
        path: ['discountReason'],
        message: 'Say why the discount is given.',
      });
    }
    if (v.paymentPlan === 'custom' && !v.installments) {
      ctx.addIssue({
        code: 'custom',
        path: ['installments'],
        message: 'A custom plan needs its installments.',
      });
    }
    if (v.paymentPlan && v.paymentPlan !== 'custom' && v.installments) {
      ctx.addIssue({
        code: 'custom',
        path: ['installments'],
        message: 'Installments are only for the custom plan.',
      });
    }
  }) as unknown as T;
}

export const createEnrollmentSchema = enrollmentRules(
  z.object({
    learnerId: z.uuid(),
    courseId: z.uuid(),
    paymentPlan: enrollmentBase.paymentPlan.default('split_50_50'),
    installments: enrollmentBase.installments.optional(),
    discountPaise: enrollmentBase.discountPaise.default(0),
    discountReason: enrollmentBase.discountReason.default(null),
    startsOn: enrollmentBase.startsOn.default(null),
    primaryInstructorId: enrollmentBase.primaryInstructorId.default(null),
    primaryVehicleId: enrollmentBase.primaryVehicleId.default(null),
    pickupAddressId: enrollmentBase.pickupAddressId.default(null),
  }),
);
export type CreateEnrollmentInput = z.infer<typeof createEnrollmentSchema>;

/** Only what was sent changes. The course cannot change: cancel the draft and start another. */
export const updateEnrollmentSchema = enrollmentRules(
  z
    .object({ ...enrollmentBase, installments: enrollmentBase.installments.optional() })
    .partial()
    .refine(nonEmpty, 'Nothing to update.'),
);
export type UpdateEnrollmentInput = z.infer<typeof updateEnrollmentSchema>;

export const enrollmentListQuerySchema = z.object({
  learnerId: z.uuid().optional(),
  status: z.enum(ENROLLMENT_STATUSES).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const reasonSchema = z.object({ reason: z.string().trim().min(3).max(300) });
export const activateEnrollmentSchema = z.object({
  /** owner/manager only: activate without a signed agreement (for example it was signed on paper). Recorded in the audit trail. */
  skipAgreement: z.boolean().default(false),
  skipReason: z.string().trim().min(3).max(300).optional(),
});
export type ActivateEnrollmentInput = z.infer<typeof activateEnrollmentSchema>;

// ── responses ───────────────────────────────────────────────────────────────
export const agreementSummarySchema = z.object({
  status: z.enum(ENUMS.agreement_status),
  templateVersion: z.string(),
  signerName: z.string().nullable(),
  signerRelation: z.enum(ENUMS.signer_relation).nullable(),
  signedAt: z.iso.datetime({ offset: true }).nullable(),
  otpVerified: z.boolean(),
});

export const entitlementSchema = z.object({
  type: z.enum(ENUMS.course_component_type),
  quantityTotal: z.number().int().nullable(),
  durationMinutes: z.number().int().nullable(),
});

export const enrollmentSummarySchema = z.object({
  id: z.uuid(),
  code: z.string(),
  status: z.enum(ENROLLMENT_STATUSES),
  learner: z.object({ id: z.uuid(), code: z.string(), fullName: z.string() }),
  course: z.object({
    id: z.uuid(),
    code: z.string(),
    name: z.string(),
    pricingModel: z.enum(ENUMS.course_pricing_model),
  }),
  netPricePaise: z.number().int(),
  enrolledAt: z.iso.datetime({ offset: true }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});
export const enrollmentListSchema = z.object({
  data: z.array(enrollmentSummarySchema),
  nextCursor: z.string().nullable(),
});

export const enrollmentSchema = enrollmentSummarySchema.extend({
  listPricePaise: z.number().int(),
  discountPaise: z.number().int(),
  discountReason: z.string().nullable(),
  /** the price per lesson for pay-as-you-go courses, or the price of a lesson after the package is used up */
  extraLessonPricePaise: z.number().int().nullable(),
  paymentPlan: z.enum(ENUMS.payment_plan),
  startsOn: z.string().nullable(),
  validUntil: z.string().nullable(),
  completedAt: z.iso.datetime({ offset: true }).nullable(),
  cancelledAt: z.iso.datetime({ offset: true }).nullable(),
  cancellationReason: z.string().nullable(),
  primaryInstructorId: z.uuid().nullable(),
  primaryVehicleId: z.uuid().nullable(),
  pickupAddressId: z.uuid().nullable(),
  /** send back as If-Match when editing, to avoid overwriting a colleague's change */
  version: z.number().int(),
  entitlements: z.array(entitlementSchema),
  installments: z.array(installmentSchema),
  agreement: agreementSummarySchema.nullable(),
});
export type Enrollment = z.infer<typeof enrollmentSchema>;

export const readinessSchema = z.object({
  ready: z.boolean(),
  checks: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      ok: z.boolean(),
      blocking: z.boolean(),
      hint: z.string(),
    }),
  ),
});
export type Readiness = z.infer<typeof readinessSchema>;

export const usageItemSchema = z.object({
  component: z.enum(ENUMS.course_component_type),
  total: z.number().int().nullable(),
  consumed: z.number().int(),
  booked: z.number().int(),
  remaining: z.number().int().nullable(),
});
export const enrollmentUsageSchema = z.object({ items: z.array(usageItemSchema) });

// ── the agreement (signed on a phone, a tablet, or in the learner's own app) ──
export const SIGNATURE_MAX_BYTES = 200 * 1024;
export const signatureImageSchema = z
  .string()
  .regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, 'Send the signature as a PNG data URL.')
  .max(Math.ceil((SIGNATURE_MAX_BYTES * 4) / 3) + 40, 'The signature image is too large.');

export const createAgreementSchema = z.object({
  signer: z.discriminatedUnion('relation', [
    z.object({ relation: z.literal('self') }),
    z.object({ relation: z.literal('guardian'), guardianId: z.uuid() }),
  ]),
  /** text the signing link to the signer's phone */
  sendSms: z.boolean().default(true),
});
export type CreateAgreementInput = z.infer<typeof createAgreementSchema>;

export const agreementSectionSchema = z.object({ heading: z.string(), body: z.string() });
export const agreementViewSchema = z.object({
  status: z.enum(ENUMS.agreement_status),
  templateVersion: z.string(),
  /** fingerprint of the exact text shown: send it back when signing, so the signer signs what they saw */
  contentHash: z.string(),
  title: z.string(),
  school: z.object({ name: z.string(), brandColour: z.string().nullable() }),
  learnerName: z.string(),
  /** who is expected to sign, with the number the code goes to partly hidden */
  signer: z.object({
    relation: z.enum(ENUMS.signer_relation),
    name: z.string(),
    phoneHint: z.string(),
  }),
  /** empty once signed: the signed PDF is the record */
  sections: z.array(agreementSectionSchema),
  signedAt: z.iso.datetime({ offset: true }).nullable(),
  expiresAt: z.iso.datetime({ offset: true }).nullable(),
});
export type AgreementView = z.infer<typeof agreementViewSchema>;

export const createAgreementResponseSchema = z.object({
  agreement: agreementViewSchema,
  signUrl: z.string(),
  expiresAt: z.iso.datetime({ offset: true }),
  smsSent: z.boolean(),
});

const signBase = {
  signerName: z.string().trim().min(2).max(120),
  signatureImage: signatureImageSchema,
  accepted: z.literal(true, { error: 'The terms must be accepted.' }),
  contentHash: z.string().regex(/^[0-9a-f]{64}$/, 'Send back the contentHash you were shown.'),
};
/** From the link: proves the signer holds the phone with a one-time code. */
export const signViaLinkSchema = z.object({
  ...signBase,
  code: z.string().regex(/^\d{6}$/, 'The code has 6 digits'),
});
/** In the learner's or guardian's own signed-in app. */
export const signInAppSchema = z.object(signBase);
/** On a staff device at the desk, with the person present. */
export const signInPersonSchema = z.object(signBase);
export const agreementOtpRequestResponseSchema = z.object({
  message: z.string(),
  phoneHint: z.string(),
});
