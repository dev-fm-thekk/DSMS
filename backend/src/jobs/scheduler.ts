import type { JobName } from '@dsms/shared';
import { logger } from '@/core/logger';
import { runFanoutJob } from '@/modules/jobs';

/**
 * Runs the background jobs on a timer inside the API process: no extra service to deploy.
 *  - every minute: sending queued notifications, lesson reminders, no-show checks
 *  - once a day (after 01:00 UTC, about 6:30 in India): expiry and dues alerts, follow-ups, cleanup
 * Run ONE API instance with JOBS_ENABLED=true (set it to false on the others), or hand the same jobs to a real
 * scheduler later: they are the same functions the "run now" endpoint calls.
 */
const EVERY_MINUTE: JobName[] = [
  'outbox.dispatch',
  'notifications.send',
  'lessons.reminders',
  'lessons.auto_no_show_check',
];
const DAILY: JobName[] = [
  'fleet.document_expiry',
  'fleet.service_due',
  'licensing.expiry',
  'licensing.dl_eligible',
  'billing.dues',
  'enquiries.follow_ups',
  'maintenance.cleanup',
];
const DAILY_AFTER_UTC_HOUR = 1;

export function startJobScheduler(now: () => Date = () => new Date()): () => void {
  const log = logger();
  let running = false;
  let lastDailyRun = '';

  async function runAll(names: JobName[]): Promise<void> {
    for (const name of names) {
      try {
        const r = await runFanoutJob(name, now());
        if (r.totalProcessed > 0) log.info({ job: name, processed: r.totalProcessed }, 'job ran');
      } catch (err) {
        log.error({ err, job: name }, 'job failed'); // one failing job never stops the others
      }
    }
  }

  async function tick(): Promise<void> {
    if (running) return; // the previous round is still going
    running = true;
    try {
      await runAll(EVERY_MINUTE);
      const t = now();
      const today = t.toISOString().slice(0, 10);
      if (t.getUTCHours() >= DAILY_AFTER_UTC_HOUR && lastDailyRun !== today) {
        lastDailyRun = today;
        await runAll(DAILY);
      }
    } finally {
      running = false;
    }
  }

  const timer = setInterval(() => void tick(), 60_000);
  timer.unref();
  log.info('background jobs scheduled (every minute, and daily)');
  return () => clearInterval(timer);
}
