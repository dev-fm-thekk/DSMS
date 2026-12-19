import {
  ENQUIRY_STATUSES,
  ENQUIRY_TRANSITIONS,
  businessDate,
  dayRange,
  type CreateEnquiryInput,
  type CreateEnquiryResponse,
  type Enquiry,
  type EnquiryActivity,
  type EnquiryDetail,
  type EnquiryLearnerLink,
  type EnquiryListQuery,
  type LogActivityInput,
  type PipelineSummary,
  type PublicEnquiryInput,
  type TimelineEvent,
  type UpdateEnquiryInput,
} from '@dsms/shared';
import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import { audit, diff } from '@/core/audit/audit';
import { AppError, notFound } from '@/core/errors/app-error';
import { decodeCursor, pageOf } from '@/core/http/pagination';
import {
  createProspectFromEnquiry,
  getLearnerBasics,
  registerTimelineSource,
} from '@/modules/learners';
import { getTenantTimezone } from '@/modules/tenants';
import * as repo from './enquiries.repository';

type Status = (typeof ENQUIRY_STATUSES)[number];
const num = (v: string | null): number | null => (v == null ? null : Number(v));
const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);
const isClosed = (s: Status) => repo.CLOSED.includes(s);

function toEnquiry(r: repo.EnquiryWithNames, now: Date): Enquiry {
  return {
    id: r.id,
    code: r.code ?? '',
    status: r.status,
    fullName: r.fullName,
    phone: r.phone,
    altPhone: r.altPhone,
    email: r.email,
    source: r.source,
    interestedCourse:
      r.interestedCourseId && r.courseCode
        ? { id: r.interestedCourseId, code: r.courseCode, name: r.courseName ?? r.courseCode }
        : null,
    vehicleTypeInterest: r.vehicleTypeInterest as Enquiry['vehicleTypeInterest'],
    hasLearnerLicence: r.hasLearnerLicence,
    hasDrivingLicence: r.hasDrivingLicence,
    dateOfBirth: r.dateOfBirth,
    preferredTime: r.preferredTime,
    preferredInstructorGender: r.preferredInstructorGender,
    pickupRequired: r.pickupRequired,
    pickupAddressText: r.pickupAddressText,
    pickupLatitude: num(r.pickupLatitude),
    pickupLongitude: num(r.pickupLongitude),
    enquirerName: r.enquirerName,
    enquirerRelationship: r.enquirerRelationship,
    assignedTo: r.assignedTo ? { id: r.assignedTo, fullName: r.assigneeName ?? '' } : null,
    nextFollowUpAt: iso(r.nextFollowUpAt),
    isOverdue: !isClosed(r.status) && !!r.nextFollowUpAt && r.nextFollowUpAt < now,
    lostReason: r.lostReason,
    lostNotes: r.lostNotes,
    learnerId: r.learnerId,
    convertedAt: iso(r.convertedAt),
    notes: r.notes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

async function load(tx: Tx, actor: Actor, id: string): Promise<repo.EnquiryWithNames> {
  const row = await repo.findById(tx, actor.tenantId, id);
  if (!row) throw notFound('Enquiry not found.');
  return row;
}

async function validateRefs(
  tx: Tx,
  tenantId: string,
  v: { interestedCourseId?: string | null; assignedTo?: string | null },
) {
  const issues: { path: string; message: string }[] = [];
  if (v.interestedCourseId && !(await repo.courseIsActive(tx, tenantId, v.interestedCourseId))) {
    issues.push({
      path: 'interestedCourseId',
      message: 'That course does not exist or is not active.',
    });
  }
  if (v.assignedTo && !(await repo.isStaffMember(tx, tenantId, v.assignedTo))) {
    issues.push({
      path: 'assignedTo',
      message: "Enquiries can only be assigned to the school's staff.",
    });
  }
  if (issues.length) throw new AppError('VALIDATION_ERROR', { details: { in: 'body', issues } });
}

// ── reading ─────────────────────────────────────────────────────────────────
export async function list(tx: Tx, actor: Actor, q: EnquiryListQuery) {
  const now = new Date();
  const filter: repo.ListFilter = { q: q.q, status: q.status, open: q.open, source: q.source };
  if (q.assignedTo) filter.assignedTo = q.assignedTo === 'me' ? actor.userId : q.assignedTo;
  if (q.followUp) {
    if (q.followUp === 'overdue') filter.overdueBefore = now;
    else {
      const tz = await getTenantTimezone(tx, actor.tenantId);
      const { start, end } = dayRange(businessDate(now, tz), tz);
      filter.dueBetween = { from: start, to: end };
    }
  }
  const rows = await repo.listPage(tx, actor.tenantId, filter, decodeCursor(q.cursor), q.limit);
  const page = pageOf(rows, q.limit);
  return { data: page.data.map((r) => toEnquiry(r, now)), nextCursor: page.nextCursor };
}

const toActivity = (
  a: Awaited<ReturnType<typeof repo.activitiesFor>>[number],
): EnquiryActivity => ({
  id: a.id,
  type: a.type,
  notes: a.notes,
  fromStatus: a.fromStatus,
  toStatus: a.toStatus,
  nextFollowUpAt: iso(a.nextFollowUpAt),
  performedBy: a.performerId ? { id: a.performerId, fullName: a.performerName ?? '' } : null,
  performedAt: a.performedAt.toISOString(),
});

export async function get(tx: Tx, actor: Actor, id: string): Promise<EnquiryDetail> {
  const row = await load(tx, actor, id);
  const activities = await repo.activitiesFor(tx, actor.tenantId, id);
  return { ...toEnquiry(row, new Date()), activities: activities.map(toActivity) };
}

export async function summary(tx: Tx, actor: Actor): Promise<PipelineSummary> {
  const now = new Date();
  const tz = await getTenantTimezone(tx, actor.tenantId);
  const { start, end } = dayRange(businessDate(now, tz), tz);
  const s = await repo.summary(
    tx,
    actor.tenantId,
    now,
    start,
    end,
    new Date(now.getTime() - 30 * 86_400_000),
  );
  const byStatus = Object.fromEntries(
    ENQUIRY_STATUSES.map((st) => [st, 0]),
  ) as PipelineSummary['byStatus'];
  for (const r of s.byStatus) byStatus[r.status] = r.n;
  return {
    byStatus,
    open: ENQUIRY_STATUSES.filter((st) => !isClosed(st)).reduce((n, st) => n + byStatus[st], 0),
    overdueFollowUps: s.overdue,
    dueToday: s.dueToday,
    unassigned: s.unassigned,
    last30Days: { created: s.created, converted: s.converted },
  };
}

// ── creating and editing ────────────────────────────────────────────────────
function insertValues(tenantId: string, i: CreateEnquiryInput) {
  return {
    tenantId,
    fullName: i.fullName,
    phone: i.phone,
    altPhone: i.altPhone,
    email: i.email,
    source: i.source,
    interestedCourseId: i.interestedCourseId,
    vehicleTypeInterest: i.vehicleTypeInterest,
    hasLearnerLicence: i.hasLearnerLicence,
    hasDrivingLicence: i.hasDrivingLicence,
    dateOfBirth: i.dateOfBirth,
    preferredTime: i.preferredTime,
    preferredInstructorGender: i.preferredInstructorGender,
    pickupRequired: i.pickupRequired,
    pickupAddressText: i.pickupAddressText,
    pickupLatitude: i.pickupLatitude == null ? null : String(i.pickupLatitude),
    pickupLongitude: i.pickupLongitude == null ? null : String(i.pickupLongitude),
    enquirerName: i.enquirerName,
    enquirerRelationship: i.enquirerRelationship,
    nextFollowUpAt: i.nextFollowUpAt ? new Date(i.nextFollowUpAt) : null,
    notes: i.notes,
  };
}

export async function create(
  tx: Tx,
  actor: Actor,
  input: CreateEnquiryInput,
): Promise<CreateEnquiryResponse> {
  await validateRefs(tx, actor.tenantId, input);
  const created = await repo.insert(tx, {
    ...insertValues(actor.tenantId, input),
    status: 'new',
    assignedTo: input.assignedTo ?? actor.userId, // whoever takes the call owns it until reassigned
    createdBy: actor.userId,
    updatedBy: actor.userId,
  });
  await audit(tx, {
    action: 'create',
    entityType: 'enquiry',
    entityId: created.id,
    changes: { code: created.code, source: input.source },
  });

  const hits = await repo.phoneDuplicates(tx, actor.tenantId, input.phone, created.id);
  const row = (await repo.findById(tx, actor.tenantId, created.id))!;
  return {
    ...toEnquiry(row, new Date()),
    possibleDuplicates: [
      ...hits.enquiryHits.map((h) => ({
        kind: 'enquiry' as const,
        id: h.id,
        code: h.code ?? '',
        fullName: h.fullName,
        status: h.status,
      })),
      ...hits.learnerHits.map((h) => ({
        kind: 'learner' as const,
        id: h.id,
        code: h.code ?? '',
        fullName: h.fullName,
        status: h.status,
      })),
    ],
  };
}

/** The public form on a school's website. No signed-in person: the enquiry lands unassigned with source "website". */
export async function createPublic(
  tx: Tx,
  tenantId: string,
  input: PublicEnquiryInput,
): Promise<{ reference: string }> {
  await validateRefs(tx, tenantId, { interestedCourseId: input.interestedCourseId });
  const created = await repo.insert(tx, {
    tenantId,
    fullName: input.fullName,
    phone: input.phone,
    email: input.email ?? null,
    source: 'website',
    status: 'new',
    interestedCourseId: input.interestedCourseId ?? null,
    vehicleTypeInterest: input.vehicleTypeInterest ?? null,
    hasLearnerLicence: input.hasLearnerLicence ?? null,
    preferredTime: input.preferredTime ?? null,
    pickupRequired: input.pickupRequired ?? false,
    pickupAddressText: input.pickupAddressText ?? null,
    notes: input.message ?? null,
  });
  await audit(tx, {
    action: 'create',
    entityType: 'enquiry',
    entityId: created.id,
    tenantId,
    changes: { code: created.code, source: 'website' },
  });
  return { reference: created.code ?? '' };
}

export async function update(
  tx: Tx,
  actor: Actor,
  id: string,
  input: UpdateEnquiryInput,
): Promise<Enquiry> {
  const current = await load(tx, actor, id);
  await validateRefs(tx, actor.tenantId, input);
  const patch: Partial<repo.EnquiryInsert> = { updatedBy: actor.userId };
  const { pickupLatitude, pickupLongitude, nextFollowUpAt, ...rest } = input;
  Object.assign(patch, rest);
  if (pickupLatitude !== undefined)
    patch.pickupLatitude = pickupLatitude == null ? null : String(pickupLatitude);
  if (pickupLongitude !== undefined)
    patch.pickupLongitude = pickupLongitude == null ? null : String(pickupLongitude);
  if (nextFollowUpAt !== undefined)
    patch.nextFollowUpAt = nextFollowUpAt ? new Date(nextFollowUpAt) : null;

  const changes = diff(
    current as unknown as Record<string, unknown>,
    { ...rest, nextFollowUpAt: patch.nextFollowUpAt } as Record<string, unknown>,
  );
  await repo.update(tx, actor.tenantId, id, patch);
  if (Object.keys(changes).length)
    await audit(tx, { action: 'update', entityType: 'enquiry', entityId: id, changes });
  return toEnquiry((await repo.findById(tx, actor.tenantId, id))!, new Date());
}

// ── the pipeline ────────────────────────────────────────────────────────────
function assertTransition(from: Status, to: Status): void {
  if (!ENQUIRY_TRANSITIONS[from].includes(to)) {
    throw new AppError('BUSINESS_RULE', {
      message: `An enquiry that is ${from.replace('_', ' ')} cannot become ${to.replace('_', ' ')}.`,
      details: { from, to },
    });
  }
}

const CONTACT_TYPES = ['call', 'whatsapp', 'sms', 'email', 'visit'];

export async function logActivity(
  tx: Tx,
  actor: Actor,
  id: string,
  input: LogActivityInput,
): Promise<EnquiryDetail> {
  const current = await load(tx, actor, id);
  const from = current.status;

  // a real contact moves a new lead to "contacted"; asking to be chased later makes it "follow up"
  let to: Status | undefined = input.status;
  if (!to && input.nextFollowUpAt && (from === 'new' || from === 'contacted')) to = 'follow_up';
  if (!to && CONTACT_TYPES.includes(input.type) && from === 'new') to = 'contacted';
  if (to && to !== from) assertTransition(from, to);
  else to = undefined;

  const next =
    input.nextFollowUpAt === undefined
      ? undefined
      : input.nextFollowUpAt
        ? new Date(input.nextFollowUpAt)
        : null;
  await repo.insertActivity(tx, {
    tenantId: actor.tenantId,
    enquiryId: id,
    activityType: input.type,
    notes: input.notes ?? null,
    fromStatus: to ? from : null,
    toStatus: to ?? null,
    nextFollowUpAt: next ?? null,
    performedBy: actor.userId,
  });
  const patch: Partial<repo.EnquiryInsert> = { updatedBy: actor.userId };
  if (to) patch.status = to;
  if (next !== undefined) patch.nextFollowUpAt = next;
  await repo.update(tx, actor.tenantId, id, patch);
  return get(tx, actor, id);
}

export async function markLost(
  tx: Tx,
  actor: Actor,
  id: string,
  reason: NonNullable<repo.EnquiryRow['lostReason']>,
  notes?: string,
): Promise<EnquiryDetail> {
  const current = await load(tx, actor, id);
  assertTransition(current.status, 'lost');
  await repo.update(tx, actor.tenantId, id, {
    status: 'lost',
    lostReason: reason,
    lostNotes: notes ?? null,
    nextFollowUpAt: null,
    updatedBy: actor.userId,
  });
  await repo.insertActivity(tx, {
    tenantId: actor.tenantId,
    enquiryId: id,
    activityType: 'status_change',
    notes: notes ?? null,
    fromStatus: current.status,
    toStatus: 'lost',
    performedBy: actor.userId,
  });
  await audit(tx, {
    action: 'status_change',
    entityType: 'enquiry',
    entityId: id,
    changes: { status: [current.status, 'lost'], reason },
  });
  return get(tx, actor, id);
}

export async function reopen(
  tx: Tx,
  actor: Actor,
  id: string,
  notes?: string,
  nextFollowUpAt?: string | null,
): Promise<EnquiryDetail> {
  const current = await load(tx, actor, id);
  if (current.status !== 'lost')
    throw new AppError('BUSINESS_RULE', { message: 'Only a lost enquiry can be reopened.' });
  await repo.update(tx, actor.tenantId, id, {
    status: 'follow_up',
    lostReason: null,
    lostNotes: null,
    nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt) : null,
    updatedBy: actor.userId,
  });
  await repo.insertActivity(tx, {
    tenantId: actor.tenantId,
    enquiryId: id,
    activityType: 'status_change',
    notes: notes ?? null,
    fromStatus: 'lost',
    toStatus: 'follow_up',
    performedBy: actor.userId,
  });
  await audit(tx, {
    action: 'status_change',
    entityType: 'enquiry',
    entityId: id,
    changes: { status: ['lost', 'follow_up'] },
  });
  return get(tx, actor, id);
}

/** System moves driven by other modules (scheduling: trials, enrollments: converted). Validates against the same table. */
async function systemMove(
  tx: Tx,
  actor: Actor,
  id: string,
  to: Status,
  extra: Partial<repo.EnquiryInsert> = {},
  note?: string,
): Promise<void> {
  const current = await load(tx, actor, id);
  if (current.status === to) return; // idempotent
  assertTransition(current.status, to);
  await repo.update(tx, actor.tenantId, id, {
    status: to,
    nextFollowUpAt: null,
    updatedBy: actor.userId,
    ...extra,
  });
  await repo.insertActivity(tx, {
    tenantId: actor.tenantId,
    enquiryId: id,
    activityType: 'status_change',
    notes: note ?? null,
    fromStatus: current.status,
    toStatus: to,
    performedBy: actor.userId,
  });
  await audit(tx, {
    action: 'status_change',
    entityType: 'enquiry',
    entityId: id,
    changes: { status: [current.status, to] },
  });
}

export const markTrialScheduled = (tx: Tx, actor: Actor, id: string) =>
  systemMove(tx, actor, id, 'trial_scheduled', {}, 'Trial lesson booked');
export const markTrialCompleted = (tx: Tx, actor: Actor, id: string) =>
  systemMove(tx, actor, id, 'trial_completed', {}, 'Trial lesson completed');
export const markConverted = (tx: Tx, actor: Actor, id: string, learnerId: string) =>
  systemMove(tx, actor, id, 'converted', { convertedAt: new Date(), learnerId }, 'Enrolled');

/** For enrollments: convert the learner's source enquiry, but quietly do nothing if it is already converted or lost. */
export async function markConvertedIfOpen(
  tx: Tx,
  actor: Actor,
  id: string,
  learnerId: string,
): Promise<void> {
  const e = await repo.findById(tx, actor.tenantId, id);
  if (!e || repo.CLOSED.includes(e.status)) return;
  await systemMove(tx, actor, id, 'converted', { convertedAt: new Date(), learnerId }, 'Enrolled');
}

/**
 * Create the prospect learner from this enquiry (nothing typed twice); safe to call again.
 * With `existingLearnerId` the enquiry is attached to a learner the school already has (the same person
 * enquiring again), so no second record is made.
 */
export async function createLearner(
  tx: Tx,
  actor: Actor,
  id: string,
  existingLearnerId?: string,
): Promise<EnquiryLearnerLink> {
  const e = await load(tx, actor, id);
  if (e.learnerId) return { learnerId: e.learnerId, created: false };
  if (e.status === 'lost')
    throw new AppError('BUSINESS_RULE', { message: 'Reopen the lost enquiry first.' });
  if (existingLearnerId) {
    const existing = await getLearnerBasics(tx, actor.tenantId, existingLearnerId);
    if (!existing || existing.deletedAt)
      throw new AppError('NOT_FOUND', { message: 'Learner not found.' });
    await repo.update(tx, actor.tenantId, id, { learnerId: existing.id, updatedBy: actor.userId });
    await audit(tx, {
      action: 'update',
      entityType: 'enquiry',
      entityId: id,
      changes: { learnerId: [null, existing.id], linkedToExisting: true },
    });
    return { learnerId: existing.id, created: false };
  }
  const learnerId = await createProspectFromEnquiry(tx, actor, {
    enquiryId: id,
    fullName: e.fullName,
    phone: e.phone,
    altPhone: e.altPhone,
    email: e.email,
    dateOfBirth: e.dateOfBirth,
    preferredInstructorGender: e.preferredInstructorGender,
    pickupAddressText: e.pickupAddressText,
    enquirerName: e.enquirerName,
    enquirerRelationship: e.enquirerRelationship,
  });
  await repo.update(tx, actor.tenantId, id, { learnerId, updatedBy: actor.userId });
  await audit(tx, {
    action: 'update',
    entityType: 'enquiry',
    entityId: id,
    changes: { learnerId: [null, learnerId] },
  });
  return { learnerId, created: true };
}

// ── learner timeline ────────────────────────────────────────────────────────
const ACTIVITY_TITLES: Record<string, string> = {
  call: 'Call logged',
  whatsapp: 'WhatsApp logged',
  sms: 'SMS logged',
  email: 'Email logged',
  visit: 'Walk-in logged',
  note: 'Note added',
  status_change: 'Enquiry status changed',
};

/** Adds the enquiry's history (how they found us and every follow-up) to the learner's timeline. */
export function registerEnquiryTimeline(): void {
  registerTimelineSource(async (tx, actor, learner): Promise<TimelineEvent[]> => {
    if (!learner.sourceEnquiryId) return [];
    const e = await repo.findById(tx, actor.tenantId, learner.sourceEnquiryId);
    if (!e) return [];
    const acts = await repo.activitiesForEnquiry(tx, actor.tenantId, e.id);
    return [
      {
        at: e.createdAt.toISOString(),
        type: 'enquiry_received',
        title: `Enquiry received (${e.source.replace('_', ' ')})`,
        detail: e.code,
        actor: null,
      },
      ...acts.map((a) => ({
        at: a.performedAt.toISOString(),
        type: `enquiry_${a.type}`,
        title: ACTIVITY_TITLES[a.type] ?? a.type,
        detail: a.notes ?? (a.toStatus ? `→ ${a.toStatus.replace('_', ' ')}` : null),
        actor: a.performerId ? { id: a.performerId, fullName: a.performerName ?? '' } : null,
      })),
    ];
  });
}
