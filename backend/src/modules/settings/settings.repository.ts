import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Tx } from '@/db/client';
import { settings, tenantMemberships } from '@/db/tables';

/**
 * Settings are read as TEXT and parsed once here. Reading the jsonb column directly makes Drizzle parse a value a
 * second time, so the string "999293" (the SAC code) came back as the number 999293.
 */
const valueText = sql<string>`${settings.value}::text`;

export async function listStored(
  tx: Tx,
  tenantId: string,
): Promise<{ key: string; value: unknown }[]> {
  const rows = await tx
    .select({ key: settings.key, value: valueText })
    .from(settings)
    .where(eq(settings.tenantId, tenantId));
  return rows.map((r) => ({ key: r.key, value: JSON.parse(r.value) as unknown }));
}

export async function findStored(
  tx: Tx,
  tenantId: string,
  key: string,
): Promise<{ value: unknown } | undefined> {
  const [row] = await tx
    .select({ value: valueText })
    .from(settings)
    .where(and(eq(settings.tenantId, tenantId), eq(settings.key, key)))
    .limit(1);
  return row ? { value: JSON.parse(row.value) as unknown } : undefined;
}

export async function upsert(
  tx: Tx,
  tenantId: string,
  userId: string,
  entries: { key: string; value: unknown; description: string }[],
): Promise<void> {
  if (entries.length === 0) return;
  await tx
    .insert(settings)
    .values(
      entries.map((e) => ({
        tenantId,
        key: e.key,
        value: e.value,
        description: e.description,
        updatedBy: userId,
      })),
    )
    .onConflictDoUpdate({
      target: [settings.tenantId, settings.key],
      set: { value: sql`excluded.value`, updatedAt: new Date(), updatedBy: userId },
    });
}

/** Which of these user ids are active members of this school? */
export async function activeMemberIds(
  tx: Tx,
  tenantId: string,
  ids: string[],
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await tx
    .select({ userId: tenantMemberships.userId })
    .from(tenantMemberships)
    .where(
      and(
        eq(tenantMemberships.tenantId, tenantId),
        eq(tenantMemberships.status, 'active'),
        inArray(tenantMemberships.userId, ids),
      ),
    );
  return new Set(rows.map((r) => r.userId));
}
