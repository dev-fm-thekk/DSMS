import { z } from 'zod';
import { ENUMS } from '../enums';
import { dateSchema, emailSchema, phoneInputSchema } from './common';

const dobSchema = dateSchema.refine(
  (d) => d >= '1900-01-01' && d <= new Date().toISOString().slice(0, 10),
  'Date of birth is not valid.',
);
export const pincodeRegex = /^[1-9]\d{5}$/;
const nonEmpty = (v: Record<string, unknown>) => Object.keys(v).length > 0;

// ── addresses ───────────────────────────────────────────────────────────────
const addressBase = {
  label: z.enum(ENUMS.address_label),
  line1: z.string().trim().min(2).max(200),
  line2: z.string().trim().max(200).nullable(),
  landmark: z.string().trim().max(120).nullable(),
  locality: z.string().trim().max(120).nullable(),
  /** defaults to the school's city when left out */
  city: z.string().trim().min(2).max(80),
  /** defaults to the school's state when left out */
  state: z.string().trim().min(2).max(80),
  pincode: z.string().regex(pincodeRegex, 'Use a 6-digit PIN code.'),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  isDefaultPickup: z.boolean(),
};
export const createAddressSchema = z.object({
  label: addressBase.label.default('home'),
  line1: addressBase.line1,
  line2: addressBase.line2.default(null),
  landmark: addressBase.landmark.default(null),
  locality: addressBase.locality.default(null),
  city: addressBase.city.optional(),
  state: addressBase.state.optional(),
  pincode: addressBase.pincode,
  latitude: addressBase.latitude.default(null),
  longitude: addressBase.longitude.default(null),
  isDefaultPickup: addressBase.isDefaultPickup.default(false),
});
export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export const updateAddressSchema = z
  .object(addressBase)
  .partial()
  .refine(nonEmpty, 'Nothing to update.');
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;

export const addressSchema = z.object({
  id: z.uuid(),
  label: z.enum(ENUMS.address_label),
  line1: z.string(),
  line2: z.string().nullable(),
  landmark: z.string().nullable(),
  locality: z.string().nullable(),
  city: z.string(),
  state: z.string(),
  pincode: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  isDefaultPickup: z.boolean(),
});
export type Address = z.infer<typeof addressSchema>;

// ── guardians ───────────────────────────────────────────────────────────────
export const addGuardianSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: phoneInputSchema,
  email: emailSchema.nullable().default(null),
  relationship: z.enum(ENUMS.guardian_relationship),
  isPrimaryContact: z.boolean().default(false),
  /** the person paying for the course */
  isPayer: z.boolean().default(false),
  /** may see progress, schedule and dues */
  canViewProgress: z.boolean().default(true),
});
export type AddGuardianInput = z.infer<typeof addGuardianSchema>;

export const updateGuardianLinkSchema = z
  .object({
    relationship: z.enum(ENUMS.guardian_relationship),
    isPrimaryContact: z.boolean(),
    isPayer: z.boolean(),
    canViewProgress: z.boolean(),
  })
  .partial()
  .refine(nonEmpty, 'Nothing to update.');
export type UpdateGuardianLinkInput = z.infer<typeof updateGuardianLinkSchema>;

export const guardianLinkSchema = z.object({
  guardianId: z.uuid(),
  fullName: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
  relationship: z.enum(ENUMS.guardian_relationship),
  isPrimaryContact: z.boolean(),
  isPayer: z.boolean(),
  canViewProgress: z.boolean(),
  hasLogin: z.boolean(),
});
export type GuardianLink = z.infer<typeof guardianLinkSchema>;

// ── learners ────────────────────────────────────────────────────────────────
const learnerBase = {
  fullName: z.string().trim().min(2).max(120),
  phone: phoneInputSchema,
  altPhone: phoneInputSchema.nullable(),
  email: emailSchema.nullable(),
  dateOfBirth: dobSchema.nullable(),
  gender: z.enum(ENUMS.gender).nullable(),
  preferredLanguage: z.enum(ENUMS.preferred_language),
  preferredInstructorGender: z.enum(ENUMS.gender_preference),
  preferredTransmission: z.enum(ENUMS.transmission_type).nullable(),
  emergencyContactName: z.string().trim().max(120).nullable(),
  emergencyContactPhone: phoneInputSchema.nullable(),
  marketingConsent: z.boolean(),
  notes: z.string().trim().max(2000).nullable(),
};

export const createLearnerSchema = z.object({
  ...learnerBase,
  altPhone: learnerBase.altPhone.default(null),
  email: learnerBase.email.default(null),
  dateOfBirth: learnerBase.dateOfBirth.default(null),
  gender: learnerBase.gender.default(null),
  preferredLanguage: learnerBase.preferredLanguage.default('en'),
  preferredInstructorGender: learnerBase.preferredInstructorGender.default('any'),
  preferredTransmission: learnerBase.preferredTransmission.default(null),
  emergencyContactName: learnerBase.emergencyContactName.default(null),
  emergencyContactPhone: learnerBase.emergencyContactPhone.default(null),
  marketingConsent: learnerBase.marketingConsent.default(false),
  notes: learnerBase.notes.default(null),
  /** the learner (or guardian) agreed to us holding their data (DPDP Act) */
  dataConsent: z.boolean().default(false),
  address: createAddressSchema.optional(),
  guardian: addGuardianSchema.optional(),
});
export type CreateLearnerInput = z.infer<typeof createLearnerSchema>;

/** Status is changed by its own action; no defaults here so an omitted field is never reset. */
export const updateLearnerSchema = z
  .object({ ...learnerBase, dataConsent: z.literal(true) })
  .partial()
  .refine(nonEmpty, 'Nothing to update.');
export type UpdateLearnerInput = z.infer<typeof updateLearnerSchema>;

export const setLearnerStatusSchema = z.object({
  status: z.enum(['active', 'inactive', 'completed']),
});

export const LEARNER_TRANSITIONS: Record<
  (typeof ENUMS.learner_status)[number],
  readonly (typeof ENUMS.learner_status)[number][]
> = {
  prospect: ['active', 'inactive'],
  active: ['completed', 'inactive'],
  inactive: ['active'],
  completed: ['active'],
};

export const learnerListQuerySchema = z.object({
  /** name, phone digits or learner code. With q the best matches come back (no paging). */
  q: z.string().trim().min(1).max(80).optional(),
  status: z.enum(ENUMS.learner_status).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export type LearnerListQuery = z.infer<typeof learnerListQuerySchema>;

export const learnerSummarySchema = z.object({
  id: z.uuid(),
  code: z.string(),
  fullName: z.string(),
  phone: z.string(),
  status: z.enum(ENUMS.learner_status),
  ageYears: z.number().int().nullable(),
  hasLogin: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
});
export type LearnerSummary = z.infer<typeof learnerSummarySchema>;
export const learnerListSchema = z.object({
  data: z.array(learnerSummarySchema),
  nextCursor: z.string().nullable(),
});

export const learnerSchema = learnerSummarySchema.extend({
  altPhone: z.string().nullable(),
  email: z.string().nullable(),
  dateOfBirth: z.string().nullable(),
  gender: z.enum(ENUMS.gender).nullable(),
  preferredLanguage: z.enum(ENUMS.preferred_language),
  preferredInstructorGender: z.enum(ENUMS.gender_preference),
  preferredTransmission: z.enum(ENUMS.transmission_type).nullable(),
  emergencyContactName: z.string().nullable(),
  emergencyContactPhone: z.string().nullable(),
  dataConsentAt: z.iso.datetime({ offset: true }).nullable(),
  marketingConsent: z.boolean(),
  notes: z.string().nullable(),
  sourceEnquiryId: z.uuid().nullable(),
  addresses: z.array(addressSchema),
  guardians: z.array(guardianLinkSchema),
  updatedAt: z.iso.datetime({ offset: true }),
});
export type Learner = z.infer<typeof learnerSchema>;

export const createLearnerResponseSchema = learnerSchema.extend({
  possibleDuplicates: z.array(
    z.object({ id: z.uuid(), code: z.string(), fullName: z.string(), status: z.string() }),
  ),
});
export type CreateLearnerResponse = z.infer<typeof createLearnerResponseSchema>;

export const timelineEventSchema = z.object({
  at: z.iso.datetime({ offset: true }),
  type: z.string(),
  title: z.string(),
  detail: z.string().nullable(),
  actor: z.object({ id: z.uuid(), fullName: z.string() }).nullable(),
});
export type TimelineEvent = z.infer<typeof timelineEventSchema>;

export const inviteResultSchema = z.object({
  userId: z.uuid(),
  phone: z.string(),
  /** 'created' = a new login was made, 'existing' = this phone already had an account that is now linked */
  outcome: z.enum(['created', 'existing']),
});
export type InviteResult = z.infer<typeof inviteResultSchema>;
