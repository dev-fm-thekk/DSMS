import { env } from '@/config/env';
import { DEV_PASSWORD, DEV_USERS } from './dev-credentials';
import { seedPlatformAdmin, seedPlatformReference } from './platform';
import { seedDemoStory } from './demo-story';
import { seedDemoTenants } from './tenants';

export interface SeedOptions {
  /** a story-driven month of demo data: enquiries, learners, payments, licences */
  demo?: boolean;
  log?: (m: string) => void;
}

/**
 * Local/dev/test: platform reference + dev platform admin + FirstGear + Roadstar.
 * Production: plans, shared library and a platform admin from PLATFORM_ADMIN_EMAIL / PLATFORM_ADMIN_PASSWORD only.
 */
export async function seedAll(opts: SeedOptions = {}): Promise<void> {
  const log = opts.log ?? (() => {});
  await seedPlatformReference();
  log('platform reference data (plans, skills, questions)');

  if (env().NODE_ENV === 'production') {
    const email = process.env.PLATFORM_ADMIN_EMAIL;
    const password = process.env.PLATFORM_ADMIN_PASSWORD;
    if (!email || !password || password.length < 12) {
      throw new Error(
        'Production seeding needs PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD (12+ characters).',
      );
    }
    await seedPlatformAdmin({ fullName: 'Platform Admin', email, password });
    log('platform admin from environment');
    return;
  }

  await seedPlatformAdmin({ ...DEV_USERS.platformAdmin, password: DEV_PASSWORD });
  log('dev platform admin');
  const ids = await seedDemoTenants();
  log(`demo schools: firstgear=${ids.firstgear} roadstar=${ids.roadstar}`);
  if (opts.demo) await seedDemoStory(log);
}
