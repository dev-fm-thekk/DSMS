import { z } from 'zod';

export const JOB_NAMES = [
  'outbox.dispatch',
  'notifications.send',
  'lessons.reminders',
  'lessons.auto_no_show_check',
  'fleet.document_expiry',
  'fleet.service_due',
  'licensing.expiry',
  'licensing.dl_eligible',
  'billing.dues',
  'enquiries.follow_ups',
  'maintenance.cleanup',
] as const;

export const jobNameSchema = z.enum(JOB_NAMES);
export type JobName = (typeof JOB_NAMES)[number];

export const runJobBodySchema = z.object({
  jobName: jobNameSchema,
  force: z.boolean().default(true),
});
