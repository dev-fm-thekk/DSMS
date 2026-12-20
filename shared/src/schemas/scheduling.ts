import { z } from 'zod';
import { enumValues } from '../enums';
import { dateSchema, idSchema, isoDateTimeSchema, paginationQuerySchema } from './common';

export const lessonTypeSchema = z.enum(enumValues('lesson_type'));
export const lessonStatusSchema = z.enum(enumValues('lesson_status'));
export const genderPreferenceSchema = z.enum(enumValues('gender_preference'));
export const bookingChannelSchema = z.enum(enumValues('booking_channel'));
export const cancellationReasonSchema = z.enum(enumValues('cancellation_reason'));
export const classTypeSchema = z.enum(enumValues('class_type'));
export const classSessionStatusSchema = z.enum(enumValues('class_session_status'));
export const attendanceStatusSchema = z.enum(enumValues('attendance_status'));
export const disruptionStatusSchema = z.enum(enumValues('disruption_status'));
export const disruptionTypeSchema = z.enum(enumValues('disruption_type'));
export const impactResolutionSchema = z.enum(enumValues('impact_resolution'));

export const availabilityQuerySchema = z.object({
  date: dateSchema,
  enrollmentId: idSchema.optional(),
  learnerId: idSchema.optional(),
  lessonType: lessonTypeSchema.optional(),
  vehicleType: z.enum(enumValues('vehicle_type')).optional(),
  durationMinutes: z.coerce.number().int().min(15).max(180).optional(),
  preferredInstructorGender: genderPreferenceSchema.default('any'),
  pickup: z
    .enum(['true', 'false', '1', '0'])
    .transform((v) => v === 'true' || v === '1')
    .default(false),
  instructorId: idSchema.optional(),
  vehicleId: idSchema.optional(),
  selfService: z
    .enum(['true', 'false', '1', '0'])
    .transform((v) => v === 'true' || v === '1')
    .optional(),
});

export const dayScheduleQuerySchema = z.object({
  date: dateSchema,
});

export const listLessonsQuerySchema = paginationQuerySchema.extend({
  learnerId: idSchema.optional(),
  instructorId: idSchema.optional(),
  vehicleId: idSchema.optional(),
  enrollmentId: idSchema.optional(),
  lessonType: lessonTypeSchema.optional(),
  status: lessonStatusSchema.optional(),
  from: isoDateTimeSchema.optional(),
  to: isoDateTimeSchema.optional(),
});

export const bookLessonSchema = z
  .object({
    lessonType: lessonTypeSchema,
    learnerId: idSchema,
    enrollmentId: idSchema.optional(),
    enquiryId: idSchema.optional(),
    rtoTestId: idSchema.optional(),
    instructorId: idSchema,
    vehicleId: idSchema,
    startsAt: isoDateTimeSchema,
    endsAt: isoDateTimeSchema,
    pickupRequired: z.boolean().default(false),
    pickupAddressId: idSchema.optional(),
    bookingChannel: bookingChannelSchema.optional(),
    acceptExtraCharge: z.boolean().default(false),
  })
  .refine((v) => new Date(v.endsAt) > new Date(v.startsAt), {
    message: 'endsAt must be after startsAt',
    path: ['endsAt'],
  });

export const updateLessonSchema = z.object({
  pickupRequired: z.boolean().optional(),
  pickupAddressId: idSchema.nullable().optional(),
  instructorId: idSchema.optional(),
  vehicleId: idSchema.optional(),
});

export const moveLessonSchema = z
  .object({
    startsAt: isoDateTimeSchema,
    endsAt: isoDateTimeSchema,
    instructorId: idSchema.optional(),
    vehicleId: idSchema.optional(),
    overrideCutoff: z.boolean().default(false),
    reason: z.string().trim().max(500).optional(),
  })
  .refine((v) => new Date(v.endsAt) > new Date(v.startsAt), {
    message: 'endsAt must be after startsAt',
    path: ['endsAt'],
  });

export const cancelLessonSchema = z.object({
  reason: cancellationReasonSchema.default('learner_request'),
  note: z.string().trim().max(500).optional(),
});

export const startLessonSchema = z.object({
  startOdometerKm: z.number().int().min(0).optional(),
});

export const completeLessonSchema = z.object({
  endOdometerKm: z.number().int().min(0).optional(),
});

export const waiveLessonSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export const listClassSessionsQuerySchema = paginationQuerySchema.extend({
  status: classSessionStatusSchema.optional(),
  instructorId: idSchema.optional(),
  from: isoDateTimeSchema.optional(),
  to: isoDateTimeSchema.optional(),
});

export const createClassSessionSchema = z
  .object({
    classType: classTypeSchema,
    title: z.string().trim().min(2).max(160),
    instructorId: idSchema,
    startsAt: isoDateTimeSchema,
    endsAt: isoDateTimeSchema,
    capacity: z.number().int().min(1).max(60),
    location: z.string().trim().max(200).optional(),
  })
  .refine((v) => new Date(v.endsAt) > new Date(v.startsAt), {
    message: 'endsAt must be after startsAt',
    path: ['endsAt'],
  });

export const updateClassSessionSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  status: classSessionStatusSchema.optional(),
  location: z.string().trim().max(200).nullable().optional(),
  capacity: z.number().int().min(1).max(60).optional(),
});

export const putClassAttendanceSchema = z.object({
  entries: z
    .array(
      z.object({
        learnerId: idSchema,
        enrollmentId: idSchema,
        status: attendanceStatusSchema,
      }),
    )
    .min(1),
});

export const listDisruptionsQuerySchema = paginationQuerySchema.extend({
  status: disruptionStatusSchema.optional(),
  disruptionType: disruptionTypeSchema.optional(),
});

export const applyDisruptionActionSchema = z.object({
  lessonId: idSchema,
  resolution: z.enum(['instructor_reassigned', 'vehicle_reassigned', 'rescheduled', 'cancelled']),
  instructorId: idSchema.optional(),
  vehicleId: idSchema.optional(),
  startsAt: isoDateTimeSchema.optional(),
  endsAt: isoDateTimeSchema.optional(),
  reason: z.string().trim().max(500).optional(),
});

export const applyDisruptionSchema = z.object({
  applySuggestions: z.boolean().default(false),
  actions: z.array(applyDisruptionActionSchema).default([]),
});

export type BookLessonInput = z.infer<typeof bookLessonSchema>;
export type MoveLessonInput = z.infer<typeof moveLessonSchema>;
export type CancelLessonInput = z.infer<typeof cancelLessonSchema>;
export type ApplyDisruptionInput = z.infer<typeof applyDisruptionSchema>;
