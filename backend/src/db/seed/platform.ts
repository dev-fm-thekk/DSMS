import { DEFAULT_PLANS } from '@dsms/shared';
import { withPlatform } from '@/db/client';
import { one, sql } from '@/db/sql';
import { hashPassword } from '@/modules/auth';
import { PLATFORM_SKILLS } from './skills';
import { PLATFORM_QUESTIONS } from './questions';

/** Plans + shared skills + question bank. Idempotent (safe to run on every deploy). */
export async function seedPlatformReference(): Promise<void> {
  await withPlatform(async (tx) => {
    for (const p of DEFAULT_PLANS) {
      await tx.execute(sql`
        INSERT INTO plans (code, name, monthly_price_paise, max_vehicles, max_instructors, max_active_learners, features, sort_order)
        VALUES (${p.code}, ${p.name}, ${p.monthlyPricePaise}, ${p.maxVehicles}, ${p.maxInstructors}, ${p.maxActiveLearners},
                ${JSON.stringify(p.features)}::jsonb, ${p.sortOrder})
        ON CONFLICT (code) DO UPDATE SET
          name = EXCLUDED.name, max_vehicles = EXCLUDED.max_vehicles, max_instructors = EXCLUDED.max_instructors,
          max_active_learners = EXCLUDED.max_active_learners, features = EXCLUDED.features, updated_at = now()`);
    }

    let order = 0;
    for (const s of PLATFORM_SKILLS) {
      order += 10;
      await tx.execute(sql`
        INSERT INTO skills (tenant_id, code, name, category, vehicle_type, is_core_for_test, sort_order, description)
        VALUES (NULL, ${s.code}, ${s.name}, ${s.category}::skill_category, ${s.vehicleType}::vehicle_type, ${s.core}, ${order}, ${s.description})
        ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category,
          is_core_for_test = EXCLUDED.is_core_for_test, description = EXCLUDED.description`);
    }

    // Questions have no natural key: a platform question is added when none with the same text exists, so growing the
    // bank reaches databases that were seeded earlier, and running the seed twice adds nothing.
    for (const q of PLATFORM_QUESTIONS) {
      const present = await one<{ id: string }>(
        tx,
        sql`SELECT id FROM questions WHERE tenant_id IS NULL AND language = 'en' AND question_text = ${q.text} LIMIT 1`,
      );
      if (present) continue;
      const row = await one<{ id: string }>(
        tx,
        sql`INSERT INTO questions (tenant_id, category, language, question_text, explanation, difficulty)
            VALUES (NULL, ${q.category}::question_category, 'en', ${q.text}, ${q.explanation}, ${q.difficulty}) RETURNING id`,
      );
      let i = 0;
      for (const option of q.options) {
        await tx.execute(sql`
          INSERT INTO question_options (tenant_id, question_id, option_text, is_correct, sort_order)
          VALUES (NULL, ${row!.id}, ${option}, ${i === q.correct}, ${i})`);
        i++;
      }
    }
  });
}

/** Creates (or updates the password of) a platform admin. */
export async function seedPlatformAdmin(admin: {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<string> {
  const passwordHash = await hashPassword(admin.password);
  return withPlatform(async (tx) => {
    const user = await one<{ id: string }>(
      tx,
      sql`INSERT INTO users (full_name, email, phone, password_hash, status, phone_verified_at)
          VALUES (${admin.fullName}, ${admin.email}, ${admin.phone ?? null}, ${passwordHash}, 'active', ${admin.phone ? sql`now()` : null})
          ON CONFLICT (email) WHERE deleted_at IS NULL AND email IS NOT NULL
          DO UPDATE SET password_hash = EXCLUDED.password_hash, status = 'active'
          RETURNING id`,
    );
    await tx.execute(
      sql`INSERT INTO platform_admins (user_id) VALUES (${user!.id}) ON CONFLICT DO NOTHING`,
    );
    return user!.id;
  });
}
