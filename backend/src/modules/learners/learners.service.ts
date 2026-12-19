import {
  LEARNER_TRANSITIONS,
  ageInYears,
  businessDate,
  type Address,
  type AddGuardianInput,
  type CreateAddressInput,
  type CreateLearnerInput,
  type CreateLearnerResponse,
  type GuardianLink,
  type InviteResult,
  type Learner,
  type LearnerListQuery,
  type LearnerSummary,
  type TimelineEvent,
  type UpdateAddressInput,
  type UpdateGuardianLinkInput,
  type UpdateLearnerInput,
} from '@dsms/shared';
import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import type { TenantInfo } from '@/core/context/request-context';
import { audit, diff } from '@/core/audit/audit';
import { AppError, notFound } from '@/core/errors/app-error';
import { findPgError } from '@/core/errors/db-errors';
import { decodeCursor, pageOf } from '@/core/http/pagination';
import { inviteMember } from '@/modules/auth';
import { assertWithinPlanLimit, getAddressDefaults, getTenantTimezone } from '@/modules/tenants';
import * as repo from './learners.repository';

const num = (v: string | null): number | null => (v == null ? null : Number(v));

// ── mapping ─────────────────────────────────────────────────────────────────
const today = async (tx: Tx, tenantId: string) =>
  businessDate(new Date(), await getTenantTimezone(tx, tenantId));

function toSummary(r: repo.LearnerRow, todayStr: string): LearnerSummary {
  return {
    id: r.id,
    code: r.code ?? '',
    fullName: r.fullName,
    phone: r.phone,
    status: r.status,
    ageYears: r.dateOfBirth ? ageInYears(r.dateOfBirth, todayStr) : null,
    hasLogin: r.userId != null,
    createdAt: r.createdAt.toISOString(),
  };
}

const toAddress = (a: repo.AddressRow): Address => ({
  id: a.id,
  label: a.label,
  line1: a.line1,
  line2: a.line2,
  landmark: a.landmark,
  locality: a.locality,
  city: a.city,
  state: a.state,
  pincode: a.pincode,
  latitude: num(a.latitude),
  longitude: num(a.longitude),
  isDefaultPickup: a.isDefaultPickup,
});

type LinkRow = Awaited<ReturnType<typeof repo.linksFor>>[number];
const toGuardian = (l: LinkRow): GuardianLink => ({
  guardianId: l.guardianId,
  fullName: l.fullName,
  phone: l.phone,
  email: l.email,
  relationship: l.relationship,
  isPrimaryContact: l.isPrimaryContact,
  isPayer: l.isPayer,
  canViewProgress: l.canViewProgress,
  hasLogin: l.userId != null,
});

async function hydrate(tx: Tx, tenantId: string, rows: repo.LearnerRow[]): Promise<Learner[]> {
  const ids = rows.map((r) => r.id);
  const addresses = await repo.addressesFor(tx, tenantId, ids);
  const links = await repo.linksFor(tx, tenantId, ids);
  const todayStr = await today(tx, tenantId);
  return rows.map((r) => ({
    ...toSummary(r, todayStr),
    altPhone: r.altPhone,
    email: r.email,
    dateOfBirth: r.dateOfBirth,
    gender: r.gender,
    preferredLanguage: r.preferredLanguage,
    preferredInstructorGender: r.preferredInstructorGender,
    preferredTransmission: r.preferredTransmission,
    emergencyContactName: r.emergencyContactName,
    emergencyContactPhone: r.emergencyContactPhone,
    dataConsentAt: r.dataConsentAt ? r.dataConsentAt.toISOString() : null,
    marketingConsent: r.marketingConsent,
    notes: r.notes,
    sourceEnquiryId: r.sourceEnquiryId,
    addresses: addresses.filter((a) => a.learnerId === r.id).map(toAddress),
    guardians: links.filter((l) => l.learnerId === r.id).map(toGuardian),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

/** A learner record this person is allowed to see (their scope applied), or 404. */
async function loadVisible(tx: Tx, actor: Actor, id: string): Promise<repo.LearnerRow> {
  const row = await repo.findById(tx, actor.tenantId, id, repo.accessCondition(actor));
  if (!row) throw notFound('Learner not found.');
  return row;
}
/** For staff-only writes (route permission already requires scope `any`). */
async function load(tx: Tx, actor: Actor, id: string): Promise<repo.LearnerRow> {
  const row = await repo.findById(tx, actor.tenantId, id);
  if (!row) throw notFound('Learner not found.');
  return row;
}

const event = (
  tx: Tx,
  id: string,
  action: 'create' | 'update' | 'delete' | 'status_change',
  name: string,
  extra: Record<string, unknown> = {},
) => audit(tx, { action, entityType: 'learner', entityId: id, changes: { event: name, ...extra } });

// ── reading ─────────────────────────────────────────────────────────────────
export async function list(tx: Tx, actor: Actor, query: LearnerListQuery) {
  const access = repo.accessCondition(actor);
  const todayStr = await today(tx, actor.tenantId);
  if (query.q) {
    const rows = await repo.search(tx, actor.tenantId, query.q, {
      status: query.status,
      limit: query.limit,
      access,
    });
    return { data: rows.map((r) => toSummary(r, todayStr)), nextCursor: null };
  }
  const rows = await repo.listPage(tx, actor.tenantId, {
    status: query.status,
    cursor: decodeCursor(query.cursor),
    limit: query.limit,
    access,
  });
  const page = pageOf(rows, query.limit);
  return { data: page.data.map((r) => toSummary(r, todayStr)), nextCursor: page.nextCursor };
}

export async function get(tx: Tx, actor: Actor, id: string): Promise<Learner> {
  const row = await loadVisible(tx, actor, id);
  return (await hydrate(tx, actor.tenantId, [row]))[0]!;
}

/** The learner(s) this person IS or is the guardian of: the learner / parent app home. */
export async function mine(tx: Tx, actor: Actor): Promise<Learner[]> {
  const rows = await repo.listPage(tx, actor.tenantId, {
    cursor: undefined,
    limit: 50,
    extra: repo.myLearnersCondition(actor),
  });
  return hydrate(tx, actor.tenantId, rows.slice(0, 50));
}

// ── creating and editing ────────────────────────────────────────────────────
async function addAddress(
  tx: Tx,
  actor: Actor,
  learnerId: string,
  input: CreateAddressInput,
): Promise<repo.AddressRow> {
  const defaults = await getAddressDefaults(tx, actor.tenantId);
  const first = (await repo.countAddresses(tx, actor.tenantId, learnerId)) === 0;
  const makeDefault = input.isDefaultPickup || first; // the first address is the pickup address until told otherwise
  if (makeDefault) await repo.clearDefaultPickup(tx, actor.tenantId, learnerId);
  return repo.insertAddress(tx, {
    tenantId: actor.tenantId,
    learnerId,
    label: input.label,
    line1: input.line1,
    line2: input.line2,
    landmark: input.landmark,
    locality: input.locality,
    city: input.city ?? defaults.city,
    state: input.state ?? defaults.state,
    pincode: input.pincode,
    latitude: input.latitude == null ? null : String(input.latitude),
    longitude: input.longitude == null ? null : String(input.longitude),
    isDefaultPickup: makeDefault,
    createdBy: actor.userId,
    updatedBy: actor.userId,
  });
}

/** Reuse the guardian with this phone (one parent, several children), or create them; then link. */
async function linkGuardian(
  tx: Tx,
  actor: Actor,
  learnerId: string,
  input: AddGuardianInput,
): Promise<void> {
  let guardian = await repo.findGuardianByPhone(tx, actor.tenantId, input.phone);
  if (!guardian) {
    guardian = await repo.insertGuardian(tx, {
      tenantId: actor.tenantId,
      fullName: input.fullName,
      phone: input.phone,
      email: input.email,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    });
  }
  if (await repo.findLink(tx, actor.tenantId, learnerId, guardian.id)) {
    throw new AppError('CONFLICT', { message: 'This guardian is already linked to the learner.' });
  }
  if (input.isPrimaryContact) await repo.clearPrimaryContact(tx, actor.tenantId, learnerId);
  await repo.insertLink(tx, {
    tenantId: actor.tenantId,
    learnerId,
    guardianId: guardian.id,
    relationship: input.relationship,
    isPrimaryContact: input.isPrimaryContact,
    isPayer: input.isPayer,
    canViewProgress: input.canViewProgress,
  });
}

export async function create(
  tx: Tx,
  actor: Actor,
  input: CreateLearnerInput,
): Promise<CreateLearnerResponse> {
  const row = await repo.insert(tx, {
    tenantId: actor.tenantId,
    fullName: input.fullName,
    phone: input.phone,
    altPhone: input.altPhone,
    email: input.email,
    dateOfBirth: input.dateOfBirth,
    gender: input.gender,
    preferredLanguage: input.preferredLanguage,
    preferredInstructorGender: input.preferredInstructorGender,
    preferredTransmission: input.preferredTransmission,
    emergencyContactName: input.emergencyContactName,
    emergencyContactPhone: input.emergencyContactPhone,
    marketingConsent: input.marketingConsent,
    dataConsentAt: input.dataConsent ? new Date() : null,
    notes: input.notes,
    status: 'prospect',
    createdBy: actor.userId,
    updatedBy: actor.userId,
  });
  if (input.address) await addAddress(tx, actor, row.id, input.address);
  if (input.guardian) await linkGuardian(tx, actor, row.id, input.guardian);
  await event(tx, row.id, 'create', 'created', { code: row.code, fullName: row.fullName });

  const duplicates = await repo.findPhoneDuplicates(tx, actor.tenantId, row.phone, row.id);
  const learner = (await hydrate(tx, actor.tenantId, [row]))[0]!;
  return {
    ...learner,
    possibleDuplicates: duplicates.map((d) => ({
      id: d.id,
      code: d.code ?? '',
      fullName: d.fullName,
      status: d.status,
    })),
  };
}

export async function update(
  tx: Tx,
  actor: Actor,
  id: string,
  input: UpdateLearnerInput,
): Promise<Learner> {
  const current = await load(tx, actor, id);
  const { dataConsent, ...fields } = input;
  const patch: Partial<repo.LearnerInsert> = { ...fields, updatedBy: actor.userId };
  if (dataConsent && !current.dataConsentAt) patch.dataConsentAt = new Date();
  const changes = diff(
    current as unknown as Record<string, unknown>,
    fields as Record<string, unknown>,
  );
  if (patch.dataConsentAt) changes.dataConsentAt = [null, patch.dataConsentAt.toISOString()];
  const updated = await repo.update(tx, actor.tenantId, id, patch);
  if (Object.keys(changes).length) await event(tx, id, 'update', 'updated', { fields: changes });
  return (await hydrate(tx, actor.tenantId, [updated!]))[0]!;
}

/**
 * prospect → active (the learner now counts toward the plan's active-learner limit) → completed / inactive.
 * Enrollment calls `activateLearner`; staff can also move a learner to inactive or back.
 */
export async function setStatus(
  tx: Tx,
  actor: Actor,
  id: string,
  status: 'active' | 'inactive' | 'completed',
): Promise<Learner> {
  const current = await load(tx, actor, id);
  if (current.status === status) return (await hydrate(tx, actor.tenantId, [current]))[0]!;
  if (!LEARNER_TRANSITIONS[current.status].includes(status)) {
    throw new AppError('BUSINESS_RULE', {
      message: `A learner who is ${current.status} cannot become ${status}.`,
    });
  }
  if (status === 'active') await assertWithinPlanLimit(tx, actor.tenantId, 'active_learners');
  const updated = await repo.update(tx, actor.tenantId, id, { status, updatedBy: actor.userId });
  await event(tx, id, 'status_change', 'status_changed', { from: current.status, to: status });
  return (await hydrate(tx, actor.tenantId, [updated!]))[0]!;
}

/** For the enrollments module: make a learner active when they enrol (no-op if already active). */
export async function activateLearner(tx: Tx, actor: Actor, id: string): Promise<void> {
  const current = await load(tx, actor, id);
  if (current.status !== 'active') await setStatus(tx, actor, id, 'active');
}

export async function remove(tx: Tx, actor: Actor, id: string): Promise<void> {
  const current = await load(tx, actor, id);
  if (await repo.hasHistory(tx, actor.tenantId, id)) {
    throw new AppError('CONFLICT', {
      message:
        'This learner has enrollments, lessons or invoices. Mark them inactive instead of deleting.',
    });
  }
  await repo.update(tx, actor.tenantId, id, { deletedAt: new Date(), updatedBy: actor.userId });
  await event(tx, id, 'delete', 'deleted', { code: current.code });
}

// ── addresses ───────────────────────────────────────────────────────────────
export async function createAddress(
  tx: Tx,
  actor: Actor,
  learnerId: string,
  input: CreateAddressInput,
): Promise<Address> {
  await load(tx, actor, learnerId);
  const a = await addAddress(tx, actor, learnerId, input);
  await event(tx, learnerId, 'update', 'address_added', { address: `${a.line1}, ${a.pincode}` });
  return toAddress(a);
}

export async function updateAddress(
  tx: Tx,
  actor: Actor,
  learnerId: string,
  addressId: string,
  input: UpdateAddressInput,
): Promise<Address> {
  await load(tx, actor, learnerId);
  const current = await repo.findAddress(tx, actor.tenantId, learnerId, addressId);
  if (!current) throw notFound('Address not found.');
  const { latitude, longitude, ...rest } = input;
  const patch: Partial<repo.AddressInsert> = { ...rest, updatedBy: actor.userId };
  if (latitude !== undefined) patch.latitude = latitude == null ? null : String(latitude);
  if (longitude !== undefined) patch.longitude = longitude == null ? null : String(longitude);
  if (input.isDefaultPickup === true) await repo.clearDefaultPickup(tx, actor.tenantId, learnerId);
  const updated = await repo.updateAddress(tx, actor.tenantId, addressId, patch);
  await event(tx, learnerId, 'update', 'address_updated', {
    fields: diff(current as unknown as Record<string, unknown>, rest as Record<string, unknown>),
  });
  return toAddress(updated!);
}

export async function deleteAddress(
  tx: Tx,
  actor: Actor,
  learnerId: string,
  addressId: string,
): Promise<void> {
  await load(tx, actor, learnerId);
  const current = await repo.findAddress(tx, actor.tenantId, learnerId, addressId);
  if (!current) throw notFound('Address not found.');
  await repo.deleteAddress(tx, actor.tenantId, addressId);
  await event(tx, learnerId, 'update', 'address_removed', {
    address: `${current.line1}, ${current.pincode}`,
  });
}

// ── guardians ───────────────────────────────────────────────────────────────
export async function addGuardian(
  tx: Tx,
  actor: Actor,
  learnerId: string,
  input: AddGuardianInput,
): Promise<GuardianLink[]> {
  await load(tx, actor, learnerId);
  await linkGuardian(tx, actor, learnerId, input);
  await event(tx, learnerId, 'update', 'guardian_added', {
    guardian: input.fullName,
    relationship: input.relationship,
  });
  return (await repo.linksFor(tx, actor.tenantId, [learnerId])).map(toGuardian);
}

export async function updateGuardianLink(
  tx: Tx,
  actor: Actor,
  learnerId: string,
  guardianId: string,
  input: UpdateGuardianLinkInput,
): Promise<GuardianLink[]> {
  await load(tx, actor, learnerId);
  const link = await repo.findLink(tx, actor.tenantId, learnerId, guardianId);
  if (!link) throw notFound('Guardian not linked to this learner.');
  if (input.isPrimaryContact) await repo.clearPrimaryContact(tx, actor.tenantId, learnerId);
  await repo.updateLink(tx, actor.tenantId, learnerId, guardianId, input);
  await event(tx, learnerId, 'update', 'guardian_updated', {
    fields: diff(link as unknown as Record<string, unknown>, input as Record<string, unknown>),
  });
  return (await repo.linksFor(tx, actor.tenantId, [learnerId])).map(toGuardian);
}

export async function removeGuardian(
  tx: Tx,
  actor: Actor,
  learnerId: string,
  guardianId: string,
): Promise<void> {
  await load(tx, actor, learnerId);
  const link = await repo.findLink(tx, actor.tenantId, learnerId, guardianId);
  if (!link) throw notFound('Guardian not linked to this learner.');
  await repo.deleteLink(tx, actor.tenantId, learnerId, guardianId);
  await event(tx, learnerId, 'update', 'guardian_removed', { guardianId });
}

// ── logins ──────────────────────────────────────────────────────────────────
/** Give the learner a login (phone + one-time code) so they can book lessons, see progress and pay. */
export async function inviteLearner(
  tx: Tx,
  actor: Actor,
  tenant: TenantInfo,
  id: string,
): Promise<InviteResult> {
  const row = await load(tx, actor, id);
  if (await repo.hasLoginOnPhone(tx, actor.tenantId, row.phone, id)) {
    throw new AppError('CONFLICT', {
      message:
        'Another learner of this school (for example a sibling) already signs in with this phone number. Give this learner their own number.',
    });
  }
  const r = await inviteMember({
    tenantId: actor.tenantId,
    schoolName: tenant.name,
    schoolSlug: tenant.slug,
    fullName: row.fullName,
    phone: row.phone,
    email: row.email,
    role: 'learner',
    invitedBy: actor.userId,
  });
  if (row.userId !== r.userId) {
    try {
      await repo.update(tx, actor.tenantId, id, { userId: r.userId, updatedBy: actor.userId });
    } catch (err) {
      if (findPgError(err)?.code === '23505')
        throw new AppError('CONFLICT', {
          message: 'This phone number already signs in as another learner of this school.',
        });
      throw err;
    }
  }
  await event(tx, id, 'update', 'login_invited', { phone: row.phone });
  return { userId: r.userId, phone: row.phone, outcome: r.outcome };
}

export async function inviteGuardian(
  tx: Tx,
  actor: Actor,
  tenant: TenantInfo,
  learnerId: string,
  guardianId: string,
): Promise<InviteResult> {
  await load(tx, actor, learnerId);
  const link = await repo.findLink(tx, actor.tenantId, learnerId, guardianId);
  const guardian = link ? await repo.findGuardianById(tx, actor.tenantId, guardianId) : undefined;
  if (!guardian) throw notFound('Guardian not linked to this learner.');
  const r = await inviteMember({
    tenantId: actor.tenantId,
    schoolName: tenant.name,
    schoolSlug: tenant.slug,
    fullName: guardian.fullName,
    phone: guardian.phone,
    email: guardian.email,
    role: 'guardian',
    invitedBy: actor.userId,
  });
  if (guardian.userId !== r.userId)
    await repo.setGuardianUser(tx, actor.tenantId, guardianId, r.userId);
  await event(tx, learnerId, 'update', 'guardian_login_invited', { guardian: guardian.fullName });
  return { userId: r.userId, phone: guardian.phone, outcome: r.outcome };
}

// ── timeline ────────────────────────────────────────────────────────────────
/**
 * Other modules add their own history (enquiry follow-ups, enrollments, lessons, payments) with registerTimelineSource,
 * so the learners module never imports them (no circular dependencies).
 */
export type TimelineSource = (
  tx: Tx,
  actor: Actor,
  learner: { id: string; sourceEnquiryId: string | null },
) => Promise<TimelineEvent[]>;
const sources: TimelineSource[] = [];
export function registerTimelineSource(source: TimelineSource): void {
  if (!sources.includes(source)) sources.push(source);
}

const EVENT_TITLES: Record<string, string> = {
  created: 'Learner added',
  created_from_enquiry: 'Learner created from enquiry',
  updated: 'Details updated',
  status_changed: 'Status changed',
  address_added: 'Address added',
  address_updated: 'Address updated',
  address_removed: 'Address removed',
  guardian_added: 'Guardian added',
  guardian_updated: 'Guardian details changed',
  guardian_removed: 'Guardian removed',
  login_invited: 'Invited to sign in',
  guardian_login_invited: 'Guardian invited to sign in',
  deleted: 'Learner deleted',
};

function describe(name: string, c: Record<string, unknown>): string | null {
  if (name === 'status_changed') return `${c.from} → ${c.to}`;
  if (c.fields && typeof c.fields === 'object') return Object.keys(c.fields).join(', ');
  const bits = [c.fullName, c.address, c.guardian, c.relationship].filter(Boolean);
  return bits.length ? bits.join(' · ') : null;
}

export async function timeline(tx: Tx, actor: Actor, id: string): Promise<TimelineEvent[]> {
  const learner = await loadVisible(tx, actor, id);
  const audits = await repo.auditEventsFor(tx, actor.tenantId, id);
  const own: TimelineEvent[] = audits.map((a) => {
    const c = (a.changes ?? {}) as Record<string, unknown>;
    const name = String(c.event ?? 'updated');
    return {
      at: a.at.toISOString(),
      type: name,
      title: EVENT_TITLES[name] ?? name,
      detail: describe(name, c),
      actor: a.actorId ? { id: a.actorId, fullName: a.actorName ?? '' } : null,
    };
  });
  const external: TimelineEvent[] = [];
  for (const source of sources)
    external.push(...(await source(tx, actor, { id, sourceEnquiryId: learner.sourceEnquiryId })));
  return [...own, ...external].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 200);
}

// ── for the enquiries module ────────────────────────────────────────────────
export interface EnquirySeed {
  enquiryId: string;
  fullName: string;
  phone: string;
  altPhone: string | null;
  email: string | null;
  dateOfBirth: string | null;
  preferredInstructorGender: 'any' | 'female' | 'male';
  pickupAddressText: string | null;
  enquirerName: string | null;
  enquirerRelationship: AddGuardianInput['relationship'] | null;
}

/**
 * Turn an enquiry into a prospect learner without re-typing anything (PLAN.md R1.4). A father who walked in for his son
 * becomes the son's guardian, primary contact and payer. A PIN code found in the pickup text creates the pickup address.
 */
export async function createProspectFromEnquiry(
  tx: Tx,
  actor: Actor,
  seed: EnquirySeed,
): Promise<string> {
  const row = await repo.insert(tx, {
    tenantId: actor.tenantId,
    fullName: seed.fullName,
    phone: seed.phone,
    altPhone: seed.altPhone,
    email: seed.email,
    dateOfBirth: seed.dateOfBirth,
    preferredInstructorGender: seed.preferredInstructorGender,
    status: 'prospect',
    sourceEnquiryId: seed.enquiryId,
    createdBy: actor.userId,
    updatedBy: actor.userId,
  });
  const pin = seed.pickupAddressText?.match(/\b[1-9]\d{5}\b/)?.[0];
  if (seed.pickupAddressText && pin) {
    await addAddress(tx, actor, row.id, {
      label: 'home',
      line1: seed.pickupAddressText.slice(0, 200),
      line2: null,
      landmark: null,
      locality: null,
      pincode: pin,
      latitude: null,
      longitude: null,
      isDefaultPickup: true,
    });
  }
  if (seed.enquirerName && seed.enquirerRelationship) {
    await linkGuardian(tx, actor, row.id, {
      fullName: seed.enquirerName,
      phone: seed.phone,
      email: null,
      relationship: seed.enquirerRelationship,
      isPrimaryContact: true,
      isPayer: true,
      canViewProgress: true,
    });
  }
  await event(tx, row.id, 'create', 'created_from_enquiry', {
    code: row.code,
    fullName: row.fullName,
  });
  return row.id;
}

/** Minimal read for other modules. */
export const getLearnerBasics = (tx: Tx, tenantId: string, id: string) =>
  repo.findById(tx, tenantId, id);

/**
 * For other modules (documents, enrollments, lessons...): the learner, if this person may see them, else a 404.
 * Applies the same scope rules as the learners API (staff all; learner own; guardian linked children).
 */
export const assertLearnerVisible = (tx: Tx, actor: Actor, id: string) =>
  loadVisible(tx, actor, id);

export interface LearnerForEnrollment {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  dateOfBirth: string | null;
  status: 'prospect' | 'active' | 'inactive' | 'completed';
  userId: string | null;
  sourceEnquiryId: string | null;
  guardians: {
    guardianId: string;
    fullName: string;
    phone: string;
    userId: string | null;
    isPayer: boolean;
  }[];
}

/** What the enrollment flow needs to know about a learner and their guardians (no scope check: callers are staff-side). */
export async function getLearnerForEnrollment(
  tx: Tx,
  tenantId: string,
  id: string,
): Promise<LearnerForEnrollment | null> {
  const row = await repo.findById(tx, tenantId, id);
  if (!row) return null;
  const links = await repo.linksFor(tx, tenantId, [id]);
  return {
    id: row.id,
    code: row.code ?? '',
    fullName: row.fullName,
    phone: row.phone,
    dateOfBirth: row.dateOfBirth,
    status: row.status,
    userId: row.userId,
    sourceEnquiryId: row.sourceEnquiryId,
    guardians: links.map((l) => ({
      guardianId: l.guardianId,
      fullName: l.fullName,
      phone: l.phone,
      userId: l.userId,
      isPayer: l.isPayer,
    })),
  };
}

/** SQL condition for "learners this person may see" (join the learners table first): used by lists in other modules. */
export const learnerAccessCondition = (actor: Actor) => repo.accessCondition(actor);

/** For other modules: the address must belong to this learner (the database only checks it is in the same school). */
export async function assertLearnerAddress(
  tx: Tx,
  tenantId: string,
  learnerId: string,
  addressId: string,
): Promise<void> {
  const a = await repo.findAddress(tx, tenantId, learnerId, addressId);
  if (!a)
    throw new AppError('BUSINESS_RULE', {
      message: "That address is not one of this learner's addresses.",
    });
}
