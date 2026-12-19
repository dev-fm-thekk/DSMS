import { z } from 'zod';
import { enumValues } from '../enums';
import { idSchema, paginationQuerySchema } from './common';

export const questionCategorySchema = z.enum(enumValues('question_category'));
export const preferredLanguageSchema = z.enum(enumValues('preferred_language'));
export const practiceModeSchema = z.enum(enumValues('practice_mode'));
export const practiceAttemptStatusSchema = z.enum(enumValues('practice_attempt_status'));

export const listQuestionsQuerySchema = paginationQuerySchema.extend({
  category: questionCategorySchema.optional(),
  language: preferredLanguageSchema.optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const questionOptionInputSchema = z.object({
  optionText: z.string().trim().min(1).max(500),
  isCorrect: z.boolean(),
  sortOrder: z.number().int().min(0).max(20).optional(),
});

export const createQuestionSchema = z
  .object({
    category: questionCategorySchema,
    language: preferredLanguageSchema.default('en'),
    questionText: z.string().trim().min(5).max(1000),
    imageFileId: idSchema.optional(),
    explanation: z.string().trim().max(1000).optional(),
    difficulty: z.number().int().min(1).max(3).default(2),
    options: z.array(questionOptionInputSchema).min(2).max(6),
  })
  .refine((v) => v.options.filter((o) => o.isCorrect).length === 1, {
    message: 'Exactly one option must be marked as correct',
    path: ['options'],
  });

export const updateQuestionSchema = z
  .object({
    category: questionCategorySchema.optional(),
    language: preferredLanguageSchema.optional(),
    questionText: z.string().trim().min(5).max(1000).optional(),
    explanation: z.string().trim().max(1000).nullable().optional(),
    difficulty: z.number().int().min(1).max(3).optional(),
    isActive: z.boolean().optional(),
    options: z.array(questionOptionInputSchema).min(2).max(6).optional(),
  })
  .refine((v) => !v.options || v.options.filter((o) => o.isCorrect).length === 1, {
    message: 'Exactly one option must be marked as correct',
    path: ['options'],
  });

export const listAttemptsQuerySchema = paginationQuerySchema.extend({
  learnerId: idSchema.optional(),
  mode: practiceModeSchema.optional(),
  status: practiceAttemptStatusSchema.optional(),
});

export const startPracticeAttemptSchema = z
  .object({
    learnerId: idSchema.optional(),
    mode: practiceModeSchema,
    category: questionCategorySchema.optional(),
    language: preferredLanguageSchema.default('en'),
    questionCount: z.number().int().min(1).max(50).optional(),
  })
  .refine((v) => v.mode !== 'category_practice' || Boolean(v.category), {
    message: 'category is required for category_practice mode',
    path: ['category'],
  });

export const saveAttemptAnswerSchema = z.object({
  selectedOptionId: idSchema,
});

export const listReadinessQuerySchema = paginationQuerySchema.extend({
  llReady: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  dlReady: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
export type StartPracticeAttemptInput = z.infer<typeof startPracticeAttemptSchema>;
