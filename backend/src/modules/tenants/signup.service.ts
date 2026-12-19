import {
  RESERVED_SLUGS,
  SLUG_REGEX,
  defaultInvoicePrefix,
  type PublicPlan,
  type RefreshResponse,
  type SignupInput,
} from '@dsms/shared';
import { withPlatform } from '@/db/client';
import { AppError } from '@/core/errors/app-error';
import { invalidateTenantCache } from '@/core/tenancy/tenant-directory';
import {
  consumeSignupOtp,
  hashPassword,
  requestSignupOtp,
  startSessionInSchool,
  type ClientInfo,
} from '@/modules/auth';
import { isTenantUsable, type PublicSchool } from '@dsms/shared';
import { withTenant } from '@/db/client';
import { lookupTenantBySlug } from '@/core/tenancy/tenant-directory';
import { listPublicCourses } from '@/modules/courses';
import * as tenantsRepo from './tenants.repository';
import { logoLink, logoUrlFor } from './tenants.service';
import * as repo from './public.repository';
import { provisionTenant } from './provision';

export async function listPlans(): Promise<PublicPlan[]> {
  const rows = await withPlatform((tx) => repo.listPublicPlans(tx));
  return rows.map((p) => ({
    code: p.code,
    name: p.name,
    monthlyPricePaise: p.monthlyPricePaise,
    maxVehicles: p.maxVehicles,
    maxInstructors: p.maxInstructors,
    maxActiveLearners: p.maxActiveLearners,
    features: p.features as Record<string, boolean>,
  }));
}

export async function slugAvailability(
  raw: string,
): Promise<{ slug: string; available: boolean; reason?: 'taken' | 'reserved' | 'invalid' }> {
  const slug = raw.trim().toLowerCase();
  if (!SLUG_REGEX.test(slug)) return { slug, available: false, reason: 'invalid' };
  if ((RESERVED_SLUGS as readonly string[]).includes(slug))
    return { slug, available: false, reason: 'reserved' };
  const taken = await withPlatform((tx) => repo.slugExists(tx, slug));
  return taken ? { slug, available: false, reason: 'taken' } : { slug, available: true };
}

/** What the school's public page shows: name, brand, active courses with prices. 404 for unknown or suspended schools. */
export async function publicSchool(slug: string): Promise<PublicSchool> {
  const tenant = await lookupTenantBySlug(slug.toLowerCase());
  if (!tenant || !isTenantUsable(tenant.status))
    throw new AppError('NOT_FOUND', { message: 'School not found.' });
  return withTenant(tenant.id, async (tx) => {
    const profile = await tenantsRepo.findProfile(tx, tenant.id);
    const courses = await listPublicCourses(tx, tenant.id);
    return {
      slug: tenant.slug,
      name: profile?.displayName ?? tenant.name,
      brandColour: profile?.brandColour ?? null,
      logoUrl: logoUrlFor(tenant.slug, !!profile?.logoFileId),
      city: profile?.city ?? null,
      phone: profile?.phone ?? null,
      courses: courses.map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        description: c.description,
        vehicleType: c.vehicleType,
        pricingModel: c.pricingModel,
        pricePaise: c.pricePaise,
        lessonDurationMinutes: c.lessonDurationMinutes,
      })),
    };
  });
}

/** The address to send a browser to for a school's logo (a fresh short-lived link), or null when it has none. */
export async function publicSchoolLogo(slug: string): Promise<string | null> {
  const tenant = await lookupTenantBySlug(slug.toLowerCase());
  if (!tenant || !isTenantUsable(tenant.status)) return null;
  return withTenant(tenant.id, (tx) => logoLink(tx, tenant.id));
}

export const sendSignupCode = (phone: string, client: ClientInfo) =>
  requestSignupOtp(phone, client);

/**
 * Self-serve signup (PLAN.md §3A.6): the person proves they own the phone number, a school is provisioned in one
 * transaction with them as owner, and they are signed in to it.
 *
 * An existing account (same phone) simply becomes the owner of an additional school and keeps its credentials.
 */
export async function signup(
  input: SignupInput,
  client: ClientInfo,
): Promise<{ response: RefreshResponse; refreshToken: string }> {
  // Check everything that can be checked BEFORE spending the one-time code.
  const availability = await slugAvailability(input.school.slug);
  if (!availability.available) {
    throw new AppError('SLUG_TAKEN', {
      message:
        availability.reason === 'taken'
          ? 'That school address is already taken.'
          : 'That school address cannot be used.',
      details: { reason: availability.reason },
    });
  }
  if (input.owner.email) {
    const clash = await withPlatform((tx) => repo.findUserByEmail(tx, input.owner.email!));
    if (clash && clash.phone !== input.phone) {
      throw new AppError('CONFLICT', { message: 'That email address belongs to another account.' });
    }
  }

  await consumeSignupOtp(input.phone, input.code);

  const passwordHash =
    input.owner.password && input.owner.email
      ? await hashPassword(input.owner.password)
      : undefined;
  const { ownerUserId } = await provisionTenant({
    slug: input.school.slug,
    name: input.school.name,
    planCode: 'starter',
    status: 'trialing',
    profile: {
      legalName: input.school.name,
      stateCode: input.school.stateCode,
      address: input.school.address,
      city: input.school.city,
      pincode: input.school.pincode,
      phone: input.phone,
      invoicePrefix: defaultInvoicePrefix(input.school.name, input.school.slug),
    },
    owner: {
      fullName: input.owner.fullName,
      phone: input.phone,
      email: input.owner.email,
      passwordHash,
    },
  });

  invalidateTenantCache(input.school.slug); // the slug may have been looked up (and cached as missing) a moment ago
  return startSessionInSchool(ownerUserId, input.school.slug, client);
}
