import { migrate } from '../migrator';
import { log, need } from './_env';

const result = await migrate(need('DATABASE_URL_MIGRATOR'), log);
log(`migrations applied: ${result.applied.length}, already up to date: ${result.skipped.length}`);
