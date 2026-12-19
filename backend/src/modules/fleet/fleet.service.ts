import type { PermissionScope, VehicleType } from '@dsms/shared';
import { withTenant } from '@/db/client';
import { AppError } from '@/core/errors/app-error';
import { logAudit } from '@/core/audit';
import { emitOutboxEvent } from '@/core/events';
import { assertPlanLimit } from '@/core/tenancy/limits';
import { getSetting, resolveOwnInstructorId } from '@/core/tenancy/settings';
import { buildPage, decodeOffsetCursor } from '@/core/http/pagination';
import { notifyUsers } from '@/modules/notifications';
import * as repo from './fleet.repository';

const toVehicleDto = (r: repo.VehicleRow) => ({
  id: r.id,
  displayName: r.display_name,
  vehicleType: r.vehicle_type,
  registrationNumber: r.registration_number,
  make: r.make,
  model: r.model,
  manufactureYear: r.manufacture_year,
  colour: r.colour,
  fuelType: r.fuel_type,
  transmission: r.transmission,
  isDualControl: r.is_dual_control,
  status: r.status,
  odometerKm: Number(r.odometer_km),
  purchasedOn: r.purchased_on,
  purchasePricePaise: r.purchase_price_paise !== null ? Number(r.purchase_price_paise) : null,
  notes: r.notes,
  createdAt: new Date(r.created_at).toISOString(),
  updatedAt: new Date(r.updated_at).toISOString(),
});

export async function listVehicles(
  tenantId: string,
  userId: string,
  query: { cursor?: string; limit: number; vehicleType?: string; status?: string },
) {
  const offset = decodeOffsetCursor(query.cursor);
  const rows = await withTenant(
    tenantId,
    (tx) =>
      repo.listVehicles(tx, {
        vehicleType: query.vehicleType,
        status: query.status,
        limit: query.limit,
        offset,
      }),
    { userId },
  );
  const page = buildPage(rows, query.limit, offset);
  return { data: page.data.map(toVehicleDto), nextCursor: page.nextCursor };
}

export async function getVehicle(tenantId: string, userId: string, id: string) {
  const row = await withTenant(tenantId, (tx) => repo.findVehicleById(tx, id), { userId });
  if (!row) throw new AppError('NOT_FOUND');
  return toVehicleDto(row);
}

export async function createVehicle(
  tenantId: string,
  actorId: string,
  input: {
    displayName: string;
    vehicleType: VehicleType;
    registrationNumber?: string;
    make?: string;
    model?: string;
    manufactureYear?: number;
    colour?: string;
    fuelType: string;
    transmission?: string;
    isDualControl: boolean;
    odometerKm: number;
    purchasedOn?: string;
    purchasePricePaise?: number;
    notes?: string;
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      await assertPlanLimit(tx, 'max_vehicles');
      const created = await repo.insertVehicle(tx, { tenantId, actorId, ...input });
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'create',
        entityType: 'vehicle',
        entityId: created!.id,
        changes: { displayName: input.displayName, vehicleType: input.vehicleType },
      });
      return toVehicleDto(created!);
    },
    { userId: actorId },
  );
}

export async function updateVehicle(
  tenantId: string,
  actorId: string,
  id: string,
  input: Record<string, unknown>,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const updated = await repo.updateVehicle(tx, id, {
        ...(input as Parameters<typeof repo.updateVehicle>[2]),
        actorId,
      });
      if (!updated) throw new AppError('NOT_FOUND');
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'update',
        entityType: 'vehicle',
        entityId: id,
        changes: input,
      });
      return toVehicleDto(updated);
    },
    { userId: actorId },
  );
}

export async function deleteVehicle(tenantId: string, actorId: string, id: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      const deleted = await repo.softDeleteVehicle(tx, id, actorId);
      if (!deleted) throw new AppError('NOT_FOUND');
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'delete',
        entityType: 'vehicle',
        entityId: id,
      });
    },
    { userId: actorId },
  );
}

// ── Documents, services, fuel logs, usage logs ───────────────────────────────
export async function listDocuments(tenantId: string, userId: string, vehicleId: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      if (!(await repo.findVehicleById(tx, vehicleId))) throw new AppError('NOT_FOUND');
      return { data: await repo.listVehicleDocuments(tx, vehicleId) };
    },
    { userId },
  );
}

export async function addDocument(
  tenantId: string,
  actorId: string,
  vehicleId: string,
  input: {
    documentType: string;
    documentNumber?: string;
    issuer?: string;
    issuedOn?: string;
    expiresOn?: string;
    costPaise?: number;
    fileId?: string;
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      if (!(await repo.findVehicleById(tx, vehicleId))) throw new AppError('NOT_FOUND');
      return repo.insertVehicleDocument(tx, { tenantId, vehicleId, actorId, ...input });
    },
    { userId: actorId },
  );
}

export async function listServices(tenantId: string, userId: string, vehicleId: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      if (!(await repo.findVehicleById(tx, vehicleId))) throw new AppError('NOT_FOUND');
      return { data: await repo.listVehicleServices(tx, vehicleId) };
    },
    { userId },
  );
}

export async function addService(
  tenantId: string,
  actorId: string,
  vehicleId: string,
  input: {
    serviceType: string;
    status: string;
    incidentId?: string;
    scheduledFor?: string;
    startedAt?: string;
    completedAt?: string;
    odometerKm?: number;
    vendorName?: string;
    description?: string;
    costPaise: number;
    billFileId?: string;
    nextDueOn?: string;
    nextDueOdometerKm?: number;
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      if (!(await repo.findVehicleById(tx, vehicleId))) throw new AppError('NOT_FOUND');
      const created = await repo.insertVehicleService(tx, {
        tenantId,
        vehicleId,
        actorId,
        ...input,
      });
      if (input.odometerKm) await repo.bumpOdometer(tx, vehicleId, input.odometerKm);
      return created;
    },
    { userId: actorId },
  );
}

export async function updateService(
  tenantId: string,
  actorId: string,
  vehicleId: string,
  serviceId: string,
  input: Record<string, unknown>,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const updated = await repo.updateVehicleService(tx, vehicleId, serviceId, {
        ...(input as Parameters<typeof repo.updateVehicleService>[3]),
        actorId,
      });
      if (!updated) throw new AppError('NOT_FOUND');
      if (typeof input.odometerKm === 'number')
        await repo.bumpOdometer(tx, vehicleId, input.odometerKm);
      return updated;
    },
    { userId: actorId },
  );
}

export async function listFuelLogs(tenantId: string, userId: string, vehicleId: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      if (!(await repo.findVehicleById(tx, vehicleId))) throw new AppError('NOT_FOUND');
      return { data: await repo.listFuelLogs(tx, vehicleId) };
    },
    { userId },
  );
}

export async function addFuelLog(
  tenantId: string,
  actorId: string,
  vehicleId: string,
  input: {
    filledAt?: string;
    quantity: number;
    unit: string;
    costPaise: number;
    odometerKm: number;
    paymentMethod?: string;
    receiptFileId?: string;
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      if (!(await repo.findVehicleById(tx, vehicleId))) throw new AppError('NOT_FOUND');
      const created = await repo.insertFuelLog(tx, {
        tenantId,
        vehicleId,
        filledAt: input.filledAt ?? new Date().toISOString(),
        quantity: input.quantity,
        unit: input.unit,
        costPaise: input.costPaise,
        odometerKm: input.odometerKm,
        paymentMethod: input.paymentMethod,
        filledBy: actorId,
        receiptFileId: input.receiptFileId,
      });
      await repo.bumpOdometer(tx, vehicleId, input.odometerKm);
      return created;
    },
    { userId: actorId },
  );
}

export async function listUsageLogs(tenantId: string, userId: string, vehicleId: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      if (!(await repo.findVehicleById(tx, vehicleId))) throw new AppError('NOT_FOUND');
      return { data: await repo.listUsageLogs(tx, vehicleId) };
    },
    { userId },
  );
}

export async function addUsageLog(
  tenantId: string,
  actorId: string,
  vehicleId: string,
  input: {
    driverUserId: string;
    purpose: string;
    startedAt: string;
    endedAt?: string | null;
    startOdometerKm?: number;
    endOdometerKm?: number;
    notes?: string;
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      if (!(await repo.findVehicleById(tx, vehicleId))) throw new AppError('NOT_FOUND');
      const created = await repo.insertUsageLog(tx, { tenantId, vehicleId, actorId, ...input });
      if (input.endOdometerKm) await repo.bumpOdometer(tx, vehicleId, input.endOdometerKm);
      return created;
    },
    { userId: actorId },
  );
}

// ── Breakdown & incidents ────────────────────────────────────────────────────
export async function reportBreakdown(
  tenantId: string,
  actorId: string,
  vehicleId: string,
  input: {
    severity: string;
    lessonId?: string;
    locationText?: string;
    latitude?: number;
    longitude?: number;
    description: string;
    expectedBackAt?: string;
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const vehicle = await repo.findVehicleById(tx, vehicleId);
      if (!vehicle) throw new AppError('NOT_FOUND');
      const nowIso = new Date().toISOString();

      const incident = await repo.insertBreakdownIncident(tx, {
        tenantId,
        vehicleId,
        reportedBy: actorId,
        ...input,
      });
      const incidentId = String(incident!.id);

      await repo.updateVehicle(tx, vehicleId, { status: 'out_of_service', actorId });

      const affectedLessons = await repo.findActiveLessonsForVehicleFromNow(tx, vehicleId, nowIso);
      let disruptionId: string | null = null;

      if (affectedLessons.length === 0) {
        await repo.insertIncidentReservation(tx, {
          tenantId,
          vehicleId,
          incidentId,
          fromIso: nowIso,
          untilIso: input.expectedBackAt ?? null,
        });
      } else {
        const d = await repo.insertBreakdownDisruption(tx, {
          tenantId,
          incidentId,
          fromIso: nowIso,
          summary: `${vehicle.display_name} breakdown (${affectedLessons.length} lesson${affectedLessons.length === 1 ? '' : 's'} affected): ${input.description}`,
          actorId,
        });
        disruptionId = d!.id;
        for (const lesson of affectedLessons) {
          const lStart = new Date(lesson.starts_at).toISOString();
          const lEnd = new Date(lesson.ends_at).toISOString();
          const replacement = await repo.findReplacementVehicle(tx, {
            excludeVehicleId: vehicleId,
            vehicleType: vehicle.vehicle_type,
            transmission: vehicle.transmission,
            startsAt: lStart,
            endsAt: lEnd,
          });
          await repo.insertDisruptionImpact(tx, {
            tenantId,
            disruptionId,
            lessonId: lesson.id,
            suggestion: replacement
              ? {
                  resolution: 'vehicle_reassigned',
                  vehicleId: replacement.id,
                  vehicleName: replacement.display_name,
                }
              : { resolution: 'cancelled', reason: 'vehicle_unavailable' },
          });
        }
      }

      const fleetContactIds = await getSetting(tx, 'routing.vehicle_breakdown_user_ids');
      await notifyUsers(tx, tenantId, fleetContactIds, {
        type: 'vehicle_breakdown_reported',
        title: `Breakdown: ${vehicle.display_name}`,
        body: `${input.description}${input.locationText ? ` (${input.locationText})` : ''}`,
        data: { vehicleId, incidentId, disruptionId },
        channels: ['in_app', 'sms'],
        dispatchNow: true,
        dedupeKey: `breakdown:${incidentId}`,
      });

      await emitOutboxEvent(tx, {
        tenantId,
        eventType: 'vehicle.breakdown_reported',
        aggregateId: incidentId,
        payload: {
          vehicleId,
          vehicleName: vehicle.display_name,
          incidentId,
          disruptionId,
          affectedLessonCount: affectedLessons.length,
        },
      });
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'create',
        entityType: 'vehicle_incident',
        entityId: incidentId,
        changes: { incidentType: 'breakdown', vehicleId, disruptionId },
      });

      return {
        incident,
        disruptionId,
        affectedLessonCount: affectedLessons.length,
        reservationCreated: affectedLessons.length === 0,
        notifiedUserIds: fleetContactIds,
      };
    },
    { userId: actorId },
  );
}

export async function listIncidents(
  tenantId: string,
  userId: string,
  query: { cursor?: string; limit: number; vehicleId?: string; status?: string },
) {
  const offset = decodeOffsetCursor(query.cursor);
  const rows = await withTenant(
    tenantId,
    (tx) =>
      repo.listIncidents(tx, {
        vehicleId: query.vehicleId,
        status: query.status,
        limit: query.limit,
        offset,
      }),
    { userId },
  );
  return buildPage(rows, query.limit, offset);
}

export async function getIncident(tenantId: string, userId: string, id: string) {
  const row = await withTenant(tenantId, (tx) => repo.findIncidentById(tx, id), { userId });
  if (!row) throw new AppError('NOT_FOUND');
  return row;
}

export async function updateIncident(
  tenantId: string,
  actorId: string,
  id: string,
  input: {
    status?: string;
    severity?: string;
    expectedBackAt?: string | null;
    resolutionNotes?: string | null;
    restoreVehicleStatus?: boolean;
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const updated = await repo.updateIncident(tx, id, {
        status: input.status,
        severity: input.severity,
        expectedBackAt: input.expectedBackAt,
        resolutionNotes: input.resolutionNotes,
        actorId,
      });
      if (!updated) throw new AppError('NOT_FOUND');
      if (input.status === 'resolved' || input.status === 'closed') {
        await repo.closeIncidentReservation(tx, id);
        if (input.restoreVehicleStatus !== false) {
          await repo.updateVehicle(tx, String(updated.vehicle_id), { status: 'active', actorId });
        }
      }
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'update',
        entityType: 'vehicle_incident',
        entityId: id,
        changes: input,
      });
      return updated;
    },
    { userId: actorId },
  );
}

// ── Fines & Tracing (PLAN.md §7.10) ──────────────────────────────────────────
export async function listFines(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  query: {
    cursor?: string;
    limit: number;
    vehicleId?: string;
    status?: string;
    liability?: string;
  },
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
      return repo.listFines(tx, {
        vehicleId: query.vehicleId,
        status: query.status,
        liability: query.liability,
        ownInstructorId,
        limit: query.limit,
        offset,
      });
    },
    { userId },
  );
  return buildPage(rows, query.limit, offset);
}

export async function getFine(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  id: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const fine = await repo.findFineById(tx, id);
      if (!fine) throw new AppError('NOT_FOUND');
      if (scope === 'own') {
        const ownId = await resolveOwnInstructorId(tx, userId);
        if (!ownId || fine.attributed_instructor_id !== ownId) throw new AppError('NOT_FOUND');
      }
      return fine;
    },
    { userId },
  );
}

export async function createFine(
  tenantId: string,
  actorId: string,
  input: {
    vehicleId: string;
    challanNumber: string;
    offenceType: string;
    offenceAt: string;
    locationText?: string;
    amountPaise: number;
    dueOn?: string;
    evidenceFileId?: string;
    notes?: string;
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      if (!(await repo.findVehicleById(tx, input.vehicleId))) throw new AppError('NOT_FOUND');
      const created = await repo.insertFine(tx, { tenantId, actorId, ...input });
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'create',
        entityType: 'traffic_fine',
        entityId: String(created!.id),
        changes: { challanNumber: input.challanNumber, amountPaise: input.amountPaise },
      });
      return created;
    },
    { userId: actorId },
  );
}

export async function updateFine(
  tenantId: string,
  actorId: string,
  id: string,
  input: Record<string, unknown>,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const updated = await repo.updateFine(tx, id, {
        ...(input as Parameters<typeof repo.updateFine>[2]),
        actorId,
      });
      if (!updated) throw new AppError('NOT_FOUND');
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'update',
        entityType: 'traffic_fine',
        entityId: id,
        changes: input,
      });
      return updated;
    },
    { userId: actorId },
  );
}

export async function traceFine(tenantId: string, actorId: string, id: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      const fine = await repo.findFineById(tx, id);
      if (!fine) throw new AppError('NOT_FOUND');
      const vehicleId = String(fine.vehicle_id);
      const offenceAt = new Date(fine.offence_at as string | Date).toISOString();

      const lesson = await repo.findLessonAtTime(tx, vehicleId, offenceAt);
      if (lesson) {
        const updated = await repo.updateFine(tx, id, {
          status: 'driver_identified',
          liability: 'instructor',
          lessonId: lesson.id,
          usageLogId: null,
          attributedInstructorId: lesson.instructor_id,
          attributedLearnerId: lesson.learner_id,
          attributedUserId: lesson.instructor_user_id,
          actorId,
        });
        return {
          matchType: 'lesson' as const,
          fine: updated,
          matched: {
            lessonId: lesson.id,
            instructorId: lesson.instructor_id,
            instructorName: lesson.instructor_name,
            learnerId: lesson.learner_id,
            learnerName: lesson.learner_name,
            startsAt: new Date(lesson.starts_at).toISOString(),
            endsAt: new Date(lesson.ends_at).toISOString(),
          },
          nearestLessons: null,
        };
      }

      const usage = await repo.findUsageLogAtTime(tx, vehicleId, offenceAt);
      if (usage) {
        const updated = await repo.updateFine(tx, id, {
          status: 'driver_identified',
          liability: 'school',
          lessonId: null,
          usageLogId: usage.id,
          attributedInstructorId: null,
          attributedLearnerId: null,
          attributedUserId: usage.driver_user_id,
          actorId,
        });
        return {
          matchType: 'usage_log' as const,
          fine: updated,
          matched: {
            usageLogId: usage.id,
            driverUserId: usage.driver_user_id,
            driverName: usage.driver_name,
            purpose: usage.purpose,
            startedAt: new Date(usage.started_at).toISOString(),
            endedAt: usage.ended_at ? new Date(usage.ended_at).toISOString() : null,
          },
          nearestLessons: null,
        };
      }

      const nearest = await repo.findNearestLessons(tx, vehicleId, offenceAt);
      return {
        matchType: 'undetermined' as const,
        fine,
        matched: null,
        nearestLessons: nearest,
      };
    },
    { userId: actorId },
  );
}
