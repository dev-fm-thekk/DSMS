import type { EnumValue } from '@dsms/shared';
import type { Tx } from '@/db/client';
import { sql } from '@/db/sql';
import { getContext } from '@/core/context/request-context';

export type AuditAction = EnumValue<'audit_action'>;

export interface AuditInput {
  tenantId: string | null;
  actorUserId?: string | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  changes?: Record<string, unknown> | null;
}

/** Write an audit log row inside the active transaction (tenant or platform). */
export async function logAudit(tx: Tx, input: AuditInput): Promise<void> {
  const ctx = getContext();
  await tx.execute(sql`
    INSERT INTO audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, changes, request_id, ip, user_agent)
    VALUES (
      ${input.tenantId},
      ${input.actorUserId ?? ctx?.userId ?? null},
      ${input.action}::audit_action,
      ${input.entityType},
      ${input.entityId ?? null},
      ${input.changes ? JSON.stringify(input.changes) : null}::jsonb,
      ${ctx?.requestId ?? null},
      ${ctx?.ip ?? null}::inet,
      ${ctx?.userAgent ?? null}
    )`);
}
