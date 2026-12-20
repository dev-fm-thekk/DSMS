import type { EnumValue, LessonStatus, LessonType, VehicleType } from '@dsms/shared';
import type { Tx } from '@/db/client';
import { one, rows, sql } from '@/db/sql';

export interface LessonRow extends Record<string, unknown> {
  id: string;
  lesson_type: LessonType;
  status: LessonStatus;
  learner_id: string;
  learner_name?: string;
  learner_user_id?: string | null;
  enrollment_id: string | null;
  enquiry_id: string | null;
  rto_test_id: string | null;
  instructor_id: string;
  instructor_name?: string;
  instructor_user_id?: string;
  vehicle_id: string;
  vehicle_name?: string;
  starts_at: string | Date;
  ends_at: string | Date;
  pickup_required: boolean;
  pickup_address_id: string | null;
  billing_status: EnumValue<'lesson_billing_status'>;
  unit_price_paise: number | null;
  consumption_waived: boolean;
  booking_channel: EnumValue<'booking_channel'>;
  booked_by: string | null;
  cancelled_at: string | Date | null;
  cancelled_by: string | null;
  cancellation_actor: EnumValue<'cancellation_actor'> | null;
  cancellation_reason: EnumValue<'cancellation_reason'> | null;
  cancellation_note: string | null;
  started_at: string | Date | null;
  completed_at: string | Date | null;
  start_odometer_km: number | null;
  end_odometer_km: number | null;
  version: number;
  created_at: string | Date;
  updated_at: string | Date;
}

export interface EnrollmentRow extends Record<string, unknown> {
  id: string;
  learner_id: string;
  course_id: string;
  status: EnumValue<'enrollment_status'>;
  primary_instructor_id: string | null;
  primary_vehicle_id: string | null;
  extra_lesson_price_paise: number | null;
  net_price_paise: number;
  valid_until: string | null;
  vehicle_type: VehicleType;
  lesson_duration_minutes: number;
  pricing_model: EnumValue<'course_pricing_model'>;
  course_price_paise: number;
}

export interface ReservationRow extends Record<string, unknown> {
  instructor_id: string | null;
  vehicle_id: string | null;
  learner_id: string | null;
  start_at: string | Date | null;
  end_at: string | Date | null;
}

// ── Availability queries ─────────────────────────────────────────────────────
export const findEnrollmentForBooking = (tx: Tx, id: string, lock = false) =>
  one<EnrollmentRow>(
    tx,
    sql`SELECT e.id, e.learner_id, e.course_id, e.status, e.primary_instructor_id, e.primary_vehicle_id,
               e.extra_lesson_price_paise, e.net_price_paise, e.valid_until::text AS valid_until,
               c.vehicle_type, c.lesson_duration_minutes, c.pricing_model, c.price_paise AS course_price_paise
        FROM enrollments e
        JOIN courses c ON c.id = e.course_id AND c.tenant_id = e.tenant_id
        WHERE e.id = ${id} ${lock ? sql`FOR UPDATE OF e` : sql``}`,
  );

export const findEnrollmentUsage = (tx: Tx, enrollmentId: string, componentType: string) =>
  one<{
    quantity_total: number;
    consumed: number;
    booked: number;
    remaining: number;
  }>(
    tx,
    sql`SELECT quantity_total, consumed, booked, remaining
        FROM v_enrollment_usage
        WHERE enrollment_id = ${enrollmentId} AND component_type = ${componentType}::course_component_type`,
  );

export const listEnrollmentUsageAll = (tx: Tx, enrollmentId: string) =>
  rows<{
    component_type: string;
    quantity_total: number;
    consumed: number;
    booked: number;
    remaining: number;
  }>(
    tx,
    sql`SELECT component_type, quantity_total, consumed, booked, remaining
        FROM v_enrollment_usage
        WHERE enrollment_id = ${enrollmentId}`,
  );

export const findCandidateInstructors = (
  tx: Tx,
  args: {
    vehicleType: VehicleType;
    gender: string;
    instructorId?: string;
    date: string;
    weekday: number;
  },
) =>
  rows<{
    id: string;
    full_name: string;
    gender: string;
    start_time: string;
    end_time: string;
  }>(
    tx,
    sql`SELECT i.id, u.full_name, i.gender,
               to_char(st.start_time, 'HH24:MI') AS start_time,
               to_char(st.end_time, 'HH24:MI') AS end_time
        FROM instructors i
        JOIN users u ON u.id = i.user_id
        JOIN instructor_vehicle_qualifications q ON q.instructor_id = i.id AND q.tenant_id = i.tenant_id
        JOIN instructor_shift_assignments sa ON sa.instructor_id = i.id AND sa.tenant_id = i.tenant_id
        JOIN shift_templates st ON st.id = sa.shift_template_id AND st.tenant_id = sa.tenant_id AND st.is_active
        WHERE i.deleted_at IS NULL
          AND i.status = 'active'
          AND q.vehicle_type = ${args.vehicleType}::vehicle_type
          AND sa.weekday = ${args.weekday}
          AND sa.effective_from <= ${args.date}::date
          AND (sa.effective_to IS NULL OR sa.effective_to >= ${args.date}::date)
          ${args.gender !== 'any' ? sql`AND i.gender = ${args.gender}::gender` : sql``}
          ${args.instructorId ? sql`AND i.id = ${args.instructorId}` : sql``}
        ORDER BY i.employee_code ASC, st.start_time ASC`,
  );

export const findCandidateVehicles = (
  tx: Tx,
  args: { vehicleType: VehicleType; vehicleId?: string },
) =>
  rows<{
    id: string;
    display_name: string;
    transmission: string | null;
  }>(
    tx,
    sql`SELECT id, display_name, transmission
        FROM vehicles
        WHERE deleted_at IS NULL
          AND status = 'active'
          AND vehicle_type = ${args.vehicleType}::vehicle_type
          ${args.vehicleId ? sql`AND id = ${args.vehicleId}` : sql``}
        ORDER BY display_name ASC`,
  );

export const findActiveReservationsInRange = (
  tx: Tx,
  windowStartIso: string,
  windowEndIso: string,
) =>
  rows<ReservationRow>(
    tx,
    sql`SELECT instructor_id, vehicle_id, learner_id,
               lower(during) AS start_at,
               upper(during) AS end_at
        FROM resource_reservations
        WHERE is_active
          AND during && tstzrange(${windowStartIso}::timestamptz, ${windowEndIso}::timestamptz, '[)')`,
  );

export const findInstructorLoadsInRange = (tx: Tx, windowStartIso: string, windowEndIso: string) =>
  rows<{ instructor_id: string; lesson_count: number }>(
    tx,
    sql`SELECT instructor_id, count(*)::int AS lesson_count
        FROM lessons
        WHERE status IN ('scheduled', 'in_progress', 'completed')
          AND starts_at >= ${windowStartIso}::timestamptz
          AND starts_at < ${windowEndIso}::timestamptz
        GROUP BY instructor_id`,
  );

// ── Day grid ─────────────────────────────────────────────────────────────────
export const findDayLessons = (tx: Tx, dayStartIso: string, dayEndIso: string) =>
  rows<LessonRow>(
    tx,
    sql`SELECT l.*, le.full_name AS learner_name, le.user_id AS learner_user_id,
               iu.full_name AS instructor_name, i.user_id AS instructor_user_id,
               v.display_name AS vehicle_name
        FROM lessons l
        JOIN learners le ON le.id = l.learner_id AND le.tenant_id = l.tenant_id
        JOIN instructors i ON i.id = l.instructor_id AND i.tenant_id = l.tenant_id
        JOIN users iu ON iu.id = i.user_id
        JOIN vehicles v ON v.id = l.vehicle_id AND v.tenant_id = l.tenant_id
        WHERE l.starts_at < ${dayEndIso}::timestamptz AND l.ends_at > ${dayStartIso}::timestamptz
        ORDER BY l.starts_at ASC`,
  );

export const findDayLeaves = (tx: Tx, dayStartIso: string, dayEndIso: string) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT lv.id, lv.instructor_id, u.full_name AS instructor_name, lv.leave_type, lv.status, lv.starts_at, lv.ends_at
        FROM instructor_leaves lv
        JOIN instructors i ON i.id = lv.instructor_id AND i.tenant_id = lv.tenant_id
        JOIN users u ON u.id = i.user_id
        WHERE lv.status = 'approved'
          AND lv.starts_at < ${dayEndIso}::timestamptz AND lv.ends_at > ${dayStartIso}::timestamptz`,
  );

export const findDayClasses = (tx: Tx, dayStartIso: string, dayEndIso: string) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT cs.id, cs.class_type, cs.title, cs.instructor_id, u.full_name AS instructor_name,
               cs.starts_at, cs.ends_at, cs.capacity, cs.location, cs.status
        FROM class_sessions cs
        JOIN instructors i ON i.id = cs.instructor_id AND i.tenant_id = cs.tenant_id
        JOIN users u ON u.id = i.user_id
        WHERE cs.starts_at < ${dayEndIso}::timestamptz AND cs.ends_at > ${dayStartIso}::timestamptz
        ORDER BY cs.starts_at ASC`,
  );

// ── Lessons ──────────────────────────────────────────────────────────────────
export const listLessons = (
  tx: Tx,
  args: {
    learnerId?: string;
    learnerIds?: string[];
    instructorId?: string;
    vehicleId?: string;
    enrollmentId?: string;
    lessonType?: string;
    status?: string;
    from?: string;
    to?: string;
    limit: number;
    offset: number;
  },
) =>
  rows<LessonRow>(
    tx,
    sql`SELECT l.*, le.full_name AS learner_name, le.user_id AS learner_user_id,
               iu.full_name AS instructor_name, i.user_id AS instructor_user_id,
               v.display_name AS vehicle_name
        FROM lessons l
        JOIN learners le ON le.id = l.learner_id AND le.tenant_id = l.tenant_id
        JOIN instructors i ON i.id = l.instructor_id AND i.tenant_id = l.tenant_id
        JOIN users iu ON iu.id = i.user_id
        JOIN vehicles v ON v.id = l.vehicle_id AND v.tenant_id = l.tenant_id
        WHERE 1=1
          ${args.learnerId ? sql`AND l.learner_id = ${args.learnerId}` : sql``}
          ${
            args.learnerIds?.length
              ? sql`AND l.learner_id IN (${sql.join(
                  args.learnerIds.map((id) => sql`${id}::uuid`),
                  sql`, `,
                )})`
              : sql``
          }
          ${args.instructorId ? sql`AND l.instructor_id = ${args.instructorId}` : sql``}
          ${args.vehicleId ? sql`AND l.vehicle_id = ${args.vehicleId}` : sql``}
          ${args.enrollmentId ? sql`AND l.enrollment_id = ${args.enrollmentId}` : sql``}
          ${args.lessonType ? sql`AND l.lesson_type = ${args.lessonType}::lesson_type` : sql``}
          ${args.status ? sql`AND l.status = ${args.status}::lesson_status` : sql``}
          ${args.from ? sql`AND l.ends_at > ${args.from}::timestamptz` : sql``}
          ${args.to ? sql`AND l.starts_at < ${args.to}::timestamptz` : sql``}
        ORDER BY l.starts_at ASC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const findLessonById = (tx: Tx, id: string, lock = false) =>
  one<LessonRow>(
    tx,
    sql`SELECT l.*, le.full_name AS learner_name, le.user_id AS learner_user_id,
               iu.full_name AS instructor_name, i.user_id AS instructor_user_id,
               v.display_name AS vehicle_name
        FROM lessons l
        JOIN learners le ON le.id = l.learner_id AND le.tenant_id = l.tenant_id
        JOIN instructors i ON i.id = l.instructor_id AND i.tenant_id = l.tenant_id
        JOIN users iu ON iu.id = i.user_id
        JOIN vehicles v ON v.id = l.vehicle_id AND v.tenant_id = l.tenant_id
        WHERE l.id = ${id} ${lock ? sql`FOR UPDATE OF l` : sql``}`,
  );

export const insertLesson = (
  tx: Tx,
  v: {
    tenantId: string;
    lessonType: LessonType;
    learnerId: string;
    enrollmentId?: string | null;
    enquiryId?: string | null;
    rtoTestId?: string | null;
    instructorId: string;
    vehicleId: string;
    startsAt: string;
    endsAt: string;
    pickupRequired: boolean;
    pickupAddressId?: string | null;
    billingStatus: EnumValue<'lesson_billing_status'>;
    unitPricePaise?: number | null;
    bookingChannel: EnumValue<'booking_channel'>;
    bookedBy: string;
  },
) =>
  one<{ id: string }>(
    tx,
    sql`INSERT INTO lessons (
          tenant_id, lesson_type, learner_id, enrollment_id, enquiry_id, rto_test_id,
          instructor_id, vehicle_id, starts_at, ends_at, pickup_required, pickup_address_id,
          billing_status, unit_price_paise, booking_channel, booked_by, created_by, updated_by
        )
        VALUES (
          ${v.tenantId}, ${v.lessonType}::lesson_type, ${v.learnerId},
          ${v.enrollmentId ?? null}, ${v.enquiryId ?? null}, ${v.rtoTestId ?? null},
          ${v.instructorId}, ${v.vehicleId}, ${v.startsAt}::timestamptz, ${v.endsAt}::timestamptz,
          ${v.pickupRequired}, ${v.pickupAddressId ?? null},
          ${v.billingStatus}::lesson_billing_status, ${v.unitPricePaise ?? null},
          ${v.bookingChannel}::booking_channel, ${v.bookedBy}, ${v.bookedBy}, ${v.bookedBy}
        )
        RETURNING id`,
  );

export const insertLessonReservations = async (
  tx: Tx,
  v: {
    tenantId: string;
    lessonId: string;
    instructorId: string;
    vehicleId: string;
    learnerId: string;
    paddedStartIso: string;
    startsAtIso: string;
    endsAtIso: string;
  },
): Promise<void> => {
  await tx.execute(
    sql`INSERT INTO resource_reservations (tenant_id, instructor_id, during, source, lesson_id)
        VALUES (${v.tenantId}, ${v.instructorId}, tstzrange(${v.paddedStartIso}::timestamptz, ${v.endsAtIso}::timestamptz, '[)'), 'lesson'::reservation_source, ${v.lessonId})`,
  );
  await tx.execute(
    sql`INSERT INTO resource_reservations (tenant_id, vehicle_id, during, source, lesson_id)
        VALUES (${v.tenantId}, ${v.vehicleId}, tstzrange(${v.paddedStartIso}::timestamptz, ${v.endsAtIso}::timestamptz, '[)'), 'lesson'::reservation_source, ${v.lessonId})`,
  );
  await tx.execute(
    sql`INSERT INTO resource_reservations (tenant_id, learner_id, during, source, lesson_id)
        VALUES (${v.tenantId}, ${v.learnerId}, tstzrange(${v.startsAtIso}::timestamptz, ${v.endsAtIso}::timestamptz, '[)'), 'lesson'::reservation_source, ${v.lessonId})`,
  );
};

export const deactivateLessonReservations = (tx: Tx, lessonId: string) =>
  tx.execute(
    sql`UPDATE resource_reservations SET is_active = false WHERE lesson_id = ${lessonId} AND is_active`,
  );

export const insertLessonEvent = (
  tx: Tx,
  v: {
    tenantId: string;
    lessonId: string;
    eventType: EnumValue<'lesson_event_type'>;
    actorUserId?: string | null;
    fromValue?: Record<string, unknown> | null;
    toValue?: Record<string, unknown> | null;
    reason?: string | null;
  },
) =>
  tx.execute(
    sql`INSERT INTO lesson_events (tenant_id, lesson_id, event_type, actor_user_id, from_value, to_value, reason)
        VALUES (
          ${v.tenantId}, ${v.lessonId}, ${v.eventType}::lesson_event_type, ${v.actorUserId ?? null},
          ${v.fromValue ? JSON.stringify(v.fromValue) : null}::jsonb,
          ${v.toValue ? JSON.stringify(v.toValue) : null}::jsonb,
          ${v.reason ?? null}
        )`,
  );

export const listLessonEvents = (tx: Tx, lessonId: string) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT id, event_type, actor_user_id, from_value, to_value, reason, created_at
        FROM lesson_events
        WHERE lesson_id = ${lessonId}
        ORDER BY created_at ASC`,
  );

export const updateLessonMove = (
  tx: Tx,
  id: string,
  v: { startsAt: string; endsAt: string; instructorId: string; vehicleId: string; actorId: string },
) =>
  tx.execute(
    sql`UPDATE lessons SET
          starts_at = ${v.startsAt}::timestamptz,
          ends_at = ${v.endsAt}::timestamptz,
          instructor_id = ${v.instructorId},
          vehicle_id = ${v.vehicleId},
          updated_by = ${v.actorId}
        WHERE id = ${id}`,
  );

export const updateLessonPatch = (
  tx: Tx,
  id: string,
  v: { pickupRequired?: boolean; pickupAddressId?: string | null; actorId: string },
) =>
  tx.execute(
    sql`UPDATE lessons SET
          pickup_required = COALESCE(${v.pickupRequired ?? null}, pickup_required),
          pickup_address_id = CASE WHEN ${v.pickupAddressId !== undefined} THEN ${v.pickupAddressId ?? null} ELSE pickup_address_id END,
          updated_by = ${v.actorId}
        WHERE id = ${id}`,
  );

export const cancelLessonRow = (
  tx: Tx,
  id: string,
  v: {
    status: 'cancelled' | 'late_cancelled';
    actor: EnumValue<'cancellation_actor'>;
    reason: string;
    note?: string;
    actorId: string;
  },
) =>
  tx.execute(
    sql`UPDATE lessons SET
          status = ${v.status}::lesson_status,
          cancelled_at = now(),
          cancelled_by = ${v.actorId},
          cancellation_actor = ${v.actor}::cancellation_actor,
          cancellation_reason = ${v.reason}::cancellation_reason,
          cancellation_note = ${v.note ?? null},
          updated_by = ${v.actorId}
        WHERE id = ${id}`,
  );

export const startLessonRow = (
  tx: Tx,
  id: string,
  startOdometerKm: number | undefined,
  actorId: string,
) =>
  tx.execute(
    sql`UPDATE lessons SET
          status = 'in_progress'::lesson_status,
          started_at = now(),
          start_odometer_km = COALESCE(${startOdometerKm ?? null}, start_odometer_km),
          updated_by = ${actorId}
        WHERE id = ${id}`,
  );

export const completeLessonRow = (
  tx: Tx,
  id: string,
  endOdometerKm: number | undefined,
  actorId: string,
) =>
  tx.execute(
    sql`UPDATE lessons SET
          status = 'completed'::lesson_status,
          completed_at = now(),
          end_odometer_km = COALESCE(${endOdometerKm ?? null}, end_odometer_km),
          updated_by = ${actorId}
        WHERE id = ${id}`,
  );

export const bumpVehicleOdometer = (tx: Tx, vehicleId: string, odometerKm: number) =>
  tx.execute(
    sql`UPDATE vehicles SET odometer_km = GREATEST(odometer_km, ${odometerKm}) WHERE id = ${vehicleId}`,
  );

export const markNoShowRow = (tx: Tx, id: string, actorId: string) =>
  tx.execute(
    sql`UPDATE lessons SET status = 'no_show'::lesson_status, updated_by = ${actorId} WHERE id = ${id}`,
  );

export const waiveLessonRow = (tx: Tx, id: string, actorId: string) =>
  tx.execute(
    sql`UPDATE lessons SET consumption_waived = true, updated_by = ${actorId} WHERE id = ${id}`,
  );

export const findDefaultPickupAddress = (tx: Tx, learnerId: string) =>
  one<{ id: string }>(
    tx,
    sql`SELECT id FROM learner_addresses WHERE learner_id = ${learnerId} ORDER BY is_default_pickup DESC, created_at ASC LIMIT 1`,
  );

export const findLearnerSummary = (tx: Tx, learnerId: string) =>
  one<{ id: string; full_name: string; user_id: string | null; status: string }>(
    tx,
    sql`SELECT id, full_name, user_id, status FROM learners WHERE id = ${learnerId} AND deleted_at IS NULL`,
  );

/** Trials this learner has already had or has coming: only one that was cancelled in good time is given back. */
export const countUsedTrials = async (tx: Tx, learnerId: string): Promise<number> =>
  Number(
    (
      await one<{ n: string }>(
        tx,
        sql`SELECT count(*) AS n FROM lessons WHERE learner_id = ${learnerId} AND lesson_type = 'trial' AND status <> 'cancelled'`,
      )
    )?.n ?? 0,
  );

export const findInstructorSummary = (tx: Tx, instructorId: string) =>
  one<{ id: string; full_name: string; user_id: string }>(
    tx,
    sql`SELECT i.id, u.full_name, i.user_id
        FROM instructors i JOIN users u ON u.id = i.user_id
        WHERE i.id = ${instructorId} AND i.deleted_at IS NULL`,
  );

export const findVehicleSummary = (tx: Tx, vehicleId: string) =>
  one<{ id: string; display_name: string; vehicle_type: VehicleType; status: string }>(
    tx,
    sql`SELECT id, display_name, vehicle_type, status FROM vehicles WHERE id = ${vehicleId} AND deleted_at IS NULL`,
  );

// ── Class sessions ───────────────────────────────────────────────────────────
export const listClassSessions = (
  tx: Tx,
  args: {
    status?: string;
    instructorId?: string;
    from?: string;
    to?: string;
    limit: number;
    offset: number;
  },
) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT cs.id, cs.class_type, cs.title, cs.instructor_id, u.full_name AS instructor_name,
               cs.starts_at, cs.ends_at, cs.capacity, cs.location, cs.status,
               (SELECT count(*)::int FROM class_attendances ca WHERE ca.class_session_id = cs.id) AS attendee_count,
               cs.created_at
        FROM class_sessions cs
        JOIN instructors i ON i.id = cs.instructor_id AND i.tenant_id = cs.tenant_id
        JOIN users u ON u.id = i.user_id
        WHERE 1=1
          ${args.status ? sql`AND cs.status = ${args.status}::class_session_status` : sql``}
          ${args.instructorId ? sql`AND cs.instructor_id = ${args.instructorId}` : sql``}
          ${args.from ? sql`AND cs.ends_at > ${args.from}::timestamptz` : sql``}
          ${args.to ? sql`AND cs.starts_at < ${args.to}::timestamptz` : sql``}
        ORDER BY cs.starts_at DESC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const findClassSessionById = (tx: Tx, id: string) =>
  one<Record<string, unknown>>(
    tx,
    sql`SELECT cs.id, cs.class_type, cs.title, cs.instructor_id, u.full_name AS instructor_name,
               cs.starts_at, cs.ends_at, cs.capacity, cs.location, cs.status, cs.created_at
        FROM class_sessions cs
        JOIN instructors i ON i.id = cs.instructor_id AND i.tenant_id = cs.tenant_id
        JOIN users u ON u.id = i.user_id
        WHERE cs.id = ${id}`,
  );

export const listClassAttendances = (tx: Tx, classSessionId: string) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT ca.learner_id, le.full_name AS learner_name, ca.enrollment_id, ca.status, ca.marked_by, ca.marked_at
        FROM class_attendances ca
        JOIN learners le ON le.id = ca.learner_id AND le.tenant_id = ca.tenant_id
        WHERE ca.class_session_id = ${classSessionId}
        ORDER BY le.full_name ASC`,
  );

export const insertClassSession = (
  tx: Tx,
  v: {
    tenantId: string;
    classType: string;
    title: string;
    instructorId: string;
    startsAt: string;
    endsAt: string;
    capacity: number;
    location?: string;
    actorId: string;
  },
) =>
  one<{ id: string }>(
    tx,
    sql`INSERT INTO class_sessions (tenant_id, class_type, title, instructor_id, starts_at, ends_at, capacity, location, created_by, updated_by)
        VALUES (${v.tenantId}, ${v.classType}::class_type, ${v.title}, ${v.instructorId},
                ${v.startsAt}::timestamptz, ${v.endsAt}::timestamptz, ${v.capacity},
                ${v.location ?? null}, ${v.actorId}, ${v.actorId})
        RETURNING id`,
  );

export const insertClassReservation = (
  tx: Tx,
  v: {
    tenantId: string;
    classSessionId: string;
    instructorId: string;
    startsAt: string;
    endsAt: string;
  },
) =>
  tx.execute(
    sql`INSERT INTO resource_reservations (tenant_id, instructor_id, during, source, class_session_id)
        VALUES (${v.tenantId}, ${v.instructorId}, tstzrange(${v.startsAt}::timestamptz, ${v.endsAt}::timestamptz, '[)'), 'class_session'::reservation_source, ${v.classSessionId})`,
  );

export const deactivateClassReservations = (tx: Tx, classSessionId: string) =>
  tx.execute(
    sql`UPDATE resource_reservations SET is_active = false WHERE class_session_id = ${classSessionId} AND is_active`,
  );

export const updateClassSession = (
  tx: Tx,
  id: string,
  v: {
    title?: string;
    status?: string;
    location?: string | null;
    capacity?: number;
    actorId: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`UPDATE class_sessions SET
          title = COALESCE(${v.title ?? null}, title),
          status = COALESCE(${v.status ?? null}::class_session_status, status),
          location = CASE WHEN ${v.location !== undefined} THEN ${v.location ?? null} ELSE location END,
          capacity = COALESCE(${v.capacity ?? null}, capacity),
          updated_by = ${v.actorId}
        WHERE id = ${id}
        RETURNING id, class_type, title, instructor_id, starts_at, ends_at, capacity, location, status`,
  );

export const upsertAttendance = (
  tx: Tx,
  v: {
    tenantId: string;
    classSessionId: string;
    learnerId: string;
    enrollmentId: string;
    status: string;
    markedBy: string;
  },
) =>
  tx.execute(
    sql`INSERT INTO class_attendances (tenant_id, class_session_id, learner_id, enrollment_id, status, marked_by, marked_at)
        VALUES (${v.tenantId}, ${v.classSessionId}, ${v.learnerId}, ${v.enrollmentId}, ${v.status}::attendance_status, ${v.markedBy}, now())
        ON CONFLICT (class_session_id, learner_id) DO UPDATE
          SET status = EXCLUDED.status, marked_by = EXCLUDED.marked_by, marked_at = now()`,
  );

// ── Disruptions ──────────────────────────────────────────────────────────────
export const listDisruptions = (
  tx: Tx,
  args: { status?: string; disruptionType?: string; limit: number; offset: number },
) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT d.id, d.disruption_type, d.status, d.instructor_leave_id, d.vehicle_incident_id,
               lower(d.window_range) AS window_start, upper(d.window_range) AS window_end,
               d.summary, d.resolved_at, d.created_at,
               (SELECT count(*)::int FROM disruption_impacts di WHERE di.disruption_id = d.id) AS total_impacts,
               (SELECT count(*)::int FROM disruption_impacts di WHERE di.disruption_id = d.id AND di.resolution = 'pending') AS pending_impacts
        FROM disruptions d
        WHERE 1=1
          ${args.status ? sql`AND d.status = ${args.status}::disruption_status` : sql``}
          ${args.disruptionType ? sql`AND d.disruption_type = ${args.disruptionType}::disruption_type` : sql``}
        ORDER BY d.created_at DESC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const findDisruptionById = (tx: Tx, id: string) =>
  one<{
    id: string;
    disruption_type: string;
    status: string;
    instructor_leave_id: string | null;
    vehicle_incident_id: string | null;
    window_start: string | Date;
    window_end: string | Date | null;
    summary: string | null;
    resolved_at: string | Date | null;
    created_at: string | Date;
  }>(
    tx,
    sql`SELECT id, disruption_type, status, instructor_leave_id, vehicle_incident_id,
               lower(window_range) AS window_start, upper(window_range) AS window_end,
               summary, resolved_at, created_at
        FROM disruptions WHERE id = ${id} FOR UPDATE`,
  );

export const listDisruptionImpacts = (tx: Tx, disruptionId: string) =>
  rows<{
    lesson_id: string;
    resolution: EnumValue<'impact_resolution'>;
    suggestion: Record<string, unknown> | null;
    learner_notified_at: string | Date | null;
    resolved_at: string | Date | null;
    starts_at: string | Date;
    ends_at: string | Date;
    lesson_status: LessonStatus;
    instructor_id: string;
    vehicle_id: string;
    learner_id: string;
    learner_name: string;
  }>(
    tx,
    sql`SELECT di.lesson_id, di.resolution, di.suggestion, di.learner_notified_at, di.resolved_at,
               l.starts_at, l.ends_at, l.status AS lesson_status, l.instructor_id, l.vehicle_id,
               l.learner_id, le.full_name AS learner_name
        FROM disruption_impacts di
        JOIN lessons l ON l.id = di.lesson_id AND l.tenant_id = di.tenant_id
        JOIN learners le ON le.id = l.learner_id AND le.tenant_id = l.tenant_id
        WHERE di.disruption_id = ${disruptionId}
        ORDER BY l.starts_at ASC`,
  );

export const updateDisruptionImpact = (
  tx: Tx,
  disruptionId: string,
  lessonId: string,
  resolution: string,
  actorId: string,
) =>
  tx.execute(
    sql`UPDATE disruption_impacts
        SET resolution = ${resolution}::impact_resolution,
            resolved_by = ${actorId},
            resolved_at = now(),
            learner_notified_at = COALESCE(learner_notified_at, now())
        WHERE disruption_id = ${disruptionId} AND lesson_id = ${lessonId}`,
  );

export const markDisruptionStatus = (
  tx: Tx,
  id: string,
  status: 'resolving' | 'resolved',
  actorId: string,
) =>
  tx.execute(
    sql`UPDATE disruptions
        SET status = ${status}::disruption_status,
            resolved_at = CASE WHEN ${status === 'resolved'} THEN now() ELSE resolved_at END,
            updated_by = ${actorId}
        WHERE id = ${id}`,
  );

export const findLeaveForDisruption = (tx: Tx, leaveId: string) =>
  one<{ id: string; instructor_id: string; starts_at: string | Date; ends_at: string | Date }>(
    tx,
    sql`SELECT id, instructor_id, starts_at, ends_at FROM instructor_leaves WHERE id = ${leaveId}`,
  );

export const findIncidentForDisruption = (tx: Tx, incidentId: string) =>
  one<{
    id: string;
    vehicle_id: string;
    reported_at: string | Date;
    expected_back_at: string | Date | null;
  }>(
    tx,
    sql`SELECT id, vehicle_id, reported_at, expected_back_at FROM vehicle_incidents WHERE id = ${incidentId}`,
  );

export const insertDeferredLeaveReservation = (
  tx: Tx,
  v: { tenantId: string; instructorId: string; leaveId: string; startsAt: string; endsAt: string },
) =>
  tx.execute(
    sql`INSERT INTO resource_reservations (tenant_id, instructor_id, during, source, instructor_leave_id)
        VALUES (${v.tenantId}, ${v.instructorId}, tstzrange(${v.startsAt}::timestamptz, ${v.endsAt}::timestamptz, '[)'),
                'instructor_leave'::reservation_source, ${v.leaveId})`,
  );

export const insertDeferredIncidentReservation = (
  tx: Tx,
  v: {
    tenantId: string;
    vehicleId: string;
    incidentId: string;
    fromIso: string;
    untilIso?: string | null;
  },
) =>
  // A breakdown is usually reported during a lesson, which still holds the car. The block starts when the last
  // lesson that was taken (or is under way) on this car ends, otherwise the database refuses it as a double booking.
  tx.execute(
    sql`INSERT INTO resource_reservations (tenant_id, vehicle_id, during, source, vehicle_incident_id)
        VALUES (${v.tenantId}, ${v.vehicleId},
                tstzrange(
                  greatest(
                    ${v.fromIso}::timestamptz,
                    coalesce((
                      SELECT max(upper(r.during)) FROM resource_reservations r
                      JOIN lessons l ON l.id = r.lesson_id
                      WHERE r.vehicle_id = ${v.vehicleId} AND r.is_active
                        AND l.status::text IN ('in_progress', 'completed')
                        AND upper(r.during) > ${v.fromIso}::timestamptz
                    ), ${v.fromIso}::timestamptz)
                  ),
                  ${v.untilIso ?? null}::timestamptz, '[)'),
                'vehicle_incident'::reservation_source, ${v.incidentId})`,
  );
