import { z } from 'zod';
import { dateSchema } from './common';

export const DASHBOARD_PERIODS = ['today', 'week', 'month'] as const;
export const dashboardQuerySchema = z.object({
  period: z.enum(DASHBOARD_PERIODS).default('today'),
});

export const REPORT_NAMES = ['revenue', 'payments', 'dues'] as const;
export type ReportName = (typeof REPORT_NAMES)[number];

const range = {
  /** school-local dates, inclusive. Default: the last 30 days */
  from: dateSchema.optional(),
  to: dateSchema.optional(),
};
const rangeOk = (v: { from?: string; to?: string }) => !v.from || !v.to || v.from <= v.to;

export const reportQuerySchema = z
  .object({ ...range, format: z.enum(['json', 'csv', 'pdf']).default('json') })
  .refine(rangeOk, { message: '"from" must not be after "to".', path: ['from'] });

export const shareReportSchema = z
  .object({
    report: z.enum(REPORT_NAMES),
    ...range,
    /** how long the link works */
    ttlHours: z
      .number()
      .int()
      .min(1)
      .max(24 * 30)
      .default(72),
  })
  .refine(rangeOk, { message: '"from" must not be after "to".', path: ['from'] });
export type ShareReportInput = z.infer<typeof shareReportSchema>;

export const sharedReportQuerySchema = z.object({
  format: z.enum(['json', 'csv', 'pdf']).default('json'),
});
