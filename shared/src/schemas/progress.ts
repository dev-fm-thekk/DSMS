import { z } from 'zod';
import { enumValues } from '../enums';
import { idSchema, paginationQuerySchema } from './common';

export const skillCategorySchema = z.enum(enumValues('skill_category'));
export const skillLevelSchema = z.enum(enumValues('skill_level'));

export const listSkillsQuerySchema = z.object({
  vehicleType: z.enum(enumValues('vehicle_type')).optional(),
  category: skillCategorySchema.optional(),
  includeInactive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const createSkillSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{2,40}$/),
  name: z.string().trim().min(2).max(120),
  category: skillCategorySchema,
  vehicleType: z.enum(enumValues('vehicle_type')),
  isCoreForTest: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  description: z.string().trim().max(500).optional(),
});

export const lessonReportSkillSchema = z.object({
  skillId: idSchema,
  level: skillLevelSchema,
  notes: z.string().trim().max(500).optional(),
});

export const submitLessonReportSchema = z.object({
  clientGeneratedId: idSchema,
  summary: z.string().trim().max(2000).optional(),
  overallRating: z.number().int().min(1).max(5),
  learnerConfidence: z.number().int().min(1).max(5).optional(),
  focusNextLesson: z.string().trim().max(1000).optional(),
  recommendsTestReadiness: z.boolean().default(false),
  visibleToLearner: z.boolean().default(true),
  skills: z.array(lessonReportSkillSchema).default([]),
});

export const listReportsQuerySchema = paginationQuerySchema;

export type SubmitLessonReportInput = z.infer<typeof submitLessonReportSchema>;
