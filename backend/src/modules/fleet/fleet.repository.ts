import type { EnumValue, VehicleType } from '@dsms/shared';
import type { Tx } from '@/db/client';
import { one, rows, sql } from '@/db/sql';

export interface VehicleRow extends Record<string, unknown> {
  id: string;
  display_name: string;
  vehicle_type: VehicleType;
  registration_number: string | null;
  make: string | null;
  model: string | null;
  manufacture_year: number | null;
  colour: string | null;
  fuel_type: EnumValue<'fuel_type'>;
  transmission: EnumValue<'transmission_type'> | null;
  is_dual_control: boolean;
  status: EnumValue<'vehicle_status'>;
  odometer_km: number;
  purchased_on: string | null;
  purchase_price_paise: number | null;
  notes: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

const VEHICLE_COLS = sql`id, display_name, vehicle_type, registration_number, make, model, manufacture_year, colour,
  fuel_type, transmission, is_dual_control, status, odometer_km, purchased_on::text AS purchased_on,
  purchase_price_paise, notes, created_at, updated_at`;

export const listVehicles = (
  tx: Tx,
  args: { vehicleType?: string; status?: string; limit: number; offset: number },
) =>
  rows<VehicleRow>(
    tx,
    sql`SELECT ${VEHICLE_COLS}
        FROM vehicles
        WHERE deleted_at IS NULL
          ${args.vehicleType ? sql`AND vehicle_type = ${args.vehicleType}::vehicle_type` : sql``}
          ${args.status ? sql`AND status = ${args.status}::vehicle_status` : sql``}
        ORDER BY display_name ASC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const findVehicleById = (tx: Tx, id: string) =>
  one<VehicleRow>(
    tx,
    sql`SELECT ${VEHICLE_COLS} FROM vehicles WHERE id = ${id} AND deleted_at IS NULL`,
  );

export const insertVehicle = (
  tx: Tx,
  v: {
    tenantId: string;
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
    actorId: string;
  },
) =>
  one<VehicleRow>(
    tx,
    sql`INSERT INTO vehicles (
          tenant_id, display_name, vehicle_type, registration_number, make, model, manufacture_year,
          colour, fuel_type, transmission, is_dual_control, odometer_km, purchased_on, purchase_price_paise,
          notes, created_by, updated_by
        )
        VALUES (
          ${v.tenantId}, ${v.displayName}, ${v.vehicleType}::vehicle_type, ${v.registrationNumber ?? null},
          ${v.make ?? null}, ${v.model ?? null}, ${v.manufactureYear ?? null}, ${v.colour ?? null},
          ${v.fuelType}::fuel_type, ${v.transmission ?? null}::transmission_type,
          ${v.vehicleType === 'car' ? true : v.isDualControl}, ${v.odometerKm},
          ${v.purchasedOn ?? null}::date, ${v.purchasePricePaise ?? null}, ${v.notes ?? null},
          ${v.actorId}, ${v.actorId}
        )
        RETURNING ${VEHICLE_COLS}`,
  );

export const updateVehicle = (
  tx: Tx,
  id: string,
  v: {
    displayName?: string;
    registrationNumber?: string | null;
    make?: string | null;
    model?: string | null;
    manufactureYear?: number | null;
    colour?: string | null;
    fuelType?: string;
    transmission?: string | null;
    isDualControl?: boolean;
    status?: string;
    odometerKm?: number;
    notes?: string | null;
    actorId: string;
  },
) =>
  one<VehicleRow>(
    tx,
    sql`UPDATE vehicles SET
          display_name = COALESCE(${v.displayName ?? null}, display_name),
          registration_number = CASE WHEN ${v.registrationNumber !== undefined} THEN ${v.registrationNumber ?? null} ELSE registration_number END,
          make = CASE WHEN ${v.make !== undefined} THEN ${v.make ?? null} ELSE make END,
          model = CASE WHEN ${v.model !== undefined} THEN ${v.model ?? null} ELSE model END,
          manufacture_year = CASE WHEN ${v.manufactureYear !== undefined} THEN ${v.manufactureYear ?? null} ELSE manufacture_year END,
          colour = CASE WHEN ${v.colour !== undefined} THEN ${v.colour ?? null} ELSE colour END,
          fuel_type = COALESCE(${v.fuelType ?? null}::fuel_type, fuel_type),
          transmission = CASE WHEN ${v.transmission !== undefined} THEN ${v.transmission ?? null}::transmission_type ELSE transmission END,
          is_dual_control = COALESCE(${v.isDualControl ?? null}, is_dual_control),
          status = COALESCE(${v.status ?? null}::vehicle_status, status),
          odometer_km = COALESCE(${v.odometerKm ?? null}, odometer_km),
          notes = CASE WHEN ${v.notes !== undefined} THEN ${v.notes ?? null} ELSE notes END,
          updated_by = ${v.actorId}
        WHERE id = ${id} AND deleted_at IS NULL
        RETURNING ${VEHICLE_COLS}`,
  );

export const softDeleteVehicle = (tx: Tx, id: string, actorId: string) =>
  one<{ id: string }>(
    tx,
    sql`UPDATE vehicles SET deleted_at = now(), status = 'retired'::vehicle_status, updated_by = ${actorId}
        WHERE id = ${id} AND deleted_at IS NULL
        RETURNING id`,
  );

export const bumpOdometer = (tx: Tx, vehicleId: string, odometerKm: number) =>
  tx.execute(
    sql`UPDATE vehicles SET odometer_km = GREATEST(odometer_km, ${odometerKm}) WHERE id = ${vehicleId}`,
  );

// ── Documents ────────────────────────────────────────────────────────────────
export const listVehicleDocuments = (tx: Tx, vehicleId: string) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT id, vehicle_id, document_type, document_number, issuer,
               issued_on::text AS issued_on, expires_on::text AS expires_on,
               cost_paise, file_id, created_at
        FROM vehicle_documents
        WHERE vehicle_id = ${vehicleId}
        ORDER BY expires_on ASC NULLS LAST, created_at DESC`,
  );

export const insertVehicleDocument = (
  tx: Tx,
  v: {
    tenantId: string;
    vehicleId: string;
    documentType: string;
    documentNumber?: string;
    issuer?: string;
    issuedOn?: string;
    expiresOn?: string;
    costPaise?: number;
    fileId?: string;
    actorId: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`INSERT INTO vehicle_documents (tenant_id, vehicle_id, document_type, document_number, issuer, issued_on, expires_on, cost_paise, file_id, created_by, updated_by)
        VALUES (${v.tenantId}, ${v.vehicleId}, ${v.documentType}::vehicle_document_type, ${v.documentNumber ?? null},
                ${v.issuer ?? null}, ${v.issuedOn ?? null}::date, ${v.expiresOn ?? null}::date,
                ${v.costPaise ?? null}, ${v.fileId ?? null}, ${v.actorId}, ${v.actorId})
        RETURNING id, vehicle_id, document_type, document_number, issuer, issued_on::text AS issued_on, expires_on::text AS expires_on, cost_paise, file_id, created_at`,
  );

// ── Services ─────────────────────────────────────────────────────────────────
export const listVehicleServices = (tx: Tx, vehicleId: string) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT id, vehicle_id, service_type, status, incident_id, scheduled_for::text AS scheduled_for,
               started_at, completed_at, odometer_km, vendor_name, description, cost_paise,
               bill_file_id, next_due_on::text AS next_due_on, next_due_odometer_km, created_at
        FROM vehicle_service_records
        WHERE vehicle_id = ${vehicleId}
        ORDER BY COALESCE(completed_at, started_at, created_at) DESC`,
  );

export const insertVehicleService = (
  tx: Tx,
  v: {
    tenantId: string;
    vehicleId: string;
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
    actorId: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`INSERT INTO vehicle_service_records (
          tenant_id, vehicle_id, service_type, status, incident_id, scheduled_for, started_at, completed_at,
          odometer_km, vendor_name, description, cost_paise, bill_file_id, next_due_on, next_due_odometer_km,
          created_by, updated_by
        )
        VALUES (
          ${v.tenantId}, ${v.vehicleId}, ${v.serviceType}::service_type, ${v.status}::service_status,
          ${v.incidentId ?? null}, ${v.scheduledFor ?? null}::date,
          ${v.startedAt ?? null}::timestamptz,
          ${v.status === 'completed' ? (v.completedAt ?? new Date().toISOString()) : (v.completedAt ?? null)}::timestamptz,
          ${v.odometerKm ?? null}, ${v.vendorName ?? null}, ${v.description ?? null},
          ${v.costPaise}, ${v.billFileId ?? null}, ${v.nextDueOn ?? null}::date, ${v.nextDueOdometerKm ?? null},
          ${v.actorId}, ${v.actorId}
        )
        RETURNING id, vehicle_id, service_type, status, incident_id, scheduled_for::text AS scheduled_for,
                  started_at, completed_at, odometer_km, vendor_name, description, cost_paise,
                  bill_file_id, next_due_on::text AS next_due_on, next_due_odometer_km, created_at`,
  );

export const updateVehicleService = (
  tx: Tx,
  vehicleId: string,
  serviceId: string,
  v: {
    status?: string;
    startedAt?: string | null;
    completedAt?: string | null;
    odometerKm?: number | null;
    vendorName?: string | null;
    description?: string | null;
    costPaise?: number;
    nextDueOn?: string | null;
    nextDueOdometerKm?: number | null;
    actorId: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`UPDATE vehicle_service_records SET
          status = COALESCE(${v.status ?? null}::service_status, status),
          started_at = CASE WHEN ${v.startedAt !== undefined} THEN ${v.startedAt ?? null}::timestamptz ELSE started_at END,
          completed_at = CASE
            WHEN ${v.completedAt !== undefined} THEN ${v.completedAt ?? null}::timestamptz
            WHEN ${v.status === 'completed'} THEN COALESCE(completed_at, now())
            ELSE completed_at
          END,
          odometer_km = CASE WHEN ${v.odometerKm !== undefined} THEN ${v.odometerKm ?? null} ELSE odometer_km END,
          vendor_name = CASE WHEN ${v.vendorName !== undefined} THEN ${v.vendorName ?? null} ELSE vendor_name END,
          description = CASE WHEN ${v.description !== undefined} THEN ${v.description ?? null} ELSE description END,
          cost_paise = COALESCE(${v.costPaise ?? null}, cost_paise),
          next_due_on = CASE WHEN ${v.nextDueOn !== undefined} THEN ${v.nextDueOn ?? null}::date ELSE next_due_on END,
          next_due_odometer_km = CASE WHEN ${v.nextDueOdometerKm !== undefined} THEN ${v.nextDueOdometerKm ?? null} ELSE next_due_odometer_km END,
          updated_by = ${v.actorId}
        WHERE id = ${serviceId} AND vehicle_id = ${vehicleId}
        RETURNING id, vehicle_id, service_type, status, incident_id, scheduled_for::text AS scheduled_for,
                  started_at, completed_at, odometer_km, vendor_name, description, cost_paise,
                  bill_file_id, next_due_on::text AS next_due_on, next_due_odometer_km, created_at`,
  );

// ── Fuel logs & usage logs ───────────────────────────────────────────────────
export const listFuelLogs = (tx: Tx, vehicleId: string) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT id, vehicle_id, filled_at, quantity::float8 AS quantity, unit, cost_paise,
               odometer_km, payment_method, filled_by, receipt_file_id, created_at
        FROM fuel_logs
        WHERE vehicle_id = ${vehicleId}
        ORDER BY filled_at DESC`,
  );

export const insertFuelLog = (
  tx: Tx,
  v: {
    tenantId: string;
    vehicleId: string;
    filledAt: string;
    quantity: number;
    unit: string;
    costPaise: number;
    odometerKm: number;
    paymentMethod?: string;
    filledBy: string;
    receiptFileId?: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`INSERT INTO fuel_logs (tenant_id, vehicle_id, filled_at, quantity, unit, cost_paise, odometer_km, payment_method, filled_by, receipt_file_id, created_by, updated_by)
        VALUES (${v.tenantId}, ${v.vehicleId}, ${v.filledAt}::timestamptz, ${v.quantity}, ${v.unit}::fuel_unit,
                ${v.costPaise}, ${v.odometerKm}, ${v.paymentMethod ?? null}::payment_method,
                ${v.filledBy}, ${v.receiptFileId ?? null}, ${v.filledBy}, ${v.filledBy})
        RETURNING id, vehicle_id, filled_at, quantity::float8 AS quantity, unit, cost_paise,
                  odometer_km, payment_method, filled_by, receipt_file_id, created_at`,
  );

export const listUsageLogs = (tx: Tx, vehicleId: string) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT u.id, u.vehicle_id, u.driver_user_id, usr.full_name AS driver_name, u.purpose,
               u.started_at, u.ended_at, u.start_odometer_km, u.end_odometer_km, u.notes, u.created_at
        FROM vehicle_usage_logs u
        JOIN users usr ON usr.id = u.driver_user_id
        WHERE u.vehicle_id = ${vehicleId}
        ORDER BY u.started_at DESC`,
  );

export const insertUsageLog = (
  tx: Tx,
  v: {
    tenantId: string;
    vehicleId: string;
    driverUserId: string;
    purpose: string;
    startedAt: string;
    endedAt?: string | null;
    startOdometerKm?: number;
    endOdometerKm?: number;
    notes?: string;
    actorId: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`INSERT INTO vehicle_usage_logs (tenant_id, vehicle_id, driver_user_id, purpose, started_at, ended_at, start_odometer_km, end_odometer_km, notes, created_by, updated_by)
        VALUES (${v.tenantId}, ${v.vehicleId}, ${v.driverUserId}, ${v.purpose}::vehicle_usage_purpose,
                ${v.startedAt}::timestamptz, ${v.endedAt ?? null}::timestamptz,
                ${v.startOdometerKm ?? null}, ${v.endOdometerKm ?? null}, ${v.notes ?? null},
                ${v.actorId}, ${v.actorId})
        RETURNING id, vehicle_id, driver_user_id, purpose, started_at, ended_at, start_odometer_km, end_odometer_km, notes, created_at`,
  );

// ── Incidents & Breakdown ────────────────────────────────────────────────────
export const listIncidents = (
  tx: Tx,
  args: { vehicleId?: string; status?: string; limit: number; offset: number },
) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT i.id, i.vehicle_id, v.display_name AS vehicle_name, i.incident_type, i.severity, i.status,
               i.reported_by, i.reported_at, i.lesson_id, i.location_text, i.latitude::float8 AS latitude,
               i.longitude::float8 AS longitude, i.description, i.expected_back_at, i.acknowledged_by,
               i.acknowledged_at, i.resolved_at, i.resolution_notes, i.created_at
        FROM vehicle_incidents i
        JOIN vehicles v ON v.id = i.vehicle_id AND v.tenant_id = i.tenant_id
        WHERE 1=1
          ${args.vehicleId ? sql`AND i.vehicle_id = ${args.vehicleId}` : sql``}
          ${args.status ? sql`AND i.status = ${args.status}::incident_status` : sql``}
        ORDER BY i.reported_at DESC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const findIncidentById = (tx: Tx, id: string) =>
  one<Record<string, unknown>>(
    tx,
    sql`SELECT i.id, i.vehicle_id, v.display_name AS vehicle_name, i.incident_type, i.severity, i.status,
               i.reported_by, i.reported_at, i.lesson_id, i.location_text, i.latitude::float8 AS latitude,
               i.longitude::float8 AS longitude, i.description, i.expected_back_at, i.acknowledged_by,
               i.acknowledged_at, i.resolved_at, i.resolution_notes, i.created_at
        FROM vehicle_incidents i
        JOIN vehicles v ON v.id = i.vehicle_id AND v.tenant_id = i.tenant_id
        WHERE i.id = ${id}`,
  );

export const insertBreakdownIncident = (
  tx: Tx,
  v: {
    tenantId: string;
    vehicleId: string;
    severity: string;
    reportedBy: string;
    lessonId?: string;
    locationText?: string;
    latitude?: number;
    longitude?: number;
    description: string;
    expectedBackAt?: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`INSERT INTO vehicle_incidents (
          tenant_id, vehicle_id, incident_type, severity, status, reported_by, lesson_id,
          location_text, latitude, longitude, description, expected_back_at, created_by, updated_by
        )
        VALUES (
          ${v.tenantId}, ${v.vehicleId}, 'breakdown'::incident_type, ${v.severity}::incident_severity,
          'reported'::incident_status, ${v.reportedBy}, ${v.lessonId ?? null},
          ${v.locationText ?? null}, ${v.latitude ?? null}, ${v.longitude ?? null},
          ${v.description}, ${v.expectedBackAt ?? null}::timestamptz, ${v.reportedBy}, ${v.reportedBy}
        )
        RETURNING id, vehicle_id, incident_type, severity, status, reported_by, reported_at, lesson_id,
                  location_text, description, expected_back_at, created_at`,
  );

export const updateIncident = (
  tx: Tx,
  id: string,
  v: {
    status?: string;
    severity?: string;
    expectedBackAt?: string | null;
    resolutionNotes?: string | null;
    actorId: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`UPDATE vehicle_incidents SET
          status = COALESCE(${v.status ?? null}::incident_status, status),
          severity = COALESCE(${v.severity ?? null}::incident_severity, severity),
          expected_back_at = CASE WHEN ${v.expectedBackAt !== undefined} THEN ${v.expectedBackAt ?? null}::timestamptz ELSE expected_back_at END,
          resolution_notes = CASE WHEN ${v.resolutionNotes !== undefined} THEN ${v.resolutionNotes ?? null} ELSE resolution_notes END,
          acknowledged_by = CASE WHEN ${v.status === 'acknowledged'} THEN COALESCE(acknowledged_by, ${v.actorId}) ELSE acknowledged_by END,
          acknowledged_at = CASE WHEN ${v.status === 'acknowledged'} THEN COALESCE(acknowledged_at, now()) ELSE acknowledged_at END,
          resolved_at = CASE WHEN ${v.status === 'resolved' || v.status === 'closed'} THEN COALESCE(resolved_at, now()) ELSE resolved_at END,
          updated_by = ${v.actorId}
        WHERE id = ${id}
        RETURNING id, vehicle_id, incident_type, severity, status, reported_by, reported_at, lesson_id,
                  location_text, description, expected_back_at, acknowledged_by, acknowledged_at,
                  resolved_at, resolution_notes, created_at`,
  );

export const findActiveLessonsForVehicleFromNow = (tx: Tx, vehicleId: string, nowIso: string) =>
  rows<{
    id: string;
    learner_id: string;
    instructor_id: string;
    starts_at: string | Date;
    ends_at: string | Date;
  }>(
    tx,
    sql`SELECT id, learner_id, instructor_id, starts_at, ends_at
        FROM lessons
        WHERE vehicle_id = ${vehicleId}
          AND status IN ('scheduled', 'in_progress')
          AND ends_at > ${nowIso}::timestamptz
        ORDER BY starts_at ASC`,
  );

export const findReplacementVehicle = (
  tx: Tx,
  args: {
    excludeVehicleId: string;
    vehicleType: VehicleType;
    transmission: string | null;
    startsAt: string;
    endsAt: string;
  },
) =>
  one<{ id: string; display_name: string }>(
    tx,
    sql`SELECT v.id, v.display_name
        FROM vehicles v
        WHERE v.deleted_at IS NULL
          AND v.status = 'active'
          AND v.id <> ${args.excludeVehicleId}
          AND v.vehicle_type = ${args.vehicleType}::vehicle_type
          AND NOT EXISTS (
            SELECT 1 FROM resource_reservations rr
            WHERE rr.vehicle_id = v.id
              AND rr.is_active
              AND rr.during && tstzrange(${args.startsAt}::timestamptz, ${args.endsAt}::timestamptz, '[)')
          )
        ORDER BY (CASE WHEN v.transmission = ${args.transmission}::transmission_type THEN 0 ELSE 1 END), v.display_name ASC
        LIMIT 1`,
  );

export const insertIncidentReservation = (
  tx: Tx,
  v: {
    tenantId: string;
    vehicleId: string;
    incidentId: string;
    fromIso: string;
    untilIso?: string | null;
  },
) =>
  tx.execute(
    sql`INSERT INTO resource_reservations (tenant_id, vehicle_id, during, source, vehicle_incident_id)
        VALUES (
          ${v.tenantId}, ${v.vehicleId},
          tstzrange(${v.fromIso}::timestamptz, ${v.untilIso ?? null}::timestamptz, '[)'),
          'vehicle_incident'::reservation_source, ${v.incidentId}
        )`,
  );

export const closeIncidentReservation = (tx: Tx, incidentId: string) =>
  tx.execute(
    sql`UPDATE resource_reservations
        SET is_active = false,
            during = tstzrange(lower(during), GREATEST(now(), lower(during) + interval '1 second'), '[)')
        WHERE vehicle_incident_id = ${incidentId} AND is_active`,
  );

export const insertBreakdownDisruption = (
  tx: Tx,
  v: { tenantId: string; incidentId: string; fromIso: string; summary: string; actorId: string },
) =>
  one<{ id: string }>(
    tx,
    sql`INSERT INTO disruptions (tenant_id, disruption_type, status, vehicle_incident_id, window_range, summary, created_by, updated_by)
        VALUES (
          ${v.tenantId}, 'vehicle_breakdown'::disruption_type, 'open'::disruption_status,
          ${v.incidentId}, tstzrange(${v.fromIso}::timestamptz, NULL, '[)'),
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

// ── Fines & Tracing ──────────────────────────────────────────────────────────
export const listFines = (
  tx: Tx,
  args: {
    vehicleId?: string;
    status?: string;
    liability?: string;
    ownInstructorId?: string;
    limit: number;
    offset: number;
  },
) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT f.id, f.vehicle_id, v.display_name AS vehicle_name, f.challan_number, f.offence_type,
               f.offence_at, f.location_text, f.amount_paise, f.due_on::text AS due_on,
               f.status, f.liability, f.lesson_id, f.usage_log_id,
               f.attributed_instructor_id, f.attributed_learner_id, f.attributed_user_id,
               f.paid_at, f.notes, f.created_at
        FROM traffic_fines f
        JOIN vehicles v ON v.id = f.vehicle_id AND v.tenant_id = f.tenant_id
        WHERE 1=1
          ${args.ownInstructorId ? sql`AND f.attributed_instructor_id = ${args.ownInstructorId}` : sql``}
          ${args.vehicleId ? sql`AND f.vehicle_id = ${args.vehicleId}` : sql``}
          ${args.status ? sql`AND f.status = ${args.status}::fine_status` : sql``}
          ${args.liability ? sql`AND f.liability = ${args.liability}::fine_liability` : sql``}
        ORDER BY f.offence_at DESC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const findFineById = (tx: Tx, id: string) =>
  one<Record<string, unknown>>(
    tx,
    sql`SELECT f.id, f.vehicle_id, v.display_name AS vehicle_name, f.challan_number, f.offence_type,
               f.offence_at, f.location_text, f.amount_paise, f.due_on::text AS due_on,
               f.status, f.liability, f.lesson_id, f.usage_log_id,
               f.attributed_instructor_id, f.attributed_learner_id, f.attributed_user_id,
               f.paid_at, f.notes, f.created_at
        FROM traffic_fines f
        JOIN vehicles v ON v.id = f.vehicle_id AND v.tenant_id = f.tenant_id
        WHERE f.id = ${id}`,
  );

export const insertFine = (
  tx: Tx,
  v: {
    tenantId: string;
    vehicleId: string;
    challanNumber: string;
    offenceType: string;
    offenceAt: string;
    locationText?: string;
    amountPaise: number;
    dueOn?: string;
    evidenceFileId?: string;
    notes?: string;
    actorId: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`INSERT INTO traffic_fines (tenant_id, vehicle_id, challan_number, offence_type, offence_at, location_text, amount_paise, due_on, evidence_file_id, notes, created_by, updated_by)
        VALUES (${v.tenantId}, ${v.vehicleId}, ${v.challanNumber}, ${v.offenceType}::traffic_offence_type,
                ${v.offenceAt}::timestamptz, ${v.locationText ?? null}, ${v.amountPaise},
                ${v.dueOn ?? null}::date, ${v.evidenceFileId ?? null}, ${v.notes ?? null},
                ${v.actorId}, ${v.actorId})
        RETURNING id, vehicle_id, challan_number, offence_type, offence_at, location_text, amount_paise,
                  due_on::text AS due_on, status, liability, created_at`,
  );

export const updateFine = (
  tx: Tx,
  id: string,
  v: {
    status?: string;
    liability?: string;
    paidAt?: string | null;
    lessonId?: string | null;
    usageLogId?: string | null;
    attributedInstructorId?: string | null;
    attributedLearnerId?: string | null;
    attributedUserId?: string | null;
    notes?: string | null;
    actorId: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`UPDATE traffic_fines SET
          status = COALESCE(${v.status ?? null}::fine_status, status),
          liability = COALESCE(${v.liability ?? null}::fine_liability, liability),
          paid_at = CASE WHEN ${v.paidAt !== undefined} THEN ${v.paidAt ?? null}::timestamptz ELSE paid_at END,
          lesson_id = CASE WHEN ${v.lessonId !== undefined} THEN ${v.lessonId ?? null} ELSE lesson_id END,
          usage_log_id = CASE WHEN ${v.usageLogId !== undefined} THEN ${v.usageLogId ?? null} ELSE usage_log_id END,
          attributed_instructor_id = CASE WHEN ${v.attributedInstructorId !== undefined} THEN ${v.attributedInstructorId ?? null} ELSE attributed_instructor_id END,
          attributed_learner_id = CASE WHEN ${v.attributedLearnerId !== undefined} THEN ${v.attributedLearnerId ?? null} ELSE attributed_learner_id END,
          attributed_user_id = CASE WHEN ${v.attributedUserId !== undefined} THEN ${v.attributedUserId ?? null} ELSE attributed_user_id END,
          notes = CASE WHEN ${v.notes !== undefined} THEN ${v.notes ?? null} ELSE notes END,
          updated_by = ${v.actorId}
        WHERE id = ${id}
        RETURNING id, vehicle_id, challan_number, offence_type, offence_at, location_text, amount_paise,
                  due_on::text AS due_on, status, liability, lesson_id, usage_log_id,
                  attributed_instructor_id, attributed_learner_id, attributed_user_id, paid_at, notes`,
  );

export const findLessonAtTime = (tx: Tx, vehicleId: string, offenceAt: string) =>
  one<{
    id: string;
    instructor_id: string;
    instructor_user_id: string;
    instructor_name: string;
    learner_id: string;
    learner_name: string;
    starts_at: string | Date;
    ends_at: string | Date;
  }>(
    tx,
    sql`SELECT l.id, l.instructor_id, i.user_id AS instructor_user_id, iu.full_name AS instructor_name,
               l.learner_id, le.full_name AS learner_name, l.starts_at, l.ends_at
        FROM lessons l
        JOIN instructors i ON i.id = l.instructor_id AND i.tenant_id = l.tenant_id
        JOIN users iu ON iu.id = i.user_id
        JOIN learners le ON le.id = l.learner_id AND le.tenant_id = l.tenant_id
        WHERE l.vehicle_id = ${vehicleId}
          AND l.status NOT IN ('cancelled', 'late_cancelled')
          AND l.during @> ${offenceAt}::timestamptz
        ORDER BY l.starts_at DESC
        LIMIT 1`,
  );

export const findUsageLogAtTime = (tx: Tx, vehicleId: string, offenceAt: string) =>
  one<{
    id: string;
    driver_user_id: string;
    driver_name: string;
    purpose: string;
    started_at: string | Date;
    ended_at: string | Date | null;
  }>(
    tx,
    sql`SELECT u.id, u.driver_user_id, usr.full_name AS driver_name, u.purpose, u.started_at, u.ended_at
        FROM vehicle_usage_logs u
        JOIN users usr ON usr.id = u.driver_user_id
        WHERE u.vehicle_id = ${vehicleId}
          AND tstzrange(u.started_at, u.ended_at, '[)') @> ${offenceAt}::timestamptz
        ORDER BY u.started_at DESC
        LIMIT 1`,
  );

export const findNearestLessons = async (tx: Tx, vehicleId: string, offenceAt: string) => {
  const before = await one<{
    id: string;
    starts_at: string | Date;
    ends_at: string | Date;
    instructor_name: string;
    learner_name: string;
  }>(
    tx,
    sql`SELECT l.id, l.starts_at, l.ends_at, iu.full_name AS instructor_name, le.full_name AS learner_name
        FROM lessons l
        JOIN instructors i ON i.id = l.instructor_id AND i.tenant_id = l.tenant_id
        JOIN users iu ON iu.id = i.user_id
        JOIN learners le ON le.id = l.learner_id AND le.tenant_id = l.tenant_id
        WHERE l.vehicle_id = ${vehicleId}
          AND l.status NOT IN ('cancelled', 'late_cancelled')
          AND l.ends_at <= ${offenceAt}::timestamptz
        ORDER BY l.ends_at DESC
        LIMIT 1`,
  );
  const after = await one<{
    id: string;
    starts_at: string | Date;
    ends_at: string | Date;
    instructor_name: string;
    learner_name: string;
  }>(
    tx,
    sql`SELECT l.id, l.starts_at, l.ends_at, iu.full_name AS instructor_name, le.full_name AS learner_name
        FROM lessons l
        JOIN instructors i ON i.id = l.instructor_id AND i.tenant_id = l.tenant_id
        JOIN users iu ON iu.id = i.user_id
        JOIN learners le ON le.id = l.learner_id AND le.tenant_id = l.tenant_id
        WHERE l.vehicle_id = ${vehicleId}
          AND l.status NOT IN ('cancelled', 'late_cancelled')
          AND l.starts_at >= ${offenceAt}::timestamptz
        ORDER BY l.starts_at ASC
        LIMIT 1`,
  );
  return { before: before ?? null, after: after ?? null };
};
