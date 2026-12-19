import { z } from 'zod';
import { enumValues } from '../enums';
import {
  emailSchema,
  phoneInputSchema,
  dateSchema,
  idSchema,
  isoDateTimeSchema,
  paiseSchema,
  paginationQuerySchema,
} from './common';

export const vehicleTypeSchema = z.enum(enumValues('vehicle_type'));
export const genderSchema = z.enum(enumValues('gender'));
export const employmentTypeSchema = z.enum(enumValues('employment_type'));
export const instructorStatusSchema = z.enum(enumValues('instructor_status'));
export const leaveTypeSchema = z.enum(enumValues('leave_type'));
export const leaveStatusSchema = z.enum(enumValues('leave_status'));

export const listInstructorsQuerySchema = paginationQuerySchema.extend({
  status: instructorStatusSchema.optional(),
  vehicleType: vehicleTypeSchema.optional(),
  gender: genderSchema.optional(),
});

export const createInstructorSchema = z
  .object({
    /** an existing member of the school; or send `person` to add someone new */
    userId: idSchema.optional(),
    /** a new person: they get a login to this school (phone + one-time code) with the instructor role */
    person: z
      .object({
        fullName: z.string().trim().min(2).max(120),
        phone: phoneInputSchema,
        email: emailSchema.optional(),
      })
      .optional(),
    employeeCode: z.string().trim().min(1).max(20),
    gender: genderSchema,
    drivingLicenceNumber: z.string().trim().min(3).max(20),
    drivingLicenceExpiresOn: dateSchema,
    instructorCertificateNo: z.string().trim().max(30).optional(),
    employmentType: employmentTypeSchema.default('full_time'),
    joinedOn: dateSchema,
    bio: z.string().trim().max(1000).optional(),
    vehicleTypes: z.array(vehicleTypeSchema).min(1),
    hourlyRatePaise: paiseSchema.positive().optional(),
  })
  .refine((v) => Boolean(v.userId) !== Boolean(v.person), {
    message: 'Send either userId or person.',
    path: ['person'],
  });

export const updateInstructorSchema = z.object({
  gender: genderSchema.optional(),
  drivingLicenceNumber: z.string().trim().min(3).max(20).optional(),
  drivingLicenceExpiresOn: dateSchema.optional(),
  instructorCertificateNo: z.string().trim().max(30).nullable().optional(),
  employmentType: employmentTypeSchema.optional(),
  status: instructorStatusSchema.optional(),
  leftOn: dateSchema.nullable().optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
  vehicleTypes: z.array(vehicleTypeSchema).min(1).optional(),
});

export const rosterAssignmentInputSchema = z.object({
  shiftTemplateId: idSchema,
  weekday: z.number().int().min(1).max(7),
  effectiveFrom: dateSchema,
  effectiveTo: dateSchema.nullable().optional(),
});

export const replaceRosterSchema = z.object({
  assignments: z.array(rosterAssignmentInputSchema),
});

export const createPayRateSchema = z.object({
  hourlyRatePaise: paiseSchema.positive(),
  effectiveFrom: dateSchema,
  effectiveTo: dateSchema.nullable().optional(),
});

export const listLeavesQuerySchema = paginationQuerySchema.extend({
  instructorId: idSchema.optional(),
  status: leaveStatusSchema.optional(),
  from: isoDateTimeSchema.optional(),
  to: isoDateTimeSchema.optional(),
});

export const createLeaveSchema = z
  .object({
    instructorId: idSchema.optional(),
    leaveType: leaveTypeSchema,
    startsAt: isoDateTimeSchema,
    endsAt: isoDateTimeSchema,
    reason: z.string().trim().max(500).optional(),
  })
  .refine((v) => new Date(v.endsAt) > new Date(v.startsAt), {
    message: 'endsAt must be after startsAt',
    path: ['endsAt'],
  });

export const decideLeaveSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export type CreateInstructorInput = z.infer<typeof createInstructorSchema>;
export type UpdateInstructorInput = z.infer<typeof updateInstructorSchema>;
export type ReplaceRosterInput = z.infer<typeof replaceRosterSchema>;
export type CreateLeaveInput = z.infer<typeof createLeaveSchema>;
