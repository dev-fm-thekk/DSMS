import {
  stateNameForCode,
  type SetupChecklist,
  type TenantProfile,
  type UpdateTenantProfileInput,
  type Usage,
} from '@dsms/shared';
import type { Tx } from '@/db/client';
import { env } from '@/config/env';
import type { Actor } from '@/core/http/tenant-tx';
import { getContext } from '@/core/context/request-context';
import { sniffMimeType } from '@/core/security/file-sniff';
import { createDownloadLink, removeFile, storeUpload } from '@/modules/files';
import type { TenantInfo } from '@/core/context/request-context';
import { audit, diff } from '@/core/audit/audit';
import { AppError, businessRule } from '@/core/errors/app-error';
import * as repo from './tenants.repository';

type ProfileRow = NonNullable<Awaited<ReturnType<typeof repo.findProfile>>>;

/** Where a school's logo can be opened without signing in (it redirects to a short-lived link). */
export const logoUrlFor = (slug: string, hasLogo: boolean): string | null =>
  hasLogo ? `${env().PUBLIC_API_URL}/api/v1/public/schools/${slug}/logo` : null;

function toProfile(row: ProfileRow, prefixEditable: boolean): TenantProfile {
  return {
    legalName: row.legalName,
    displayName: row.displayName,
    gstin: row.gstin,
    stateCode: row.stateCode,
    address: row.address,
    city: row.city,
    pincode: row.pincode,
    phone: row.phone,
    email: row.email,
    timezone: row.timezone,
    brandColour: row.brandColour,
    invoicePrefix: row.invoicePrefix,
    logoUrl: logoUrlFor(getContext()?.tenant?.slug ?? '', !!row.logoFileId),
    invoicePrefixEditable: prefixEditable,
  };
}

/** The school's timezone (for "today", reminders, business dates). Defaults to IST if the profile is missing. */
export async function getTenantTimezone(tx: Tx, tenantId: string): Promise<string> {
  return (await repo.findProfile(tx, tenantId))?.timezone ?? 'Asia/Kolkata';
}

/** City and state name to pre-fill on new addresses, from the school's own profile. */
export async function getAddressDefaults(
  tx: Tx,
  tenantId: string,
): Promise<{ city: string; state: string }> {
  const p = await repo.findProfile(tx, tenantId);
  return { city: p?.city ?? 'Pune', state: (p && stateNameForCode(p.stateCode)) ?? 'Maharashtra' };
}

export async function getProfile(tx: Tx, actor: Actor): Promise<TenantProfile> {
  const row = await repo.findProfile(tx, actor.tenantId);
  if (!row) throw new AppError('NOT_FOUND');
  return toProfile(row, !(await repo.hasIssuedInvoices(tx, actor.tenantId)));
}

export async function updateProfile(
  tx: Tx,
  actor: Actor,
  input: UpdateTenantProfileInput,
): Promise<TenantProfile> {
  const current = await repo.findProfile(tx, actor.tenantId);
  if (!current) throw new AppError('NOT_FOUND');

  // A GSTIN starts with the 2-digit state code: keep the two in step.
  const gstin = input.gstin !== undefined ? input.gstin : current.gstin;
  const stateCode = input.stateCode ?? current.stateCode;
  if (gstin && gstin.slice(0, 2) !== stateCode) {
    throw new AppError('VALIDATION_ERROR', {
      message: `The GSTIN starts with ${gstin.slice(0, 2)} but the state code is ${stateCode}.`,
      details: { issues: [{ path: 'gstin', message: 'GSTIN and state code do not match.' }] },
    });
  }

  // Invoice numbers carry the prefix: once an invoice is issued it is part of the legal numbering.
  const issued = await repo.hasIssuedInvoices(tx, actor.tenantId);
  if (input.invoicePrefix && input.invoicePrefix !== current.invoicePrefix && issued) {
    throw businessRule('The invoice prefix cannot change after the first invoice has been issued.');
  }

  const patch: repo.ProfilePatch = {};
  for (const [k, v] of Object.entries(input))
    if (v !== undefined) (patch as Record<string, unknown>)[k] = v;
  const changes = diff(
    current as unknown as Record<string, unknown>,
    patch as Record<string, unknown>,
  );
  if (Object.keys(changes).length === 0) return toProfile(current, !issued);

  const updated = await repo.updateProfile(tx, actor.tenantId, actor.userId, patch);
  await audit(tx, {
    action: 'update',
    entityType: 'tenant_profile',
    entityId: actor.tenantId,
    changes,
  });
  return toProfile(updated!, !issued);
}

export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

/** Replace the school's logo with an uploaded picture (JPEG, PNG or WebP, up to 2 MB). The old one is removed. */
export async function setLogo(
  tx: Tx,
  actor: Actor,
  bytes: Buffer,
  declaredType: string | undefined,
): Promise<TenantProfile> {
  // decided from the bytes, not the name or the header: a PDF or anything else is refused before it is stored
  const real = sniffMimeType(bytes);
  if (!real || real === 'application/pdf') {
    throw new AppError('UNSUPPORTED_FILE_TYPE', {
      message: 'The logo must be a JPEG, PNG or WebP picture.',
    });
  }
  const current = await repo.findProfile(tx, actor.tenantId);
  if (!current) throw new AppError('NOT_FOUND');
  const file = await storeUpload(tx, actor, {
    bytes,
    declaredType,
    fileName: 'logo',
    folder: 'branding',
  });
  const updated = await repo.updateProfile(tx, actor.tenantId, actor.userId, {
    logoFileId: file.id,
  });
  if (current.logoFileId) await removeFile(tx, actor, current.logoFileId);
  await audit(tx, {
    action: 'update',
    entityType: 'tenant_profile',
    entityId: actor.tenantId,
    changes: { logo: ['changed'] },
  });
  return toProfile(updated!, !(await repo.hasIssuedInvoices(tx, actor.tenantId)));
}

export async function removeLogo(tx: Tx, actor: Actor): Promise<TenantProfile> {
  const current = await repo.findProfile(tx, actor.tenantId);
  if (!current) throw new AppError('NOT_FOUND');
  if (!current.logoFileId)
    return toProfile(current, !(await repo.hasIssuedInvoices(tx, actor.tenantId)));
  const updated = await repo.updateProfile(tx, actor.tenantId, actor.userId, { logoFileId: null });
  await removeFile(tx, actor, current.logoFileId);
  await audit(tx, {
    action: 'update',
    entityType: 'tenant_profile',
    entityId: actor.tenantId,
    changes: { logo: ['removed'] },
  });
  return toProfile(updated!, !(await repo.hasIssuedInvoices(tx, actor.tenantId)));
}

/** A fresh short-lived address for the school's logo, for the public page. Null when there is none. */
export async function logoLink(tx: Tx, tenantId: string): Promise<string | null> {
  const p = await repo.findProfile(tx, tenantId);
  if (!p?.logoFileId) return null;
  return (
    await createDownloadLink(tx, { tenantId, userId: '', roles: [], scope: 'any' }, p.logoFileId)
  ).url;
}

export async function getUsage(tx: Tx, actor: Actor, tenant: TenantInfo): Promise<Usage> {
  const usage = await repo.findUsage(tx, actor.tenantId);
  const plan = await repo.findPlanSummary(tx, actor.tenantId);
  if (!usage || !plan) throw new AppError('NOT_FOUND');
  const trialEnds = plan.status === 'trialing' ? plan.trialEndsAt : null;
  return {
    plan: { code: plan.planCode, name: plan.planName },
    status: plan.status,
    trialEndsAt: trialEnds ? trialEnds.toISOString() : null,
    trialDaysLeft: trialEnds
      ? Math.max(0, Math.ceil((trialEnds.getTime() - Date.now()) / 86_400_000))
      : null,
    usage: {
      vehicles: usage.vehicles ?? 0,
      instructors: usage.instructors ?? 0,
      activeLearners: usage.activeLearners ?? 0,
    },
    limits: {
      maxVehicles: usage.maxVehicles,
      maxInstructors: usage.maxInstructors,
      maxActiveLearners: usage.maxActiveLearners,
    },
    features: tenant.features as Usage['features'],
  };
}

export async function getSetupChecklist(tx: Tx, actor: Actor): Promise<SetupChecklist> {
  const profile = await repo.findProfile(tx, actor.tenantId);
  const usage = await repo.findUsage(tx, actor.tenantId);
  const counts = await repo.checklistCounts(tx, actor.tenantId);
  const items: SetupChecklist['items'] = [
    {
      key: 'profile',
      title: 'Complete your school details',
      done: !!(profile?.city && profile.pincode && profile.phone),
      hint: 'Add your city, PIN code and phone number. Add your GSTIN to print it on invoices.',
    },
    {
      key: 'courses',
      title: 'Review your courses and prices',
      done: counts.courses > 0,
      hint: 'Your starter courses are ready. Adjust names, lesson counts and prices to match your school.',
    },
    {
      key: 'vehicles',
      title: 'Add your vehicles',
      done: (usage?.vehicles ?? 0) > 0,
      hint: 'Cars, scooters and simulators.',
    },
    {
      key: 'instructors',
      title: 'Add your instructors',
      done: (usage?.instructors ?? 0) > 0,
      hint: 'With their shifts and the vehicles they can teach.',
    },
    {
      key: 'team',
      title: 'Invite your team',
      done: counts.members > 1,
      hint: 'Office staff and managers sign in with their own accounts.',
    },
    {
      key: 'first_enquiry',
      title: 'Log your first enquiry',
      done: counts.enquiries > 0,
      hint: 'Every call, walk-in and WhatsApp message should land here.',
    },
  ];
  return { items, completed: items.filter((i) => i.done).length, total: items.length };
}

export interface SchoolIdentity {
  legalName: string;
  displayName: string;
  address: string;
  city: string | null;
  pincode: string | null;
  gstin: string | null;
  phone: string | null;
  timezone: string;
  brandColour: string | null;
  stateCode: string;
}

/** The school's details as printed on agreements and (later) invoices. */
export async function getSchoolIdentity(tx: Tx, tenantId: string): Promise<SchoolIdentity> {
  const p = await repo.findProfile(tx, tenantId);
  if (!p) throw new AppError('NOT_FOUND', { message: 'School profile not found.' });
  return {
    legalName: p.legalName,
    displayName: p.displayName,
    address: p.address,
    city: p.city,
    pincode: p.pincode,
    gstin: p.gstin,
    phone: p.phone,
    timezone: p.timezone,
    brandColour: p.brandColour,
    stateCode: p.stateCode,
  };
}
