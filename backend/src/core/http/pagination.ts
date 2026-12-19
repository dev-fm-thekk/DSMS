import { sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { AppError } from '@/core/errors/app-error';

/**
 * Cursor (keyset) pagination, newest first, ordered by (created_at DESC, id DESC).
 *
 * The cursor carries the timestamp as TEXT straight from Postgres (microsecond precision). Round-tripping through a
 * JavaScript Date would round to milliseconds and could skip or repeat rows created in the same millisecond.
 *
 *   select({ ..., ts: createdAtText(t.createdAt) }) ... where(cursorCondition(t.createdAt, t.id, cursor))
 *   orderBy(desc(t.createdAt), desc(t.id)).limit(limit + 1)  →  pageOf(rows, limit)
 */
export interface Cursor {
  /** created_at as `YYYY-MM-DD HH:MM:SS.ffffff+00` */
  ts: string;
  id: string;
}

const CURSOR_SHAPE = {
  ts: /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d{1,6})?([+-]\d{2}(:\d{2})?|Z)$/,
  id: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
};

export const encodeCursor = (c: Cursor): string =>
  Buffer.from(JSON.stringify(c)).toString('base64url');

export function decodeCursor(raw: string | undefined): Cursor | undefined {
  if (!raw) return undefined;
  try {
    const c = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Cursor;
    if (
      typeof c.ts === 'string' &&
      typeof c.id === 'string' &&
      CURSOR_SHAPE.ts.test(c.ts) &&
      CURSOR_SHAPE.id.test(c.id)
    ) {
      return c;
    }
  } catch {
    /* fall through */
  }
  throw new AppError('VALIDATION_ERROR', {
    message: 'The page cursor is not valid.',
    details: { issues: [{ path: 'cursor', message: 'Invalid cursor.' }] },
  });
}

/** `created_at::text`: select it next to the row so the next cursor can be built from it. */
export const createdAtText = (col: AnyPgColumn): SQL<string> => sql<string>`${col}::text`;

/** Rows strictly after the cursor in (created_at DESC, id DESC) order. Values are bound parameters. */
export function cursorCondition(
  createdAt: AnyPgColumn,
  id: AnyPgColumn,
  cursor: Cursor | undefined,
): SQL | undefined {
  if (!cursor) return undefined;
  return sql`(${createdAt}, ${id}) < (${cursor.ts}::timestamptz, ${cursor.id}::uuid)`;
}

/** Trim the extra row fetched to detect a next page and build the cursor from the last returned row. */
export function pageOf<T extends { ts: string; id: string }>(
  rows: T[],
  limit: number,
): { data: T[]; nextCursor: string | null } {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  const last = data.at(-1);
  return { data, nextCursor: hasMore && last ? encodeCursor({ ts: last.ts, id: last.id }) : null };
}

/**
 * Simple opaque offset-cursor helpers for list endpoints.
 * Keeps pagination uniform (`{ data, nextCursor }`) without leaking internal offsets.
 */
export function decodeOffsetCursor(cursor?: string): number {
  if (!cursor) return 0;
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function encodeOffsetCursor(offset: number): string {
  return Buffer.from(String(offset), 'utf8').toString('base64url');
}

export function buildPage<T>(
  items: T[],
  limit: number,
  offset: number,
): { data: T[]; nextCursor: string | null } {
  const hasMore = items.length > limit;
  const data = hasMore ? items.slice(0, limit) : items;
  return {
    data,
    nextCursor: hasMore ? encodeOffsetCursor(offset + limit) : null,
  };
}
