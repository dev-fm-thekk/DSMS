import type { EnumValue } from '@dsms/shared';
import type { Tx } from '@/db/client';
import { one, rows, sql } from '@/db/sql';

export type NotificationChannel = EnumValue<'notification_channel'>;
export type NotificationType = EnumValue<'notification_type'>;
export type NotificationStatus = EnumValue<'notification_status'>;

export interface NotificationRow extends Record<string, unknown> {
  id: string;
  user_id: string | null;
  recipient_phone: string | null;
  channel: NotificationChannel;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown>;
  status: NotificationStatus;
  dedupe_key: string | null;
  scheduled_for: string | Date;
  sent_at: string | Date | null;
  read_at: string | Date | null;
  provider_message_id: string | null;
  failure_reason: string | null;
  attempts: number;
  created_at: string | Date;
}

export const listNotifications = (
  tx: Tx,
  args: {
    userId: string;
    unreadOnly?: boolean;
    channel?: NotificationChannel;
    limit: number;
    offset: number;
  },
) =>
  rows<NotificationRow>(
    tx,
    sql`SELECT id, user_id, recipient_phone, channel, type, title, body, data, status, dedupe_key,
               scheduled_for, sent_at, read_at, provider_message_id, failure_reason, attempts, created_at
        FROM notifications
        WHERE user_id = ${args.userId}
          ${args.channel ? sql`AND channel = ${args.channel}::notification_channel` : sql`AND channel = 'in_app'::notification_channel`}
          ${args.unreadOnly ? sql`AND read_at IS NULL` : sql``}
        ORDER BY created_at DESC, id DESC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const markNotificationRead = (tx: Tx, id: string, userId: string) =>
  one<NotificationRow>(
    tx,
    sql`UPDATE notifications
        SET read_at = COALESCE(read_at, now()),
            status = CASE WHEN status IN ('queued','sent','delivered') THEN 'read'::notification_status ELSE status END
        WHERE id = ${id} AND user_id = ${userId}
        RETURNING id, user_id, recipient_phone, channel, type, title, body, data, status, dedupe_key,
                  scheduled_for, sent_at, read_at, provider_message_id, failure_reason, attempts, created_at`,
  );

export const isChannelEnabled = async (
  tx: Tx,
  userId: string,
  type: NotificationType,
  channel: NotificationChannel,
): Promise<boolean> => {
  const row = await one<{ enabled: boolean }>(
    tx,
    sql`SELECT enabled FROM notification_preferences
        WHERE user_id = ${userId} AND type = ${type}::notification_type AND channel = ${channel}::notification_channel`,
  );
  // enabled by default unless the user explicitly opted out
  return row ? row.enabled : true;
};

export const insertNotification = (
  tx: Tx,
  v: {
    tenantId: string;
    userId?: string | null;
    recipientPhone?: string | null;
    channel: NotificationChannel;
    type: NotificationType;
    title: string;
    body: string;
    data?: Record<string, unknown>;
    dedupeKey?: string | null;
    scheduledFor?: string;
    status?: NotificationStatus;
  },
) =>
  one<NotificationRow>(
    tx,
    sql`INSERT INTO notifications (tenant_id, user_id, recipient_phone, channel, type, title, body, data, status, dedupe_key, scheduled_for)
        VALUES (
          ${v.tenantId}, ${v.userId ?? null}, ${v.recipientPhone ?? null},
          ${v.channel}::notification_channel, ${v.type}::notification_type,
          ${v.title}, ${v.body}, ${JSON.stringify(v.data ?? {})}::jsonb,
          ${v.status ?? 'queued'}::notification_status, ${v.dedupeKey ?? null},
          ${v.scheduledFor ?? new Date().toISOString()}::timestamptz
        )
        ON CONFLICT (tenant_id, dedupe_key) DO NOTHING
        RETURNING id, user_id, recipient_phone, channel, type, title, body, data, status, dedupe_key,
                  scheduled_for, sent_at, read_at, provider_message_id, failure_reason, attempts, created_at`,
  );

export const markNotificationSent = (tx: Tx, id: string, providerMessageId?: string) =>
  tx.execute(
    sql`UPDATE notifications
        SET status = 'sent'::notification_status, sent_at = now(), attempts = attempts + 1,
            provider_message_id = ${providerMessageId ?? null}, failure_reason = NULL
        WHERE id = ${id}`,
  );

export const markNotificationFailed = (tx: Tx, id: string, reason: string) =>
  tx.execute(
    sql`UPDATE notifications
        SET status = 'failed'::notification_status, attempts = attempts + 1, failure_reason = ${reason}
        WHERE id = ${id}`,
  );

export const findQueuedNotifications = (tx: Tx, limit: number) =>
  rows<NotificationRow>(
    tx,
    sql`SELECT id, user_id, recipient_phone, channel, type, title, body, data, status, dedupe_key,
               scheduled_for, sent_at, read_at, provider_message_id, failure_reason, attempts, created_at
        FROM notifications
        WHERE status = 'queued'::notification_status AND scheduled_for <= now() AND attempts < 5
        ORDER BY scheduled_for ASC, created_at ASC
        LIMIT ${limit}`,
  );

export const upsertPushSubscription = (
  tx: Tx,
  v: {
    tenantId: string;
    userId: string;
    endpoint: string;
    p256dh: string;
    auth: string;
    userAgent?: string;
  },
) =>
  one<{ id: string; endpoint: string; user_id: string; created_at: string | Date }>(
    tx,
    sql`INSERT INTO push_subscriptions (tenant_id, user_id, endpoint, p256dh, auth, user_agent)
        VALUES (${v.tenantId}, ${v.userId}, ${v.endpoint}, ${v.p256dh}, ${v.auth}, ${v.userAgent ?? null})
        ON CONFLICT (tenant_id, endpoint) DO UPDATE
          SET user_id = EXCLUDED.user_id,
              p256dh = EXCLUDED.p256dh,
              auth = EXCLUDED.auth,
              user_agent = EXCLUDED.user_agent,
              last_used_at = now()
        RETURNING id, endpoint, user_id, created_at`,
  );

export const deletePushSubscription = (tx: Tx, id: string, userId: string) =>
  one<{ id: string }>(
    tx,
    sql`DELETE FROM push_subscriptions WHERE id = ${id} AND user_id = ${userId} RETURNING id`,
  );

export const listPreferences = (tx: Tx, userId: string) =>
  rows<{ type: NotificationType; channel: NotificationChannel; enabled: boolean }>(
    tx,
    sql`SELECT type, channel, enabled FROM notification_preferences WHERE user_id = ${userId} ORDER BY type, channel`,
  );

export const upsertPreference = (
  tx: Tx,
  v: {
    tenantId: string;
    userId: string;
    type: NotificationType;
    channel: NotificationChannel;
    enabled: boolean;
  },
) =>
  tx.execute(
    sql`INSERT INTO notification_preferences (tenant_id, user_id, type, channel, enabled)
        VALUES (${v.tenantId}, ${v.userId}, ${v.type}::notification_type, ${v.channel}::notification_channel, ${v.enabled})
        ON CONFLICT (user_id, type, channel) DO UPDATE SET enabled = EXCLUDED.enabled`,
  );

export const lookupUserPhone = async (tx: Tx, userId: string): Promise<string | null> => {
  const row = await one<{ phone: string | null }>(
    tx,
    sql`SELECT phone FROM users WHERE id = ${userId} AND deleted_at IS NULL`,
  );
  return row?.phone ?? null;
};
