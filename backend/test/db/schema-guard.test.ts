import { afterAll, describe, expect, it } from 'vitest';
import { ENUMS } from '@dsms/shared';
import { assertRuntimeRoleIsSafe, closeDb } from '@/db/client';
import { closeAll, connectAs, expectPgError } from '../helpers/db';

/** Tables that intentionally have no tenant_id. Anything else MUST be tenant-scoped with RLS. */
const GLOBAL_TABLES = [
  'users',
  'auth_sessions',
  'otp_challenges',
  'tenants',
  'plans',
  'platform_admins',
  'schema_migrations',
];

afterAll(async () => {
  await closeAll();
  await closeDb();
});

describe('schema guard (the CI check that keeps multi-tenancy honest)', () => {
  it('every table is either an allow-listed global table or tenant-scoped', async () => {
    const c = await connectAs('admin');
    const { rows } = await c.query<{ table: string; has_tenant: boolean }>(`
      SELECT c.relname AS table,
             EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped) AS has_tenant
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'app' AND c.relkind = 'r'`);
    const unclassified = rows
      .filter((r) => !r.has_tenant && !GLOBAL_TABLES.includes(r.table))
      .map((r) => r.table);
    expect(unclassified, 'new table without tenant_id and not on the global allow-list').toEqual(
      [],
    );
    expect(rows.length).toBeGreaterThan(60);
  });

  it('every table with tenant_id has row-level security enabled and at least one policy', async () => {
    const c = await connectAs('admin');
    const { rows } = await c.query<{ table: string; rls: boolean; policies: number }>(`
      SELECT c.relname AS table, c.relrowsecurity AS rls,
             (SELECT count(*)::int FROM pg_policy p WHERE p.polrelid = c.oid) AS policies
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'app' AND c.relkind = 'r'
        AND EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped)`);
    const bad = rows.filter((r) => !r.rls || r.policies === 0).map((r) => r.table);
    expect(bad, 'tenant tables without RLS policy').toEqual([]);
  });

  it('global identity tables are protected too (users, tenants have RLS; auth tables are platform-only)', async () => {
    const c = await connectAs('admin');
    const { rows } = await c.query<{ table: string; rls: boolean }>(
      `SELECT relname AS table, relrowsecurity AS rls FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'app' AND relname IN ('users','tenants')`,
    );
    expect(rows.every((r) => r.rls)).toBe(true);
    await expectPgError(
      (await connectAs('runtime')).query('SELECT * FROM auth_sessions LIMIT 1'),
      '42501',
    );
    await expectPgError(
      (await connectAs('runtime')).query('SELECT * FROM otp_challenges LIMIT 1'),
      '42501',
    );
    await expectPgError(
      (await connectAs('runtime')).query('SELECT * FROM platform_admins LIMIT 1'),
      '42501',
    );
  });

  it('foreign keys between tenant tables are composite (include tenant_id)', async () => {
    const c = await connectAs('admin');
    const { rows } = await c.query<{ child: string; constraint: string }>(`
      SELECT cc.relname AS child, con.conname AS "constraint"
      FROM pg_constraint con
      JOIN pg_class cc ON cc.oid = con.conrelid
      JOIN pg_class pc ON pc.oid = con.confrelid
      JOIN pg_namespace n ON n.oid = cc.relnamespace
      JOIN pg_attribute ca ON ca.attrelid = cc.oid AND ca.attname = 'tenant_id' AND ca.attnotnull
      JOIN pg_attribute pa ON pa.attrelid = pc.oid AND pa.attname = 'tenant_id' AND pa.attnotnull
      WHERE n.nspname = 'app' AND con.contype = 'f'
        AND NOT (ca.attnum = ANY (con.conkey))`);
    expect(rows, 'FKs between tenant tables that do not include tenant_id').toEqual([]);
  });

  it('every foreign key column is indexed (first column of some index)', async () => {
    const c = await connectAs('admin');
    const { rows } = await c.query<{ child: string; col: string }>(`
      SELECT cc.relname AS child, a.attname AS col
      FROM pg_constraint con
      JOIN pg_class cc ON cc.oid = con.conrelid
      JOIN pg_namespace n ON n.oid = cc.relnamespace
      JOIN pg_attribute a ON a.attrelid = cc.oid AND a.attnum = con.conkey[1]
      WHERE n.nspname = 'app' AND con.contype = 'f'
        AND a.attname NOT IN ('tenant_id', 'created_by', 'updated_by')
        AND NOT EXISTS (
          SELECT 1 FROM pg_index i WHERE i.indrelid = cc.oid
            AND i.indkey[0] = con.conkey[1]
        )
        AND NOT EXISTS (   -- composite FK: an index led by (tenant_id, col) also counts
          SELECT 1 FROM pg_index i WHERE i.indrelid = cc.oid AND i.indkey[1] = con.conkey[1]
            AND (SELECT attname FROM pg_attribute WHERE attrelid = cc.oid AND attnum = i.indkey[0]) = 'tenant_id'
        )`);
    expect(rows, 'unindexed foreign key columns').toEqual([]);
  });

  it('TypeScript enums and database enums agree exactly (same values, same order)', async () => {
    const c = await connectAs('admin');
    const { rows } = await c.query<{ name: string; labels: string[] }>(`
      SELECT t.typname AS name, array_agg(e.enumlabel::text ORDER BY e.enumsortorder) AS labels
      FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'app' GROUP BY t.typname`);
    const db = new Map(rows.map((r) => [r.name, r.labels]));
    for (const [name, values] of Object.entries(ENUMS)) {
      expect(db.get(name), `enum ${name}`).toEqual([...values]);
    }
    const extra = [...db.keys()].filter((k) => !(k in ENUMS));
    expect(extra, 'database enums missing from shared/src/enums.ts').toEqual([]);
  });

  it('the runtime role cannot bypass RLS (and the app refuses to start with one that can)', async () => {
    await expect(assertRuntimeRoleIsSafe()).resolves.toBeUndefined();
    const platform = await connectAs('platform');
    // app_platform is intentionally NOT safe to use as the runtime role
    const { runtimePool } = await import('@/db/client');
    void runtimePool;
    const { Pool } = await import('pg');
    const unsafe = new Pool({ connectionString: process.env.DATABASE_URL_PLATFORM });
    await expect(assertRuntimeRoleIsSafe(unsafe)).rejects.toThrow(/bypass row-level security/);
    await unsafe.end();
    await platform.end();
  });
});
