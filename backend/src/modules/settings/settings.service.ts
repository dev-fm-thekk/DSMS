import { ZodError } from 'zod';
import {
  SETTINGS,
  SETTING_KEYS,
  isSettingKey,
  parseSetting,
  type SettingEntry,
  type SettingKey,
  type SettingValue,
  type UpdateSettingsInput,
} from '@dsms/shared';
import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import { audit } from '@/core/audit/audit';
import { AppError } from '@/core/errors/app-error';
import * as repo from './settings.repository';

export async function list(tx: Tx, actor: Actor): Promise<SettingEntry[]> {
  const stored = new Map((await repo.listStored(tx, actor.tenantId)).map((r) => [r.key, r.value]));
  return SETTING_KEYS.map((key) => ({
    key,
    value: stored.has(key) ? stored.get(key) : SETTINGS[key].default,
    default: SETTINGS[key].default,
    isDefault:
      !stored.has(key) || JSON.stringify(stored.get(key)) === JSON.stringify(SETTINGS[key].default),
    description: SETTINGS[key].description,
  }));
}

/**
 * Typed read for other modules: `await getSetting(tx, tenantId, 'booking.cancellation_cutoff_hours')`.
 * Falls back to the built-in default when the school has no row for the key.
 */
export async function getSetting<K extends SettingKey>(
  tx: Tx,
  tenantId: string,
  key: K,
): Promise<SettingValue<K>> {
  const row = await repo.findStored(tx, tenantId, key);
  return parseSetting(key, row ? row.value : SETTINGS[key].default);
}

export async function update(
  tx: Tx,
  actor: Actor,
  input: UpdateSettingsInput,
): Promise<SettingEntry[]> {
  const issues: { path: string; message: string }[] = [];
  const valid: { key: SettingKey; value: unknown }[] = [];

  for (const [key, raw] of Object.entries(input.values)) {
    if (!isSettingKey(key)) {
      issues.push({ path: `values.${key}`, message: 'Unknown setting.' });
      continue;
    }
    try {
      valid.push({ key, value: parseSetting(key, raw) });
    } catch (e) {
      if (!(e instanceof ZodError)) throw e;
      for (const i of e.issues)
        issues.push({
          path: `values.${key}${i.path.length ? '.' + i.path.join('.') : ''}`,
          message: i.message,
        });
    }
  }

  // people alerted about breakdowns must really belong to this school
  const breakdown = valid.find((v) => v.key === 'routing.vehicle_breakdown_user_ids');
  if (breakdown) {
    const ids = breakdown.value as string[];
    const members = await repo.activeMemberIds(tx, actor.tenantId, ids);
    for (const id of ids) {
      if (!members.has(id))
        issues.push({
          path: 'values.routing.vehicle_breakdown_user_ids',
          message: `${id} is not an active member of this school.`,
        });
    }
  }

  if (issues.length) throw new AppError('VALIDATION_ERROR', { details: { in: 'body', issues } });

  const before = new Map((await repo.listStored(tx, actor.tenantId)).map((r) => [r.key, r.value]));
  await repo.upsert(
    tx,
    actor.tenantId,
    actor.userId,
    valid.map((v) => ({ key: v.key, value: v.value, description: SETTINGS[v.key].description })),
  );
  const changes: Record<string, [unknown, unknown]> = {};
  for (const v of valid)
    changes[v.key] = [before.has(v.key) ? before.get(v.key) : SETTINGS[v.key].default, v.value];
  await audit(tx, { action: 'update', entityType: 'settings', changes });
  return list(tx, actor);
}
