import {
  ENROLLMENT_TRANSITIONS,
  addDays,
  ageInYears,
  businessDate,
  proportionalSplit,
  splitInstallments,
  type ActivateEnrollmentInput,
  type CreateEnrollmentInput,
  type Enrollment,
  type InstallmentInput,
  type Readiness,
  type UpdateEnrollmentInput,
} from '@dsms/shared';
import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import { audit } from '@/core/audit/audit';
import { AppError, businessRule, notFound } from '@/core/errors/app-error';
import { decodeCursor, pageOf } from '@/core/http/pagination';
import { getCourseSnapshot, type CourseSnapshot } from '@/modules/courses';
import { getDocumentRequirements } from '@/modules/documents';
import { markConvertedIfOpen } from '@/modules/enquiries';
import {
  activateLearner,
  assertLearnerAddress,
  getLearnerForEnrollment,
  learnerAccessCondition,
  registerTimelineSource,
  type LearnerForEnrollment,
} from '@/modules/learners';
import { getTenantTimezone, isWithinPlanLimit } from '@/modules/tenants';
import * as repo from './enrollments.repository';

type Status = repo.EnrollmentRow['status'];
type Plan = repo.EnrollmentRow['paymentPlan'];

// ── events other modules can listen to (billing creates the first invoice; scheduling cancels bookings) ──
export type EnrollmentEventType = 'activated' | 'cancelled' | 'completed' | 'held' | 'resumed';
export interface EnrollmentEvent {
  type: EnrollmentEventType;
  enrollmentId: string;
  learnerId: string;
  courseId: string;
}
type Handler = (tx: Tx, actor: Actor, event: EnrollmentEvent) => Promise<void>;
const handlers: Handler[] = [];

/** Called inside the same transaction as the change, so a failing handler undoes the whole move. */
export const onEnrollmentEvent = (h: Handler): void => {
  handlers.push(h);
};

async function emit(
  tx: Tx,
  actor: Actor,
  type: EnrollmentEventType,
  e: repo.EnrollmentRow,
): Promise<void> {
  for (const h of handlers) {
    await h(tx, actor, { type, enrollmentId: e.id, learnerId: e.learnerId, courseId: e.courseId });
  }
}

const isManagement = (actor: Actor) =>
  actor.roles.includes('owner') || actor.roles.includes('manager');
const iso = (d: Date | null) => (d ? d.toISOString() : null);

async function today(tx: Tx, tenantId: string): Promise<string> {
  return businessDate(new Date(), await getTenantTimezone(tx, tenantId));
}

// ── loading ─────────────────────────────────────────────────────────────────
export async function load(tx: Tx, actor: Actor, id: string): Promise<repo.EnrollmentRow> {
  const row = await repo.findById(tx, actor.tenantId, id, learnerAccessCondition(actor));
  if (!row) throw notFound('Enrollment not found.');
  return row;
}

export async function hydrate(
  tx: Tx,
  tenantId: string,
  row: repo.EnrollmentRow,
): Promise<Enrollment> {
  const names = await repo.namesFor(tx, tenantId, row);
  const entitlements = await repo.entitlementsFor(tx, tenantId, row.id);
  const installments = await repo.installmentsFor(tx, tenantId, row.id);
  const agreement = await repo.agreementFor(tx, tenantId, row.id);
  return {
    id: row.id,
    code: row.code ?? '',
    status: row.status,
    learner: {
      id: row.learnerId,
      code: names.learner?.code ?? '',
      fullName: names.learner?.fullName ?? '',
    },
    course: {
      id: row.courseId,
      code: names.course?.code ?? '',
      name: names.course?.name ?? '',
      pricingModel: names.course?.pricingModel ?? 'package',
    },
    netPricePaise: row.listPricePaise - row.discountPaise,
    enrolledAt: iso(row.enrolledAt),
    createdAt: row.createdAt.toISOString(),
    listPricePaise: row.listPricePaise,
    discountPaise: row.discountPaise,
    discountReason: row.discountReason,
    extraLessonPricePaise: row.extraLessonPricePaise,
    paymentPlan: row.paymentPlan,
    startsOn: row.startsOn,
    validUntil: row.validUntil,
    completedAt: iso(row.completedAt),
    cancelledAt: iso(row.cancelledAt),
    cancellationReason: row.cancellationReason,
    primaryInstructorId: row.primaryInstructorId,
    primaryVehicleId: row.primaryVehicleId,
    pickupAddressId: row.pickupAddressId,
    version: row.version,
    entitlements: entitlements.map((e) => ({
      type: e.componentType,
      quantityTotal: e.quantityTotal,
      durationMinutes: e.durationMinutes,
    })),
    installments: installments.map((i) => ({
      sequenceNo: i.sequenceNo,
      label: i.label,
      trigger: i.dueTrigger,
      dueDate: i.dueDate,
      amountPaise: i.amountPaise,
      status: i.status,
    })),
    agreement: agreement
      ? {
          status: agreement.status,
          templateVersion: agreement.templateVersion,
          signerName: agreement.signerName,
          signerRelation: agreement.signerRelation,
          signedAt: iso(agreement.signedAt),
          otpVerified: agreement.otpVerified,
        }
      : null,
  };
}

export async function get(tx: Tx, actor: Actor, id: string): Promise<Enrollment> {
  return hydrate(tx, actor.tenantId, await load(tx, actor, id));
}

export async function list(
  tx: Tx,
  actor: Actor,
  q: { learnerId?: string; status?: Status; cursor?: string; limit: number },
) {
  const rows = await repo.listPage(tx, actor.tenantId, {
    learnerId: q.learnerId,
    status: q.status,
    cursor: decodeCursor(q.cursor),
    limit: q.limit,
    access: learnerAccessCondition(actor),
  });
  const page = pageOf(rows, q.limit);
  return {
    data: page.data.map((r) => ({
      id: r.id,
      code: r.code ?? '',
      status: r.status,
      learner: { id: r.learnerId, code: r.learnerCode ?? '', fullName: r.learnerName },
      course: {
        id: r.courseId,
        code: r.courseCode,
        name: r.courseName,
        pricingModel: r.coursePricingModel,
      },
      netPricePaise: r.listPricePaise - r.discountPaise,
      enrolledAt: iso(r.enrolledAt),
      createdAt: r.createdAt.toISOString(),
    })),
    nextCursor: page.nextCursor,
  };
}

// ── pricing and the payment schedule ────────────────────────────────────────
interface ScheduleItem {
  label: string;
  amountPaise: number;
  trigger: InstallmentInput['trigger'];
  dueDate: string | null;
}

/** Turns a plan into installments. Custom schedules must add up to the amount payable to the paisa. */
export function buildInstallments(
  plan: Plan,
  netPaise: number,
  custom: InstallmentInput[] | undefined,
): ScheduleItem[] {
  if (netPaise === 0) return []; // a free course has nothing to collect
  if (plan === 'full_upfront') {
    return [
      { label: 'Full payment', amountPaise: netPaise, trigger: 'on_enrollment', dueDate: null },
    ];
  }
  if (plan === 'split_50_50') {
    const [first, second] = splitInstallments(netPaise, [5000, 5000]) as [number, number];
    return [
      { label: 'First half', amountPaise: first, trigger: 'on_enrollment', dueDate: null },
      {
        label: 'Balance before the driving test',
        amountPaise: second,
        trigger: 'before_dl_test',
        dueDate: null,
      },
    ];
  }
  if (!custom || custom.length === 0) throw businessRule('A custom plan needs its installments.');
  const sum = custom.reduce((a, i) => a + i.amountPaise, 0);
  if (sum !== netPaise) {
    throw new AppError('BUSINESS_RULE', {
      message: 'The installments must add up to the amount payable.',
      details: { installmentsTotalPaise: sum, amountPayablePaise: netPaise },
    });
  }
  return custom.map((i) => ({
    label: i.label,
    amountPaise: i.amountPaise,
    trigger: i.trigger,
    dueDate: i.dueDate,
  }));
}

const toInstallmentRows = (
  tenantId: string,
  enrollmentId: string,
  userId: string,
  schedule: ScheduleItem[],
) =>
  schedule.map((s, n) => ({
    tenantId,
    enrollmentId,
    sequenceNo: n + 1,
    label: s.label,
    dueTrigger: s.trigger,
    dueDate: s.dueDate,
    amountPaise: s.amountPaise,
    createdBy: userId,
    updatedBy: userId,
  }));

function checkDiscount(listPaise: number, discountPaise: number, reason: string | null): void {
  if (discountPaise > listPaise)
    throw businessRule('The discount cannot be more than the course price.');
  if (discountPaise > 0 && !reason) throw businessRule('Say why the discount is given.');
}

async function checkAgeAndCourse(
  tx: Tx,
  tenantId: string,
  learner: LearnerForEnrollment,
  course: CourseSnapshot,
): Promise<void> {
  if (!course.isActive) throw businessRule('This course is not open for enrollment.');
  if (!learner.dateOfBirth) {
    throw businessRule(
      "Add the learner's date of birth first: it is needed to check the minimum age for this course.",
    );
  }
  const age = ageInYears(learner.dateOfBirth, await today(tx, tenantId));
  if (age < course.minAgeYears) {
    throw new AppError('BUSINESS_RULE', {
      message: `This course needs the learner to be at least ${course.minAgeYears} years old.`,
      details: { minAgeYears: course.minAgeYears, ageYears: age },
    });
  }
}

// ── create ──────────────────────────────────────────────────────────────────
export async function create(
  tx: Tx,
  actor: Actor,
  input: CreateEnrollmentInput,
): Promise<Enrollment> {
  const t = actor.tenantId;
  const learner = await getLearnerForEnrollment(tx, t, input.learnerId);
  if (!learner) throw notFound('Learner not found.');
  const course = await getCourseSnapshot(tx, t, input.courseId);
  if (!course) throw notFound('Course not found.');
  await checkAgeAndCourse(tx, t, learner, course);

  const open = await repo.findOpenFor(tx, t, learner.id, course.id);
  if (open) {
    throw new AppError('CONFLICT', {
      message: `${learner.fullName} already has an open enrollment (${open.code}) in this course.`,
      details: { enrollmentId: open.id },
    });
  }
  if (input.pickupAddressId) await assertLearnerAddress(tx, t, learner.id, input.pickupAddressId);

  const payAsYouGo = course.pricingModel === 'per_session';
  // Pay-as-you-go: nothing is charged up front; every lesson is charged at the course's per-lesson price.
  const listPaise = payAsYouGo ? 0 : course.pricePaise;
  const extraPaise = payAsYouGo ? course.pricePaise : course.extraLessonPricePaise;
  if (payAsYouGo && input.discountPaise > 0) {
    throw businessRule('A pay-as-you-go course has no package price to discount.');
  }
  checkDiscount(listPaise, input.discountPaise, input.discountReason);
  const plan: Plan = payAsYouGo ? 'full_upfront' : input.paymentPlan;
  const net = listPaise - input.discountPaise;
  const schedule = payAsYouGo ? [] : buildInstallments(plan, net, input.installments);

  const row = await repo.insert(tx, {
    tenantId: t,
    learnerId: learner.id,
    courseId: course.id,
    status: 'draft',
    sourceEnquiryId: learner.sourceEnquiryId,
    primaryInstructorId: input.primaryInstructorId,
    primaryVehicleId: input.primaryVehicleId,
    pickupAddressId: input.pickupAddressId,
    listPricePaise: listPaise,
    discountPaise: input.discountPaise,
    discountReason: input.discountPaise > 0 ? input.discountReason : null,
    extraLessonPricePaise: extraPaise,
    paymentPlan: plan,
    startsOn: input.startsOn,
    createdBy: actor.userId,
    updatedBy: actor.userId,
  });
  // The course as it is today, frozen: later price or content edits never touch this enrollment.
  await repo.insertEntitlements(
    tx,
    course.components.map((c) => ({
      tenantId: t,
      enrollmentId: row.id,
      componentType: c.type,
      quantityTotal: c.quantity,
      durationMinutes: c.durationMinutes,
    })),
  );
  await repo.insertInstallments(tx, toInstallmentRows(t, row.id, actor.userId, schedule));
  await audit(tx, {
    action: 'create',
    entityType: 'enrollment',
    entityId: row.id,
    changes: {
      code: row.code,
      learnerId: learner.id,
      courseId: course.id,
      listPricePaise: listPaise,
      discountPaise: input.discountPaise,
      plan,
    },
  });
  return hydrate(tx, t, row);
}

// ── edit a draft (or the non-commercial parts of a running enrollment) ───────
const TERMS = [
  'paymentPlan',
  'installments',
  'discountPaise',
  'discountReason',
  'startsOn',
] as const;

export async function update(
  tx: Tx,
  actor: Actor,
  id: string,
  input: UpdateEnrollmentInput,
  expectedVersion: number | undefined,
): Promise<Enrollment> {
  const t = actor.tenantId;
  const current = await load(tx, actor, id);
  if (current.status === 'cancelled' || current.status === 'completed') {
    throw businessRule(`A ${current.status} enrollment cannot be changed.`);
  }
  const agreement = await repo.agreementFor(tx, t, id);
  const touchesTerms = TERMS.some((k) => input[k] !== undefined);
  if (touchesTerms && current.status !== 'draft') {
    throw businessRule(
      'The price, payment plan and start date can only be changed while the enrollment is a draft.',
    );
  }
  if (touchesTerms && agreement?.status === 'signed') {
    throw businessRule(
      'The agreement is already signed. Cancel this enrollment and create a new one to change the terms.',
    );
  }

  const names = await repo.namesFor(tx, t, current);
  const payAsYouGo = names.course?.pricingModel === 'per_session';
  if (
    payAsYouGo &&
    (input.discountPaise !== undefined ||
      input.paymentPlan !== undefined ||
      input.installments !== undefined)
  ) {
    throw businessRule('A pay-as-you-go course has no package price, discount or payment plan.');
  }
  if (input.pickupAddressId)
    await assertLearnerAddress(tx, t, current.learnerId, input.pickupAddressId);

  const discountPaise = input.discountPaise ?? current.discountPaise;
  const discountReason =
    input.discountReason !== undefined ? input.discountReason : current.discountReason;
  const plan: Plan = input.paymentPlan ?? current.paymentPlan;
  checkDiscount(current.listPricePaise, discountPaise, discountPaise > 0 ? discountReason : null);
  if (input.installments !== undefined && plan !== 'custom') {
    throw businessRule('Installments are only for the custom plan.');
  }

  const rebuild =
    input.paymentPlan !== undefined ||
    input.installments !== undefined ||
    input.discountPaise !== undefined;
  const schedule =
    rebuild && !payAsYouGo
      ? buildInstallments(plan, current.listPricePaise - discountPaise, input.installments)
      : undefined;

  const patch: Partial<repo.EnrollmentInsert> = { updatedBy: actor.userId };
  if (input.startsOn !== undefined) patch.startsOn = input.startsOn;
  if (input.primaryInstructorId !== undefined)
    patch.primaryInstructorId = input.primaryInstructorId;
  if (input.primaryVehicleId !== undefined) patch.primaryVehicleId = input.primaryVehicleId;
  if (input.pickupAddressId !== undefined) patch.pickupAddressId = input.pickupAddressId;
  if (input.paymentPlan !== undefined) patch.paymentPlan = input.paymentPlan;
  if (input.discountPaise !== undefined) patch.discountPaise = input.discountPaise;
  if (input.discountPaise !== undefined || input.discountReason !== undefined) {
    patch.discountReason = discountPaise > 0 ? discountReason : null;
  }
  const updated = await repo.update(tx, t, id, patch, expectedVersion);
  if (!updated) throw new AppError('VERSION_MISMATCH');

  if (schedule) {
    await repo.deleteInstallments(tx, t, id);
    await repo.insertInstallments(tx, toInstallmentRows(t, id, actor.userId, schedule));
  }
  // A link already sent shows the old terms: cancel it, the office sends a fresh one.
  if (touchesTerms && agreement?.status === 'pending') {
    await repo.updateAgreement(tx, t, agreement.id, { status: 'voided', updatedBy: actor.userId });
    await repo.revokeTokensFor(tx, t, agreement.id);
  }
  const { installments: _schedule, ...loggable } = input;
  await audit(tx, {
    action: 'update',
    entityType: 'enrollment',
    entityId: id,
    changes: {
      ...loggable,
      ...(input.installments ? { installmentCount: input.installments.length } : {}),
    },
  });
  return hydrate(tx, t, updated);
}

// ── readiness and activation ────────────────────────────────────────────────
export async function readiness(tx: Tx, actor: Actor, id: string): Promise<Readiness> {
  return computeReadiness(tx, actor.tenantId, await load(tx, actor, id));
}

async function computeReadiness(
  tx: Tx,
  tenantId: string,
  e: repo.EnrollmentRow,
): Promise<Readiness> {
  const learner = await getLearnerForEnrollment(tx, tenantId, e.learnerId);
  const course = await getCourseSnapshot(tx, tenantId, e.courseId);
  const agreement = await repo.agreementFor(tx, tenantId, e.id);
  const checks: Readiness['checks'] = [];

  checks.push({
    key: 'agreement',
    label: 'Enrollment form signed',
    ok: agreement?.status === 'signed',
    blocking: true,
    hint: agreement
      ? agreement.status === 'signed'
        ? 'Signed.'
        : 'The form has been created but not signed yet.'
      : 'Send the enrollment form for signature, or have the learner sign at the desk.',
  });

  const courseOk = !!course?.isActive;
  checks.push({
    key: 'course',
    label: 'Course is open for enrollment',
    ok: courseOk,
    blocking: true,
    hint: courseOk
      ? 'The course is active.'
      : 'The course was archived or turned off since this draft was created.',
  });

  let ageOk = false;
  let ageHint = "Add the learner's date of birth.";
  if (learner?.dateOfBirth && course) {
    const age = ageInYears(learner.dateOfBirth, await today(tx, tenantId));
    ageOk = age >= course.minAgeYears;
    ageHint = ageOk ? `Age ${age}.` : `Age ${age}, but the course needs ${course.minAgeYears}.`;
  }
  checks.push({
    key: 'age',
    label: 'Meets the minimum age',
    ok: ageOk,
    blocking: true,
    hint: ageHint,
  });

  const alreadyActive = learner?.status === 'active';
  const withinPlan = alreadyActive || (await isWithinPlanLimit(tx, tenantId, 'active_learners'));
  checks.push({
    key: 'plan_limit',
    label: "Within the school's plan",
    ok: withinPlan,
    blocking: true,
    hint: withinPlan
      ? 'OK.'
      : 'The plan limit for active learners is reached. Upgrade the plan or mark a learner inactive.',
  });

  const requirements = await getDocumentRequirements(tx, tenantId, e.learnerId);
  const missing = requirements.filter((r) => r.required && r.state !== 'verified');
  checks.push({
    key: 'documents',
    label: 'ID, address proof and photo verified',
    ok: missing.length === 0,
    blocking: false,
    hint:
      missing.length === 0
        ? 'All required documents are verified.'
        : `Still needed before test day: ${missing.map((m) => `${m.label} (${m.state.replace('_', ' ')})`).join(', ')}.`,
  });

  return { ready: checks.every((c) => c.ok || !c.blocking), checks };
}

export async function activate(
  tx: Tx,
  actor: Actor,
  id: string,
  input: ActivateEnrollmentInput,
): Promise<Enrollment> {
  const t = actor.tenantId;
  const current = await load(tx, actor, id);
  if (current.status === 'active') return hydrate(tx, t, current); // safe to repeat
  if (current.status !== 'draft') {
    throw businessRule(
      `A ${current.status.replace('_', ' ')} enrollment cannot be activated this way.`,
    );
  }

  const r = await computeReadiness(tx, t, current);
  const failing = r.checks.filter((c) => c.blocking && !c.ok);
  const onlyAgreement = failing.length === 1 && failing[0]!.key === 'agreement';
  let skipped = false;
  if (failing.length > 0) {
    if (onlyAgreement && input.skipAgreement) {
      if (!isManagement(actor)) {
        throw new AppError('FORBIDDEN', {
          message: 'Only an owner or manager can activate without a signed form.',
        });
      }
      if (!input.skipReason)
        throw businessRule('Say why the form is being skipped (for example "signed on paper").');
      skipped = true;
    } else {
      throw new AppError('BUSINESS_RULE', {
        message: `Not ready to activate: ${failing.map((c) => c.label.toLowerCase()).join('; ')}.`,
        details: { checks: r.checks },
      });
    }
  }

  const learner = (await getLearnerForEnrollment(tx, t, current.learnerId))!;
  const course = (await getCourseSnapshot(tx, t, current.courseId))!;
  await activateLearner(tx, actor, learner.id); // counts against the plan; checks the learner may become active
  const startsOn = current.startsOn ?? (await today(tx, t));
  const validUntil = course.validityDays ? addDays(startsOn, course.validityDays) : null;
  const updated = await repo.update(tx, t, id, {
    status: 'active',
    enrolledAt: new Date(),
    startsOn,
    validUntil,
    updatedBy: actor.userId,
  });
  await repo.markOnEnrollmentDue(tx, t, id, actor.userId);
  if (current.sourceEnquiryId)
    await markConvertedIfOpen(tx, actor, current.sourceEnquiryId, learner.id);
  await audit(tx, {
    action: 'status_change',
    entityType: 'enrollment',
    entityId: id,
    changes: {
      status: ['draft', 'active'],
      ...(skipped ? { agreementSkipped: true, reason: input.skipReason } : {}),
    },
  });
  await emit(tx, actor, 'activated', updated!);
  return hydrate(tx, t, updated!);
}

// ── hold / resume / cancel / complete ───────────────────────────────────────
async function move(
  tx: Tx,
  actor: Actor,
  id: string,
  to: Status,
  extra: Partial<repo.EnrollmentInsert>,
  reason?: string,
): Promise<repo.EnrollmentRow> {
  const current = await load(tx, actor, id);
  if (!ENROLLMENT_TRANSITIONS[current.status].includes(to)) {
    throw businessRule(
      `A ${current.status.replace('_', ' ')} enrollment cannot become ${to.replace('_', ' ')}.`,
    );
  }
  const updated = await repo.update(tx, actor.tenantId, id, {
    status: to,
    updatedBy: actor.userId,
    ...extra,
  });
  await audit(tx, {
    action: 'status_change',
    entityType: 'enrollment',
    entityId: id,
    changes: { status: [current.status, to], ...(reason ? { reason } : {}) },
  });
  return updated!;
}

export async function hold(tx: Tx, actor: Actor, id: string, reason: string): Promise<Enrollment> {
  const row = await move(tx, actor, id, 'on_hold', {}, reason);
  await emit(tx, actor, 'held', row);
  return hydrate(tx, actor.tenantId, row);
}

export async function resume(tx: Tx, actor: Actor, id: string): Promise<Enrollment> {
  const row = await move(tx, actor, id, 'active', {});
  await emit(tx, actor, 'resumed', row);
  return hydrate(tx, actor.tenantId, row);
}

export async function complete(tx: Tx, actor: Actor, id: string): Promise<Enrollment> {
  const row = await move(tx, actor, id, 'completed', { completedAt: new Date() });
  await emit(tx, actor, 'completed', row);
  return hydrate(tx, actor.tenantId, row);
}

export async function cancel(
  tx: Tx,
  actor: Actor,
  id: string,
  reason: string,
): Promise<Enrollment> {
  const t = actor.tenantId;
  const row = await move(
    tx,
    actor,
    id,
    'cancelled',
    { cancelledAt: new Date(), cancellationReason: reason },
    reason,
  );
  await repo.waiveUnpaidInstallments(tx, t, id, actor.userId);
  const agreement = await repo.agreementFor(tx, t, id);
  if (agreement) {
    if (agreement.status === 'pending') {
      await repo.updateAgreement(tx, t, agreement.id, {
        status: 'voided',
        updatedBy: actor.userId,
      });
    }
    await repo.revokeTokensFor(tx, t, agreement.id); // a link already on someone's phone stops working
  }
  await emit(tx, actor, 'cancelled', row);
  return hydrate(tx, t, row);
}

// ── the course countdown ────────────────────────────────────────────────────
export async function usage(tx: Tx, actor: Actor, id: string) {
  await load(tx, actor, id); // visibility check
  const entitlements = await repo.entitlementsFor(tx, actor.tenantId, id);
  const rows = await repo.usageFor(tx, actor.tenantId, id);
  const byType = new Map(rows.map((r) => [r.component_type, r]));
  return {
    items: entitlements.map((e) => {
      const u = byType.get(e.componentType);
      return {
        component: e.componentType,
        total: e.quantityTotal,
        consumed: u?.consumed ?? 0,
        booked: u?.booked ?? 0,
        remaining: u ? u.remaining : e.quantityTotal,
      };
    }),
  };
}

// ── for other modules ───────────────────────────────────────────────────────
export interface EnrollmentCore {
  id: string;
  code: string;
  learnerId: string;
  courseId: string;
  status: Status;
  extraLessonPricePaise: number | null;
  primaryInstructorId: string | null;
  primaryVehicleId: string | null;
  pickupAddressId: string | null;
  validUntil: string | null;
  entitlements: { type: string; quantityTotal: number | null; durationMinutes: number | null }[];
}

/** What scheduling and billing need to know. No visibility check: the caller decides who may ask. */
export async function getEnrollmentCore(
  tx: Tx,
  tenantId: string,
  id: string,
): Promise<EnrollmentCore | null> {
  const row = await repo.findAny(tx, tenantId, id);
  if (!row) return null;
  const ents = await repo.entitlementsFor(tx, tenantId, id);
  return {
    id: row.id,
    code: row.code ?? '',
    learnerId: row.learnerId,
    courseId: row.courseId,
    status: row.status,
    extraLessonPricePaise: row.extraLessonPricePaise,
    primaryInstructorId: row.primaryInstructorId,
    primaryVehicleId: row.primaryVehicleId,
    pickupAddressId: row.pickupAddressId,
    validUntil: row.validUntil,
    entitlements: ents.map((e) => ({
      type: e.componentType,
      quantityTotal: e.quantityTotal,
      durationMinutes: e.durationMinutes,
    })),
  };
}

// ── learner timeline ────────────────────────────────────────────────────────
export function registerEnrollmentsTimeline(): void {
  registerTimelineSource(async (tx, actor, learner) => {
    const rows = await repo.listForLearner(tx, actor.tenantId, learner.id);
    const agreements = await repo.agreementsForLearner(tx, actor.tenantId, learner.id);
    const events: {
      at: string;
      type: string;
      title: string;
      detail: string | null;
      actor: null;
    }[] = [];
    for (const r of rows) {
      const label = `${r.courseName} (${r.code ?? ''})`;
      events.push({
        at: r.createdAt.toISOString(),
        type: 'enrollment_created',
        title: `Enrollment drafted: ${label}`,
        detail: null,
        actor: null,
      });
      if (r.enrolledAt) {
        events.push({
          at: r.enrolledAt.toISOString(),
          type: 'enrollment_activated',
          title: `Enrolled: ${label}`,
          detail: null,
          actor: null,
        });
      }
      if (r.completedAt) {
        events.push({
          at: r.completedAt.toISOString(),
          type: 'enrollment_completed',
          title: `Course completed: ${label}`,
          detail: null,
          actor: null,
        });
      }
      if (r.cancelledAt) {
        events.push({
          at: r.cancelledAt.toISOString(),
          type: 'enrollment_cancelled',
          title: `Enrollment cancelled: ${label}`,
          detail: r.cancellationReason,
          actor: null,
        });
      }
    }
    for (const a of agreements) {
      if (a.status === 'signed' && a.signedAt) {
        events.push({
          at: a.signedAt.toISOString(),
          type: 'agreement_signed',
          title: 'Enrollment form signed',
          detail: a.signerName,
          actor: null,
        });
      }
    }
    return events;
  });
}

// ── the payment schedule, for billing ───────────────────────────────────────
export interface EnrollmentBilling {
  id: string;
  code: string;
  status: Status;
  learnerId: string;
  courseId: string;
  courseName: string;
  pricingModel: 'package' | 'per_session';
  listPricePaise: number;
  discountPaise: number;
  netPricePaise: number;
  extraLessonPricePaise: number | null;
  installments: {
    id: string;
    sequenceNo: number;
    trigger: string;
    dueDate: string | null;
    amountPaise: number;
    status: string;
  }[];
}

/** What billing needs to raise the invoice: the frozen price and the payment schedule. */
export async function getEnrollmentBilling(
  tx: Tx,
  tenantId: string,
  id: string,
): Promise<EnrollmentBilling | null> {
  const row = await repo.findAny(tx, tenantId, id);
  if (!row) return null;
  const names = await repo.namesFor(tx, tenantId, row);
  const installments = await repo.installmentsFor(tx, tenantId, id);
  return {
    id: row.id,
    code: row.code ?? '',
    status: row.status,
    learnerId: row.learnerId,
    courseId: row.courseId,
    courseName: names.course?.name ?? 'Course',
    pricingModel: names.course?.pricingModel ?? 'package',
    listPricePaise: row.listPricePaise,
    discountPaise: row.discountPaise,
    netPricePaise: row.listPricePaise - row.discountPaise,
    extraLessonPricePaise: row.extraLessonPricePaise,
    installments: installments.map((i) => ({
      id: i.id,
      sequenceNo: i.sequenceNo,
      trigger: i.dueTrigger,
      dueDate: i.dueDate,
      amountPaise: i.amountPaise,
      status: i.status,
    })),
  };
}

/**
 * The invoice total can differ from the agreed price by rounding (GST on top of an exclusive price, or paise rounded to
 * the rupee). Nothing has been paid when the invoice is raised, so the schedule is rescaled to add up to the invoice,
 * keeping the instalments in the same proportion; the last one absorbs the rounding.
 */
export async function rescaleInstallments(
  tx: Tx,
  tenantId: string,
  enrollmentId: string,
  invoiceTotalPaise: number,
): Promise<void> {
  const rows = (await repo.installmentsFor(tx, tenantId, enrollmentId)).filter(
    (r) => r.status !== 'waived',
  );
  const current = rows.reduce((s, r) => s + r.amountPaise, 0);
  if (rows.length === 0 || current === invoiceTotalPaise || current === 0) return;
  if (rows.some((r) => r.status === 'paid')) return; // never rewrite what has been paid
  const scaled = proportionalSplit(
    invoiceTotalPaise,
    rows.map((r) => r.amountPaise),
  );
  for (const [n, r] of rows.entries()) {
    if (scaled[n] !== r.amountPaise)
      await repo.updateInstallment(tx, tenantId, r.id, { amountPaise: scaled[n]! });
  }
}

/**
 * Bring each instalment's status in line with what has been settled (paid + credited) on the enrollment's invoice.
 * Money covers the instalments in order. An unpaid fixed-date instalment becomes due on its date and overdue after it.
 */
export async function settleInstallments(
  tx: Tx,
  tenantId: string,
  enrollmentId: string,
  settledPaise: number,
  todayDate: string,
): Promise<void> {
  const rows = await repo.installmentsFor(tx, tenantId, enrollmentId);
  let cumulative = 0;
  for (const r of rows) {
    if (r.status === 'waived') continue;
    cumulative += r.amountPaise;
    let next: typeof r.status;
    if (settledPaise >= cumulative) next = 'paid';
    else if (r.dueTrigger === 'fixed_date' && r.dueDate) {
      next = r.dueDate < todayDate ? 'overdue' : r.dueDate === todayDate ? 'due' : 'upcoming';
    } else if (r.dueTrigger === 'on_enrollment') next = 'due';
    else
      next =
        r.status === 'paid' || r.status === 'due' || r.status === 'overdue' ? 'due' : 'upcoming';
    if (next !== r.status) await repo.updateInstallment(tx, tenantId, r.id, { status: next });
  }
}

/** For licensing: the driving test (or learner's test) has been booked, so the matching instalments fall due. */
export async function markInstallmentsDue(
  tx: Tx,
  tenantId: string,
  enrollmentId: string,
  trigger: 'before_ll_test' | 'before_dl_test',
  userId: string | null,
): Promise<void> {
  await repo.markTriggerDue(tx, tenantId, enrollmentId, trigger, userId);
}

/** The payment schedules of several enrollments at once (for the dues report). Waived instalments are left out. */
export async function getInstallmentsOf(
  tx: Tx,
  tenantId: string,
  enrollmentIds: string[],
): Promise<
  Map<
    string,
    {
      sequenceNo: number;
      trigger: string;
      dueDate: string | null;
      amountPaise: number;
      status: string;
    }[]
  >
> {
  const out = new Map<
    string,
    {
      sequenceNo: number;
      trigger: string;
      dueDate: string | null;
      amountPaise: number;
      status: string;
    }[]
  >();
  for (const r of await repo.installmentsForMany(tx, tenantId, enrollmentIds)) {
    if (r.status === 'waived') continue;
    const list = out.get(r.enrollmentId) ?? [];
    list.push({
      sequenceNo: r.sequenceNo,
      trigger: r.dueTrigger,
      dueDate: r.dueDate,
      amountPaise: r.amountPaise,
      status: r.status,
    });
    out.set(r.enrollmentId, list);
  }
  return out;
}
