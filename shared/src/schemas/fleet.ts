import { z } from 'zod';
import { enumValues } from '../enums';
import {
  dateSchema,
  idSchema,
  isoDateTimeSchema,
  paiseSchema,
  paginationQuerySchema,
} from './common';

export const fuelTypeSchema = z.enum(enumValues('fuel_type'));
export const transmissionTypeSchema = z.enum(enumValues('transmission_type'));
export const vehicleStatusSchema = z.enum(enumValues('vehicle_status'));
export const vehicleDocumentTypeSchema = z.enum(enumValues('vehicle_document_type'));
export const serviceTypeSchema = z.enum(enumValues('service_type'));
export const serviceStatusSchema = z.enum(enumValues('service_status'));
export const fuelUnitSchema = z.enum(enumValues('fuel_unit'));
export const incidentTypeSchema = z.enum(enumValues('incident_type'));
export const incidentSeveritySchema = z.enum(enumValues('incident_severity'));
export const incidentStatusSchema = z.enum(enumValues('incident_status'));
export const trafficOffenceTypeSchema = z.enum(enumValues('traffic_offence_type'));
export const fineStatusSchema = z.enum(enumValues('fine_status'));
export const fineLiabilitySchema = z.enum(enumValues('fine_liability'));
export const vehicleUsagePurposeSchema = z.enum(enumValues('vehicle_usage_purpose'));
export const paymentMethodSchema = z.enum(enumValues('payment_method'));

export const listVehiclesQuerySchema = paginationQuerySchema.extend({
  vehicleType: z.enum(enumValues('vehicle_type')).optional(),
  status: vehicleStatusSchema.optional(),
});

export const createVehicleSchema = z.object({
  displayName: z.string().trim().min(1).max(30),
  vehicleType: z.enum(enumValues('vehicle_type')),
  registrationNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6,12}$/, 'Use 6–12 uppercase letters/digits without spaces')
    .optional(),
  make: z.string().trim().max(60).optional(),
  model: z.string().trim().max(60).optional(),
  manufactureYear: z.number().int().min(1990).max(2100).optional(),
  colour: z.string().trim().max(40).optional(),
  fuelType: fuelTypeSchema,
  transmission: transmissionTypeSchema.optional(),
  isDualControl: z.boolean().default(false),
  odometerKm: z.number().int().min(0).default(0),
  purchasedOn: dateSchema.optional(),
  purchasePricePaise: paiseSchema.optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const updateVehicleSchema = z.object({
  displayName: z.string().trim().min(1).max(30).optional(),
  registrationNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6,12}$/)
    .nullable()
    .optional(),
  make: z.string().trim().max(60).nullable().optional(),
  model: z.string().trim().max(60).nullable().optional(),
  manufactureYear: z.number().int().min(1990).max(2100).nullable().optional(),
  colour: z.string().trim().max(40).nullable().optional(),
  fuelType: fuelTypeSchema.optional(),
  transmission: transmissionTypeSchema.nullable().optional(),
  isDualControl: z.boolean().optional(),
  status: vehicleStatusSchema.optional(),
  odometerKm: z.number().int().min(0).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const createVehicleDocumentSchema = z.object({
  documentType: vehicleDocumentTypeSchema,
  documentNumber: z.string().trim().max(50).optional(),
  issuer: z.string().trim().max(120).optional(),
  issuedOn: dateSchema.optional(),
  expiresOn: dateSchema.optional(),
  costPaise: paiseSchema.optional(),
  fileId: idSchema.optional(),
});

export const createVehicleServiceSchema = z.object({
  serviceType: serviceTypeSchema,
  status: serviceStatusSchema.default('scheduled'),
  incidentId: idSchema.optional(),
  scheduledFor: dateSchema.optional(),
  startedAt: isoDateTimeSchema.optional(),
  completedAt: isoDateTimeSchema.optional(),
  odometerKm: z.number().int().min(0).optional(),
  vendorName: z.string().trim().max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  costPaise: paiseSchema.default(0),
  billFileId: idSchema.optional(),
  nextDueOn: dateSchema.optional(),
  nextDueOdometerKm: z.number().int().min(0).optional(),
});

export const updateVehicleServiceSchema = z.object({
  status: serviceStatusSchema.optional(),
  startedAt: isoDateTimeSchema.nullable().optional(),
  completedAt: isoDateTimeSchema.nullable().optional(),
  odometerKm: z.number().int().min(0).nullable().optional(),
  vendorName: z.string().trim().max(120).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  costPaise: paiseSchema.optional(),
  nextDueOn: dateSchema.nullable().optional(),
  nextDueOdometerKm: z.number().int().min(0).nullable().optional(),
});

export const createFuelLogSchema = z.object({
  filledAt: isoDateTimeSchema.optional(),
  quantity: z.number().positive().max(10000),
  unit: fuelUnitSchema.default('litre'),
  costPaise: paiseSchema.positive(),
  odometerKm: z.number().int().min(0),
  paymentMethod: paymentMethodSchema.optional(),
  receiptFileId: idSchema.optional(),
});

export const createUsageLogSchema = z.object({
  driverUserId: idSchema,
  purpose: vehicleUsagePurposeSchema,
  startedAt: isoDateTimeSchema,
  endedAt: isoDateTimeSchema.nullable().optional(),
  startOdometerKm: z.number().int().min(0).optional(),
  endOdometerKm: z.number().int().min(0).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const reportBreakdownSchema = z.object({
  severity: incidentSeveritySchema.default('high'),
  lessonId: idSchema.optional(),
  locationText: z.string().trim().max(300).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  description: z.string().trim().min(3).max(1000),
  expectedBackAt: isoDateTimeSchema.optional(),
});

export const updateIncidentSchema = z.object({
  status: incidentStatusSchema.optional(),
  severity: incidentSeveritySchema.optional(),
  expectedBackAt: isoDateTimeSchema.nullable().optional(),
  resolutionNotes: z.string().trim().max(1000).nullable().optional(),
  restoreVehicleStatus: z.boolean().optional(),
});

export const listFinesQuerySchema = paginationQuerySchema.extend({
  vehicleId: idSchema.optional(),
  status: fineStatusSchema.optional(),
  liability: fineLiabilitySchema.optional(),
});

export const createFineSchema = z.object({
  vehicleId: idSchema,
  challanNumber: z.string().trim().min(2).max(40),
  offenceType: trafficOffenceTypeSchema,
  offenceAt: isoDateTimeSchema,
  locationText: z.string().trim().max(300).optional(),
  amountPaise: paiseSchema.positive(),
  dueOn: dateSchema.optional(),
  evidenceFileId: idSchema.optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const updateFineSchema = z.object({
  status: fineStatusSchema.optional(),
  liability: fineLiabilitySchema.optional(),
  paidAt: isoDateTimeSchema.nullable().optional(),
  attributedInstructorId: idSchema.nullable().optional(),
  attributedLearnerId: idSchema.nullable().optional(),
  attributedUserId: idSchema.nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;
export type ReportBreakdownInput = z.infer<typeof reportBreakdownSchema>;
export type CreateFineInput = z.infer<typeof createFineSchema>;
