import { afterAll, describe, expect, it } from 'vitest';
import { PLATFORM_QUESTIONS } from '@/db/seed/questions';
import { seedPlatformReference } from '@/db/seed/platform';
import { closeDb } from '@/db/client';
import { closeAll, connectAs } from './helpers/db';

afterAll(async () => {
  await closeAll();
  await closeDb();
});

describe('the practice-test question bank', () => {
  it('has about a hundred questions, every category covered, nothing repeated', () => {
    expect(PLATFORM_QUESTIONS.length).toBeGreaterThanOrEqual(100);
    const texts = PLATFORM_QUESTIONS.map((q) => q.text.trim().toLowerCase());
    expect(new Set(texts).size).toBe(texts.length);
    const byCategory = new Map<string, number>();
    for (const q of PLATFORM_QUESTIONS)
      byCategory.set(q.category, (byCategory.get(q.category) ?? 0) + 1);
    expect([...byCategory.keys()].sort()).toEqual([
      'first_aid_emergency',
      'road_safety',
      'road_signs',
      'traffic_rules',
      'vehicle_basics',
    ]);
    for (const [category, n] of byCategory) expect(n, category).toBeGreaterThanOrEqual(10);
  });

  it('every question is well formed: four different options, one marked correct, an explanation', () => {
    for (const q of PLATFORM_QUESTIONS) {
      expect(q.options, q.text).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.trim().toLowerCase())).size, q.text).toBe(4);
      expect(q.correct, q.text).toBeGreaterThanOrEqual(0);
      expect(q.correct, q.text).toBeLessThanOrEqual(3);
      expect(q.text.length, q.text).toBeGreaterThan(10);
      expect(q.explanation.length, q.text).toBeGreaterThan(20);
      expect([1, 2, 3]).toContain(q.difficulty);
      for (const o of q.options) expect(o.trim().length, q.text).toBeGreaterThan(0);
    }
  });

  it('the right answer is not always in the same place', () => {
    const counts = [0, 0, 0, 0];
    for (const q of PLATFORM_QUESTIONS) counts[q.correct]!++;
    for (const n of counts) {
      expect(n / PLATFORM_QUESTIONS.length).toBeLessThan(0.35);
      expect(n / PLATFORM_QUESTIONS.length).toBeGreaterThan(0.15);
    }
  });

  it('is in the database once, with one correct option each, and seeding again adds nothing', async () => {
    const admin = await connectAs('platform');
    const count = async () =>
      Number(
        (await admin.query(`SELECT count(*) AS n FROM questions WHERE tenant_id IS NULL`)).rows[0]
          .n,
      );
    const before = await count();
    expect(before).toBe(PLATFORM_QUESTIONS.length);
    await seedPlatformReference();
    expect(await count()).toBe(before);
    const odd = await admin.query(
      `SELECT q.id FROM questions q LEFT JOIN question_options o ON o.question_id = q.id
       WHERE q.tenant_id IS NULL GROUP BY q.id HAVING count(*) <> 4 OR count(*) FILTER (WHERE o.is_correct) <> 1`,
    );
    expect(odd.rows).toEqual([]);
  });

  it('a question missing from an older database is added without touching the others', async () => {
    const admin = await connectAs('platform');
    // other test files answer practice questions at the same time: take one nobody has answered
    const free = await admin.query(
      `SELECT q.question_text FROM questions q
       WHERE q.tenant_id IS NULL AND q.question_text = ANY($1)
         AND NOT EXISTS (SELECT 1 FROM practice_attempt_answers a WHERE a.question_id = q.id)
       LIMIT 1`,
      [PLATFORM_QUESTIONS.map((q) => q.text)],
    );
    const victim = { text: free.rows[0].question_text as string };
    await admin.query(
      `DELETE FROM question_options WHERE question_id IN (SELECT id FROM questions WHERE tenant_id IS NULL AND question_text = $1)`,
      [victim.text],
    );
    await admin.query(`DELETE FROM questions WHERE tenant_id IS NULL AND question_text = $1`, [
      victim.text,
    ]);
    expect(
      Number(
        (await admin.query(`SELECT count(*) AS n FROM questions WHERE tenant_id IS NULL`)).rows[0]
          .n,
      ),
    ).toBe(PLATFORM_QUESTIONS.length - 1);
    await seedPlatformReference();
    expect(
      Number(
        (await admin.query(`SELECT count(*) AS n FROM questions WHERE tenant_id IS NULL`)).rows[0]
          .n,
      ),
    ).toBe(PLATFORM_QUESTIONS.length);
  });
});
