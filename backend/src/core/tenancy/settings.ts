import { DEFAULT_TIMEZONE, SETTINGS, type SettingKey, type SettingValue } from '@dsms/shared';
import type { Tx } from '@/db/client';
import { one, sql } from '@/db/sql';

/** Read a tenant setting from DB, falling back to the registry default. */
export async function getSetting<K extends SettingKey>(tx: Tx, key: K): Promise<SettingValue<K>> {
  const row = await one<{ value: unknown }>(tx, sql`SELECT value FROM settings WHERE key = ${key}`);
  if (!row) return SETTINGS[key].default as SettingValue<K>;
  return row.value as SettingValue<K>;
}

/** Read the current school's IANA timezone from tenant_profile. */
export async function getTenantTimezone(tx: Tx): Promise<string> {
  const row = await one<{ timezone: string }>(tx, sql`SELECT timezone FROM tenant_profile LIMIT 1`);
  return row?.timezone || DEFAULT_TIMEZONE;
}

/** Read the current school's display name for notifications/messages. */
export async function getTenantDisplayName(tx: Tx): Promise<string> {
  const row = await one<{ display_name: string }>(
    tx,
    sql`SELECT display_name FROM tenant_profile LIMIT 1`,
  );
  return row?.display_name ?? 'Driving School';
}

/** Helper to check whether the current caller is allowed to see a learner's records. */
export async function resolveOwnLearnerId(tx: Tx, userId: string): Promise<string | null> {
  const row = await one<{ id: string }>(
    tx,
    sql`SELECT id FROM learners WHERE user_id = ${userId} AND deleted_at IS NULL`,
  );
  return row?.id ?? null;
}

/** Helper to check whether the current caller is linked to a learner as a guardian. */
export async function isGuardianLinkedToLearner(
  tx: Tx,
  userId: string,
  learnerId: string,
): Promise<boolean> {
  const row = await one(
    tx,
    sql`SELECT 1 AS ok
        FROM learner_guardians lg
        JOIN guardians g ON g.id = lg.guardian_id AND g.tenant_id = lg.tenant_id
        WHERE g.user_id = ${userId} AND lg.learner_id = ${learnerId} AND g.deleted_at IS NULL`,
  );
  return Boolean(row);
}

/** Helper to list all learner IDs linked to a guardian user. */
export async function linkedLearnerIds(tx: Tx, userId: string): Promise<string[]> {
  const res = await tx.execute<{ learner_id: string }>(
    sql`SELECT lg.learner_id
        FROM learner_guardians lg
        JOIN guardians g ON g.id = lg.guardian_id AND g.tenant_id = lg.tenant_id
        WHERE g.user_id = ${userId} AND g.deleted_at IS NULL`,
  );
  return (res.rows as unknown as { learner_id: string }[]).map((r) => r.learner_id);
}

/** Helper to resolve the instructor record id for the current user. */
export async function resolveOwnInstructorId(tx: Tx, userId: string): Promise<string | null> {
  const row = await one<{ id: string }>(
    tx,
    sql`SELECT id FROM instructors WHERE user_id = ${userId} AND deleted_at IS NULL`,
  );
  return row?.id ?? null;
}
