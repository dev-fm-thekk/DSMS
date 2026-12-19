import type { EnumValue, VehicleType } from '@dsms/shared';
import type { Tx } from '@/db/client';
import { one, rows, sql } from '@/db/sql';

export interface InstructorRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  employee_code: string;
  gender: EnumValue<'gender'>;
  driving_licence_number: string;
  driving_licence_expires_on: string;
  instructor_certificate_no: string | null;
  employment_type: EnumValue<'employment_type'>;
  status: EnumValue<'instructor_status'>;
  joined_on: string;
  left_on: string | null;
  bio: string | null;
  vehicle_types: VehicleType[];
  created_at: string | Date;
  updated_at: string | Date;
}

export interface LeaveRow extends Record<string, unknown> {
  id: string;
  instructor_id: string;
  instructor_name?: string;
  leave_type: EnumValue<'leave_type'>;
  status: EnumValue<'leave_status'>;
  starts_at: string | Date;
  ends_at: string | Date;
  reason: string | null;
  requested_by: string;
  decided_by: string | null;
  decided_at: string | Date | null;
  created_at: string | Date;
  updated_at: string | Date;
}

export const listInstructors = (
  tx: Tx,
  args: {
    status?: string;
    vehicleType?: string;
    gender?: string;
    ownInstructorId?: string;
    limit: number;
    offset: number;
  },
) =>
  rows<InstructorRow>(
    tx,
    sql`SELECT i.id, i.user_id, u.full_name, u.phone, u.email::text AS email, i.employee_code, i.gender,
               i.driving_licence_number, i.driving_licence_expires_on::text AS driving_licence_expires_on,
               i.instructor_certificate_no, i.employment_type, i.status,
               i.joined_on::text AS joined_on, i.left_on::text AS left_on, i.bio,
               COALESCE(
                 (SELECT array_agg(q.vehicle_type::text ORDER BY q.vehicle_type)
                  FROM instructor_vehicle_qualifications q
                  WHERE q.instructor_id = i.id AND q.tenant_id = i.tenant_id),
                 '{}'::text[]
               ) AS vehicle_types,
               i.created_at, i.updated_at
        FROM instructors i
        JOIN users u ON u.id = i.user_id
        WHERE i.deleted_at IS NULL
          ${args.ownInstructorId ? sql`AND i.id = ${args.ownInstructorId}` : sql``}
          ${args.status ? sql`AND i.status = ${args.status}::instructor_status` : sql``}
          ${args.gender ? sql`AND i.gender = ${args.gender}::gender` : sql``}
          ${
            args.vehicleType
              ? sql`AND EXISTS (SELECT 1 FROM instructor_vehicle_qualifications q
                                WHERE q.instructor_id = i.id AND q.vehicle_type = ${args.vehicleType}::vehicle_type)`
              : sql``
          }
        ORDER BY i.employee_code ASC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const findInstructorById = (tx: Tx, id: string) =>
  one<InstructorRow>(
    tx,
    sql`SELECT i.id, i.user_id, u.full_name, u.phone, u.email::text AS email, i.employee_code, i.gender,
               i.driving_licence_number, i.driving_licence_expires_on::text AS driving_licence_expires_on,
               i.instructor_certificate_no, i.employment_type, i.status,
               i.joined_on::text AS joined_on, i.left_on::text AS left_on, i.bio,
               COALESCE(
                 (SELECT array_agg(q.vehicle_type::text ORDER BY q.vehicle_type)
                  FROM instructor_vehicle_qualifications q
                  WHERE q.instructor_id = i.id AND q.tenant_id = i.tenant_id),
                 '{}'::text[]
               ) AS vehicle_types,
               i.created_at, i.updated_at
        FROM instructors i
        JOIN users u ON u.id = i.user_id
        WHERE i.id = ${id} AND i.deleted_at IS NULL`,
  );

export const findMemberUser = (tx: Tx, userId: string) =>
  one<{ id: string; full_name: string }>(
    tx,
    sql`SELECT u.id, u.full_name
        FROM users u
        JOIN tenant_memberships m ON m.user_id = u.id
        WHERE u.id = ${userId} AND m.status <> 'removed' AND u.deleted_at IS NULL`,
  );

export const insertInstructor = (
  tx: Tx,
  v: {
    tenantId: string;
    userId: string;
    employeeCode: string;
    gender: string;
    drivingLicenceNumber: string;
    drivingLicenceExpiresOn: string;
    instructorCertificateNo?: string;
    employmentType: string;
    joinedOn: string;
    bio?: string;
    actorId: string;
  },
) =>
  one<{ id: string }>(
    tx,
    sql`INSERT INTO instructors (
          tenant_id, user_id, employee_code, gender, driving_licence_number, driving_licence_expires_on,
          instructor_certificate_no, employment_type, joined_on, bio, created_by, updated_by
        )
        VALUES (
          ${v.tenantId}, ${v.userId}, ${v.employeeCode}, ${v.gender}::gender, ${v.drivingLicenceNumber},
          ${v.drivingLicenceExpiresOn}::date, ${v.instructorCertificateNo ?? null},
          ${v.employmentType}::employment_type, ${v.joinedOn}::date, ${v.bio ?? null},
          ${v.actorId}, ${v.actorId}
        )
        RETURNING id`,
  );

export const replaceQualifications = async (
  tx: Tx,
  tenantId: string,
  instructorId: string,
  vehicleTypes: readonly VehicleType[],
): Promise<void> => {
  await tx.execute(
    sql`DELETE FROM instructor_vehicle_qualifications WHERE instructor_id = ${instructorId}`,
  );
  for (const vt of [...new Set(vehicleTypes)]) {
    await tx.execute(
      sql`INSERT INTO instructor_vehicle_qualifications (tenant_id, instructor_id, vehicle_type)
          VALUES (${tenantId}, ${instructorId}, ${vt}::vehicle_type)`,
    );
  }
};

export const ensureInstructorRole = async (
  tx: Tx,
  tenantId: string,
  userId: string,
  actorId: string,
): Promise<void> => {
  await tx.execute(
    sql`INSERT INTO membership_roles (tenant_id, user_id, role, granted_by)
        VALUES (${tenantId}, ${userId}, 'instructor'::user_role, ${actorId})
        ON CONFLICT (tenant_id, user_id, role) DO NOTHING`,
  );
};

export const updateInstructor = async (
  tx: Tx,
  id: string,
  v: {
    gender?: string;
    drivingLicenceNumber?: string;
    drivingLicenceExpiresOn?: string;
    instructorCertificateNo?: string | null;
    employmentType?: string;
    status?: string;
    leftOn?: string | null;
    bio?: string | null;
    actorId: string;
  },
): Promise<boolean> => {
  const res = await one<{ id: string }>(
    tx,
    sql`UPDATE instructors SET
          gender = COALESCE(${v.gender ?? null}::gender, gender),
          driving_licence_number = COALESCE(${v.drivingLicenceNumber ?? null}, driving_licence_number),
          driving_licence_expires_on = COALESCE(${v.drivingLicenceExpiresOn ?? null}::date, driving_licence_expires_on),
          instructor_certificate_no = CASE WHEN ${v.instructorCertificateNo !== undefined} THEN ${v.instructorCertificateNo ?? null} ELSE instructor_certificate_no END,
          employment_type = COALESCE(${v.employmentType ?? null}::employment_type, employment_type),
          status = COALESCE(${v.status ?? null}::instructor_status, status),
          left_on = CASE WHEN ${v.leftOn !== undefined} THEN ${v.leftOn ?? null}::date ELSE left_on END,
          bio = CASE WHEN ${v.bio !== undefined} THEN ${v.bio ?? null} ELSE bio END,
          updated_by = ${v.actorId}
        WHERE id = ${id} AND deleted_at IS NULL
        RETURNING id`,
  );
  return Boolean(res);
};

export const listPayRates = (tx: Tx, instructorId: string) =>
  rows<{
    id: string;
    hourly_rate_paise: number;
    effective_from: string;
    effective_to: string | null;
  }>(
    tx,
    sql`SELECT id, hourly_rate_paise, effective_from::text AS effective_from, effective_to::text AS effective_to
        FROM instructor_pay_rates
        WHERE instructor_id = ${instructorId}
        ORDER BY effective_from DESC`,
  );

export const insertPayRate = (
  tx: Tx,
  v: {
    tenantId: string;
    instructorId: string;
    hourlyRatePaise: number;
    effectiveFrom: string;
    effectiveTo?: string | null;
    actorId: string;
  },
) =>
  one<{
    id: string;
    hourly_rate_paise: number;
    effective_from: string;
    effective_to: string | null;
  }>(
    tx,
    sql`INSERT INTO instructor_pay_rates (tenant_id, instructor_id, hourly_rate_paise, effective_from, effective_to, created_by, updated_by)
        VALUES (${v.tenantId}, ${v.instructorId}, ${v.hourlyRatePaise}, ${v.effectiveFrom}::date, ${v.effectiveTo ?? null}::date, ${v.actorId}, ${v.actorId})
        RETURNING id, hourly_rate_paise, effective_from::text AS effective_from, effective_to::text AS effective_to`,
  );

export const listShiftTemplates = (tx: Tx) =>
  rows<{
    id: string;
    code: string;
    name: string;
    start_time: string;
    end_time: string;
    is_active: boolean;
  }>(
    tx,
    sql`SELECT id, code, name, to_char(start_time, 'HH24:MI') AS start_time, to_char(end_time, 'HH24:MI') AS end_time, is_active
        FROM shift_templates
        ORDER BY start_time ASC, code ASC`,
  );

export const listRoster = (tx: Tx, instructorId: string) =>
  rows<{
    id: string;
    shift_template_id: string;
    shift_code: string;
    shift_name: string;
    start_time: string;
    end_time: string;
    weekday: number;
    effective_from: string;
    effective_to: string | null;
  }>(
    tx,
    sql`SELECT a.id, a.shift_template_id, st.code AS shift_code, st.name AS shift_name,
               to_char(st.start_time, 'HH24:MI') AS start_time, to_char(st.end_time, 'HH24:MI') AS end_time,
               a.weekday, a.effective_from::text AS effective_from, a.effective_to::text AS effective_to
        FROM instructor_shift_assignments a
        JOIN shift_templates st ON st.id = a.shift_template_id AND st.tenant_id = a.tenant_id
        WHERE a.instructor_id = ${instructorId}
        ORDER BY a.weekday ASC, st.start_time ASC, a.effective_from DESC`,
  );

export const replaceRoster = async (
  tx: Tx,
  tenantId: string,
  instructorId: string,
  assignments: {
    shiftTemplateId: string;
    weekday: number;
    effectiveFrom: string;
    effectiveTo?: string | null;
  }[],
  actorId: string,
): Promise<void> => {
  await tx.execute(
    sql`DELETE FROM instructor_shift_assignments WHERE instructor_id = ${instructorId}`,
  );
  for (const a of assignments) {
    await tx.execute(
      sql`INSERT INTO instructor_shift_assignments (tenant_id, instructor_id, shift_template_id, weekday, effective_from, effective_to, created_by, updated_by)
          VALUES (${tenantId}, ${instructorId}, ${a.shiftTemplateId}, ${a.weekday}, ${a.effectiveFrom}::date, ${a.effectiveTo ?? null}::date, ${actorId}, ${actorId})`,
    );
  }
};

export const listLeaves = (
  tx: Tx,
  args: {
    instructorId?: string;
    status?: string;
    from?: string;
    to?: string;
    limit: number;
    offset: number;
  },
) =>
  rows<LeaveRow>(
    tx,
    sql`SELECT l.id, l.instructor_id, u.full_name AS instructor_name, l.leave_type, l.status,
               l.starts_at, l.ends_at, l.reason, l.requested_by, l.decided_by, l.decided_at,
               l.created_at, l.updated_at
        FROM instructor_leaves l
        JOIN instructors i ON i.id = l.instructor_id AND i.tenant_id = l.tenant_id
        JOIN users u ON u.id = i.user_id
        WHERE 1=1
          ${args.instructorId ? sql`AND l.instructor_id = ${args.instructorId}` : sql``}
          ${args.status ? sql`AND l.status = ${args.status}::leave_status` : sql``}
          ${args.from ? sql`AND l.ends_at > ${args.from}::timestamptz` : sql``}
          ${args.to ? sql`AND l.starts_at < ${args.to}::timestamptz` : sql``}
        ORDER BY l.starts_at DESC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const findLeaveById = (tx: Tx, id: string) =>
  one<LeaveRow>(
    tx,
    sql`SELECT l.id, l.instructor_id, u.full_name AS instructor_name, l.leave_type, l.status,
               l.starts_at, l.ends_at, l.reason, l.requested_by, l.decided_by, l.decided_at,
               l.created_at, l.updated_at
        FROM instructor_leaves l
        JOIN instructors i ON i.id = l.instructor_id AND i.tenant_id = l.tenant_id
        JOIN users u ON u.id = i.user_id
        WHERE l.id = ${id} FOR UPDATE OF l`,
  );

export const insertLeave = (
  tx: Tx,
  v: {
    tenantId: string;
    instructorId: string;
    leaveType: string;
    startsAt: string;
    endsAt: string;
    reason?: string;
    requestedBy: string;
  },
) =>
  one<LeaveRow>(
    tx,
    sql`INSERT INTO instructor_leaves (tenant_id, instructor_id, leave_type, starts_at, ends_at, reason, requested_by, created_by, updated_by)
        VALUES (${v.tenantId}, ${v.instructorId}, ${v.leaveType}::leave_type, ${v.startsAt}::timestamptz, ${v.endsAt}::timestamptz,
                ${v.reason ?? null}, ${v.requestedBy}, ${v.requestedBy}, ${v.requestedBy})
        RETURNING id, instructor_id, leave_type, status, starts_at, ends_at, reason, requested_by, decided_by, decided_at, created_at, updated_at`,
  );

export const decideLeaveRow = (
  tx: Tx,
  id: string,
  status: 'approved' | 'rejected',
  decidedBy: string,
  reason?: string,
) =>
  one<LeaveRow>(
    tx,
    sql`UPDATE instructor_leaves
        SET status = ${status}::leave_status,
            decided_by = ${decidedBy},
            decided_at = now(),
            reason = COALESCE(${reason ?? null}, reason),
            updated_by = ${decidedBy}
        WHERE id = ${id}
        RETURNING id, instructor_id, leave_type, status, starts_at, ends_at, reason, requested_by, decided_by, decided_at, created_at, updated_at`,
  );

export const cancelLeaveRow = (tx: Tx, id: string, actorId: string) =>
  one<LeaveRow>(
    tx,
    sql`UPDATE instructor_leaves
        SET status = 'cancelled'::leave_status,
            decided_by = NULL,
            decided_at = NULL,
            updated_by = ${actorId}
        WHERE id = ${id}
        RETURNING id, instructor_id, leave_type, status, starts_at, ends_at, reason, requested_by, decided_by, decided_at, created_at, updated_at`,
  );

export const findOverlappingLessonsForInstructor = (
  tx: Tx,
  instructorId: string,
  startsAt: string,
  endsAt: string,
) =>
  rows<{
    id: string;
    learner_id: string;
    vehicle_id: string;
    vehicle_type: VehicleType;
    starts_at: string | Date;
    ends_at: string | Date;
  }>(
    tx,
    sql`SELECT l.id, l.learner_id, l.vehicle_id, v.vehicle_type, l.starts_at, l.ends_at
        FROM lessons l
        JOIN vehicles v ON v.id = l.vehicle_id AND v.tenant_id = l.tenant_id
        WHERE l.instructor_id = ${instructorId}
          AND l.status IN ('scheduled', 'in_progress')
          AND l.during && tstzrange(${startsAt}::timestamptz, ${endsAt}::timestamptz, '[)')
        ORDER BY l.starts_at ASC`,
  );

export const findReplacementInstructor = (
  tx: Tx,
  args: { excludeInstructorId: string; vehicleType: VehicleType; startsAt: string; endsAt: string },
) =>
  one<{ id: string; full_name: string }>(
    tx,
    sql`SELECT i.id, u.full_name
        FROM instructors i
        JOIN users u ON u.id = i.user_id
        JOIN instructor_vehicle_qualifications q ON q.instructor_id = i.id AND q.tenant_id = i.tenant_id
        WHERE i.deleted_at IS NULL
          AND i.status = 'active'
          AND i.id <> ${args.excludeInstructorId}
          AND q.vehicle_type = ${args.vehicleType}::vehicle_type
          AND NOT EXISTS (
            SELECT 1 FROM resource_reservations rr
            WHERE rr.instructor_id = i.id
              AND rr.is_active
              AND rr.during && tstzrange(${args.startsAt}::timestamptz, ${args.endsAt}::timestamptz, '[)')
          )
        ORDER BY i.employee_code ASC
        LIMIT 1`,
  );

export const insertLeaveReservation = (
  tx: Tx,
  v: { tenantId: string; instructorId: string; leaveId: string; startsAt: string; endsAt: string },
) =>
  tx.execute(
    sql`INSERT INTO resource_reservations (tenant_id, instructor_id, during, source, instructor_leave_id)
        VALUES (${v.tenantId}, ${v.instructorId}, tstzrange(${v.startsAt}::timestamptz, ${v.endsAt}::timestamptz, '[)'),
                'instructor_leave'::reservation_source, ${v.leaveId})`,
  );

export const deactivateLeaveReservations = (tx: Tx, leaveId: string) =>
  tx.execute(
    sql`UPDATE resource_reservations SET is_active = false WHERE instructor_leave_id = ${leaveId} AND is_active`,
  );

export const insertLeaveDisruption = (
  tx: Tx,
  v: {
    tenantId: string;
    leaveId: string;
    startsAt: string;
    endsAt: string;
    summary: string;
    actorId: string;
  },
) =>
  one<{ id: string }>(
    tx,
    sql`INSERT INTO disruptions (tenant_id, disruption_type, status, instructor_leave_id, window_range, summary, created_by, updated_by)
        VALUES (
          ${v.tenantId}, 'instructor_absence'::disruption_type, 'open'::disruption_status,
          ${v.leaveId}, tstzrange(${v.startsAt}::timestamptz, ${v.endsAt}::timestamptz, '[)'),
          ${v.summary}, ${v.actorId}, ${v.actorId}
        )
        RETURNING id`,
  );

export const insertDisruptionImpact = (
  tx: Tx,
  v: {
    tenantId: string;
    disruptionId: string;
    lessonId: string;
    suggestion: Record<string, unknown> | null;
  },
) =>
  tx.execute(
    sql`INSERT INTO disruption_impacts (tenant_id, disruption_id, lesson_id, suggestion)
        VALUES (${v.tenantId}, ${v.disruptionId}, ${v.lessonId}, ${v.suggestion ? JSON.stringify(v.suggestion) : null}::jsonb)
        ON CONFLICT (disruption_id, lesson_id) DO NOTHING`,
  );
