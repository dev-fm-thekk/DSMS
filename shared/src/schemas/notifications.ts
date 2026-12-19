import { z } from 'zod';
import { enumValues } from '../enums';
import { paginationQuerySchema } from './common';

export const notificationChannelSchema = z.enum(enumValues('notification_channel'));
export const notificationTypeSchema = z.enum(enumValues('notification_type'));
export const notificationStatusSchema = z.enum(enumValues('notification_status'));

export const listNotificationsQuerySchema = paginationQuerySchema.extend({
  unreadOnly: z
    .enum(['true', 'false', '1', '0'])
    .transform((v) => v === 'true' || v === '1')
    .optional(),
  channel: notificationChannelSchema.optional(),
});

export const registerPushSubscriptionSchema = z.object({
  endpoint: z.string().url().max(2000),
  p256dh: z.string().min(1).max(500),
  auth: z.string().min(1).max(500),
  userAgent: z.string().max(500).optional(),
});

export const notificationPreferenceItemSchema = z.object({
  type: notificationTypeSchema,
  channel: notificationChannelSchema,
  enabled: z.boolean(),
});

export const putNotificationPreferencesSchema = z.object({
  preferences: z.array(notificationPreferenceItemSchema).min(1),
});

export type RegisterPushSubscriptionInput = z.infer<typeof registerPushSubscriptionSchema>;
export type PutNotificationPreferencesInput = z.infer<typeof putNotificationPreferencesSchema>;
