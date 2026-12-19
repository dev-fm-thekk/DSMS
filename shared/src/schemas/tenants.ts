import { z } from 'zod';
import { ENUMS } from '../enums';
import { PLAN_FEATURES } from '../tenancy';
import { slugSchema } from '../tenancy';
import { emailSchema, phoneInputSchema } from './common';
import { refreshResponseSchema } from './auth';
import { courseSchema } from './courses';

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const INVOICE_PREFIX_REGEX = /^[A-Z0-9]{2,8}$/;

const isValidTimeZone = (tz: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(GSTIN_REGEX, 'That is not a valid GSTIN (15 characters).');
export const stateCodeSchema = z
  .string()
  .regex(/^\d{2}$/, 'Use the 2-digit GST state code, e.g. 27 for Maharashtra.');
export const pincodeSchema = z.string().regex(/^[1-9]\d{5}$/, 'Use a 6-digit PIN code.');
export const brandColourSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Use a colour like #1D4ED8.');
export const timezoneSchema = z.string().refine(isValidTimeZone, 'Unknown timezone.');

/** First letters of the school name: "FirstGear Driving School" → "FDS"; falls back to the slug. */
export function defaultInvoicePrefix(name: string, slug: string): string {
  const initials = name
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase())
    .join('')
    .slice(0, 4);
  if (initials.length >= 2) return initials;
  return slug
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 3)
    .toUpperCase()
    .padEnd(2, 'X');
}

// ── public: plans, slug check, signup ───────────────────────────────────────
export const publicPlanSchema = z.object({
  code: z.string(),
  name: z.string(),
  monthlyPricePaise: z.number().int().nullable(),
  maxVehicles: z.number().int().nullable(),
  maxInstructors: z.number().int().nullable(),
  maxActiveLearners: z.number().int().nullable(),
  features: z.record(z.string(), z.boolean()),
});
export type PublicPlan = z.infer<typeof publicPlanSchema>;

export const slugAvailabilityQuerySchema = z.object({
  slug: z.string().trim().toLowerCase().max(60),
});
export const slugAvailabilitySchema = z.object({
  slug: z.string(),
  available: z.boolean(),
  reason: z.enum(['taken', 'reserved', 'invalid']).optional(),
});

export const signupOtpRequestSchema = z.object({ phone: phoneInputSchema });

export const signupSchema = z.object({
  phone: phoneInputSchema,
  code: z.string().regex(/^\d{6}$/, 'The code has 6 digits'),
  owner: z.object({
    fullName: z.string().trim().min(2).max(120),
    /** optional: lets the owner also sign in with email + password */
    email: emailSchema.optional(),
    password: z.string().min(10, 'Use at least 10 characters').max(200).optional(),
  }),
  school: z.object({
    name: z.string().trim().min(2).max(120),
    slug: slugSchema,
    stateCode: stateCodeSchema.default('27'),
    address: z.string().trim().min(3).max(300),
    city: z.string().trim().max(80).optional(),
    pincode: pincodeSchema.optional(),
  }),
  /** honeypot: real users never fill this in */
  website: z.string().max(0).optional(),
});
export type SignupInput = z.infer<typeof signupSchema>;
/** The new owner is signed in straight away: identity + a token scoped to the new school. */
export const signupResponseSchema = refreshResponseSchema;

// ── school profile ──────────────────────────────────────────────────────────
export const tenantProfileSchema = z.object({
  legalName: z.string(),
  displayName: z.string(),
  gstin: z.string().nullable(),
  stateCode: z.string(),
  address: z.string(),
  city: z.string().nullable(),
  pincode: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  timezone: z.string(),
  brandColour: z.string().nullable(),
  invoicePrefix: z.string(),
  /** the logo's address (opens without signing in); null when the school has none */
  logoUrl: z.string().nullable(),
  /** false once an invoice has been issued: the prefix is then part of legal numbering */
  invoicePrefixEditable: z.boolean(),
});
export type TenantProfile = z.infer<typeof tenantProfileSchema>;

export const updateTenantProfileSchema = z
  .object({
    legalName: z.string().trim().min(2).max(160),
    displayName: z.string().trim().min(2).max(120),
    gstin: gstinSchema.nullable(),
    stateCode: stateCodeSchema,
    address: z.string().trim().min(3).max(300),
    city: z.string().trim().max(80).nullable(),
    pincode: pincodeSchema.nullable(),
    phone: phoneInputSchema.nullable(),
    email: emailSchema.nullable(),
    timezone: timezoneSchema,
    brandColour: brandColourSchema.nullable(),
    invoicePrefix: z
      .string()
      .trim()
      .toUpperCase()
      .regex(INVOICE_PREFIX_REGEX, 'Use 2–8 letters or digits.'),
    // the logo is not set here: upload it with POST /tenant-profile/logo
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update.');
export type UpdateTenantProfileInput = z.infer<typeof updateTenantProfileSchema>;

// ── usage and setup checklist ───────────────────────────────────────────────
export const usageSchema = z.object({
  plan: z.object({ code: z.string(), name: z.string() }),
  status: z.enum(ENUMS.tenant_status),
  trialEndsAt: z.iso.datetime({ offset: true }).nullable(),
  trialDaysLeft: z.number().int().nullable(),
  usage: z.object({
    vehicles: z.number().int(),
    instructors: z.number().int(),
    activeLearners: z.number().int(),
  }),
  /** null = unlimited */
  limits: z.object({
    maxVehicles: z.number().int().nullable(),
    maxInstructors: z.number().int().nullable(),
    maxActiveLearners: z.number().int().nullable(),
  }),
  features: z.record(z.enum(PLAN_FEATURES), z.boolean()),
});
export type Usage = z.infer<typeof usageSchema>;

export const setupChecklistSchema = z.object({
  items: z.array(
    z.object({
      key: z.enum(['profile', 'courses', 'vehicles', 'instructors', 'team', 'first_enquiry']),
      title: z.string(),
      done: z.boolean(),
      hint: z.string(),
    }),
  ),
  completed: z.number().int(),
  total: z.number().int(),
});
export type SetupChecklist = z.infer<typeof setupChecklistSchema>;

// ── public school page (the enquiry form's header and course picker) ───────
export const publicSchoolSchema = z.object({
  slug: z.string(),
  name: z.string(),
  brandColour: z.string().nullable(),
  logoUrl: z.string().nullable(),
  city: z.string().nullable(),
  phone: z.string().nullable(),
  courses: z.array(
    courseSchema.pick({
      id: true,
      code: true,
      name: true,
      description: true,
      vehicleType: true,
      pricingModel: true,
      pricePaise: true,
      lessonDurationMinutes: true,
    }),
  ),
});
export type PublicSchool = z.infer<typeof publicSchoolSchema>;
