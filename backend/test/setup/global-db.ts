/**
 * Vitest global setup: gives every test file a real, fully migrated and seeded Postgres.
 *
 *  - CI / custom:  set TEST_DATABASE_URL_ADMIN (a superuser connection to an empty server) and we use it.
 *  - Local:        otherwise an embedded PostgreSQL 17 (npm `embedded-postgres`) is started on a free port,
 *                  and removed afterwards. Nothing to install, no Docker.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import pg from 'pg';

const TEST_PASSWORDS = {
  migrator: 'test_migrator_pw',
  runtime: 'test_runtime_pw',
  platform: 'test_platform_pw',
};

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.listen(0, () => {
      const port = (srv.address() as { port: number }).port;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

export default async function setup(): Promise<() => Promise<void>> {
  const storageDir = mkdtempSync(join(tmpdir(), 'dsms-files-'));
  let adminUrl = process.env.TEST_DATABASE_URL_ADMIN;
  let stopEmbedded: (() => Promise<void>) | undefined;
  let dataDir: string | undefined;

  if (!adminUrl) {
    const { default: EmbeddedPostgres } = await import('embedded-postgres');
    const port = await freePort();
    dataDir = mkdtempSync(join(tmpdir(), 'dsms-pg-'));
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
    stopEmbedded = () => server.stop();
    adminUrl = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`;
  }

  // a fresh database per run, so a shared CI server stays clean
  const dbName = `dsms_test_${Date.now()}`;
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${dbName}`);
  await admin.end();
  const url = new URL(adminUrl);
  url.pathname = `/${dbName}`;
  const dbAdminUrl = url.toString();

  const role = (name: string, pw: string) => {
    const u = new URL(dbAdminUrl);
    u.username = name;
    u.password = pw;
    return u.toString();
  };

  Object.assign(process.env, {
    NODE_ENV: 'test',
    STORAGE_DRIVER: 'local',
    STORAGE_LOCAL_DIR: storageDir,
    LOG_LEVEL: process.env.LOG_LEVEL ?? 'silent',
    RATE_LIMIT_ENABLED: 'false',
    OTP_DEV_FIXED_CODE: '123456',
    OTP_MAX_REQUESTS_PER_15_MIN: '50',
    JWT_ACCESS_SECRET: 'test-secret-test-secret-test-secret-123456',
    DATABASE_URL_ADMIN: dbAdminUrl,
    DATABASE_URL_MIGRATOR: role('app_migrator', TEST_PASSWORDS.migrator),
    DATABASE_URL: role('app_runtime', TEST_PASSWORDS.runtime),
    DATABASE_URL_PLATFORM: role('app_platform', TEST_PASSWORDS.platform),
    CORS_ORIGINS: 'http://localhost:5173',
  });

  const { bootstrap } = await import('../../src/db/bootstrap');
  const { migrate } = await import('../../src/db/migrator');
  await bootstrap({
    adminUrl: dbAdminUrl,
    migratorPassword: TEST_PASSWORDS.migrator,
    runtimePassword: TEST_PASSWORDS.runtime,
    platformPassword: TEST_PASSWORDS.platform,
  });
  await migrate(process.env.DATABASE_URL_MIGRATOR!);

  const { seedAll } = await import('../../src/db/seed');
  const { closeDb } = await import('../../src/db/client');
  await seedAll();
  await closeDb();

  return async () => {
    rmSync(storageDir, { recursive: true, force: true });
    if (stopEmbedded) {
      await stopEmbedded();
      if (dataDir) rmSync(dataDir, { recursive: true, force: true });
    } else {
      const a = new pg.Client({ connectionString: adminUrl });
      await a.connect();
      await a.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
      await a.end();
    }
  };
}
