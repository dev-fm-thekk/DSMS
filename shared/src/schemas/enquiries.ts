import { z } from 'zod';
import { ENUMS } from '../enums';
import { dateSchema, emailSchema, phoneInputSchema } from './common';

export const ENQUIRY_STATUSES = ENUMS.enquiry_status;
export const OPEN_ENQUIRY_STATUSES = [
  'new',
  'contacted',
  'follow_up',
  'trial_scheduled',
  'trial_completed',
] as const;
const vehicleInterestSchema = z.enum(['car', 'scooter']);

/** Allowed moves of the enquiry pipeline. Dev B's scheduling drives trial_scheduled/trial_completed. */
export const ENQUIRY_TRANSITIONS: Record<
  (typeof ENUMS.enquiry_status)[number],
  readonly (typeof ENUMS.enquiry_status)[number][]
> = {
  new: ['contacted', 'follow_up', 'trial_scheduled', 'converted', 'lost'],
  contacted: ['follow_up', 'trial_scheduled', 'converted', 'lost'],
  follow_up: ['contacted', 'trial_scheduled', 'converted', 'lost'],
  trial_scheduled: ['trial_completed', 'follow_up', 'converted', 'lost'],
  trial_completed: ['follow_up', 'converted', 'lost'],
  converted: [],
  lost: ['follow_up'],
};

const dobSchema = dateSchema.refine(
  (d) => d >= '1900-01-01' && d <= new Date().toISOString().slice(0, 10),
  'Date of birth is not valid.',
);
const latSchema = z.number().min(-90).max(90);
const lngSchema = z.number().min(-180).max(180);
const futureish = z.iso.datetime({ offset: true });

/** Every field, no defaults: the shape stored. Create adds defaults; update makes everything optional. */
const base = {
  fullName: z.string().trim().min(2).max(120),
  phone: phoneInputSchema,
  altPhone: phoneInputSchema.nullable(),
  email: emailSchema.nullable(),
  source: z.enum(ENUMS.enquiry_source),
  interestedCourseId: z.uuid().nullable(),
  vehicleTypeInterest: vehicleInterestSchema.nullable(),
  hasLearnerLicence: z.boolean().nullable(),
  hasDrivingLicence: z.boolean().nullable(),
  dateOfBirth: dobSchema.nullable(),
  preferredTime: z.enum(ENUMS.time_preference).nullable(),
  preferredInstructorGender: z.enum(ENUMS.gender_preference),
  pickupRequired: z.boolean(),
  pickupAddressText: z.string().trim().max(500).nullable(),
  pickupLatitude: latSchema.nullable(),
  pickupLongitude: lngSchema.nullable(),
  /** the person who called or walked in, when they are not the learner (a father enquiring for his son) */
  enquirerName: z.string().trim().min(2).max(120).nullable(),
  enquirerRelationship: z.enum(ENUMS.guardian_relationship).nullable(),
  assignedTo: z.uuid().nullable(),
  nextFollowUpAt: futureish.nullable(),
  notes: z.string().trim().max(2000).nullable(),
};

function enquiryRules<T extends z.ZodType<Record<string, unknown>>>(schema: T): T {
  return schema.superRefine((e, ctx) => {
    const v = e as {
      pickupRequired?: boolean;
      pickupAddressText?: string | null;
      enquirerName?: string | null;
      enquirerRelationship?: string | null;
    };
    if (v.pickupRequired === true && !v.pickupAddressText) {
      ctx.addIssue({
        code: 'custom',
        path: ['pickupAddressText'],
        message: 'Where should we pick them up?',
      });
    }
    if (
      !!v.enquirerName !== !!v.enquirerRelationship &&
      ('enquirerName' in v || 'enquirerRelationship' in v)
    ) {
      const missing = v.enquirerName ? 'enquirerRelationship' : 'enquirerName';
      ctx.addIssue({
        code: 'custom',
        path: [missing],
        message: 'Give both the name and the relationship of the person enquiring.',
      });
    }
  }) as unknown as T;
}

/** Quick capture: only name, phone and where the enquiry came from are required. */
export const createEnquirySchema = enquiryRules(
  z.object({
    ...base,
    altPhone: base.altPhone.default(null),
    email: base.email.default(null),
    interestedCourseId: base.interestedCourseId.default(null),
    vehicleTypeInterest: base.vehicleTypeInterest.default(null),
    hasLearnerLicence: base.hasLearnerLicence.default(null),
    hasDrivingLicence: base.hasDrivingLicence.default(null),
    dateOfBirth: base.dateOfBirth.default(null),
    preferredTime: base.preferredTime.default(null),
    preferredInstructorGender: base.preferredInstructorGender.default('any'),
    pickupRequired: base.pickupRequired.default(false),
    pickupAddressText: base.pickupAddressText.default(null),
    pickupLatitude: base.pickupLatitude.default(null),
    pickupLongitude: base.pickupLongitude.default(null),
    enquirerName: base.enquirerName.default(null),
    enquirerRelationship: base.enquirerRelationship.default(null),
    assignedTo: base.assignedTo.default(null),
    nextFollowUpAt: base.nextFollowUpAt.default(null),
    notes: base.notes.default(null),
  }),
);
export type CreateEnquiryInput = z.infer<typeof createEnquirySchema>;

/** Status is not editable here: it moves through activities, lost/reopen, trials and enrollment. */
export const updateEnquirySchema = enquiryRules(
  z
    .object(base)
    .omit({ source: true })
    .partial()
    .refine((v) => Object.keys(v).length > 0, 'Nothing to update.'),
);
export type UpdateEnquiryInput = z.infer<typeof updateEnquirySchema>;

export const enquiryListQuerySchema = z.object({
  q: z.string().trim().min(1).max(80).optional(),
  status: z.enum(ENQUIRY_STATUSES).optional(),
  /** open = not converted and not lost */
  open: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  source: z.enum(ENUMS.enquiry_source).optional(),
  assignedTo: z.union([z.literal('me'), z.literal('unassigned'), z.uuid()]).optional(),
  followUp: z.enum(['overdue', 'today']).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export type EnquiryListQuery = z.infer<typeof enquiryListQuerySchema>;

const manualActivityTypes = ENUMS.enquiry_activity_type.filter(
  (t) => t !== 'status_change',
) as unknown as [
  'call' | 'whatsapp' | 'sms' | 'email' | 'visit' | 'note',
  ...('call' | 'whatsapp' | 'sms' | 'email' | 'visit' | 'note')[],
];

export const logActivitySchema = z
  .object({
    type: z.enum(manualActivityTypes),
    notes: z.string().trim().max(2000).optional(),
    /** staff can mark the lead contacted or in follow-up; other moves have their own actions */
    status: z.enum(['contacted', 'follow_up']).optional(),
    /** when to chase next; null clears it */
    nextFollowUpAt: futureish.nullable().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.type === 'note' && !v.notes)
      ctx.addIssue({ code: 'custom', path: ['notes'], message: 'A note needs some text.' });
  });
export type LogActivityInput = z.infer<typeof logActivitySchema>;

export const markLostSchema = z.object({
  reason: z.enum(ENUMS.enquiry_lost_reason),
  notes: z.string().trim().max(1000).optional(),
});
export const reopenSchema = z.object({
  notes: z.string().trim().max(1000).optional(),
  nextFollowUpAt: futureish.nullable().optional(),
});

// ── responses ───────────────────────────────────────────────────────────────
const personRef = z.object({ id: z.uuid(), fullName: z.string() });

export const enquirySchema = z.object({
  id: z.uuid(),
  code: z.string(),
  status: z.enum(ENQUIRY_STATUSES),
  fullName: z.string(),
  phone: z.string(),
  altPhone: z.string().nullable(),
  email: z.string().nullable(),
  source: z.enum(ENUMS.enquiry_source),
  interestedCourse: z.object({ id: z.uuid(), code: z.string(), name: z.string() }).nullable(),
  vehicleTypeInterest: vehicleInterestSchema.nullable(),
  hasLearnerLicence: z.boolean().nullable(),
  hasDrivingLicence: z.boolean().nullable(),
  dateOfBirth: z.string().nullable(),
  preferredTime: z.enum(ENUMS.time_preference).nullable(),
  preferredInstructorGender: z.enum(ENUMS.gender_preference),
  pickupRequired: z.boolean(),
  pickupAddressText: z.string().nullable(),
  pickupLatitude: z.number().nullable(),
  pickupLongitude: z.number().nullable(),
  enquirerName: z.string().nullable(),
  enquirerRelationship: z.enum(ENUMS.guardian_relationship).nullable(),
  assignedTo: personRef.nullable(),
  nextFollowUpAt: z.iso.datetime({ offset: true }).nullable(),
  /** follow-up date has passed and the enquiry is still open */
  isOverdue: z.boolean(),
  lostReason: z.enum(ENUMS.enquiry_lost_reason).nullable(),
  lostNotes: z.string().nullable(),
  learnerId: z.uuid().nullable(),
  convertedAt: z.iso.datetime({ offset: true }).nullable(),
  notes: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});
export type Enquiry = z.infer<typeof enquirySchema>;

export const enquiryActivitySchema = z.object({
  id: z.uuid(),
  type: z.enum(ENUMS.enquiry_activity_type),
  notes: z.string().nullable(),
  fromStatus: z.enum(ENQUIRY_STATUSES).nullable(),
  toStatus: z.enum(ENQUIRY_STATUSES).nullable(),
  nextFollowUpAt: z.iso.datetime({ offset: true }).nullable(),
  performedBy: personRef.nullable(),
  performedAt: z.iso.datetime({ offset: true }),
});
export type EnquiryActivity = z.infer<typeof enquiryActivitySchema>;

export const enquiryDetailSchema = enquirySchema.extend({
  activities: z.array(enquiryActivitySchema),
});
export type EnquiryDetail = z.infer<typeof enquiryDetailSchema>;

export const duplicateHintSchema = z.object({
  kind: z.enum(['enquiry', 'learner']),
  id: z.uuid(),
  code: z.string(),
  fullName: z.string(),
  status: z.string(),
});
export const createEnquiryResponseSchema = enquirySchema.extend({
  possibleDuplicates: z.array(duplicateHintSchema),
});
export type CreateEnquiryResponse = z.infer<typeof createEnquiryResponseSchema>;

export const enquiryListSchema = z.object({
  data: z.array(enquirySchema),
  nextCursor: z.string().nullable(),
});

export const pipelineSummarySchema = z.object({
  byStatus: z.record(z.enum(ENQUIRY_STATUSES), z.number().int()),
  open: z.number().int(),
  overdueFollowUps: z.number().int(),
  dueToday: z.number().int(),
  unassigned: z.number().int(),
  last30Days: z.object({ created: z.number().int(), converted: z.number().int() }),
});
export type PipelineSummary = z.infer<typeof pipelineSummarySchema>;

// ── public form (no login) ──────────────────────────────────────────────────
export const publicEnquirySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: phoneInputSchema,
  email: emailSchema.optional(),
  interestedCourseId: z.uuid().optional(),
  vehicleTypeInterest: vehicleInterestSchema.optional(),
  hasLearnerLicence: z.boolean().optional(),
  preferredTime: z.enum(ENUMS.time_preference).optional(),
  pickupRequired: z.boolean().optional(),
  pickupAddressText: z.string().trim().max(500).optional(),
  message: z.string().trim().max(500).optional(),
  /** honeypot: real people never fill this in */
  website: z.string().max(0).optional(),
});
export type PublicEnquiryInput = z.infer<typeof publicEnquirySchema>;
export const publicEnquiryResponseSchema = z.object({ message: z.string(), reference: z.string() });

/** Body of "make a learner": leave out to create a new one, or name a learner the school already has (same person). */
export const enquiryLearnerRequestSchema = z.object({ learnerId: z.uuid().optional() });
export type EnquiryLearnerRequest = z.infer<typeof enquiryLearnerRequestSchema>;

/** Result of "create the learner from this enquiry". `created: false` = it already had one. */
export const enquiryLearnerLinkSchema = z.object({ learnerId: z.uuid(), created: z.boolean() });
export type EnquiryLearnerLink = z.infer<typeof enquiryLearnerLinkSchema>;
