import { sql } from 'drizzle-orm';
import type { EnumValue } from '@dsms/shared';
import type { Tx } from '@/db/client';
import { auditLogs } from '@/db/tables';
import { getContext } from '@/core/context/request-context';

type AuditAction = EnumValue<'audit_action'>;

export interface AuditEntry {
  action: AuditAction;
  entityType: string;
  /** only needed outside a signed-in request (e.g. the public enquiry form) */
  tenantId?: string;
  entityId?: string;
  /** {field: [old, new]} for updates, or the created values for creates. Never put secrets here. */
  changes?: Record<string, unknown>;
}

/** Record who did what in this school. Call inside the same transaction as the change. */
export async function audit(tx: Tx, entry: AuditEntry): Promise<void> {
  const ctx = getContext();
  await tx.insert(auditLogs).values({
    // the transaction already knows its school (set by withTenant), so this also works in jobs and system moves
    tenantId: entry.tenantId ?? ctx?.tenant?.id ?? sql`app.current_tenant_id()`,
    actorUserId: ctx?.userId ?? null,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId ?? null,
    changes: entry.changes ?? null,
    requestId: ctx?.requestId ?? null,
    ip: ctx?.ip ?? null,
    userAgent: ctx?.userAgent ?? null,
  });
}

/** Changed fields only, as {field: [before, after]}. */
export function diff<T extends Record<string, unknown>>(
  before: T,
  after: Partial<T>,
): Record<string, [unknown, unknown]> {
  const out: Record<string, [unknown, unknown]> = {};
  for (const key of Object.keys(after)) {
    const a = before[key];
    const b = after[key];
    if (JSON.stringify(a) !== JSON.stringify(b)) out[key] = [a, b];
  }
  return out;
}
