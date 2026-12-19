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
