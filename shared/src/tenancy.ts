import { z } from 'zod';
import type { TenantStatus } from './enums';

/** Slugs that must never be used by a school: they collide with routes or look official. */
export const RESERVED_SLUGS = [
  'api',
  't',
  'platform',
  'admin',
  'auth',
  'login',
  'signup',
  'app',
  'www',
  'static',
  'assets',
  'docs',
  'health',
  'public',
] as const;

/** 3–30 chars, lowercase letters/digits/dashes, no leading or trailing dash. */
export const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(SLUG_REGEX, 'Use 3–30 letters, digits or dashes, not starting or ending with a dash.')
  .refine((s) => !(RESERVED_SLUGS as readonly string[]).includes(s), 'This address is reserved.');

/** Boolean feature flags a plan can switch on or off. */
export const PLAN_FEATURES = ['payroll', 'guardian_portal', 'report_sharing', 'push_sms'] as const;
export type PlanFeature = (typeof PLAN_FEATURES)[number];

/** Countable limits a plan can set. `null`/absent = unlimited. */
export const PLAN_LIMITS = ['max_vehicles', 'max_instructors', 'max_active_learners'] as const;
export type PlanLimitKey = (typeof PLAN_LIMITS)[number];

/** Tenant statuses in which the school's users may use the app normally. */
export const USABLE_TENANT_STATUSES: readonly TenantStatus[] = ['trialing', 'active', 'past_due'];

export function isTenantUsable(status: TenantStatus): boolean {
  return USABLE_TENANT_STATUSES.includes(status);
}

/** Statuses for which background jobs and notifications run. */
export function shouldRunJobsFor(status: TenantStatus): boolean {
  return isTenantUsable(status);
}

export const DEFAULT_TRIAL_DAYS = 14;

/** Default plans. Seeded by `db:seed`; prices are informational (billing is manual). */
export const DEFAULT_PLANS = [
  {
    code: 'starter',
    name: 'Starter',
    monthlyPricePaise: 99900,
    maxVehicles: 5,
    maxInstructors: 3,
    maxActiveLearners: 100,
    features: { payroll: false, guardian_portal: false, report_sharing: false, push_sms: false },
    sortOrder: 1,
  },
  {
    code: 'growth',
    name: 'Growth',
    monthlyPricePaise: 299900,
    maxVehicles: 25,
    maxInstructors: 15,
    maxActiveLearners: 500,
    features: { payroll: true, guardian_portal: true, report_sharing: true, push_sms: true },
    sortOrder: 2,
  },
  {
    code: 'scale',
    name: 'Scale',
    monthlyPricePaise: 799900,
    maxVehicles: null,
    maxInstructors: null,
    maxActiveLearners: null,
    features: { payroll: true, guardian_portal: true, report_sharing: true, push_sms: true },
    sortOrder: 3,
  },
] as const;
