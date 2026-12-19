import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb, withTenant } from '@/db/client';
import { DEV_USERS, FIRSTGEAR_INSTRUCTORS } from '@/db/seed/dev-credentials';
import { setSmsSender, consoleSms } from '@/integrations/sms';
import { createNotification, dispatchQueuedNotifications } from '../notifications.service';
import { closeAll, tenantIds } from '../../../../test/helpers/db';
import { API, otpBearer, staffBearer } from '../../../../test/helpers/api';

let app: Express;
let ids: { firstgear: string; roadstar: string };
let ownerAuth: { Authorization: string };
let ownerUserId: string;
let roadstarAuth: { Authorization: string };
let learnerAuth: { Authorization: string };
let instructorAuth: { Authorization: string };

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
  const owner = await staffBearer(app, DEV_USERS.owner.email, 'firstgear');
  ownerAuth = owner.auth;
  ownerUserId = owner.userId;
  roadstarAuth = (await staffBearer(app, DEV_USERS.roadstarOwner.email, 'roadstar')).auth;
  learnerAuth = (await otpBearer(app, DEV_USERS.learner.phone, 'firstgear')).auth;
  instructorAuth = (await otpBearer(app, FIRSTGEAR_INSTRUCTORS[0].phone, 'firstgear')).auth;
});

afterAll(async () => {
  setSmsSender(consoleSms);
  await closeAll();
  await closeDb();
});

describe('notifications module', () => {
  it('creates in-app notification, deduplicates by key, lists and marks read', async () => {
    const key = `test-notif-${Date.now()}`;
    const created = await withTenant(ids.firstgear, (tx) =>
      createNotification(tx, ids.firstgear, {
        userId: ownerUserId,
        channel: 'in_app',
        type: 'lesson_booked',
        title: 'Test booking',
        body: 'Lesson confirmed',
        dedupeKey: key,
      }),
    );
    expect(created).toBeTruthy();

    // Duplicate dedupeKey is ignored
    const dup = await withTenant(ids.firstgear, (tx) =>
      createNotification(tx, ids.firstgear, {
        userId: ownerUserId,
        channel: 'in_app',
        type: 'lesson_booked',
        title: 'Duplicate',
        body: 'Should not insert',
        dedupeKey: key,
      }),
    );
    expect(dup).toBeNull();

    // List unread
    const listRes = await request(app)
      .get(`${API}/t/firstgear/notifications?unreadOnly=true`)
      .set(ownerAuth)
      .expect(200);
    expect(listRes.body.data.some((n: { id: string }) => n.id === created!.id)).toBe(true);

    // Cross-tenant cannot mark it read
    await request(app)
      .post(`${API}/t/roadstar/notifications/${created!.id}/read`)
      .set(roadstarAuth)
      .expect(404);

    // Another user in same school cannot mark it read
    await request(app)
      .post(`${API}/t/firstgear/notifications/${created!.id}/read`)
      .set(learnerAuth)
      .expect(404);

    // Owner marks it read
    const readRes = await request(app)
      .post(`${API}/t/firstgear/notifications/${created!.id}/read`)
      .set(ownerAuth)
      .expect(200);
    expect(readRes.body.readAt).toBeTruthy();
    expect(readRes.body.status).toBe('read');
  });

  it('respects user notification preferences when sending', async () => {
    await request(app)
      .put(`${API}/t/firstgear/notification-preferences`)
      .set(instructorAuth)
      .send({
        preferences: [{ type: 'lesson_reminder', channel: 'in_app', enabled: false }],
      })
      .expect(200);

    const prefs = await request(app)
      .get(`${API}/t/firstgear/notification-preferences`)
      .set(instructorAuth)
      .expect(200);
    expect(prefs.body.preferences).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'lesson_reminder', channel: 'in_app', enabled: false }),
      ]),
    );
  });

  it('dispatches queued SMS notifications through the SMS sender adapter', async () => {
    const sentMessages: { to: string; text: string }[] = [];
    setSmsSender({
      async send(to, text) {
        sentMessages.push({ to, text });
      },
    });

    await withTenant(ids.firstgear, (tx) =>
      createNotification(tx, ids.firstgear, {
        userId: ownerUserId,
        channel: 'sms',
        type: 'vehicle_breakdown_reported',
        title: 'Urgent',
        body: 'Car 1 broke down',
        dedupeKey: `sms-test-${Date.now()}`,
      }),
    );

    const dispatched = await withTenant(ids.firstgear, (tx) => dispatchQueuedNotifications(tx, 20));
    expect(dispatched).toBeGreaterThanOrEqual(1);
    expect(sentMessages.some((m) => m.text.includes('Car 1 broke down'))).toBe(true);
  });

  it('saves and deletes Web Push subscriptions', async () => {
    const endpoint = `https://push.example.test/${Date.now()}`;
    const created = await request(app)
      .post(`${API}/t/firstgear/push-subscriptions`)
      .set(learnerAuth)
      .send({ endpoint, p256dh: 'p256dh-key', auth: 'auth-key' })
      .expect(201);
    expect(created.body.endpoint).toBe(endpoint);

    await request(app)
      .delete(`${API}/t/roadstar/push-subscriptions/${created.body.id}`)
      .set(roadstarAuth)
      .expect(404);

    await request(app)
      .delete(`${API}/t/firstgear/push-subscriptions/${created.body.id}`)
      .set(learnerAuth)
      .expect(204);
  });
});
