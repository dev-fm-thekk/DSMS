import { z } from 'zod';
import { ENUMS } from '../enums';
import { paiseSchema } from './common';

const courseVehicleTypes = ['car', 'scooter'] as const; // a course is never taught on a simulator alone
export const courseComponentTypeSchema = z.enum(ENUMS.course_component_type);
export const LESSON_DURATIONS = [30, 45, 60, 90] as const;

/** Components that are a quantity of sessions vs. simple inclusions. */
export const COUNTED_COMPONENTS = [
  'practical_lesson',
  'theory_class',
  'road_signs_class',
  'simulator_session',
] as const;

export const courseComponentSchema = z.object({
  type: courseComponentTypeSchema,
  quantity: z.number().int().min(1).max(200).nullable(),
  durationMinutes: z.number().int().min(5).max(240).nullable(),
});
export type CourseComponent = z.infer<typeof courseComponentSchema>;

const lessonDurationSchema = z
  .number()
  .int()
  .refine(
    (d) => (LESSON_DURATIONS as readonly number[]).includes(d),
    'Use 30, 45, 60 or 90 minutes.',
  );

/** Every field required, no defaults: the shape of a course as stored. */
const baseFields = {
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{2,30}$/, 'Use 2–30 capital letters, digits or underscores.'),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).nullable(),
  vehicleType: z.enum(courseVehicleTypes),
  licenceClass: z.enum(ENUMS.licence_class).nullable(),
  pricingModel: z.enum(ENUMS.course_pricing_model),
  /** package price, or price per lesson for per-session courses. Includes GST when the school's setting says so. */
  pricePaise: paiseSchema,
  /** price of a lesson after the package is used up (packages only) */
  extraLessonPricePaise: paiseSchema.nullable(),
  lessonDurationMinutes: lessonDurationSchema,
  validityDays: z.number().int().min(1).max(1000).nullable(),
  minAgeYears: z.number().int().min(16).max(21),
  requiresDrivingLicence: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0).max(1000),
  components: z.array(courseComponentSchema).max(20),
};

/** Rules that depend on several fields together. */
function courseRules<T extends z.ZodType<Record<string, unknown>>>(schema: T): T {
  return schema.superRefine((c, ctx) => {
    const v = c as Partial<z.infer<z.ZodObject<typeof baseFields>>>;
    if (
      v.pricingModel === 'package' &&
      'extraLessonPricePaise' in v &&
      v.extraLessonPricePaise == null
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['extraLessonPricePaise'],
        message: 'A package needs the price of an extra lesson.',
      });
    }
    if (v.components) {
      const seen = new Set<string>();
      v.components.forEach((comp, i) => {
        if (seen.has(comp.type))
          ctx.addIssue({
            code: 'custom',
            path: ['components', i, 'type'],
            message: 'Each component can be listed once.',
          });
        seen.add(comp.type);
        const counted = (COUNTED_COMPONENTS as readonly string[]).includes(comp.type);
        if (counted && (comp.quantity == null || comp.durationMinutes == null)) {
          ctx.addIssue({
            code: 'custom',
            path: ['components', i],
            message: 'Sessions need a quantity and a duration.',
          });
        }
      });
    }
  }) as unknown as T;
}

/** Creating: sensible defaults for everything optional. */
export const createCourseSchema = courseRules(
  z.object({
    ...baseFields,
    description: baseFields.description.default(null),
    licenceClass: baseFields.licenceClass.default(null),
    extraLessonPricePaise: baseFields.extraLessonPricePaise.default(null),
    validityDays: baseFields.validityDays.default(null),
    minAgeYears: baseFields.minAgeYears.default(18),
    requiresDrivingLicence: baseFields.requiresDrivingLicence.default(false),
    isActive: baseFields.isActive.default(true),
    sortOrder: baseFields.sortOrder.default(0),
    components: baseFields.components.default([]),
  }),
);
export type CreateCourseInput = z.infer<typeof createCourseSchema>;

/** Updating: ONLY the fields that were sent. No defaults here, so an omitted field is never reset. */
const { code: _code, ...updatableFields } = baseFields;
export const updateCourseSchema = courseRules(
  z
    .object(updatableFields)
    .partial()
    .extend({ priceChangeReason: z.string().trim().max(300).optional() })
    .refine((v) => Object.keys(v).length > 0, 'Nothing to update.'),
);
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;

export const courseListQuerySchema = z.object({
  includeInactive: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

const priceBreakdownSchema = z.object({
  gstRateBps: z.number().int(),
  pricesIncludeGst: z.boolean(),
  /** what the learner pays */
  totalPaise: z.number().int(),
  taxableValuePaise: z.number().int(),
  cgstPaise: z.number().int(),
  sgstPaise: z.number().int(),
});

export const courseSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  vehicleType: z.enum(courseVehicleTypes),
  licenceClass: z.enum(ENUMS.licence_class).nullable(),
  pricingModel: z.enum(ENUMS.course_pricing_model),
  pricePaise: z.number().int(),
  extraLessonPricePaise: z.number().int().nullable(),
  lessonDurationMinutes: z.number().int(),
  validityDays: z.number().int().nullable(),
  minAgeYears: z.number().int(),
  requiresDrivingLicence: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.number().int(),
  components: z.array(courseComponentSchema),
  priceBreakdown: priceBreakdownSchema,
  archivedAt: z.iso.datetime({ offset: true }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});
export type Course = z.infer<typeof courseSchema>;

export const coursePriceHistoryEntrySchema = z.object({
  pricePaise: z.number().int(),
  extraLessonPricePaise: z.number().int().nullable(),
  pricesIncludeGst: z.boolean(),
  effectiveFrom: z.iso.datetime({ offset: true }),
  changeReason: z.string().nullable(),
  changedBy: z.uuid(),
});
export type CoursePriceHistoryEntry = z.infer<typeof coursePriceHistoryEntrySchema>;
