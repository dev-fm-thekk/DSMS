import { withTenant, type Tx } from '@/db/client';
import { AppError } from '@/core/errors/app-error';
import { buildPage, decodeOffsetCursor } from '@/core/http/pagination';
import { getSmsSender } from '@/integrations/sms';
import { logger } from '@/core/logger';
import * as repo from './notifications.repository';
import type {
  NotificationChannel,
  NotificationRow,
  NotificationType,
} from './notifications.repository';

const toDto = (r: NotificationRow) => ({
  id: r.id,
  userId: r.user_id,
  recipientPhone: r.recipient_phone,
  channel: r.channel,
  type: r.type,
  title: r.title,
  body: r.body,
  data: r.data,
  status: r.status,
  scheduledFor: new Date(r.scheduled_for).toISOString(),
  sentAt: r.sent_at ? new Date(r.sent_at).toISOString() : null,
  readAt: r.read_at ? new Date(r.read_at).toISOString() : null,
  createdAt: new Date(r.created_at).toISOString(),
});

export interface CreateNotificationInput {
  userId?: string | null;
  recipientPhone?: string | null;
  channel: NotificationChannel;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  dedupeKey?: string | null;
  scheduledFor?: string;
  /** when true, attempts immediate delivery for sms/whatsapp/in_app */
  dispatchNow?: boolean;
}

async function deliver(tx: Tx, row: NotificationRow): Promise<void> {
  if (row.channel === 'in_app') {
    await repo.markNotificationSent(tx, row.id);
    return;
  }
  if (row.channel === 'sms' || row.channel === 'whatsapp') {
    const phone =
      row.recipient_phone ?? (row.user_id ? await repo.lookupUserPhone(tx, row.user_id) : null);
    if (!phone) {
      await repo.markNotificationFailed(tx, row.id, 'No phone number available for recipient');
      return;
    }
    try {
      await getSmsSender().send(phone, `${row.title}: ${row.body}`);
      await repo.markNotificationSent(tx, row.id, `console-${row.id}`);
    } catch (err) {
      await repo.markNotificationFailed(
        tx,
        row.id,
        err instanceof Error ? err.message : 'SMS failed',
      );
    }
    return;
  }
  // push/email dev fallback: mark sent and log
  logger().info(
    { notificationId: row.id, channel: row.channel, userId: row.user_id },
    '[notify] dispatched',
  );
  await repo.markNotificationSent(tx, row.id, `dev-${row.channel}-${row.id}`);
}

/**
 * Create a notification inside an existing tenant transaction.
 * Respects user notification preferences and dedupe keys.
 */
export async function createNotification(
  tx: Tx,
  tenantId: string,
  input: CreateNotificationInput,
): Promise<NotificationRow | null> {
  if (!input.userId && !input.recipientPhone) return null;
  if (input.userId) {
    const enabled = await repo.isChannelEnabled(tx, input.userId, input.type, input.channel);
    if (!enabled) return null;
  }
  const phone =
    input.recipientPhone ??
    (input.userId && (input.channel === 'sms' || input.channel === 'whatsapp')
      ? await repo.lookupUserPhone(tx, input.userId)
      : null);
  const created = await repo.insertNotification(tx, {
    tenantId,
    userId: input.userId,
    recipientPhone: phone,
    channel: input.channel,
    type: input.type,
    title: input.title,
    body: input.body,
    data: input.data,
    dedupeKey: input.dedupeKey,
    scheduledFor: input.scheduledFor,
    status: input.channel === 'in_app' ? 'sent' : 'queued',
  });
  if (!created) return null;
  if (input.channel === 'in_app') {
    await repo.markNotificationSent(tx, created.id);
    return { ...created, status: 'sent' };
  }
  if (input.dispatchNow) {
    await deliver(tx, created);
  }
  return created;
}

/** Send a notification across one or more channels to a list of users. */
export async function notifyUsers(
  tx: Tx,
  tenantId: string,
  userIds: readonly string[],
  payload: Omit<CreateNotificationInput, 'userId' | 'recipientPhone' | 'channel'> & {
    channels?: NotificationChannel[];
  },
): Promise<number> {
  const channels = payload.channels ?? ['in_app'];
  const uniqueIds = [...new Set(userIds.filter(Boolean))];
  let createdCount = 0;
  for (const userId of uniqueIds) {
    for (const channel of channels) {
      const dedupeKey = payload.dedupeKey ? `${payload.dedupeKey}:${userId}:${channel}` : undefined;
      const row = await createNotification(tx, tenantId, {
        ...payload,
        userId,
        channel,
        dedupeKey,
      });
      if (row) createdCount++;
    }
  }
  return createdCount;
}

/** Dispatch queued notifications for the active tenant transaction (used by jobs worker). */
export async function dispatchQueuedNotifications(tx: Tx, limit = 50): Promise<number> {
  const queued = await repo.findQueuedNotifications(tx, limit);
  for (const row of queued) {
    await deliver(tx, row);
  }
  return queued.length;
}

// ── HTTP services ───────────────────────────────────────────────────────────

export async function listMyNotifications(
  tenantId: string,
  userId: string,
  query: { cursor?: string; limit: number; unreadOnly?: boolean; channel?: NotificationChannel },
) {
  const offset = decodeOffsetCursor(query.cursor);
  const rows = await withTenant(
    tenantId,
    (tx) =>
      repo.listNotifications(tx, {
        userId,
        unreadOnly: query.unreadOnly,
        channel: query.channel,
        limit: query.limit,
        offset,
      }),
    { userId },
  );
  const page = buildPage(rows, query.limit, offset);
  return { data: page.data.map(toDto), nextCursor: page.nextCursor };
}

export async function markRead(tenantId: string, userId: string, id: string) {
  const row = await withTenant(tenantId, (tx) => repo.markNotificationRead(tx, id, userId), {
    userId,
  });
  if (!row) throw new AppError('NOT_FOUND');
  return toDto(row);
}

export async function savePushSubscription(
  tenantId: string,
  userId: string,
  input: { endpoint: string; p256dh: string; auth: string; userAgent?: string },
) {
  const row = await withTenant(
    tenantId,
    (tx) => repo.upsertPushSubscription(tx, { tenantId, userId, ...input }),
    { userId },
  );
  return {
    id: row!.id,
    endpoint: row!.endpoint,
    userId: row!.user_id,
    createdAt: new Date(row!.created_at).toISOString(),
  };
}

export async function removePushSubscription(tenantId: string, userId: string, id: string) {
  const deleted = await withTenant(tenantId, (tx) => repo.deletePushSubscription(tx, id, userId), {
    userId,
  });
  if (!deleted) throw new AppError('NOT_FOUND');
}

export async function getPreferences(tenantId: string, userId: string) {
  const rows = await withTenant(tenantId, (tx) => repo.listPreferences(tx, userId), { userId });
  return { preferences: rows };
}

export async function putPreferences(
  tenantId: string,
  userId: string,
  preferences: { type: NotificationType; channel: NotificationChannel; enabled: boolean }[],
) {
  const rows = await withTenant(
    tenantId,
    async (tx) => {
      for (const p of preferences) {
        await repo.upsertPreference(tx, { tenantId, userId, ...p });
      }
      return repo.listPreferences(tx, userId);
    },
    { userId },
  );
  return { preferences: rows };
}
