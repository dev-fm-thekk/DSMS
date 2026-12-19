import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb, withTenant } from '@/db/client';
import { emitOutboxEvent } from '@/core/events';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { runFanoutJob, runTenantJob } from '../jobs.service';
import { closeAll, tenantIds } from '../../../../test/helpers/db';
import { API, otpBearer, staffBearer } from '../../../../test/helpers/api';

let app: Express;
let ids: { firstgear: string; roadstar: string };
let ownerAuth: { Authorization: string };
let learnerAuth: { Authorization: string };

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
  ownerAuth = (await staffBearer(app, DEV_USERS.owner.email, 'firstgear')).auth;
  learnerAuth = (await otpBearer(app, DEV_USERS.learner.phone, 'firstgear')).auth;
});

afterAll(async () => {
  await closeAll();
  await closeDb();
});

describe('jobs module', () => {
  it('lists registered jobs for managers and forbids learners', async () => {
    await request(app).get(`${API}/t/firstgear/jobs`).set(learnerAuth).expect(403);
    const res = await request(app).get(`${API}/t/firstgear/jobs`).set(ownerAuth).expect(200);
    expect(res.body.jobs).toEqual(
      expect.arrayContaining(['outbox.dispatch', 'lessons.reminders', 'fleet.document_expiry']),
    );
  });

  it('dispatches pending outbox events for a tenant', async () => {
    await withTenant(ids.firstgear, (tx) =>
      emitOutboxEvent(tx, {
        tenantId: ids.firstgear,
        eventType: 'test.event',
        aggregateId: ids.firstgear,
        payload: { hello: 'world' },
      }),
    );

    const res = await request(app)
      .post(`${API}/t/firstgear/jobs/run`)
      .set(ownerAuth)
      .send({ jobName: 'outbox.dispatch' })
      .expect(200);
    expect(res.body.jobName).toBe('outbox.dispatch');
    expect(res.body.processed).toBeGreaterThanOrEqual(1);
  });

  it('runs tenant-scoped cron jobs and fan-out across usable tenants', async () => {
    const single = await runTenantJob(ids.firstgear, 'fleet.document_expiry');
    expect(single.tenantId).toBe(ids.firstgear);

    const fanout = await runFanoutJob('lessons.reminders');
    expect(fanout.tenantsProcessed).toBeGreaterThanOrEqual(2);
    expect(fanout.results.map((r) => r.tenantId)).toEqual(
      expect.arrayContaining([ids.firstgear, ids.roadstar]),
    );

    const cleanup = await runFanoutJob('maintenance.cleanup');
    expect(cleanup.tenantsProcessed).toBeGreaterThanOrEqual(2);
  });
});
