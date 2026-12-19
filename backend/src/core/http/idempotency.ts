import { createHash } from 'node:crypto';
import type { Tx } from '@/db/client';
import { one, sql } from '@/db/sql';
import { AppError } from '@/core/errors/app-error';

export function hashRequestPayload(payload: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(payload ?? {}))
    .digest('hex');
}

export interface IdempotentResult<T> {
  replayed: boolean;
  status: number;
  body: T;
}

/**
 * Look up an existing idempotency key inside the current tenant transaction.
 * Throws 409 IDEMPOTENCY_CONFLICT when the same key is reused with a different request payload.
 */
export async function lookupIdempotencyKey<T>(
  tx: Tx,
  args: { userId: string; key: string; method: string; path: string; requestHash: string },
): Promise<IdempotentResult<T> | null> {
  const row = await one<{
    request_sha256: string;
    response_status: number | null;
    response_body: T | null;
  }>(
    tx,
    sql`SELECT request_sha256, response_status, response_body
        FROM idempotency_keys
        WHERE user_id = ${args.userId} AND key = ${args.key} AND expires_at > now()`,
  );
  if (!row) return null;
  if (row.request_sha256.trim() !== args.requestHash) {
    throw new AppError('IDEMPOTENCY_CONFLICT');
  }
  if (row.response_status === null || row.response_body === null) {
    throw new AppError('CONFLICT', {
      message: 'Request with this Idempotency-Key is in progress.',
    });
  }
  return { replayed: true, status: row.response_status, body: row.response_body };
}

export async function saveIdempotencyKey(
  tx: Tx,
  args: {
    tenantId: string;
    userId: string;
    key: string;
    method: string;
    path: string;
    requestHash: string;
    status: number;
    body: unknown;
    ttlHours?: number;
  },
): Promise<void> {
  const ttlHours = args.ttlHours ?? 24;
  await tx.execute(sql`
    INSERT INTO idempotency_keys (tenant_id, key, user_id, method, path, request_sha256, response_status, response_body, expires_at)
    VALUES (
      ${args.tenantId}, ${args.key}, ${args.userId}, ${args.method}, ${args.path},
      ${args.requestHash}, ${args.status}, ${JSON.stringify(args.body)}::jsonb,
      now() + make_interval(hours => ${ttlHours})
    )
    ON CONFLICT (user_id, key) DO UPDATE
      SET response_status = EXCLUDED.response_status,
          response_body = EXCLUDED.response_body,
          expires_at = EXCLUDED.expires_at`);
}
