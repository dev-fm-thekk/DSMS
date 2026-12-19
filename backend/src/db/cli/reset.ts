/** DEV ONLY: drop everything in schema `app` and rebuild (bootstrap -> migrate -> seed). */
import pg from 'pg';
import { bootstrap } from '../bootstrap';
import { migrate } from '../migrator';
import { closeDb } from '../client';
import { seedAll } from '../seed';
import { log, need } from './_env';

if (process.env.NODE_ENV === 'production') {
  console.error('db:reset refuses to run when NODE_ENV=production.');
  process.exit(1);
}
const adminUrl = need('DATABASE_URL_ADMIN');
const admin = new pg.Client({ connectionString: adminUrl });
await admin.connect();
await admin.query('DROP SCHEMA IF EXISTS app CASCADE');
await admin.end();
log('dropped schema app');

await bootstrap({
  adminUrl,
  migratorPassword: need('APP_MIGRATOR_PASSWORD'),
  runtimePassword: need('APP_RUNTIME_PASSWORD'),
  platformPassword: need('APP_PLATFORM_PASSWORD'),
  log,
});
const result = await migrate(need('DATABASE_URL_MIGRATOR'), log);
log(`migrations applied: ${result.applied.length}`);
try {
  await seedAll({ log });
} finally {
  await closeDb();
}
