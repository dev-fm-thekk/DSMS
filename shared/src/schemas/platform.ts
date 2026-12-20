import { z } from 'zod';
import { enumValues } from '../enums';
import { slugSchema } from '../tenancy';
import {
  emailSchema,
  idSchema,
  isoDateTimeSchema,
  paiseSchema,
  paginationQuerySchema,
  phoneInputSchema,
} from './common';

export const tenantStatusSchema = z.enum(enumValues('tenant_status'));

export const listPlatformTenantsQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(120).optional(),
  status: tenantStatusSchema.optional(),
  planCode: z.string().trim().max(30).optional(),
});

export const createPlatformTenantSchema = z.object({
  slug: slugSchema,
  name: z.string().trim().min(2).max(120),
  planCode: z.string().trim().min(1).max(30).default('starter'),
  status: z.enum(['trialing', 'active']).default('trialing'),
  starterTemplates: z.boolean().default(true),
  profile: z.object({
    legalName: z.string().trim().min(2).max(200),
    displayName: z.string().trim().min(2).max(120).optional(),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/)
      .optional(),
    stateCode: z
      .string()
      .trim()
      .regex(/^\d{2}$/),
    address: z.string().trim().min(2).max(500),
    city: z.string().trim().max(100).optional(),
    pincode: z
      .string()
      .trim()
      .regex(/^[1-9]\d{5}$/)
      .optional(),
    phone: phoneInputSchema.optional(),
    email: emailSchema.optional(),
    timezone: z.string().trim().min(1).max(60).default('Asia/Kolkata'),
    invoicePrefix: z.string().trim().min(1).max(8),
  }),
  owner: z
    .object({
      userId: idSchema.optional(),
      fullName: z.string().trim().min(2).max(120).optional(),
      phone: phoneInputSchema.optional(),
      email: emailSchema.optional(),
    })
    .refine((o) => Boolean(o.userId || (o.fullName && (o.phone || o.email))), {
      message: 'Provide owner.userId or owner.fullName with phone or email',
    }),
});

export const updatePlatformTenantSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  slug: slugSchema.optional(),
});

export const suspendTenantSchema = z.object({
  reason: z.string().trim().min(3).max(500).optional(),
});

export const setTenantStatusSchema = z.object({
  status: tenantStatusSchema,
  reason: z.string().trim().max(500).optional(),
});

export const planOverridesSchema = z.object({
  max_vehicles: z.number().int().positive().nullable().optional(),
  max_instructors: z.number().int().positive().nullable().optional(),
  max_active_learners: z.number().int().positive().nullable().optional(),
  features: z.record(z.string(), z.boolean()).optional(),
});

export const updateTenantPlanSchema = z.object({
  planCode: z.string().trim().min(1).max(30).optional(),
  planOverrides: planOverridesSchema.optional(),
  trialEndsAt: isoDateTimeSchema.nullable().optional(),
});

export const createPlanSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{2,30}$/),
  name: z.string().trim().min(2).max(80),
  monthlyPricePaise: paiseSchema.nullable().optional(),
  maxVehicles: z.number().int().positive().nullable().optional(),
  maxInstructors: z.number().int().positive().nullable().optional(),
  maxActiveLearners: z.number().int().positive().nullable().optional(),
  features: z.record(z.string(), z.boolean()).default({}),
  isPublic: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

export const updatePlanSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  monthlyPricePaise: paiseSchema.nullable().optional(),
  maxVehicles: z.number().int().positive().nullable().optional(),
  maxInstructors: z.number().int().positive().nullable().optional(),
  maxActiveLearners: z.number().int().positive().nullable().optional(),
  features: z.record(z.string(), z.boolean()).optional(),
  isPublic: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export const listPlatformAuditQuerySchema = paginationQuerySchema.extend({
  tenantId: idSchema.optional(),
  /** one kind of record, or several separated by commas */
  entityType: z.string().trim().max(120).optional(),
});
