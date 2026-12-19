import type { Tx } from '@/db/client';
import { one, sql } from '@/db/sql';

export interface OutboxEventInput {
  tenantId: string;
  eventType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
}

/** Transactional outbox writer: persists domain events atomically with business writes. */
export async function emitOutboxEvent(tx: Tx, input: OutboxEventInput): Promise<number> {
  const row = await one<{ id: number }>(
    tx,
    sql`INSERT INTO outbox_events (tenant_id, event_type, aggregate_id, payload)
        VALUES (${input.tenantId}, ${input.eventType}, ${input.aggregateId}, ${JSON.stringify(input.payload)}::jsonb)
        RETURNING id`,
  );
  return Number(row!.id);
}
