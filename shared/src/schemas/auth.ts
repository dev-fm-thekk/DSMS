import { z } from 'zod';
import { ENUMS } from '../enums';
import { emailSchema, phoneInputSchema } from './common';
import { slugSchema } from '../tenancy';

const roleSchema = z.enum(ENUMS.user_role);
const tenantStatusSchema = z.enum(ENUMS.tenant_status);

export const otpRequestSchema = z.object({ phone: phoneInputSchema });
export const otpVerifySchema = z.object({
  phone: phoneInputSchema,
  code: z.string().regex(/^\d{6}$/, 'The code has 6 digits'),
});

export const staffLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
});

export const membershipSummarySchema = z.object({
  tenantId: z.uuid(),
  slug: z.string(),
  name: z.string(),
  status: tenantStatusSchema,
  roles: z.array(roleSchema),
});
export type MembershipSummary = z.infer<typeof membershipSummarySchema>;

export const userSummarySchema = z.object({
  id: z.uuid(),
  fullName: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  isPlatformAdmin: z.boolean(),
});
export type UserSummary = z.infer<typeof userSummarySchema>;

/** Returned by verify/login: an access token WITHOUT a school, plus the schools the person can open. */
export const authSessionSchema = z.object({
  accessToken: z.string(),
  expiresInSeconds: z.number().int(),
  user: userSummarySchema,
  memberships: z.array(membershipSummarySchema),
});
export type AuthSession = z.infer<typeof authSessionSchema>;

export const selectTenantSchema = z.object({ slug: slugSchema });

/** Returned by select-tenant/refresh: a token scoped to ONE school (`tid`). */
export const tenantSessionSchema = z.object({
  accessToken: z.string(),
  expiresInSeconds: z.number().int(),
  tenant: membershipSummarySchema,
});
export type TenantSession = z.infer<typeof tenantSessionSchema>;

/** Claims inside the access JWT. */
export interface AccessTokenClaims {
  sub: string; // user id
  tid?: string; // tenant id; absent before a school is selected
  roles?: string[]; // roles inside that school
  pa?: boolean; // platform admin
}

export const refreshSchema = z.object({ slug: slugSchema.optional() });

/** Refresh returns the identity session, plus a school-scoped token when `slug` was sent. */
export const refreshResponseSchema = authSessionSchema.extend({
  tenant: membershipSummarySchema.optional(),
});
export type RefreshResponse = z.infer<typeof refreshResponseSchema>;

/** GET /t/:slug/me */
export const tenantMeSchema = z.object({
  user: z.object({
    id: z.uuid(),
    fullName: z.string(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
  }),
  tenant: z.object({
    id: z.uuid(),
    slug: z.string(),
    name: z.string(),
    status: tenantStatusSchema,
    planCode: z.string(),
    features: z.record(z.string(), z.boolean()),
    profile: z
      .object({
        displayName: z.string(),
        timezone: z.string(),
        brandColour: z.string().nullable(),
      })
      .nullable(),
  }),
  roles: z.array(roleSchema),
  permissions: z.record(z.string(), z.enum(['any', 'linked', 'own'])),
});
export type TenantMe = z.infer<typeof tenantMeSchema>;
