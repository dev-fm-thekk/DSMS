import type pg from 'pg';

/** Pick existing seeded rows of a school (run on a platform connection). */
export async function pick(c: pg.Client, tenantId: string) {
  const one = async (text: string) => (await c.query<{ id: string }>(text, [tenantId])).rows[0]!.id;
  const many = async (text: string) =>
    (await c.query<{ id: string }>(text, [tenantId])).rows.map((r) => r.id);
  return {
    learner: await one(`SELECT id FROM learners WHERE tenant_id = $1 ORDER BY created_at LIMIT 1`),
    instructors: await many(
      `SELECT id FROM instructors WHERE tenant_id = $1 ORDER BY employee_code LIMIT 3`,
    ),
    cars: await many(
      `SELECT id FROM vehicles WHERE tenant_id = $1 AND vehicle_type = 'car' ORDER BY display_name LIMIT 3`,
    ),
    owner: await one(
      `SELECT user_id AS id FROM membership_roles WHERE tenant_id = $1 AND role = 'owner' LIMIT 1`,
    ),
  };
}

export async function newLearner(c: pg.Client, tenantId: string, name: string): Promise<string> {
  const { rows } = await c.query<{ id: string }>(
    `INSERT INTO learners (tenant_id, full_name, phone, status) VALUES ($1, $2, '+919800000000', 'prospect') RETURNING id`,
    [tenantId, name],
  );
  return rows[0]!.id;
}

/** A trial lesson (no enrollment) plus its three resource reservations. Returns the lesson id. */
export async function bookTrial(
  c: pg.Client,
  v: {
    tenantId: string;
    learnerId: string;
    instructorId: string;
    vehicleId: string;
    start: string;
    end: string;
  },
): Promise<string> {
  const { rows } = await c.query<{ id: string }>(
    `INSERT INTO lessons (tenant_id, lesson_type, learner_id, instructor_id, vehicle_id, starts_at, ends_at, billing_status, booking_channel)
     VALUES ($1, 'trial', $2, $3, $4, $5, $6, 'complimentary', 'staff_portal') RETURNING id`,
    [v.tenantId, v.learnerId, v.instructorId, v.vehicleId, v.start, v.end],
  );
  const lessonId = rows[0]!.id;
  const range = `[${v.start},${v.end})`;
  for (const [col, id] of [
    ['instructor_id', v.instructorId],
    ['vehicle_id', v.vehicleId],
    ['learner_id', v.learnerId],
  ] as const) {
    await c.query(
      `INSERT INTO resource_reservations (tenant_id, ${col}, during, source, lesson_id)
       VALUES ($1, $2, $3::tstzrange, 'lesson', $4)`,
      [v.tenantId, id, range, lessonId],
    );
  }
  return lessonId;
}

/** Run a statement that is expected to fail without aborting the surrounding transaction. */
export async function attempt<T>(c: pg.Client, fn: () => Promise<T>): Promise<unknown> {
  await c.query('SAVEPOINT attempt');
  try {
    await fn();
    await c.query('RELEASE SAVEPOINT attempt');
    return undefined;
  } catch (e) {
    await c.query('ROLLBACK TO SAVEPOINT attempt');
    return e;
  }
}
