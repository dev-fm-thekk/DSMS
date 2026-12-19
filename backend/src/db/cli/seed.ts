import { closeDb } from '../client';
import { seedAll } from '../seed';
import { log } from './_env';

try {
  await seedAll({ demo: process.argv.includes('--demo'), log });
} finally {
  await closeDb();
}
