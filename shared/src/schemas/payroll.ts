import { z } from 'zod';
import { dateSchema, paiseSchema } from './common';

export const createPayrollPeriodSchema = z
  .object({ periodStart: dateSchema, periodEnd: dateSchema })
  .refine((v) => v.periodEnd >= v.periodStart, {
    message: 'The period cannot end before it starts.',
    path: ['periodEnd'],
  });

export const payrollListQuerySchema = z.object({
  mine: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

/** A bonus is added to the pay; the others come off it. */
export const payrollAdjustmentSchema = z.object({
  type: z.enum(['bonus', 'deduction', 'fine_recovery']),
  amountPaise: paiseSchema.refine((n) => n > 0, 'The amount must be more than zero.'),
  description: z.string().trim().min(3).max(200),
});

export const payPayrollEntrySchema = z.object({
  reference: z.string().trim().min(2).max(80).nullable().default(null),
});
