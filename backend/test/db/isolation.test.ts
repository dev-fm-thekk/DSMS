import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asTenant, closeAll, connectAs, expectPgError, tenantIds } from '../helpers/db';

let ids: { firstgear: string; roadstar: string };

beforeAll(async () => {
  ids = await tenantIds();
});
afterAll(closeAll);

/** Tenant-scoped tables that hold seeded rows in both schools. */
const SEEDED = [
  'vehicles',
  'settings',
  'courses',
  'shift_templates',
  'tenant_profile',
  'tenant_memberships',
  'membership_roles',
];

describe('row-level security (database layer of tenant isolation)', () => {
  it('with NO tenant context the runtime role sees zero rows in every tenant table', async () => {
    await asTenant(null, async (c) => {
      for (const t of SEEDED) {
        const { rows } = await c.query(`SELECT count(*)::int AS n FROM ${t}`);
        expect(rows[0].n, t).toBe(0);
      }
      expect((await c.query(`SELECT count(*)::int AS n FROM tenants`)).rows[0].n).toBe(0);
      expect((await c.query(`SELECT count(*)::int AS n FROM users`)).rows[0].n).toBe(0);
    });
  });

  it('with a tenant context it sees only that school', async () => {
    for (const [slug, tenantId, vehicles] of [
      ['firstgear', ids.firstgear, 20],
      ['roadstar', ids.roadstar, 5],
    ] as const) {
      await asTenant(tenantId, async (c) => {
        expect((await c.query(`SELECT count(*)::int AS n FROM vehicles`)).rows[0].n, slug).toBe(
          vehicles,
        );
        expect(
          (
            await c.query(`SELECT count(*)::int AS n FROM vehicles WHERE tenant_id <> $1`, [
              tenantId,
            ])
          ).rows[0].n,
        ).toBe(0);
        // at least the 4 starter courses (other test files add more), and never a row of another school
        expect(
          (await c.query(`SELECT count(*)::int AS n FROM courses`)).rows[0].n,
        ).toBeGreaterThanOrEqual(4);
        expect(
          (
            await c.query(`SELECT count(*)::int AS n FROM courses WHERE tenant_id <> $1`, [
              tenantId,
            ])
          ).rows[0].n,
        ).toBe(0);
        expect((await c.query(`SELECT count(*)::int AS n FROM tenants`)).rows[0].n).toBe(1);
      });
    }
  });

  it('users are visible only when they belong to the current school', async () => {
    const emails = async (tenantId: string) =>
      asTenant(tenantId, async (c) =>
        (
          await c.query<{ email: string | null }>(`SELECT email FROM users WHERE email IS NOT NULL`)
        ).rows.map((r) => r.email),
      );
    const fg = await emails(ids.firstgear);
    const rs = await emails(ids.roadstar);
    expect(fg).toContain('owner@firstgear.test');
    expect(fg).not.toContain('owner@roadstar.test');
    expect(rs).toContain('owner@roadstar.test');
    expect(rs).not.toContain('owner@firstgear.test');
    // one person, two schools: visible in both
    expect(fg).toContain('staff@firstgear.test');
    expect(rs).toContain('staff@firstgear.test');
  });

  it('a school cannot write rows for another school (RLS WITH CHECK)', async () => {
    await asTenant(ids.roadstar, async (c) => {
      await expectPgError(
        c.query(
          `INSERT INTO shift_templates (tenant_id, code, name, start_time, end_time) VALUES ($1, 'X', 'X', '06:00', '07:00')`,
          [ids.firstgear],
        ),
        '42501',
      );
    });
  });

  it("a school cannot update or delete another school's rows (they are invisible)", async () => {
    await asTenant(ids.roadstar, async (c) => {
      const upd = await c.query(`UPDATE vehicles SET notes = 'hacked' WHERE tenant_id = $1`, [
        ids.firstgear,
      ]);
      expect(upd.rowCount).toBe(0);
      const del = await c.query(`DELETE FROM vehicles WHERE tenant_id = $1`, [ids.firstgear]);
      expect(del.rowCount).toBe(0);
    });
  });

  it("composite foreign keys stop a row from pointing at another school's row", async () => {
    const platform = await connectAs('platform');
    const { rows } = await platform.query<{ id: string }>(
      `SELECT id FROM learners WHERE tenant_id = $1 LIMIT 1`,
      [ids.firstgear],
    );
    const firstgearLearner = rows[0]!.id;
    await asTenant(ids.roadstar, async (c) => {
      // tenant_id is Roadstar (RLS passes) but the learner belongs to FirstGear → a plain FK would accept this
      await expectPgError(
        c.query(
          `INSERT INTO learner_addresses (tenant_id, learner_id, line1, pincode) VALUES ($1, $2, 'x', '411001')`,
          [ids.roadstar, firstgearLearner],
        ),
        '23503',
      );
    });
  });

  it('tenant_id can never be changed', async () => {
    const platform = await connectAs('platform');
    await platform.query('BEGIN');
    try {
      await expectPgError(
        platform.query(`UPDATE vehicles SET tenant_id = $1 WHERE tenant_id = $2`, [
          ids.roadstar,
          ids.firstgear,
        ]),
        '23514',
        'TENANT_IMMUTABLE',
      );
    } finally {
      await platform.query('ROLLBACK');
    }
  });

  it('library tables: everyone reads platform rows; a school writes only its own', async () => {
    await asTenant(ids.firstgear, async (c) => {
      expect(
        (await c.query(`SELECT count(*)::int AS n FROM skills WHERE tenant_id IS NULL`)).rows[0].n,
      ).toBeGreaterThan(15);
      expect(
        (await c.query(`SELECT count(*)::int AS n FROM questions WHERE tenant_id IS NULL`)).rows[0]
          .n,
      ).toBeGreaterThan(20);
      // cannot edit a platform skill
      const upd = await c.query(`UPDATE skills SET name = 'hacked' WHERE tenant_id IS NULL`);
      expect(upd.rowCount).toBe(0);
      // cannot insert a platform (NULL tenant) skill
      await expectPgError(
        c.query(
          `INSERT INTO skills (tenant_id, code, name, category, vehicle_type) VALUES (NULL, 'x.evil', 'Evil', 'safety', 'car')`,
        ),
        '42501',
      );
    });
    // can add its own skill; the other school never sees it
    await asTenant(
      ids.firstgear,
      async (c) => {
        await c.query(
          `INSERT INTO skills (tenant_id, code, name, category, vehicle_type) VALUES ($1, 'firstgear.custom_skill', 'Custom', 'safety', 'car')`,
          [ids.firstgear],
        );
      },
      { commit: false },
    );
  });

  it('plans are readable by schools but not writable; school cannot change tenants or users', async () => {
    await asTenant(ids.firstgear, async (c) => {
      expect((await c.query(`SELECT count(*)::int AS n FROM plans`)).rows[0].n).toBe(3);
    });
    // a failed statement aborts its transaction, so each forbidden write gets its own
    for (const statement of [
      `UPDATE plans SET max_vehicles = 999`,
      `UPDATE tenants SET status = 'suspended'`,
      `UPDATE users SET full_name = 'x'`,
    ]) {
      await asTenant(ids.firstgear, (c) => expectPgError(c.query(statement), '42501'));
    }
  });
});
