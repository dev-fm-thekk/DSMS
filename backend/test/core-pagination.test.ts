import { describe, expect, it } from 'vitest';
import { decodeCursor, encodeCursor, pageOf } from '@/core/http/pagination';

describe('cursor pagination', () => {
  const cursor = {
    ts: '2026-12-19 10:15:30.123456+00',
    id: '0d17b985-bcd3-49b0-94fe-fc0256c433bd',
  };

  it('round-trips and keeps microseconds (a JS Date would round them away)', () => {
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
    expect(decodeCursor(encodeCursor(cursor))!.ts).toContain('.123456');
  });

  it('refuses anything that is not a cursor we made (no injection through it)', () => {
    expect(decodeCursor(undefined)).toBeUndefined();
    for (const bad of [
      'garbage',
      encodeCursor({ ts: "x'; drop table users;--", id: cursor.id }),
      encodeCursor({ ts: cursor.ts, id: 'not-a-uuid' }),
    ]) {
      expect(() => decodeCursor(bad)).toThrow();
    }
  });

  it('trims the extra row and only offers a next page when there is one', () => {
    const rows = [1, 2, 3].map((n) => ({
      n,
      ts: `2026-12-19 10:00:0${n}.000000+00`,
      id: `0d17b985-bcd3-49b0-94fe-fc0256c433b${n}`,
    }));
    const page = pageOf(rows, 2);
    expect(page.data).toHaveLength(2);
    expect(decodeCursor(page.nextCursor!)).toEqual({ ts: rows[1]!.ts, id: rows[1]!.id });
    expect(pageOf(rows.slice(0, 2), 2).nextCursor).toBeNull();
    expect(pageOf([], 2)).toEqual({ data: [], nextCursor: null });
  });
});
