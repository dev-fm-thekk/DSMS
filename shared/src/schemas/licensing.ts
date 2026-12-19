import { z } from 'zod';
import { ENUMS } from '../enums';
import { dateSchema, isoDateTimeSchema, paiseSchema } from './common';

export const LICENCE_STAGES = ENUMS.licence_stage;
type Stage = (typeof ENUMS.licence_stage)[number];

/**
 * Where a learner can go next. Most moves happen by doing something (booking a test, recording a result, recording a
 * licence); only the plain paperwork steps below can be set by hand.
 */
export const STAGE_TRANSITIONS: Record<Stage, readonly Stage[]> = {
  documents_pending: ['documents_verified', 'withdrawn'],
  documents_verified: ['ll_applied', 'withdrawn'],
  ll_applied: ['ll_test_scheduled', 'withdrawn'],
  ll_test_scheduled: ['ll_test_failed', 'll_issued', 'll_applied', 'withdrawn'],
  ll_test_failed: ['ll_test_scheduled', 'withdrawn'],
  ll_issued: ['dl_test_booked', 'll_expired', 'withdrawn'],
  dl_test_booked: ['dl_test_failed', 'dl_test_passed', 'll_issued', 'll_expired', 'withdrawn'],
  dl_test_failed: ['dl_test_booked', 'll_expired', 'withdrawn'],
  dl_test_passed: ['dl_issued', 'withdrawn'],
  dl_issued: [],
  ll_expired: ['ll_applied', 'withdrawn'],
  withdrawn: [],
};
/** Stages with nothing left to do. */
export const CLOSED_STAGES: readonly Stage[] = ['dl_issued', 'withdrawn'];
/** The stages staff may set directly. */
export const MANUAL_STAGES = ['documents_verified', 'll_applied', 'withdrawn'] as const;

const note = z.string().trim().max(500).nullable().default(null);

export const createJourneySchema = z.object({
  learnerId: z.uuid(),
  enrollmentId: z.uuid().nullable().default(null),
  licenceClass: z.enum(ENUMS.licence_class),
  assignedStaffId: z.uuid().nullable().default(null),
  notes: note,
});
export type CreateJourneyInput = z.infer<typeof createJourneySchema>;

export const journeyListQuerySchema = z.object({
  learnerId: z.uuid().optional(),
  stage: z.enum(LICENCE_STAGES).optional(),
  /** hide finished journeys (issued or withdrawn) */
  open: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const moveStageSchema = z.object({
  stage: z.enum(MANUAL_STAGES),
  note,
  /** the RTO application number, when applying */
  applicationNumber: z.string().trim().min(3).max(40).nullable().default(null),
});

const licenceDetails = z
  .object({
    licenceNumber: z.string().trim().min(4).max(30),
    issuedOn: dateSchema,
    /** defaults to the school's learner-licence validity (6 months) */
    expiresOn: dateSchema.nullable().default(null),
    issuingRto: z.string().trim().max(100).nullable().default(null),
    fileId: z.uuid().nullable().default(null),
  })
  .refine((v) => !v.expiresOn || v.expiresOn > v.issuedOn, {
    message: 'It must expire after it was issued.',
    path: ['expiresOn'],
  });

export const recordLearnerLicenceSchema = licenceDetails.safeExtend({
  /** 'external': the learner already held it, the school did not obtain it */
  source: z.enum(ENUMS.licence_source).default('obtained_via_school'),
});
export const recordDrivingLicenceSchema = licenceDetails.refine((v) => !!v.expiresOn, {
  message: 'A driving licence needs its expiry date.',
  path: ['expiresOn'],
});

export const bookLlTestSchema = z.object({
  scheduledAt: isoDateTimeSchema,
  rtoOffice: z.string().trim().min(2).max(100).optional(),
  slotReference: z.string().trim().max(40).nullable().default(null),
});

export const bookDlTestSchema = z.object({
  scheduledAt: isoDateTimeSchema,
  rtoOffice: z.string().trim().min(2).max(100).optional(),
  slotReference: z.string().trim().max(40).nullable().default(null),
  /** defaults to the car the learner practised in (the enrollment's car, else the one they used most) */
  vehicleId: z.uuid().optional(),
  /** needed to reserve the test-day lesson; defaults to the enrollment's instructor */
  instructorId: z.uuid().optional(),
  /** reserve the car and instructor on test day (a test-day lesson). Turn off to book it yourself */
  bookTestDayLesson: z.boolean().default(true),
});
export type BookDlTestInput = z.infer<typeof bookDlTestSchema>;

export const testResultSchema = z.object({
  result: z.enum(['passed', 'failed', 'absent', 'cancelled']),
  remarks: z.string().trim().max(500).nullable().default(null),
  /** a learner licence test passed and the licence is in hand */
  licence: licenceDetails.optional(),
});

export const journeyInvoiceSchema = z.object({
  lines: z
    .array(
      z.object({
        kind: z.enum(['service_fee', 'government_fee']),
        description: z.string().trim().min(2).max(200),
        amountPaise: paiseSchema.refine((n) => n > 0, 'The amount must be more than zero.'),
      }),
    )
    .min(1)
    .max(10),
});

export const expiringQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
});
