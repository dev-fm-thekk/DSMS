import type { PermissionScope, VehicleType } from '@dsms/shared';
import { withTenant } from '@/db/client';
import { AppError } from '@/core/errors/app-error';
import { logAudit } from '@/core/audit';
import { emitOutboxEvent } from '@/core/events';
import { assertPlanLimit } from '@/core/tenancy/limits';
import { resolveOwnInstructorId } from '@/core/tenancy/settings';
import { buildPage, decodeOffsetCursor } from '@/core/http/pagination';
import { inviteMember } from '@/modules/auth';
import { createNotification } from '@/modules/notifications';
import * as repo from './instructors.repository';

const toInstructorDto = (r: repo.InstructorRow) => ({
  id: r.id,
  userId: r.user_id,
  fullName: r.full_name,
  phone: r.phone,
  email: r.email,
  employeeCode: r.employee_code,
  gender: r.gender,
  drivingLicenceNumber: r.driving_licence_number,
  drivingLicenceExpiresOn: r.driving_licence_expires_on,
  instructorCertificateNo: r.instructor_certificate_no,
  employmentType: r.employment_type,
  status: r.status,
  joinedOn: r.joined_on,
  leftOn: r.left_on,
  bio: r.bio,
  vehicleTypes: r.vehicle_types ?? [],
  createdAt: new Date(r.created_at).toISOString(),
  updatedAt: new Date(r.updated_at).toISOString(),
});

const toLeaveDto = (r: repo.LeaveRow) => ({
  id: r.id,
  instructorId: r.instructor_id,
  instructorName: r.instructor_name,
  leaveType: r.leave_type,
  status: r.status,
  startsAt: new Date(r.starts_at).toISOString(),
  endsAt: new Date(r.ends_at).toISOString(),
  reason: r.reason,
  requestedBy: r.requested_by,
  decidedBy: r.decided_by,
  decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : null,
  createdAt: new Date(r.created_at).toISOString(),
});

export async function listInstructors(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  query: { cursor?: string; limit: number; status?: string; vehicleType?: string; gender?: string },
) {
  const offset = decodeOffsetCursor(query.cursor);
  const rows = await withTenant(
    tenantId,
    async (tx) => {
      let ownInstructorId: string | undefined;
      if (scope === 'own') {
        ownInstructorId = (await resolveOwnInstructorId(tx, userId)) ?? undefined;
        if (!ownInstructorId) return [];
      }
      return repo.listInstructors(tx, {
        status: query.status,
        vehicleType: query.vehicleType,
        gender: query.gender,
        ownInstructorId,
        limit: query.limit,
        offset,
      });
    },
    { userId },
  );
  const page = buildPage(rows, query.limit, offset);
  return { data: page.data.map(toInstructorDto), nextCursor: page.nextCursor };
}

export async function getInstructor(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  id: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const row = await repo.findInstructorById(tx, id);
      if (!row) throw new AppError('NOT_FOUND');
      if (scope === 'own' && row.user_id !== userId) throw new AppError('NOT_FOUND');
      const payRates = await repo.listPayRates(tx, id);
      return {
        ...toInstructorDto(row),
        payRates: payRates.map((p) => ({
          id: p.id,
          hourlyRatePaise: Number(p.hourly_rate_paise),
          effectiveFrom: p.effective_from,
          effectiveTo: p.effective_to,
        })),
      };
    },
    { userId },
  );
}

export async function createInstructor(
  tenantId: string,
  actorId: string,
  school: { name: string; slug: string },
  input: {
    userId?: string;
    person?: { fullName: string; phone: string; email?: string };
    employeeCode: string;
    gender: string;
    drivingLicenceNumber: string;
    drivingLicenceExpiresOn: string;
    instructorCertificateNo?: string;
    employmentType: string;
    joinedOn: string;
    bio?: string;
    vehicleTypes: VehicleType[];
    hourlyRatePaise?: number;
  },
) {
  let userId = input.userId;
  if (!userId && input.person) {
    // check the plan first, so a school over its limit does not leave a stray login behind
    await withTenant(tenantId, (tx) => assertPlanLimit(tx, 'max_instructors'), { userId: actorId });
    userId = (
      await inviteMember({
        tenantId,
        schoolName: school.name,
        schoolSlug: school.slug,
        fullName: input.person.fullName,
        phone: input.person.phone,
        email: input.person.email,
        role: 'instructor',
        invitedBy: actorId,
      })
    ).userId;
  }
  if (!userId) throw new AppError('VALIDATION_ERROR', { message: 'Send either userId or person.' });
  const { userId: _ignored, person: _person, ...rest } = input;
  const data = { ...rest, userId };
  return withTenant(
    tenantId,
    async (tx) => {
      await assertPlanLimit(tx, 'max_instructors');
      const user = await repo.findMemberUser(tx, data.userId);
      if (!user) {
        throw new AppError('VALIDATION_ERROR', {
          message: 'userId must be an active member of this school.',
        });
      }
      const created = await repo.insertInstructor(tx, { tenantId, actorId, ...data });
      const id = created!.id;
      await repo.replaceQualifications(tx, tenantId, id, data.vehicleTypes);
      await repo.ensureInstructorRole(tx, tenantId, data.userId, actorId);
      if (data.hourlyRatePaise) {
        await repo.insertPayRate(tx, {
          tenantId,
          instructorId: id,
          hourlyRatePaise: data.hourlyRatePaise,
          effectiveFrom: data.joinedOn,
          actorId,
        });
      }
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'create',
        entityType: 'instructor',
        entityId: id,
        changes: { employeeCode: data.employeeCode, vehicleTypes: data.vehicleTypes },
      });
      const row = await repo.findInstructorById(tx, id);
      return toInstructorDto(row!);
    },
    { userId: actorId },
  );
}

export async function updateInstructor(
  tenantId: string,
  actorId: string,
  id: string,
  input: {
    gender?: string;
    drivingLicenceNumber?: string;
    drivingLicenceExpiresOn?: string;
    instructorCertificateNo?: string | null;
    employmentType?: string;
    status?: string;
    leftOn?: string | null;
    bio?: string | null;
    vehicleTypes?: VehicleType[];
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const updated = await repo.updateInstructor(tx, id, { ...input, actorId });
      if (!updated) throw new AppError('NOT_FOUND');
      if (input.vehicleTypes) {
        await repo.replaceQualifications(tx, tenantId, id, input.vehicleTypes);
      }
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'update',
        entityType: 'instructor',
        entityId: id,
        changes: input,
      });
      const row = await repo.findInstructorById(tx, id);
      return toInstructorDto(row!);
    },
    { userId: actorId },
  );
}

export async function getPayRates(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  id: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const inst = await repo.findInstructorById(tx, id);
      if (!inst) throw new AppError('NOT_FOUND');
      if (scope === 'own' && inst.user_id !== userId) throw new AppError('NOT_FOUND');
      const rates = await repo.listPayRates(tx, id);
      return {
        data: rates.map((p) => ({
          id: p.id,
          hourlyRatePaise: Number(p.hourly_rate_paise),
          effectiveFrom: p.effective_from,
          effectiveTo: p.effective_to,
        })),
      };
    },
    { userId },
  );
}

export async function addPayRate(
  tenantId: string,
  actorId: string,
  id: string,
  input: { hourlyRatePaise: number; effectiveFrom: string; effectiveTo?: string | null },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const inst = await repo.findInstructorById(tx, id);
      if (!inst) throw new AppError('NOT_FOUND');
      const row = await repo.insertPayRate(tx, {
        tenantId,
        instructorId: id,
        ...input,
        actorId,
      });
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'create',
        entityType: 'instructor_pay_rate',
        entityId: row!.id,
        changes: input,
      });
      return {
        id: row!.id,
        hourlyRatePaise: Number(row!.hourly_rate_paise),
        effectiveFrom: row!.effective_from,
        effectiveTo: row!.effective_to,
      };
    },
    { userId: actorId },
  );
}

export async function listShiftTemplates(tenantId: string, userId: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      const rows = await repo.listShiftTemplates(tx);
      return {
        data: rows.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          startTime: r.start_time,
          endTime: r.end_time,
          isActive: r.is_active,
        })),
      };
    },
    { userId },
  );
}

export async function getRoster(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  id: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const inst = await repo.findInstructorById(tx, id);
      if (!inst) throw new AppError('NOT_FOUND');
      if (scope === 'own' && inst.user_id !== userId) throw new AppError('NOT_FOUND');
      const rows = await repo.listRoster(tx, id);
      return {
        data: rows.map((r) => ({
          id: r.id,
          shiftTemplateId: r.shift_template_id,
          shiftCode: r.shift_code,
          shiftName: r.shift_name,
          startTime: r.start_time,
          endTime: r.end_time,
          weekday: r.weekday,
          effectiveFrom: r.effective_from,
          effectiveTo: r.effective_to,
        })),
      };
    },
    { userId },
  );
}

export async function replaceRoster(
  tenantId: string,
  actorId: string,
  id: string,
  assignments: {
    shiftTemplateId: string;
    weekday: number;
    effectiveFrom: string;
    effectiveTo?: string | null;
  }[],
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const inst = await repo.findInstructorById(tx, id);
      if (!inst) throw new AppError('NOT_FOUND');
      await repo.replaceRoster(tx, tenantId, id, assignments, actorId);
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'update',
        entityType: 'instructor_roster',
        entityId: id,
        changes: { count: assignments.length },
      });
      const rows = await repo.listRoster(tx, id);
      return {
        data: rows.map((r) => ({
          id: r.id,
          shiftTemplateId: r.shift_template_id,
          shiftCode: r.shift_code,
          shiftName: r.shift_name,
          startTime: r.start_time,
          endTime: r.end_time,
          weekday: r.weekday,
          effectiveFrom: r.effective_from,
          effectiveTo: r.effective_to,
        })),
      };
    },
    { userId: actorId },
  );
}

export async function listLeaves(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  query: {
    cursor?: string;
    limit: number;
    instructorId?: string;
    status?: string;
    from?: string;
    to?: string;
  },
) {
  const offset = decodeOffsetCursor(query.cursor);
  const rows = await withTenant(
    tenantId,
    async (tx) => {
      let instructorId = query.instructorId;
      if (scope === 'own') {
        const ownId = await resolveOwnInstructorId(tx, userId);
        if (!ownId) return [];
        if (instructorId && instructorId !== ownId) return [];
        instructorId = ownId;
      }
      return repo.listLeaves(tx, {
        instructorId,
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
  return { data: page.data.map(toLeaveDto), nextCursor: page.nextCursor };
}

export async function requestLeave(
  tenantId: string,
  actorId: string,
  canManage: boolean,
  input: {
    instructorId?: string;
    leaveType: string;
    startsAt: string;
    endsAt: string;
    reason?: string;
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      let instructorId = input.instructorId;
      if (!canManage) {
        const ownId = await resolveOwnInstructorId(tx, actorId);
        if (!ownId)
          throw new AppError('FORBIDDEN', { message: 'Only instructors can request leave.' });
        if (instructorId && instructorId !== ownId) throw new AppError('FORBIDDEN');
        instructorId = ownId;
      }
      if (!instructorId) {
        const ownId = await resolveOwnInstructorId(tx, actorId);
        if (!ownId)
          throw new AppError('VALIDATION_ERROR', { message: 'instructorId is required.' });
        instructorId = ownId;
      }
      const inst = await repo.findInstructorById(tx, instructorId);
      if (!inst) throw new AppError('NOT_FOUND');

      const created = await repo.insertLeave(tx, {
        tenantId,
        instructorId,
        leaveType: input.leaveType,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        reason: input.reason,
        requestedBy: actorId,
      });
      await emitOutboxEvent(tx, {
        tenantId,
        eventType: 'leave_request.submitted',
        aggregateId: created!.id,
        payload: {
          leaveId: created!.id,
          instructorId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
        },
      });
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'create',
        entityType: 'instructor_leave',
        entityId: created!.id,
        changes: input,
      });
      return toLeaveDto({ ...created!, instructor_name: inst.full_name });
    },
    { userId: actorId },
  );
}

export async function approveLeave(
  tenantId: string,
  actorId: string,
  leaveId: string,
  reason?: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const leave = await repo.findLeaveById(tx, leaveId);
      if (!leave) throw new AppError('NOT_FOUND');
      if (leave.status !== 'pending') {
        throw new AppError('BUSINESS_RULE', {
          message: `Cannot approve leave in status "${leave.status}".`,
        });
      }
      const inst = await repo.findInstructorById(tx, leave.instructor_id);
      const startsAt = new Date(leave.starts_at).toISOString();
      const endsAt = new Date(leave.ends_at).toISOString();

      const updated = await repo.decideLeaveRow(tx, leaveId, 'approved', actorId, reason);
      const conflicts = await repo.findOverlappingLessonsForInstructor(
        tx,
        leave.instructor_id,
        startsAt,
        endsAt,
      );

      let disruptionId: string | null = null;
      const impactedLessonIds: string[] = [];

      if (conflicts.length === 0) {
        // Insert DB-level reservation immediately so no lesson can be booked in this window
        await repo.insertLeaveReservation(tx, {
          tenantId,
          instructorId: leave.instructor_id,
          leaveId,
          startsAt,
          endsAt,
        });
      } else {
        const d = await repo.insertLeaveDisruption(tx, {
          tenantId,
          leaveId,
          startsAt,
          endsAt,
          summary: `${inst?.full_name ?? 'Instructor'} on ${leave.leave_type} leave (${conflicts.length} lesson${conflicts.length === 1 ? '' : 's'} affected)`,
          actorId,
        });
        disruptionId = d!.id;
        for (const lesson of conflicts) {
          const lStart = new Date(lesson.starts_at).toISOString();
          const lEnd = new Date(lesson.ends_at).toISOString();
          const candidate = await repo.findReplacementInstructor(tx, {
            excludeInstructorId: leave.instructor_id,
            vehicleType: lesson.vehicle_type,
            startsAt: lStart,
            endsAt: lEnd,
          });
          await repo.insertDisruptionImpact(tx, {
            tenantId,
            disruptionId,
            lessonId: lesson.id,
            suggestion: candidate
              ? {
                  resolution: 'instructor_reassigned',
                  instructorId: candidate.id,
                  instructorName: candidate.full_name,
                }
              : { resolution: 'cancelled', reason: 'instructor_unavailable' },
          });
          impactedLessonIds.push(lesson.id);
        }
      }

      if (inst) {
        await createNotification(tx, tenantId, {
          userId: inst.user_id,
          channel: 'in_app',
          type: 'leave_request_decided',
          title: 'Leave approved',
          body: `Your ${leave.leave_type} leave request has been approved.`,
          data: { leaveId, status: 'approved', disruptionId },
          dedupeKey: `leave:${leaveId}:approved`,
        });
      }
      await emitOutboxEvent(tx, {
        tenantId,
        eventType: 'leave_request.decided',
        aggregateId: leaveId,
        payload: { leaveId, status: 'approved', disruptionId, impactedLessonIds },
      });
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'status_change',
        entityType: 'instructor_leave',
        entityId: leaveId,
        changes: {
          from: leave.status,
          to: 'approved',
          disruptionId,
          impactedCount: conflicts.length,
        },
      });

      return {
        leave: toLeaveDto({ ...updated!, instructor_name: inst?.full_name }),
        disruptionId,
        impactedLessonCount: conflicts.length,
        reservationCreated: conflicts.length === 0,
      };
    },
    { userId: actorId },
  );
}

export async function rejectLeave(
  tenantId: string,
  actorId: string,
  leaveId: string,
  reason?: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const leave = await repo.findLeaveById(tx, leaveId);
      if (!leave) throw new AppError('NOT_FOUND');
      if (leave.status !== 'pending') {
        throw new AppError('BUSINESS_RULE', {
          message: `Cannot reject leave in status "${leave.status}".`,
        });
      }
      const inst = await repo.findInstructorById(tx, leave.instructor_id);
      const updated = await repo.decideLeaveRow(tx, leaveId, 'rejected', actorId, reason);
      if (inst) {
        await createNotification(tx, tenantId, {
          userId: inst.user_id,
          channel: 'in_app',
          type: 'leave_request_decided',
          title: 'Leave rejected',
          body: `Your ${leave.leave_type} leave request was rejected.${reason ? ` Reason: ${reason}` : ''}`,
          data: { leaveId, status: 'rejected' },
          dedupeKey: `leave:${leaveId}:rejected`,
        });
      }
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'status_change',
        entityType: 'instructor_leave',
        entityId: leaveId,
        changes: { from: leave.status, to: 'rejected', reason },
      });
      return toLeaveDto({ ...updated!, instructor_name: inst?.full_name });
    },
    { userId: actorId },
  );
}

export async function cancelLeave(
  tenantId: string,
  actorId: string,
  canManage: boolean,
  leaveId: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const leave = await repo.findLeaveById(tx, leaveId);
      if (!leave) throw new AppError('NOT_FOUND');
      if (!canManage) {
        const ownId = await resolveOwnInstructorId(tx, actorId);
        if (!ownId || ownId !== leave.instructor_id) throw new AppError('FORBIDDEN');
      }
      if (leave.status === 'cancelled' || leave.status === 'rejected') {
        throw new AppError('BUSINESS_RULE', { message: `Leave is already "${leave.status}".` });
      }
      await repo.deactivateLeaveReservations(tx, leaveId);
      const updated = await repo.cancelLeaveRow(tx, leaveId, actorId);
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'status_change',
        entityType: 'instructor_leave',
        entityId: leaveId,
        changes: { from: leave.status, to: 'cancelled' },
      });
      return toLeaveDto({ ...updated!, instructor_name: leave.instructor_name });
    },
    { userId: actorId },
  );
}
