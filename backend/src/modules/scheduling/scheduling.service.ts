import {
  candidateSlots,
  dayRange,
  overlaps,
  zonedParts,
  type ApplyDisruptionInput,
  type BookLessonInput,
  type EnumValue,
  type LessonType,
  type MoveLessonInput,
  type PermissionScope,
  type UserRole,
  type VehicleType,
} from '@dsms/shared';
import { withTenant, type Tx } from '@/db/client';
import { now } from '@/core/clock';
import { AppError } from '@/core/errors/app-error';
import { findPgError } from '@/core/errors/db-errors';
import { logAudit } from '@/core/audit';
import { emitOutboxEvent } from '@/core/events';
import {
  getSetting,
  getTenantTimezone,
  isGuardianLinkedToLearner,
  linkedLearnerIds,
  resolveOwnInstructorId,
  resolveOwnLearnerId,
} from '@/core/tenancy/settings';
import { buildPage, decodeOffsetCursor } from '@/core/http/pagination';
import {
  hashRequestPayload,
  lookupIdempotencyKey,
  saveIdempotencyKey,
} from '@/core/http/idempotency';
import { createNotification } from '@/modules/notifications';
import { invoiceLesson } from '@/modules/billing';
import { markTrialCompleted, markTrialScheduled } from '@/modules/enquiries';
import {
  canLearnerMove,
  canMarkNoShowNow,
  isInThePast,
  lessonWhen,
  canStartLessonNow,
  canTransitionLesson,
  computeCancellationOutcome,
  computePaddedStart,
  defaultDurationMinutes,
  EARLY_START_MINUTES,
  isWithinShiftWindow,
  rankCandidatePairs,
  type CandidatePair,
  type ShiftWindow,
} from './scheduling.policies';
import * as repo from './scheduling.repository';

const toLessonDto = (r: repo.LessonRow) => ({
  id: r.id,
  lessonType: r.lesson_type,
  status: r.status,
  learnerId: r.learner_id,
  learnerName: r.learner_name,
  enrollmentId: r.enrollment_id,
  enquiryId: r.enquiry_id,
  rtoTestId: r.rto_test_id,
  instructorId: r.instructor_id,
  instructorName: r.instructor_name,
  vehicleId: r.vehicle_id,
  vehicleName: r.vehicle_name,
  startsAt: new Date(r.starts_at).toISOString(),
  endsAt: new Date(r.ends_at).toISOString(),
  pickupRequired: r.pickup_required,
  pickupAddressId: r.pickup_address_id,
  billingStatus: r.billing_status,
  unitPricePaise: r.unit_price_paise !== null ? Number(r.unit_price_paise) : null,
  consumptionWaived: r.consumption_waived,
  bookingChannel: r.booking_channel,
  cancelledAt: r.cancelled_at ? new Date(r.cancelled_at).toISOString() : null,
  cancellationActor: r.cancellation_actor,
  cancellationReason: r.cancellation_reason,
  cancellationNote: r.cancellation_note,
  startedAt: r.started_at ? new Date(r.started_at).toISOString() : null,
  completedAt: r.completed_at ? new Date(r.completed_at).toISOString() : null,
  startOdometerKm: r.start_odometer_km,
  endOdometerKm: r.end_odometer_km,
  version: Number(r.version),
  createdAt: new Date(r.created_at).toISOString(),
  updatedAt: new Date(r.updated_at).toISOString(),
});

function inferCancellationActor(roles: readonly UserRole[]): EnumValue<'cancellation_actor'> {
  if (roles.includes('owner') || roles.includes('manager') || roles.includes('office_staff')) {
    return 'staff';
  }
  if (roles.includes('instructor')) return 'instructor';
  if (roles.includes('guardian')) return 'guardian';
  return 'learner';
}

function inferBookingChannel(roles: readonly UserRole[]): EnumValue<'booking_channel'> {
  if (roles.includes('owner') || roles.includes('manager') || roles.includes('office_staff')) {
    return 'staff_portal';
  }
  if (roles.includes('guardian')) return 'guardian_app';
  return 'learner_app';
}

function isRangeOverlapping(
  start: Date,
  end: Date,
  resStart: string | Date | null,
  resEnd: string | Date | null,
): boolean {
  const rs = resStart ? new Date(resStart) : new Date(0);
  const re = resEnd ? new Date(resEnd) : new Date('9999-12-31T23:59:59Z');
  return overlaps(start, end, rs, re);
}

// ── Availability (PLAN.md §7.2) ──────────────────────────────────────────────
export interface AvailabilityParams {
  date: string;
  enrollmentId?: string;
  learnerId?: string;
  lessonType?: LessonType;
  vehicleType?: VehicleType;
  durationMinutes?: number;
  preferredInstructorGender: string;
  pickup: boolean;
  instructorId?: string;
  vehicleId?: string;
  selfService?: boolean;
}

async function computeAvailabilityInTx(tx: Tx, params: AvailabilityParams) {
  const tz = await getTenantTimezone(tx);
  const operatingHours = await getSetting(tx, 'booking.operating_hours');
  const stepMinutes = await getSetting(tx, 'booking.slot_step_minutes');
  const minNoticeMinutes = await getSetting(tx, 'booking.min_notice_minutes');
  const pickupBufferMinutes = await getSetting(tx, 'booking.pickup_buffer_minutes');

  let vehicleType: VehicleType = params.vehicleType ?? 'car';
  let durationMinutes =
    params.durationMinutes ?? defaultDurationMinutes(params.lessonType ?? 'practical', vehicleType);
  let learnerId = params.learnerId;
  let primaryInstructorId: string | null = null;
  let primaryVehicleId: string | null = null;

  if (params.enrollmentId) {
    const enr = await repo.findEnrollmentForBooking(tx, params.enrollmentId, false);
    if (!enr) throw new AppError('NOT_FOUND', { message: 'Enrollment not found.' });
    learnerId = enr.learner_id;
    primaryInstructorId = enr.primary_instructor_id;
    primaryVehicleId = enr.primary_vehicle_id;
    vehicleType = params.lessonType === 'simulator' ? 'simulator' : enr.vehicle_type;
    durationMinutes = params.durationMinutes ?? enr.lesson_duration_minutes;
  }

  const slots = candidateSlots({
    date: params.date,
    timeZone: tz,
    openTime: operatingHours.start,
    closeTime: operatingHours.end,
    durationMinutes,
    stepMinutes,
  });

  // nobody can book a time that has gone; learners also need the school's minimum notice
  const minNoticeCutoff = params.selfService
    ? new Date(now().getTime() + minNoticeMinutes * 60_000)
    : now();
  const { start: dayStart, end: dayEnd } = dayRange(params.date, tz);
  const weekday = zonedParts(new Date(dayStart.getTime() + 12 * 3_600_000), tz).isoWeekday;

  const instRows = await repo.findCandidateInstructors(tx, {
    vehicleType,
    gender: params.preferredInstructorGender,
    instructorId: params.instructorId,
    date: params.date,
    weekday,
  });
  const vehicles = await repo.findCandidateVehicles(tx, {
    vehicleType,
    vehicleId: params.vehicleId,
  });

  // Group shifts per instructor
  const instMap = new Map<
    string,
    { id: string; name: string; gender: string; shifts: ShiftWindow[] }
  >();
  for (const r of instRows) {
    let entry = instMap.get(r.id);
    if (!entry) {
      entry = { id: r.id, name: r.full_name, gender: r.gender, shifts: [] };
      instMap.set(r.id, entry);
    }
    entry.shifts.push({ startTime: r.start_time, endTime: r.end_time });
  }
  const instructors = [...instMap.values()];

  // Single reservations query for the day (padded backward by pickupBuffer)
  const paddedWindowStart = new Date(dayStart.getTime() - pickupBufferMinutes * 60_000);
  const reservations = await repo.findActiveReservationsInRange(
    tx,
    paddedWindowStart.toISOString(),
    dayEnd.toISOString(),
  );
  const loadRows = await repo.findInstructorLoadsInRange(
    tx,
    dayStart.toISOString(),
    dayEnd.toISOString(),
  );
  const instructorLoad = new Map<string, number>();
  for (const lr of loadRows) instructorLoad.set(lr.instructor_id, Number(lr.lesson_count));

  const instRes = new Map<string, repo.ReservationRow[]>();
  const vehRes = new Map<string, repo.ReservationRow[]>();
  const learnerRes: repo.ReservationRow[] = [];

  for (const r of reservations) {
    if (r.instructor_id) {
      const arr = instRes.get(r.instructor_id) ?? [];
      arr.push(r);
      instRes.set(r.instructor_id, arr);
    } else if (r.vehicle_id) {
      const arr = vehRes.get(r.vehicle_id) ?? [];
      arr.push(r);
      vehRes.set(r.vehicle_id, arr);
    } else if (learnerId && r.learner_id === learnerId) {
      learnerRes.push(r);
    }
  }

  const availableSlots: {
    start: string;
    end: string;
    suggestedInstructor: { id: string; name: string; gender: string };
    suggestedVehicle: { id: string; displayName: string; transmission: string | null };
    alternativesCount: number;
  }[] = [];

  for (const slot of slots) {
    if (minNoticeCutoff && slot.start < minNoticeCutoff) continue;
    const paddedStart = computePaddedStart(slot.start, params.pickup, pickupBufferMinutes);

    // Check learner overlap (exact range)
    if (
      learnerId &&
      learnerRes.some((r) => isRangeOverlapping(slot.start, slot.end, r.start_at, r.end_at))
    ) {
      continue;
    }

    const freeInstructors = instructors.filter((inst) => {
      if (!isWithinShiftWindow(slot.start, slot.end, tz, inst.shifts)) return false;
      const busy = instRes.get(inst.id) ?? [];
      return !busy.some((r) => isRangeOverlapping(paddedStart, slot.end, r.start_at, r.end_at));
    });
    if (freeInstructors.length === 0) continue;

    const freeVehicles = vehicles.filter((v) => {
      const busy = vehRes.get(v.id) ?? [];
      return !busy.some((r) => isRangeOverlapping(paddedStart, slot.end, r.start_at, r.end_at));
    });
    if (freeVehicles.length === 0) continue;

    const pairs: CandidatePair[] = [];
    for (const i of freeInstructors) {
      for (const v of freeVehicles) {
        pairs.push({
          instructorId: i.id,
          instructorName: i.name,
          instructorGender: i.gender,
          vehicleId: v.id,
          vehicleName: v.display_name,
          transmission: v.transmission,
        });
      }
    }
    const ranked = rankCandidatePairs(pairs, {
      primaryInstructorId,
      primaryVehicleId,
      instructorLoad,
    });
    const best = ranked[0]!;
    availableSlots.push({
      start: slot.start.toISOString(),
      end: slot.end.toISOString(),
      suggestedInstructor: {
        id: best.instructorId,
        name: best.instructorName,
        gender: best.instructorGender,
      },
      suggestedVehicle: {
        id: best.vehicleId,
        displayName: best.vehicleName,
        transmission: best.transmission,
      },
      alternativesCount: Math.max(0, ranked.length - 1),
    });
  }

  return {
    date: params.date,
    timeZone: tz,
    durationMinutes,
    slots: availableSlots,
  };
}

export async function getAvailability(
  tenantId: string,
  userId: string,
  params: AvailabilityParams,
) {
  return withTenant(tenantId, (tx) => computeAvailabilityInTx(tx, params), { userId });
}

export async function getDaySchedule(tenantId: string, userId: string, date: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      const tz = await getTenantTimezone(tx);
      const { start, end } = dayRange(date, tz);
      const [lessons, leaves, classes] = await Promise.all([
        repo.findDayLessons(tx, start.toISOString(), end.toISOString()),
        repo.findDayLeaves(tx, start.toISOString(), end.toISOString()),
        repo.findDayClasses(tx, start.toISOString(), end.toISOString()),
      ]);
      return {
        date,
        timeZone: tz,
        lessons: lessons.map(toLessonDto),
        leaves,
        classes,
      };
    },
    { userId },
  );
}

/**
 * A trial lesson moves its enquiry along (trial booked, trial done). It never blocks the lesson: an enquiry that is
 * already converted or lost simply stays as it is.
 */
async function advanceEnquiry(
  tx: Tx,
  who: { tenantId: string; userId: string; roles: readonly UserRole[] },
  enquiryId: string,
  step: 'scheduled' | 'completed',
): Promise<void> {
  const actor = {
    tenantId: who.tenantId,
    userId: who.userId,
    roles: [...who.roles],
    scope: 'any' as const,
  };
  try {
    if (step === 'scheduled') await markTrialScheduled(tx, actor, enquiryId);
    else await markTrialCompleted(tx, actor, enquiryId);
  } catch (e) {
    if (!(e instanceof AppError) || (e.code !== 'BUSINESS_RULE' && e.code !== 'NOT_FOUND')) throw e;
  }
}

// ── Booking (PLAN.md §7.3) ───────────────────────────────────────────────────
export async function bookLesson(
  tenantId: string,
  userId: string,
  roles: readonly UserRole[],
  scope: PermissionScope,
  input: BookLessonInput,
  idempotencyKey?: string,
) {
  const reqHash = idempotencyKey ? hashRequestPayload(input) : '';

  try {
    const result = await withTenant(
      tenantId,
      async (tx) => {
        if (idempotencyKey) {
          const hit = await lookupIdempotencyKey<{ status: number; body: Record<string, unknown> }>(
            tx,
            {
              userId,
              key: idempotencyKey,
              method: 'POST',
              path: '/lessons',
              requestHash: reqHash,
            },
          );
          if (hit) return { status: hit.status, body: hit.body, replayed: true };
        }

        // Scope check for learner/guardian
        if (scope === 'own') {
          const ownLearnerId = await resolveOwnLearnerId(tx, userId);
          if (!ownLearnerId || ownLearnerId !== input.learnerId) throw new AppError('FORBIDDEN');
        } else if (scope === 'linked') {
          const linked = await isGuardianLinkedToLearner(tx, userId, input.learnerId);
          if (!linked) throw new AppError('FORBIDDEN');
        }

        const learner = await repo.findLearnerSummary(tx, input.learnerId);
        if (!learner) throw new AppError('NOT_FOUND', { message: 'Learner not found.' });

        const instructor = await repo.findInstructorSummary(tx, input.instructorId);
        if (!instructor) throw new AppError('NOT_FOUND', { message: 'Instructor not found.' });

        const vehicle = await repo.findVehicleSummary(tx, input.vehicleId);
        if (!vehicle || vehicle.status !== 'active') {
          throw new AppError('BUSINESS_RULE', { message: 'Vehicle is not available for booking.' });
        }

        const pickupBuffer = await getSetting(tx, 'booking.pickup_buffer_minutes');
        const maxAdvanceDays = await getSetting(tx, 'booking.max_advance_days');
        const trialPricePaise = await getSetting(tx, 'billing.trial_lesson_price_paise');

        if (isInThePast(new Date(input.startsAt), now())) {
          throw new AppError('BUSINESS_RULE', {
            message: 'That time has already passed. Pick a time from now on.',
          });
        }

        const isSelfService = scope === 'own' || scope === 'linked';
        if (isSelfService) {
          const maxDate = new Date(Date.now() + maxAdvanceDays * 86_400_000);
          if (new Date(input.startsAt) > maxDate) {
            throw new AppError('BUSINESS_RULE', {
              message: `Bookings can only be made up to ${maxAdvanceDays} days in advance.`,
            });
          }
        }

        // Determine billing & lock enrollment if applicable
        let billingStatus: EnumValue<'lesson_billing_status'>;
        let unitPricePaise: number | null = null;

        if (input.lessonType === 'trial') {
          if (input.enrollmentId) {
            throw new AppError('VALIDATION_ERROR', {
              message: 'Trial lessons cannot link an enrollment.',
            });
          }
          // a trial is a one-time first taste for someone who has not joined yet
          if (learner.status !== 'prospect') {
            throw new AppError('BUSINESS_RULE', {
              message: 'A trial lesson is only for people who have not joined yet.',
            });
          }
          if ((await repo.countUsedTrials(tx, input.learnerId)) > 0) {
            throw new AppError('BUSINESS_RULE', {
              message: 'This person has already booked their trial lesson.',
            });
          }
          if (trialPricePaise > 0) {
            billingStatus = 'billable';
            unitPricePaise = trialPricePaise;
          } else {
            billingStatus = 'complimentary';
          }
        } else {
          if (!input.enrollmentId) {
            throw new AppError('VALIDATION_ERROR', {
              message: `enrollmentId is required for ${input.lessonType} lessons.`,
            });
          }
          const enr = await repo.findEnrollmentForBooking(tx, input.enrollmentId, true);
          if (!enr) throw new AppError('NOT_FOUND', { message: 'Enrollment not found.' });
          if (enr.learner_id !== input.learnerId) {
            throw new AppError('VALIDATION_ERROR', {
              message: 'Enrollment does not belong to this learner.',
            });
          }
          if (enr.status !== 'active') {
            throw new AppError('BUSINESS_RULE', { message: `Enrollment is "${enr.status}".` });
          }
          if (enr.valid_until && input.startsAt.slice(0, 10) > enr.valid_until) {
            throw new AppError('BUSINESS_RULE', { message: 'Enrollment has expired.' });
          }

          if (input.lessonType === 'refresher') {
            billingStatus = 'billable';
            // the price agreed at enrollment (a later change to the course price does not touch it)
            unitPricePaise = Number(enr.extra_lesson_price_paise ?? enr.course_price_paise);
          } else if (input.lessonType === 'practical' || input.lessonType === 'simulator') {
            const compType =
              input.lessonType === 'simulator' ? 'simulator_session' : 'practical_lesson';
            const usage = await repo.findEnrollmentUsage(tx, enr.id, compType);
            const remaining = usage ? Number(usage.remaining) : 0;
            if (remaining > 0) {
              billingStatus = 'included';
            } else if (enr.extra_lesson_price_paise !== null) {
              if (!input.acceptExtraCharge) {
                throw new AppError('EXTRA_CHARGE_CONFIRMATION_REQUIRED', {
                  details: { extraLessonPricePaise: Number(enr.extra_lesson_price_paise) },
                });
              }
              billingStatus = 'billable';
              unitPricePaise = Number(enr.extra_lesson_price_paise);
            } else {
              throw new AppError('ENTITLEMENT_EXHAUSTED');
            }
          } else {
            // test_day
            billingStatus = 'included';
          }
        }

        let pickupAddressId = input.pickupAddressId ?? null;
        if (input.pickupRequired && !pickupAddressId) {
          const defaultAddr = await repo.findDefaultPickupAddress(tx, input.learnerId);
          if (!defaultAddr) {
            throw new AppError('VALIDATION_ERROR', {
              message: 'pickupAddressId is required when pickupRequired is true.',
            });
          }
          pickupAddressId = defaultAddr.id;
        }

        const startsAtDate = new Date(input.startsAt);
        const endsAtDate = new Date(input.endsAt);
        const paddedStart = computePaddedStart(startsAtDate, input.pickupRequired, pickupBuffer);

        const created = await repo.insertLesson(tx, {
          tenantId,
          lessonType: input.lessonType,
          learnerId: input.learnerId,
          enrollmentId: input.enrollmentId ?? null,
          enquiryId: input.enquiryId ?? null,
          rtoTestId: input.rtoTestId ?? null,
          instructorId: input.instructorId,
          vehicleId: input.vehicleId,
          startsAt: startsAtDate.toISOString(),
          endsAt: endsAtDate.toISOString(),
          pickupRequired: input.pickupRequired,
          pickupAddressId,
          billingStatus,
          unitPricePaise,
          bookingChannel: input.bookingChannel ?? inferBookingChannel(roles),
          bookedBy: userId,
        });
        const lessonId = created!.id;
        if (input.lessonType === 'trial' && input.enquiryId) {
          await advanceEnquiry(tx, { tenantId, userId, roles }, input.enquiryId, 'scheduled');
        }

        await repo.insertLessonReservations(tx, {
          tenantId,
          lessonId,
          instructorId: input.instructorId,
          vehicleId: input.vehicleId,
          learnerId: input.learnerId,
          paddedStartIso: paddedStart.toISOString(),
          startsAtIso: startsAtDate.toISOString(),
          endsAtIso: endsAtDate.toISOString(),
        });

        await repo.insertLessonEvent(tx, {
          tenantId,
          lessonId,
          eventType: 'created',
          actorUserId: userId,
          toValue: {
            startsAt: startsAtDate.toISOString(),
            endsAt: endsAtDate.toISOString(),
            instructorId: input.instructorId,
            vehicleId: input.vehicleId,
            billingStatus,
          },
        });

        await emitOutboxEvent(tx, {
          tenantId,
          eventType: 'lesson.booked',
          aggregateId: lessonId,
          payload: {
            lessonId,
            learnerId: input.learnerId,
            instructorId: input.instructorId,
            startsAt: startsAtDate.toISOString(),
          },
        });

        if (learner.user_id) {
          await createNotification(tx, tenantId, {
            userId: learner.user_id,
            channel: 'in_app',
            type: input.lessonType === 'trial' ? 'trial_lesson_booked' : 'lesson_booked',
            title: 'Lesson booked',
            body: `Your ${input.lessonType} lesson with ${instructor.full_name} is confirmed for ${lessonWhen(startsAtDate, await getTenantTimezone(tx))}.`,
            data: { lessonId, startsAt: startsAtDate.toISOString() },
            dedupeKey: `lesson:${lessonId}:booked`,
          });
        }

        const full = await repo.findLessonById(tx, lessonId, false);
        const dto = toLessonDto(full!);

        if (idempotencyKey) {
          await saveIdempotencyKey(tx, {
            tenantId,
            userId,
            key: idempotencyKey,
            method: 'POST',
            path: '/lessons',
            requestHash: reqHash,
            status: 201,
            body: dto,
          });
        }

        return { status: 201, body: dto, replayed: false };
      },
      { userId },
    );
    return result;
  } catch (err) {
    const pg = findPgError(err);
    if (pg?.code === '23P01') {
      // Attach next 3 free alternatives on conflict
      let alternatives: unknown[] = [];
      try {
        const tzDate = input.startsAt.slice(0, 10);
        const avail = await getAvailability(tenantId, userId, {
          date: tzDate,
          enrollmentId: input.enrollmentId,
          learnerId: input.learnerId,
          lessonType: input.lessonType,
          preferredInstructorGender: 'any',
          pickup: input.pickupRequired,
        });
        alternatives = avail.slots
          .filter((s) => new Date(s.start) >= new Date(input.startsAt))
          .slice(0, 3);
      } catch {
        // best-effort alternatives
      }
      throw new AppError('SLOT_CONFLICT', {
        details: { constraint: pg.constraint, alternatives },
        cause: err,
      });
    }
    throw err;
  }
}

export async function listLessons(
  tenantId: string,
  userId: string,
  roles: readonly UserRole[],
  scope: PermissionScope,
  query: {
    cursor?: string;
    limit: number;
    learnerId?: string;
    instructorId?: string;
    vehicleId?: string;
    enrollmentId?: string;
    lessonType?: string;
    status?: string;
    from?: string;
    to?: string;
  },
) {
  const offset = decodeOffsetCursor(query.cursor);
  const rows = await withTenant(
    tenantId,
    async (tx) => {
      let learnerId = query.learnerId;
      let instructorId = query.instructorId;
      let learnerIds: string[] | undefined;

      if (scope === 'own') {
        if (roles.includes('instructor')) {
          const ownInst = await resolveOwnInstructorId(tx, userId);
          if (!ownInst) return [];
          instructorId = ownInst;
        } else {
          const ownLearner = await resolveOwnLearnerId(tx, userId);
          if (!ownLearner) return [];
          learnerId = ownLearner;
        }
      } else if (scope === 'linked') {
        learnerIds = await linkedLearnerIds(tx, userId);
        if (learnerIds.length === 0) return [];
      }

      return repo.listLessons(tx, {
        learnerId,
        learnerIds,
        instructorId,
        vehicleId: query.vehicleId,
        enrollmentId: query.enrollmentId,
        lessonType: query.lessonType,
        status: query.status,
        from: query.from,
        to: query.to,
        limit: query.limit,
        offset,
      });
    },
    { userId },
  );
  const page = buildPage(rows, query.limit, offset);
  return { data: page.data.map(toLessonDto), nextCursor: page.nextCursor };
}

export async function getLesson(
  tenantId: string,
  userId: string,
  roles: readonly UserRole[],
  scope: PermissionScope,
  id: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const lesson = await repo.findLessonById(tx, id, false);
      if (!lesson) throw new AppError('NOT_FOUND');
      await assertCanReadLesson(tx, userId, roles, scope, lesson);
      const events = await repo.listLessonEvents(tx, id);
      return { ...toLessonDto(lesson), events };
    },
    { userId },
  );
}

async function assertCanReadLesson(
  tx: Tx,
  userId: string,
  roles: readonly UserRole[],
  scope: PermissionScope,
  lesson: repo.LessonRow,
) {
  if (scope === 'any') return;
  if (scope === 'own') {
    if (roles.includes('instructor') && lesson.instructor_user_id === userId) return;
    if (lesson.learner_user_id === userId) return;
    throw new AppError('NOT_FOUND');
  }
  if (scope === 'linked') {
    const linked = await isGuardianLinkedToLearner(tx, userId, lesson.learner_id);
    if (linked) return;
    throw new AppError('NOT_FOUND');
  }
}

export async function updateLesson(
  tenantId: string,
  userId: string,
  id: string,
  input: { pickupRequired?: boolean; pickupAddressId?: string | null },
  ifMatchVersion?: number,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const lesson = await repo.findLessonById(tx, id, true);
      if (!lesson) throw new AppError('NOT_FOUND');
      if (ifMatchVersion !== undefined && Number(lesson.version) !== ifMatchVersion) {
        throw new AppError('VERSION_MISMATCH');
      }
      await repo.updateLessonPatch(tx, id, { ...input, actorId: userId });
      const updated = await repo.findLessonById(tx, id, false);
      return toLessonDto(updated!);
    },
    { userId },
  );
}

export async function moveLesson(
  tenantId: string,
  userId: string,
  roles: readonly UserRole[],
  scope: PermissionScope,
  id: string,
  input: MoveLessonInput,
  ifMatchVersion?: number,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const lesson = await repo.findLessonById(tx, id, true);
      if (!lesson) throw new AppError('NOT_FOUND');
      if (scope === 'own' && lesson.learner_user_id !== userId) throw new AppError('FORBIDDEN');
      if (scope === 'linked' && !(await isGuardianLinkedToLearner(tx, userId, lesson.learner_id))) {
        throw new AppError('FORBIDDEN');
      }
      if (ifMatchVersion !== undefined && Number(lesson.version) !== ifMatchVersion) {
        throw new AppError('VERSION_MISMATCH');
      }
      if (lesson.status !== 'scheduled') {
        throw new AppError('LESSON_NOT_MOVABLE', {
          message: `Cannot move lesson in status "${lesson.status}".`,
        });
      }

      const isStaff =
        roles.includes('owner') || roles.includes('manager') || roles.includes('office_staff');
      const cutoffHours = await getSetting(tx, 'booking.cancellation_cutoff_hours');
      const pickupBuffer = await getSetting(tx, 'booking.pickup_buffer_minutes');

      if (!canLearnerMove({ startsAt: new Date(lesson.starts_at), now: new Date(), cutoffHours })) {
        if (!isStaff || !input.overrideCutoff) {
          throw new AppError('LESSON_NOT_MOVABLE', {
            message: `Lessons cannot be moved less than ${cutoffHours} hours before start.`,
          });
        }
      }

      const newInstId = input.instructorId ?? lesson.instructor_id;
      const newVehId = input.vehicleId ?? lesson.vehicle_id;
      const newStart = new Date(input.startsAt);
      const newEnd = new Date(input.endsAt);
      if (isInThePast(newStart, now())) {
        throw new AppError('BUSINESS_RULE', {
          message: 'That time has already passed. Pick a time from now on.',
        });
      }
      const paddedStart = computePaddedStart(newStart, lesson.pickup_required, pickupBuffer);

      await repo.deactivateLessonReservations(tx, id);
      await repo.updateLessonMove(tx, id, {
        startsAt: newStart.toISOString(),
        endsAt: newEnd.toISOString(),
        instructorId: newInstId,
        vehicleId: newVehId,
        actorId: userId,
      });
      await repo.insertLessonReservations(tx, {
        tenantId,
        lessonId: id,
        instructorId: newInstId,
        vehicleId: newVehId,
        learnerId: lesson.learner_id,
        paddedStartIso: paddedStart.toISOString(),
        startsAtIso: newStart.toISOString(),
        endsAtIso: newEnd.toISOString(),
      });
      await repo.insertLessonEvent(tx, {
        tenantId,
        lessonId: id,
        eventType: 'rescheduled',
        actorUserId: userId,
        fromValue: {
          startsAt: new Date(lesson.starts_at).toISOString(),
          endsAt: new Date(lesson.ends_at).toISOString(),
          instructorId: lesson.instructor_id,
          vehicleId: lesson.vehicle_id,
        },
        toValue: {
          startsAt: newStart.toISOString(),
          endsAt: newEnd.toISOString(),
          instructorId: newInstId,
          vehicleId: newVehId,
        },
        reason: input.reason ?? null,
      });
      if (lesson.learner_user_id) {
        await createNotification(tx, tenantId, {
          userId: lesson.learner_user_id,
          channel: 'in_app',
          type: 'lesson_rescheduled',
          title: 'Lesson rescheduled',
          body: `Your lesson has been moved to ${lessonWhen(newStart, await getTenantTimezone(tx))}.`,
          data: { lessonId: id, startsAt: newStart.toISOString() },
        });
      }
      const updated = await repo.findLessonById(tx, id, false);
      return toLessonDto(updated!);
    },
    { userId },
  );
}

export async function cancelLesson(
  tenantId: string,
  userId: string,
  roles: readonly UserRole[],
  scope: PermissionScope,
  id: string,
  input: { reason: string; note?: string },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const lesson = await repo.findLessonById(tx, id, true);
      if (!lesson) throw new AppError('NOT_FOUND');
      if (scope === 'own' && lesson.learner_user_id !== userId) throw new AppError('FORBIDDEN');
      if (scope === 'linked' && !(await isGuardianLinkedToLearner(tx, userId, lesson.learner_id))) {
        throw new AppError('FORBIDDEN');
      }
      if (!canTransitionLesson(lesson.status, 'cancelled')) {
        throw new AppError('BUSINESS_RULE', {
          message: `Cannot cancel lesson in status "${lesson.status}".`,
        });
      }

      const actor = inferCancellationActor(roles);
      const cutoffHours = await getSetting(tx, 'booking.cancellation_cutoff_hours');
      const outcome = computeCancellationOutcome({
        actor,
        startsAt: new Date(lesson.starts_at),
        cancelledAt: new Date(),
        cutoffHours,
      });

      await repo.cancelLessonRow(tx, id, {
        status: outcome.status,
        actor,
        reason: input.reason,
        note: input.note,
        actorId: userId,
      });
      await repo.deactivateLessonReservations(tx, id);
      await repo.insertLessonEvent(tx, {
        tenantId,
        lessonId: id,
        eventType: 'cancelled',
        actorUserId: userId,
        fromValue: { status: lesson.status },
        toValue: { status: outcome.status, actor, consumesCredit: outcome.consumesCredit },
        reason: input.note ?? input.reason,
      });
      if (lesson.learner_user_id) {
        await createNotification(tx, tenantId, {
          userId: lesson.learner_user_id,
          channel: 'in_app',
          type: 'lesson_cancelled',
          title: outcome.status === 'late_cancelled' ? 'Lesson late-cancelled' : 'Lesson cancelled',
          body: outcome.consumesCredit
            ? `Your lesson on ${lessonWhen(new Date(lesson.starts_at), await getTenantTimezone(tx))} was cancelled less than ${cutoffHours} hours before it began, so it counts as used.`
            : `Your lesson on ${lessonWhen(new Date(lesson.starts_at), await getTenantTimezone(tx))} has been cancelled.`,
          data: { lessonId: id, status: outcome.status, consumesCredit: outcome.consumesCredit },
          dedupeKey: `lesson:${id}:cancelled`,
        });
      }
      const updated = await repo.findLessonById(tx, id, false);
      return toLessonDto(updated!);
    },
    { userId },
  );
}

export async function startLesson(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  id: string,
  startOdometerKm?: number,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const lesson = await repo.findLessonById(tx, id, true);
      if (!lesson) throw new AppError('NOT_FOUND');
      if (scope === 'own' && lesson.instructor_user_id !== userId) throw new AppError('FORBIDDEN');
      if (!canTransitionLesson(lesson.status, 'in_progress')) {
        throw new AppError('BUSINESS_RULE', {
          message: `Cannot start lesson in status "${lesson.status}".`,
        });
      }
      if (!canStartLessonNow({ startsAt: new Date(lesson.starts_at), now: now() })) {
        throw new AppError('BUSINESS_RULE', {
          message: `This lesson is not until later. It can be started from ${EARLY_START_MINUTES} minutes before its time.`,
        });
      }
      await repo.startLessonRow(tx, id, startOdometerKm, userId);
      await repo.insertLessonEvent(tx, {
        tenantId,
        lessonId: id,
        eventType: 'started',
        actorUserId: userId,
      });
      const updated = await repo.findLessonById(tx, id, false);
      return toLessonDto(updated!);
    },
    { userId },
  );
}

export async function completeLesson(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  id: string,
  endOdometerKm?: number,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const lesson = await repo.findLessonById(tx, id, true);
      if (!lesson) throw new AppError('NOT_FOUND');
      if (scope === 'own' && lesson.instructor_user_id !== userId) throw new AppError('FORBIDDEN');
      if (!canTransitionLesson(lesson.status, 'completed')) {
        throw new AppError('BUSINESS_RULE', {
          message: `Cannot complete lesson in status "${lesson.status}".`,
        });
      }
      await repo.completeLessonRow(tx, id, endOdometerKm, userId);
      // billing and enquiry updates are done by the system on the school's behalf, not limited to the instructor's own records
      const actor = { tenantId, userId, roles: [] as UserRole[], scope: 'any' as const };
      if (lesson.lesson_type === 'trial' && lesson.enquiry_id) {
        await advanceEnquiry(tx, actor, lesson.enquiry_id, 'completed');
      }
      if (lesson.billing_status === 'billable' && lesson.unit_price_paise) {
        await invoiceLesson(tx, actor, {
          lessonId: id,
          learnerId: lesson.learner_id,
          enrollmentId: lesson.enrollment_id,
          lessonType: lesson.lesson_type,
          startsAt: String(lesson.starts_at),
          unitPricePaise: Number(lesson.unit_price_paise),
        });
      }
      if (endOdometerKm !== undefined) {
        await repo.bumpVehicleOdometer(tx, lesson.vehicle_id, endOdometerKm);
      }
      await repo.insertLessonEvent(tx, {
        tenantId,
        lessonId: id,
        eventType: 'completed',
        actorUserId: userId,
      });
      await emitOutboxEvent(tx, {
        tenantId,
        eventType: 'lesson.completed',
        aggregateId: id,
        payload: {
          lessonId: id,
          enrollmentId: lesson.enrollment_id,
          billingStatus: lesson.billing_status,
        },
      });
      const updated = await repo.findLessonById(tx, id, false);
      return toLessonDto(updated!);
    },
    { userId },
  );
}

export async function markNoShow(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  id: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const lesson = await repo.findLessonById(tx, id, true);
      if (!lesson) throw new AppError('NOT_FOUND');
      if (scope === 'own' && lesson.instructor_user_id !== userId) throw new AppError('FORBIDDEN');
      if (!canTransitionLesson(lesson.status, 'no_show')) {
        throw new AppError('BUSINESS_RULE', {
          message: `Cannot mark no-show in status "${lesson.status}".`,
        });
      }
      if (!canMarkNoShowNow({ startsAt: new Date(lesson.starts_at), now: now() })) {
        throw new AppError('BUSINESS_RULE', {
          message:
            'The lesson time has not come yet, so the learner cannot be marked as a no-show.',
        });
      }
      await repo.markNoShowRow(tx, id, userId);
      await repo.deactivateLessonReservations(tx, id);
      await repo.insertLessonEvent(tx, {
        tenantId,
        lessonId: id,
        eventType: 'marked_no_show',
        actorUserId: userId,
      });
      const updated = await repo.findLessonById(tx, id, false);
      return toLessonDto(updated!);
    },
    { userId },
  );
}

export async function waiveLesson(tenantId: string, userId: string, id: string, reason: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      const lesson = await repo.findLessonById(tx, id, true);
      if (!lesson) throw new AppError('NOT_FOUND');
      await repo.waiveLessonRow(tx, id, userId);
      await repo.insertLessonEvent(tx, {
        tenantId,
        lessonId: id,
        eventType: 'consumption_waived',
        actorUserId: userId,
        reason,
      });
      await logAudit(tx, {
        tenantId,
        actorUserId: userId,
        action: 'update',
        entityType: 'lesson',
        entityId: id,
        changes: { consumptionWaived: true, reason },
      });
      const updated = await repo.findLessonById(tx, id, false);
      return toLessonDto(updated!);
    },
    { userId },
  );
}

export async function getEnrollmentUsage(tenantId: string, userId: string, enrollmentId: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      const rows = await repo.listEnrollmentUsageAll(tx, enrollmentId);
      return {
        enrollmentId,
        components: rows.map((r) => ({
          componentType: r.component_type,
          quantityTotal: Number(r.quantity_total),
          consumed: Number(r.consumed),
          booked: Number(r.booked),
          remaining: Number(r.remaining),
        })),
      };
    },
    { userId },
  );
}

// ── Class sessions ───────────────────────────────────────────────────────────
export async function listClassSessions(
  tenantId: string,
  userId: string,
  query: {
    cursor?: string;
    limit: number;
    status?: string;
    instructorId?: string;
    from?: string;
    to?: string;
  },
) {
  const offset = decodeOffsetCursor(query.cursor);
  const rows = await withTenant(
    tenantId,
    (tx) => repo.listClassSessions(tx, { ...query, offset }),
    { userId },
  );
  return buildPage(rows, query.limit, offset);
}

export async function getClassSession(tenantId: string, userId: string, id: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      const cs = await repo.findClassSessionById(tx, id);
      if (!cs) throw new AppError('NOT_FOUND');
      const attendance = await repo.listClassAttendances(tx, id);
      return { ...cs, attendance };
    },
    { userId },
  );
}

export async function createClassSession(
  tenantId: string,
  actorId: string,
  input: {
    classType: string;
    title: string;
    instructorId: string;
    startsAt: string;
    endsAt: string;
    capacity: number;
    location?: string;
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const inst = await repo.findInstructorSummary(tx, input.instructorId);
      if (!inst) throw new AppError('NOT_FOUND', { message: 'Instructor not found.' });
      const created = await repo.insertClassSession(tx, { tenantId, actorId, ...input });
      await repo.insertClassReservation(tx, {
        tenantId,
        classSessionId: created!.id,
        instructorId: input.instructorId,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
      });
      return repo.findClassSessionById(tx, created!.id);
    },
    { userId: actorId },
  );
}

export async function updateClassSession(
  tenantId: string,
  actorId: string,
  id: string,
  input: { title?: string; status?: string; location?: string | null; capacity?: number },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const updated = await repo.updateClassSession(tx, id, { ...input, actorId });
      if (!updated) throw new AppError('NOT_FOUND');
      if (input.status === 'cancelled') {
        await repo.deactivateClassReservations(tx, id);
      }
      return updated;
    },
    { userId: actorId },
  );
}

export async function putClassAttendance(
  tenantId: string,
  actorId: string,
  classSessionId: string,
  entries: { learnerId: string; enrollmentId: string; status: string }[],
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const cs = await repo.findClassSessionById(tx, classSessionId);
      if (!cs) throw new AppError('NOT_FOUND');
      const existing = await repo.listClassAttendances(tx, classSessionId);
      const uniqueLearners = new Set([
        ...existing.map((e) => String(e.learner_id)),
        ...entries.map((e) => e.learnerId),
      ]);
      if (uniqueLearners.size > Number(cs.capacity)) {
        throw new AppError('BUSINESS_RULE', {
          message: `Class capacity (${cs.capacity}) exceeded.`,
        });
      }
      for (const e of entries) {
        await repo.upsertAttendance(tx, {
          tenantId,
          classSessionId,
          learnerId: e.learnerId,
          enrollmentId: e.enrollmentId,
          status: e.status,
          markedBy: actorId,
        });
      }
      return { data: await repo.listClassAttendances(tx, classSessionId) };
    },
    { userId: actorId },
  );
}

// ── Disruptions ──────────────────────────────────────────────────────────────
export async function listDisruptions(
  tenantId: string,
  userId: string,
  query: { cursor?: string; limit: number; status?: string; disruptionType?: string },
) {
  const offset = decodeOffsetCursor(query.cursor);
  const rows = await withTenant(tenantId, (tx) => repo.listDisruptions(tx, { ...query, offset }), {
    userId,
  });
  return buildPage(rows, query.limit, offset);
}

export async function getDisruption(tenantId: string, userId: string, id: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      const d = await repo.findDisruptionById(tx, id);
      if (!d) throw new AppError('NOT_FOUND');
      const impacts = await repo.listDisruptionImpacts(tx, id);
      return {
        ...d,
        windowStart: new Date(d.window_start).toISOString(),
        windowEnd: d.window_end ? new Date(d.window_end).toISOString() : null,
        impacts,
      };
    },
    { userId },
  );
}

/** Which of the fixed cancellation reasons fits the kind of disruption. */
function disruptionCancellationReason(
  type: string,
): 'vehicle_unavailable' | 'weather' | 'instructor_unavailable' {
  if (type === 'vehicle_breakdown' || type === 'vehicle_maintenance') return 'vehicle_unavailable';
  if (type === 'weather') return 'weather';
  return 'instructor_unavailable';
}

export async function applyDisruption(
  tenantId: string,
  actorId: string,
  disruptionId: string,
  input: ApplyDisruptionInput,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const disruption = await repo.findDisruptionById(tx, disruptionId);
      if (!disruption) throw new AppError('NOT_FOUND');
      const impacts = await repo.listDisruptionImpacts(tx, disruptionId);
      const impactByLesson = new Map(impacts.map((i) => [i.lesson_id, i]));

      const actions = [...input.actions];
      if (input.applySuggestions) {
        for (const imp of impacts) {
          if (imp.resolution !== 'pending' || !imp.suggestion) continue;
          if (actions.some((a) => a.lessonId === imp.lesson_id)) continue;
          const sug = imp.suggestion as {
            resolution?: string;
            instructorId?: string;
            vehicleId?: string;
            reason?: string;
          };
          if (
            sug.resolution === 'instructor_reassigned' ||
            sug.resolution === 'vehicle_reassigned' ||
            sug.resolution === 'cancelled'
          ) {
            actions.push({
              lessonId: imp.lesson_id,
              resolution: sug.resolution,
              instructorId: sug.instructorId,
              vehicleId: sug.vehicleId,
              reason: sug.reason,
            });
          }
        }
      }

      const pickupBuffer = await getSetting(tx, 'booking.pickup_buffer_minutes');
      const applied: string[] = [];

      for (const action of actions) {
        const imp = impactByLesson.get(action.lessonId);
        if (!imp) continue;
        const lesson = await repo.findLessonById(tx, action.lessonId, true);
        if (!lesson) continue;

        if (action.resolution === 'cancelled') {
          if (lesson.status === 'scheduled') {
            await repo.cancelLessonRow(tx, lesson.id, {
              status: 'cancelled',
              actor: 'system',
              // the column is a fixed list of reasons; what the office typed goes in the note
              reason: disruptionCancellationReason(disruption.disruption_type),
              note: action.reason
                ? `Disruption ${disruptionId}: ${action.reason}`
                : `Disruption ${disruptionId}`,
              actorId,
            });
            await repo.deactivateLessonReservations(tx, lesson.id);
            await repo.insertLessonEvent(tx, {
              tenantId,
              lessonId: lesson.id,
              eventType: 'cancelled',
              actorUserId: actorId,
              reason: `Disruption ${disruptionId}`,
            });
          }
          if (lesson.learner_user_id) {
            await createNotification(tx, tenantId, {
              userId: lesson.learner_user_id,
              channel: 'in_app',
              type: 'lesson_cancelled',
              title: 'Lesson cancelled by school',
              body: 'Your lesson was cancelled due to an unexpected disruption. No credit was deducted.',
              data: { lessonId: lesson.id, disruptionId },
              dedupeKey: `disruption:${disruptionId}:${lesson.id}:cancelled`,
            });
          }
        } else {
          const newInstId = action.instructorId ?? lesson.instructor_id;
          const newVehId = action.vehicleId ?? lesson.vehicle_id;
          const newStart = action.startsAt ? new Date(action.startsAt) : new Date(lesson.starts_at);
          const newEnd = action.endsAt ? new Date(action.endsAt) : new Date(lesson.ends_at);
          const paddedStart = computePaddedStart(newStart, lesson.pickup_required, pickupBuffer);

          await repo.deactivateLessonReservations(tx, lesson.id);
          await repo.updateLessonMove(tx, lesson.id, {
            startsAt: newStart.toISOString(),
            endsAt: newEnd.toISOString(),
            instructorId: newInstId,
            vehicleId: newVehId,
            actorId,
          });
          await repo.insertLessonReservations(tx, {
            tenantId,
            lessonId: lesson.id,
            instructorId: newInstId,
            vehicleId: newVehId,
            learnerId: lesson.learner_id,
            paddedStartIso: paddedStart.toISOString(),
            startsAtIso: newStart.toISOString(),
            endsAtIso: newEnd.toISOString(),
          });
          await repo.insertLessonEvent(tx, {
            tenantId,
            lessonId: lesson.id,
            eventType:
              action.resolution === 'instructor_reassigned'
                ? 'instructor_changed'
                : action.resolution === 'vehicle_reassigned'
                  ? 'vehicle_changed'
                  : 'rescheduled',
            actorUserId: actorId,
            toValue: {
              instructorId: newInstId,
              vehicleId: newVehId,
              startsAt: newStart.toISOString(),
            },
            reason: `Disruption ${disruptionId}`,
          });
          if (lesson.learner_user_id) {
            await createNotification(tx, tenantId, {
              userId: lesson.learner_user_id,
              channel: 'in_app',
              type: 'lesson_reassigned',
              title: 'Lesson updated',
              body: 'Your upcoming lesson has been updated with a replacement resource.',
              data: { lessonId: lesson.id, disruptionId },
              dedupeKey: `disruption:${disruptionId}:${lesson.id}:updated`,
            });
          }
        }

        await repo.updateDisruptionImpact(tx, disruptionId, lesson.id, action.resolution, actorId);
        applied.push(lesson.id);
      }

      // Check remaining pending impacts
      const refreshed = await repo.listDisruptionImpacts(tx, disruptionId);
      const pending = refreshed.filter((i) => i.resolution === 'pending');

      if (pending.length === 0) {
        await repo.markDisruptionStatus(tx, disruptionId, 'resolved', actorId);
        // Insert deferred DB-level blocking reservation now that conflicting lessons are moved/cancelled
        if (disruption.instructor_leave_id) {
          const leave = await repo.findLeaveForDisruption(tx, disruption.instructor_leave_id);
          if (leave) {
            await repo.insertDeferredLeaveReservation(tx, {
              tenantId,
              instructorId: leave.instructor_id,
              leaveId: leave.id,
              startsAt: new Date(leave.starts_at).toISOString(),
              endsAt: new Date(leave.ends_at).toISOString(),
            });
          }
        } else if (disruption.vehicle_incident_id) {
          const inc = await repo.findIncidentForDisruption(tx, disruption.vehicle_incident_id);
          if (inc) {
            await repo.insertDeferredIncidentReservation(tx, {
              tenantId,
              vehicleId: inc.vehicle_id,
              incidentId: inc.id,
              fromIso: new Date(inc.reported_at).toISOString(),
              untilIso: inc.expected_back_at ? new Date(inc.expected_back_at).toISOString() : null,
            });
          }
        }
      } else {
        await repo.markDisruptionStatus(tx, disruptionId, 'resolving', actorId);
      }

      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'update',
        entityType: 'disruption',
        entityId: disruptionId,
        changes: { appliedCount: applied.length, pendingCount: pending.length },
      });

      return {
        disruptionId,
        status: pending.length === 0 ? 'resolved' : 'resolving',
        appliedLessonIds: applied,
        pendingCount: pending.length,
        impacts: refreshed,
      };
    },
    { userId: actorId },
  );
}
