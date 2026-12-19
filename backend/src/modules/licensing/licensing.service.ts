import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  gte,
  inArray,
  isNull,
  lte,
  max,
  sql,
} from 'drizzle-orm';
import {
  CLOSED_STAGES,
  STAGE_TRANSITIONS,
  addDays,
  addMonths,
  businessDate,
  type BookDlTestInput,
  type CreateJourneyInput,
  type LicenceStage,
} from '@dsms/shared';
import type { Tx } from '@/db/client';
import { licenceJourneyEvents, licenceJourneys, licences, learners, rtoTests } from '@/db/tables';
import type { Actor } from '@/core/http/tenant-tx';
import { audit } from '@/core/audit/audit';
import { AppError, businessRule, notFound } from '@/core/errors/app-error';
import { createIssuedInvoice } from '@/modules/billing';
import { getEnrollmentCore, markInstallmentsDue } from '@/modules/enrollments';
import { getLearnerForEnrollment, learnerAccessCondition } from '@/modules/learners';
import { getSetting } from '@/modules/settings';
import { getTenantTimezone } from '@/modules/tenants';

type Journey = typeof licenceJourneys.$inferSelect;
type Licence = typeof licences.$inferSelect;
type RtoTest = typeof rtoTests.$inferSelect;

const iso = (d: Date | null) => (d ? d.toISOString() : null);

async function today(tx: Tx, tenantId: string): Promise<string> {
  return businessDate(new Date(), await getTenantTimezone(tx, tenantId));
}

// ── loading ─────────────────────────────────────────────────────────────────
async function load(tx: Tx, actor: Actor, id: string): Promise<Journey> {
  const [row] = await tx
    .select(getTableColumns(licenceJourneys))
    .from(licenceJourneys)
    .innerJoin(
      learners,
      and(
        eq(learners.id, licenceJourneys.learnerId),
        eq(learners.tenantId, licenceJourneys.tenantId),
      ),
    )
    .where(
      and(
        eq(licenceJourneys.tenantId, actor.tenantId),
        eq(licenceJourneys.id, id),
        isNull(learners.deletedAt),
        learnerAccessCondition(actor),
      ),
    )
    .limit(1);
  if (!row) throw notFound('Licence journey not found.');
  return row;
}

const licenceView = (l: Licence | undefined) =>
  l
    ? {
        id: l.id,
        kind: l.kind,
        classes: l.classes,
        licenceNumber: l.licenceNumber,
        issuedOn: l.issuedOn,
        expiresOn: l.expiresOn,
        issuingRto: l.issuingRto,
        status: l.status,
        source: l.source,
      }
    : null;

const testView = (t: RtoTest) => ({
  id: t.id,
  type: t.testType,
  attempt: t.attemptNumber,
  scheduledAt: t.scheduledAt.toISOString(),
  rtoOffice: t.rtoOffice,
  slotReference: t.slotReference,
  vehicleId: t.vehicleId,
  result: t.result,
  resultRecordedAt: iso(t.resultRecordedAt),
  remarks: t.remarks,
});

async function detail(tx: Tx, tenantId: string, j: Journey) {
  const [learner] = await tx
    .select({ id: learners.id, code: learners.code, fullName: learners.fullName })
    .from(learners)
    .where(and(eq(learners.tenantId, tenantId), eq(learners.id, j.learnerId)));
  const ids = [j.learnerLicenceId, j.drivingLicenceId].filter((x): x is string => !!x);
  const lics = ids.length
    ? await tx
        .select()
        .from(licences)
        .where(and(eq(licences.tenantId, tenantId), inArray(licences.id, ids)))
    : [];
  const tests = await tx
    .select()
    .from(rtoTests)
    .where(and(eq(rtoTests.tenantId, tenantId), eq(rtoTests.journeyId, j.id)))
    .orderBy(asc(rtoTests.scheduledAt));
  const events = await tx
    .select()
    .from(licenceJourneyEvents)
    .where(
      and(eq(licenceJourneyEvents.tenantId, tenantId), eq(licenceJourneyEvents.journeyId, j.id)),
    )
    .orderBy(asc(licenceJourneyEvents.changedAt));
  return {
    id: j.id,
    learner: { id: j.learnerId, code: learner?.code ?? '', fullName: learner?.fullName ?? '' },
    enrollmentId: j.enrollmentId,
    licenceClass: j.licenceClass,
    stage: j.stage,
    stageChangedAt: j.stageChangedAt.toISOString(),
    llApplicationNumber: j.llApplicationNumber,
    dlApplicationNumber: j.dlApplicationNumber,
    assignedStaffId: j.assignedStaffId,
    notes: j.notes,
    learnerLicence: licenceView(lics.find((l) => l.id === j.learnerLicenceId)),
    drivingLicence: licenceView(lics.find((l) => l.id === j.drivingLicenceId)),
    tests: tests.map(testView),
    events: events.map((e) => ({
      at: e.changedAt.toISOString(),
      from: e.fromStage,
      to: e.toStage,
      note: e.note,
    })),
    createdAt: j.createdAt.toISOString(),
  };
}

export async function get(tx: Tx, actor: Actor, id: string) {
  return detail(tx, actor.tenantId, await load(tx, actor, id));
}

/** The board: every journey (newest stage change first) and how many sit in each stage. */
export async function list(
  tx: Tx,
  actor: Actor,
  q: { learnerId?: string; stage?: LicenceStage; open?: boolean },
) {
  const t = actor.tenantId;
  const base = and(
    eq(licenceJourneys.tenantId, t),
    isNull(learners.deletedAt),
    learnerAccessCondition(actor),
    q.learnerId ? eq(licenceJourneys.learnerId, q.learnerId) : undefined,
  );
  const rows = await tx
    .select({
      ...getTableColumns(licenceJourneys),
      learnerCode: learners.code,
      learnerName: learners.fullName,
      nextTestAt: sql<Date | null>`(select min(r.scheduled_at) from rto_tests r where r.journey_id = ${licenceJourneys.id} and r.tenant_id = ${licenceJourneys.tenantId} and r.result = 'scheduled')`,
    })
    .from(licenceJourneys)
    .innerJoin(
      learners,
      and(
        eq(learners.id, licenceJourneys.learnerId),
        eq(learners.tenantId, licenceJourneys.tenantId),
      ),
    )
    .where(base)
    .orderBy(desc(licenceJourneys.stageChangedAt));
  const counts: Record<string, number> = {};
  for (const r of rows) counts[r.stage] = (counts[r.stage] ?? 0) + 1;
  const shown = rows.filter(
    (r) =>
      (!q.stage || r.stage === q.stage) &&
      (q.open === undefined || CLOSED_STAGES.includes(r.stage) !== q.open),
  );
  return {
    counts,
    data: shown.map((r) => ({
      id: r.id,
      learner: { id: r.learnerId, code: r.learnerCode ?? '', fullName: r.learnerName },
      enrollmentId: r.enrollmentId,
      licenceClass: r.licenceClass,
      stage: r.stage,
      stageChangedAt: r.stageChangedAt.toISOString(),
      nextTestAt: r.nextTestAt ? new Date(r.nextTestAt).toISOString() : null,
    })),
  };
}

// ── moving through the stages ───────────────────────────────────────────────
async function moveTo(
  tx: Tx,
  actor: Actor,
  j: Journey,
  to: LicenceStage,
  note: string | null,
  patch: Partial<typeof licenceJourneys.$inferInsert> = {},
): Promise<Journey> {
  if (j.stage === to) return j;
  if (!STAGE_TRANSITIONS[j.stage].includes(to)) {
    throw businessRule(
      `A learner at "${j.stage.replaceAll('_', ' ')}" cannot go to "${to.replaceAll('_', ' ')}".`,
    );
  }
  const [updated] = await tx
    .update(licenceJourneys)
    .set({ ...patch, stage: to, stageChangedAt: new Date(), updatedBy: actor.userId })
    .where(and(eq(licenceJourneys.tenantId, actor.tenantId), eq(licenceJourneys.id, j.id)))
    .returning();
  await tx.insert(licenceJourneyEvents).values({
    tenantId: actor.tenantId,
    journeyId: j.id,
    fromStage: j.stage,
    toStage: to,
    note,
    changedBy: actor.userId,
  });
  await audit(tx, {
    action: 'status_change',
    entityType: 'licence_journey',
    entityId: j.id,
    changes: { stage: [j.stage, to] },
  });
  return updated!;
}

export async function create(tx: Tx, actor: Actor, input: CreateJourneyInput) {
  const t = actor.tenantId;
  const learner = await getLearnerForEnrollment(tx, t, input.learnerId);
  if (!learner) throw notFound('Learner not found.');
  if (input.enrollmentId) {
    const e = await getEnrollmentCore(tx, t, input.enrollmentId);
    if (!e || e.learnerId !== learner.id)
      throw businessRule('That enrollment is not this learner’s.');
  }
  const open = await tx
    .select({ id: licenceJourneys.id, stage: licenceJourneys.stage })
    .from(licenceJourneys)
    .where(
      and(
        eq(licenceJourneys.tenantId, t),
        eq(licenceJourneys.learnerId, learner.id),
        eq(licenceJourneys.licenceClass, input.licenceClass),
      ),
    );
  if (open.some((j) => !CLOSED_STAGES.includes(j.stage))) {
    throw new AppError('CONFLICT', {
      message: 'This learner already has an open licence journey for that class.',
    });
  }
  const [row] = await tx
    .insert(licenceJourneys)
    .values({
      tenantId: t,
      learnerId: learner.id,
      enrollmentId: input.enrollmentId,
      licenceClass: input.licenceClass,
      assignedStaffId: input.assignedStaffId,
      notes: input.notes,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    })
    .returning();
  await tx.insert(licenceJourneyEvents).values({
    tenantId: t,
    journeyId: row!.id,
    fromStage: null,
    toStage: 'documents_pending',
    note: 'Started',
    changedBy: actor.userId,
  });
  await audit(tx, {
    action: 'create',
    entityType: 'licence_journey',
    entityId: row!.id,
    changes: { learnerId: learner.id, licenceClass: input.licenceClass },
  });
  return detail(tx, t, row!);
}

export async function moveStage(
  tx: Tx,
  actor: Actor,
  id: string,
  input: {
    stage: 'documents_verified' | 'll_applied' | 'withdrawn';
    note: string | null;
    applicationNumber: string | null;
  },
) {
  const j = await load(tx, actor, id);
  const patch =
    input.stage === 'll_applied' && input.applicationNumber
      ? { llApplicationNumber: input.applicationNumber }
      : {};
  const moved = await moveTo(tx, actor, j, input.stage, input.note, patch);
  return detail(tx, actor.tenantId, moved);
}

// ── learner licence ─────────────────────────────────────────────────────────
interface LicenceInput {
  licenceNumber: string;
  issuedOn: string;
  expiresOn: string | null;
  issuingRto: string | null;
  fileId: string | null;
}

async function insertLicence(
  tx: Tx,
  actor: Actor,
  j: Journey,
  kind: 'learner_licence' | 'driving_licence',
  v: LicenceInput & { expiresOn: string; source: 'obtained_via_school' | 'external' },
): Promise<Licence> {
  const todayDate = await today(tx, actor.tenantId);
  if (v.issuedOn > todayDate) throw businessRule('A licence cannot be issued in the future.');
  if (v.expiresOn < todayDate) throw businessRule('That licence has already expired.');
  const [row] = await tx
    .insert(licences)
    .values({
      tenantId: actor.tenantId,
      learnerId: j.learnerId,
      kind,
      classes: [j.licenceClass],
      licenceNumber: v.licenceNumber,
      issuedOn: v.issuedOn,
      expiresOn: v.expiresOn,
      issuingRto: v.issuingRto,
      source: v.source,
      fileId: v.fileId,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    })
    .returning();
  await audit(tx, {
    action: 'create',
    entityType: 'licence',
    entityId: row!.id,
    changes: { kind, licenceNumber: v.licenceNumber },
  });
  return row!;
}

export async function recordLearnerLicence(
  tx: Tx,
  actor: Actor,
  id: string,
  input: LicenceInput & { source: 'obtained_via_school' | 'external' },
) {
  const t = actor.tenantId;
  const j = await load(tx, actor, id);
  if (j.learnerLicenceId)
    throw new AppError('CONFLICT', { message: 'The learner licence is already recorded.' });
  const months = await getSetting(tx, t, 'licence.ll_validity_months');
  const expiresOn = input.expiresOn ?? addMonths(input.issuedOn, months);
  const lic = await insertLicence(tx, actor, j, 'learner_licence', { ...input, expiresOn });
  // a learner who already holds a licence can join the journey at any early stage
  const early: LicenceStage[] = ['documents_pending', 'documents_verified', 'll_applied'];
  let at = j;
  if (early.includes(j.stage)) {
    if (j.stage === 'documents_pending')
      at = await moveTo(tx, actor, at, 'documents_verified', 'Has a learner licence already', {});
    if (at.stage === 'documents_verified') at = await moveTo(tx, actor, at, 'll_applied', null, {});
  }
  if (at.stage === 'll_applied') at = await moveTo(tx, actor, at, 'll_test_scheduled', null, {});
  const moved = await moveTo(tx, actor, at, 'll_issued', `Learner licence ${lic.licenceNumber}`, {
    learnerLicenceId: lic.id,
  });
  return detail(tx, t, moved);
}

// ── RTO tests ───────────────────────────────────────────────────────────────
async function nextAttempt(
  tx: Tx,
  tenantId: string,
  journeyId: string,
  type: RtoTest['testType'],
): Promise<number> {
  const [r] = await tx
    .select({ n: max(rtoTests.attemptNumber) })
    .from(rtoTests)
    .where(
      and(
        eq(rtoTests.tenantId, tenantId),
        eq(rtoTests.journeyId, journeyId),
        eq(rtoTests.testType, type),
      ),
    );
  return (r?.n ?? 0) + 1;
}

async function assertNoPendingTest(
  tx: Tx,
  tenantId: string,
  journeyId: string,
  type: RtoTest['testType'],
): Promise<void> {
  const [r] = await tx
    .select({ id: rtoTests.id })
    .from(rtoTests)
    .where(
      and(
        eq(rtoTests.tenantId, tenantId),
        eq(rtoTests.journeyId, journeyId),
        eq(rtoTests.testType, type),
        eq(rtoTests.result, 'scheduled'),
      ),
    )
    .limit(1);
  if (r)
    throw new AppError('CONFLICT', {
      message: 'There is already a test waiting for its result. Record it or cancel it first.',
    });
}

export async function bookLlTest(
  tx: Tx,
  actor: Actor,
  id: string,
  input: { scheduledAt: string; rtoOffice?: string; slotReference: string | null },
) {
  const t = actor.tenantId;
  const j = await load(tx, actor, id);
  if (!['ll_applied', 'll_test_failed'].includes(j.stage)) {
    throw businessRule(
      'The learner licence test can be booked once the application is made (or after a failed attempt).',
    );
  }
  await assertNoPendingTest(tx, t, j.id, 'll_online_test');
  await tx.insert(rtoTests).values({
    tenantId: t,
    journeyId: j.id,
    testType: 'll_online_test',
    attemptNumber: await nextAttempt(tx, t, j.id, 'll_online_test'),
    scheduledAt: new Date(input.scheduledAt),
    ...(input.rtoOffice ? { rtoOffice: input.rtoOffice } : {}),
    slotReference: input.slotReference,
    createdBy: actor.userId,
    updatedBy: actor.userId,
  });
  const moved = await moveTo(tx, actor, j, 'll_test_scheduled', 'Learner licence test booked');
  return detail(tx, t, moved);
}

/**
 * The car for test day: the one chosen, else the enrollment's car, else the one the learner has driven most.
 * (A driving test needs a car; the database refuses a test without one.)
 */
async function carForTest(
  tx: Tx,
  tenantId: string,
  j: Journey,
  chosen: string | undefined,
): Promise<string> {
  if (chosen) return chosen;
  const e = j.enrollmentId ? await getEnrollmentCore(tx, tenantId, j.enrollmentId) : null;
  if (e?.primaryVehicleId) return e.primaryVehicleId;
  const res = await tx.execute<{ vehicle_id: string }>(sql`
    select vehicle_id from lessons
    where tenant_id = ${tenantId}::uuid and learner_id = ${j.learnerId}::uuid and vehicle_id is not null
    group by vehicle_id order by count(*) desc limit 1`);
  const v = res.rows[0]?.vehicle_id;
  if (!v) throw businessRule('Choose the car for the test: this learner has not driven one yet.');
  return v;
}

export async function bookDlTest(tx: Tx, actor: Actor, id: string, input: BookDlTestInput) {
  const t = actor.tenantId;
  const j = await load(tx, actor, id);
  if (!['ll_issued', 'dl_test_failed'].includes(j.stage)) {
    throw businessRule(
      'The driving test can be booked once the learner licence is issued (or after a failed attempt).',
    );
  }
  await assertNoPendingTest(tx, t, j.id, 'dl_driving_test');
  const vehicleId = await carForTest(tx, t, j, input.vehicleId);
  // the 30-day wait, the licence's expiry and the re-test gap are enforced by the database: it refuses a bad date
  const [test] = await tx
    .insert(rtoTests)
    .values({
      tenantId: t,
      journeyId: j.id,
      testType: 'dl_driving_test',
      attemptNumber: await nextAttempt(tx, t, j.id, 'dl_driving_test'),
      scheduledAt: new Date(input.scheduledAt),
      ...(input.rtoOffice ? { rtoOffice: input.rtoOffice } : {}),
      slotReference: input.slotReference,
      vehicleId,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    })
    .returning();
  const moved = await moveTo(tx, actor, j, 'dl_test_booked', 'Driving test booked');
  // "half on joining, the rest before the test": booking the test makes the balance fall due
  if (j.enrollmentId)
    await markInstallmentsDue(tx, t, j.enrollmentId, 'before_dl_test', actor.userId);

  const enrollment = j.enrollmentId ? await getEnrollmentCore(tx, t, j.enrollmentId) : null;
  const instructorId = input.instructorId ?? enrollment?.primaryInstructorId ?? null;
  const startsAt = new Date(input.scheduledAt);
  return {
    journey: await detail(tx, t, moved),
    test: testView(test!),
    /** what to book to reserve the car and instructor on test day; null when it cannot be worked out */
    testDayLesson:
      input.bookTestDayLesson && instructorId
        ? {
            lessonType: 'test_day' as const,
            learnerId: j.learnerId,
            enrollmentId: j.enrollmentId ?? undefined,
            rtoTestId: test!.id,
            instructorId,
            vehicleId,
            startsAt: startsAt.toISOString(),
            endsAt: new Date(startsAt.getTime() + 120 * 60_000).toISOString(),
            pickupRequired: false,
            acceptExtraCharge: false,
          }
        : null,
  };
}

export async function recordTestResult(
  tx: Tx,
  actor: Actor,
  testId: string,
  input: {
    result: 'passed' | 'failed' | 'absent' | 'cancelled';
    remarks: string | null;
    licence?: LicenceInput;
  },
) {
  const t = actor.tenantId;
  const [test] = await tx
    .select()
    .from(rtoTests)
    .where(and(eq(rtoTests.tenantId, t), eq(rtoTests.id, testId)))
    .limit(1);
  if (!test) throw notFound('Test not found.');
  const j = await load(tx, actor, test.journeyId);
  if (test.result !== 'scheduled')
    throw new AppError('CONFLICT', { message: 'This test already has a result.' });
  const isLl = test.testType === 'll_online_test';

  await tx
    .update(rtoTests)
    .set({
      result: input.result,
      remarks: input.remarks,
      resultRecordedAt: input.result === 'cancelled' ? null : new Date(),
      updatedBy: actor.userId,
    })
    .where(and(eq(rtoTests.tenantId, t), eq(rtoTests.id, testId)));

  let moved: Journey;
  if (input.result === 'passed') {
    if (isLl) {
      // the learner licence is issued by the RTO after the test: record it now if it is in hand, else later
      moved = j;
      if (input.licence) {
        return recordLearnerLicence(tx, actor, j.id, {
          ...input.licence,
          source: 'obtained_via_school',
        });
      }
    } else {
      moved = await moveTo(tx, actor, j, 'dl_test_passed', 'Driving test passed');
    }
  } else if (input.result === 'cancelled') {
    moved = await moveTo(tx, actor, j, isLl ? 'll_applied' : 'll_issued', 'Test cancelled');
  } else {
    moved = await moveTo(
      tx,
      actor,
      j,
      isLl ? 'll_test_failed' : 'dl_test_failed',
      input.result === 'absent' ? 'Did not turn up' : 'Test failed',
    );
  }
  return detail(tx, t, moved);
}

export async function recordDrivingLicence(tx: Tx, actor: Actor, id: string, input: LicenceInput) {
  const t = actor.tenantId;
  const j = await load(tx, actor, id);
  if (j.stage !== 'dl_test_passed')
    throw businessRule('Record the driving licence once the driving test is passed.');
  const lic = await insertLicence(tx, actor, j, 'driving_licence', {
    ...input,
    expiresOn: input.expiresOn!,
    source: 'obtained_via_school',
  });
  if (j.learnerLicenceId) {
    await tx
      .update(licences)
      .set({ status: 'superseded', updatedBy: actor.userId })
      .where(and(eq(licences.tenantId, t), eq(licences.id, j.learnerLicenceId)));
  }
  const moved = await moveTo(tx, actor, j, 'dl_issued', `Driving licence ${lic.licenceNumber}`, {
    drivingLicenceId: lic.id,
  });
  return detail(tx, t, moved);
}

// ── fees, expiry ────────────────────────────────────────────────────────────
/** Bill the licence service: the school's fee (with GST) and government fees (passed on, no GST), on one invoice. */
export async function invoiceJourney(
  tx: Tx,
  actor: Actor,
  id: string,
  input: {
    lines: { kind: 'service_fee' | 'government_fee'; description: string; amountPaise: number }[];
  },
) {
  const j = await load(tx, actor, id);
  return createIssuedInvoice(tx, actor, {
    learnerId: j.learnerId,
    enrollmentId: j.enrollmentId,
    lines: input.lines.map((l) => ({
      lineType:
        l.kind === 'service_fee' ? ('licence_service_fee' as const) : ('government_fee' as const),
      description: l.description,
      quantity: 1,
      unitPricePaise: l.amountPaise,
      discountPaise: 0,
      enrollmentId: null,
      lessonId: null,
    })),
  });
}

/** Licences that run out within `days` (and any that already have): so none runs out unnoticed. */
export async function expiring(tx: Tx, actor: Actor, days: number) {
  const t = actor.tenantId;
  const todayDate = await today(tx, t);
  const rows = await tx
    .select({
      ...getTableColumns(licences),
      learnerCode: learners.code,
      learnerName: learners.fullName,
      learnerPhone: learners.phone,
    })
    .from(licences)
    .innerJoin(
      learners,
      and(eq(learners.id, licences.learnerId), eq(learners.tenantId, licences.tenantId)),
    )
    .where(
      and(
        eq(licences.tenantId, t),
        eq(licences.status, 'active'),
        lte(licences.expiresOn, addDays(todayDate, days)),
        gte(licences.expiresOn, addDays(todayDate, -365)),
        isNull(learners.deletedAt),
        learnerAccessCondition(actor),
      ),
    )
    .orderBy(asc(licences.expiresOn));
  return {
    data: rows.map((r) => ({
      ...licenceView(r)!,
      learner: {
        id: r.learnerId,
        code: r.learnerCode ?? '',
        fullName: r.learnerName,
        phone: r.learnerPhone,
      },
      daysLeft: Math.round((Date.parse(r.expiresOn) - Date.parse(todayDate)) / 86_400_000),
    })),
  };
}
