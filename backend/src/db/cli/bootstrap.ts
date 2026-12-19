import { bootstrap } from '../bootstrap';
import { log, need } from './_env';

const result = await bootstrap({
  adminUrl: need('DATABASE_URL_ADMIN'),
  migratorPassword: need('APP_MIGRATOR_PASSWORD'),
  runtimePassword: need('APP_RUNTIME_PASSWORD'),
  platformPassword: need('APP_PLATFORM_PASSWORD'),
  log,
});
log(`app_platform BYPASSRLS: ${result.platformHasBypassRls}`);
