/**
 * Optional local Postgres 17 with no Docker and no Supabase account (npm `embedded-postgres`).
 * Starts the server, creates the database, runs bootstrap + migrations + seed, writes backend/.env if missing,
 * then keeps running until Ctrl+C. Data persists in .embedded-pg/ at the repo root.
 *
 *   pnpm -F @dsms/backend db:local            # start (seeds on first run)
 *   pnpm -F @dsms/backend db:local --fresh    # wipe and start over
 */
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';
import EmbeddedPostgres from 'embedded-postgres';
import { bootstrap } from '../bootstrap';
import { migrate } from '../migrator';
import { log } from './_env';

const root = resolve(import.meta.dirname, '../../../..');
const dataDir = resolve(root, '.embedded-pg');
const PORT = Number(process.env.LOCAL_PG_PORT ?? 54329);
const DB = 'dsms_dev';
const PW = {
  migrator: 'dev_migrator_password',
  runtime: 'dev_runtime_password',
  platform: 'dev_platform_password',
};

if (process.argv.includes('--fresh') && existsSync(dataDir)) {
  rmSync(dataDir, { recursive: true, force: true });
  log('wiped .embedded-pg');
}

const first = !existsSync(resolve(dataDir, 'PG_VERSION'));
const server = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'postgres',
  password: 'postgres',
  port: PORT,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--no-locale'], // Windows would otherwise pick WIN1252
  onLog: () => {},
  onError: (e) => console.error(String(e)),
});
if (first) await server.initialise();
await server.start();
log(`postgres 17 listening on 127.0.0.1:${PORT}`);

const base = (user: string, password: string, db = DB) =>
  `postgresql://${user}:${password}@127.0.0.1:${PORT}/${db}`;
const adminUrl = base('postgres', 'postgres');
{
  const c = new pg.Client({ connectionString: base('postgres', 'postgres', 'postgres') });
  await c.connect();
  if (!(await c.query('SELECT 1 FROM pg_database WHERE datname = $1', [DB])).rowCount)
    await c.query(`CREATE DATABASE ${DB}`);
  await c.end();
}

await bootstrap({
  adminUrl,
  migratorPassword: PW.migrator,
  runtimePassword: PW.runtime,
  platformPassword: PW.platform,
  log,
});
const result = await migrate(base('app_migrator', PW.migrator), log);
log(`migrations applied: ${result.applied.length}`);

const env = {
  DATABASE_URL_ADMIN: adminUrl,
  DATABASE_URL_MIGRATOR: base('app_migrator', PW.migrator),
  DATABASE_URL: base('app_runtime', PW.runtime),
  DATABASE_URL_PLATFORM: base('app_platform', PW.platform),
  APP_MIGRATOR_PASSWORD: PW.migrator,
  APP_RUNTIME_PASSWORD: PW.runtime,
  APP_PLATFORM_PASSWORD: PW.platform,
};
const envFile = resolve(root, 'backend/.env');
if (!existsSync(envFile)) {
  writeFileSync(
    envFile,
    [
      '# written by `pnpm -F @dsms/backend db:local` (local embedded Postgres). Safe to replace with Supabase URLs.',
      'NODE_ENV=development',
      'PORT=4000',
      'LOG_LEVEL=debug',
      ...Object.entries(env).map(([k, v]) => `${k}=${v}`),
      'JWT_ACCESS_SECRET=local-dev-secret-local-dev-secret-local-dev-secret',
      'CORS_ORIGINS=http://localhost:5173',
      'OTP_DEV_FIXED_CODE=123456',
      '',
    ].join('\n'),
  );
  log('wrote backend/.env');
}
Object.assign(process.env, env, {
  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET ?? 'local-dev-secret-local-dev-secret-local-dev-secret',
});

if (first || process.argv.includes('--seed')) {
  const { seedAll } = await import('../seed');
  const { closeDb } = await import('../client');
  await seedAll({ log });
  await closeDb();
}
log('ready. Press Ctrl+C to stop.');

const stop = async () => {
  await server.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
