/**
 * Regression test for managed Postgres (Supabase and friends): the admin connection is NOT a superuser, it can only
 * create roles and a database it owns. Bootstrap must work on a fresh server AND when re-run (password rotation,
 * existing roles), and the migrations must apply for the roles it creates.
 *
 * Runs on its own throwaway cluster so the roles do not clash with the main test database.
 */
import { createServer } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootstrap, roleUrl } from '@/db/bootstrap';
import { migrate } from '@/db/migrator';

let port = 0;
let dataDir = '';
let stop: (() => Promise<void>) | undefined;
let adminUrl = '';

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const s = createServer();
    s.listen(0, () => {
      const p = (s.address() as { port: number }).port;
      s.close(() => resolve(p));
    });
    s.on('error', reject);
  });

beforeAll(async () => {
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  port = await freePort();
  dataDir = mkdtempSync(join(tmpdir(), 'dsms-managed-'));
  const server = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'postgres',
    password: 'postgres',
    port,
    persistent: false,
    initdbFlags: ['--encoding=UTF8', '--no-locale'],
    onLog: () => {},
    onError: () => {},
  });
  await server.initialise();
  await server.start();
  stop = () => server.stop();

  // What a managed host gives you: a non-superuser that can create roles, owning its database.
  const su = new pg.Client({
    connectionString: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`,
  });
  await su.connect();
  await su.query(
    `CREATE ROLE sb_admin LOGIN PASSWORD 'sb_admin_pw' CREATEROLE CREATEDB NOSUPERUSER`,
  );
  await su.query(`CREATE DATABASE managed OWNER sb_admin ENCODING 'UTF8' TEMPLATE template0`);
  await su.end();
  adminUrl = `postgresql://sb_admin:sb_admin_pw@127.0.0.1:${port}/managed`;
}, 120_000);

afterAll(async () => {
  await stop?.();
  if (dataDir) rmSync(dataDir, { recursive: true, force: true });
});

const passwords = (n: number) => ({
  migratorPassword: `mig_pw_${n}`,
  runtimePassword: `run_pw_${n}`,
  platformPassword: `plat_pw_${n}`,
});

describe('bootstrap on a managed Postgres (non-superuser admin)', () => {
  it('works on a fresh server, falling back when BYPASSRLS cannot be granted', async () => {
    const result = await bootstrap({ adminUrl, ...passwords(1) });
    expect(result.platformHasBypassRls).toBe(false); // a non-superuser cannot create BYPASSRLS roles
  });

  it('can be re-run to rotate passwords (this used to fail with "permission denied to alter role")', async () => {
    await bootstrap({ adminUrl, ...passwords(2) });
    for (const [role, pw] of [
      ['app_migrator', 'mig_pw_2'],
      ['app_runtime', 'run_pw_2'],
      ['app_platform', 'plat_pw_2'],
    ] as const) {
      const c = new pg.Client({ connectionString: roleUrl(adminUrl, role, pw) });
      await c.connect();
      await c.end();
    }
    // the old password no longer works
    const old = new pg.Client({ connectionString: roleUrl(adminUrl, 'app_runtime', 'run_pw_1') });
    await expect(old.connect()).rejects.toThrow(/password authentication failed/);
  });

  it('migrations apply, the runtime role stays restricted and the platform role still sees everything', async () => {
    const migratorUrl = roleUrl(adminUrl, 'app_migrator', 'mig_pw_2');
    const res = await migrate(migratorUrl);
    expect(res.applied.length).toBeGreaterThanOrEqual(8);

    const platform = new pg.Client({
      connectionString: roleUrl(adminUrl, 'app_platform', 'plat_pw_2'),
    });
    await platform.connect();
    await platform.query(`INSERT INTO plans (code, name) VALUES ('t', 'T')`); // DML works through inheritance
    const { rows } = await platform.query<{ n: number }>(`SELECT count(*)::int AS n FROM plans`);
    expect(rows[0]!.n).toBe(1);
    await platform.end();

    const runtime = new pg.Client({
      connectionString: roleUrl(adminUrl, 'app_runtime', 'run_pw_2'),
    });
    await runtime.connect();
    await expect(runtime.query('SELECT * FROM auth_sessions')).rejects.toThrow(/permission denied/);
    const info = (
      await runtime.query(
        `SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`,
      )
    ).rows[0];
    expect(info).toEqual({ rolsuper: false, rolbypassrls: false });
    await runtime.end();
  });

  it('refuses to continue when an existing runtime role could bypass RLS', async () => {
    const su = new pg.Client({
      connectionString: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`,
    });
    await su.connect();
    await su.query(`ALTER ROLE app_runtime BYPASSRLS`);
    await su.end();
    await expect(bootstrap({ adminUrl, ...passwords(3) })).rejects.toThrow(/SUPERUSER\/BYPASSRLS/);
  });
});
