import { env } from '@/config/env';
import { logger } from '@/core/logger';
import { assertRuntimeRoleIsSafe, closeDb } from '@/db/client';
import { createApp } from './app';
import { startJobScheduler } from './jobs/scheduler';

async function main(): Promise<void> {
  const log = logger();
  await assertRuntimeRoleIsSafe(); // refuse to run with a role that could bypass tenant isolation
  const app = createApp();
  const server = app.listen(env().PORT, () =>
    log.info({ port: env().PORT, env: env().NODE_ENV }, 'api listening'),
  );

  const stopJobs = env().JOBS_ENABLED ? startJobScheduler() : () => {};

  const shutdown = (signal: string) => {
    log.info({ signal }, 'shutting down');
    stopJobs();
    server.close(async () => {
      await closeDb();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
