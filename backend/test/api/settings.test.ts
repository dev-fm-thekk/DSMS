import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb, withTenant } from '@/db/client';
import { getSetting } from '@/modules/settings';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { closeAll, connectAs, tenantIds } from '../helpers/db';
import { API, bearer, expectStatus, staffToken } from '../helpers/http';

let app: Express;
let ids: { firstgear: string; roadstar: string };
let owner: string;

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
  owner = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
});
afterAll(async () => {
  await closeAll();
  await closeDb();
});

const patch = (values: Record<string, unknown>, token = owner, slug = 'roadstar') =>
  request(app).patch(`${API}/t/${slug}/settings`).set(bearer(token)).send({ values });

describe('settings', () => {
  it('lists every setting with its value, default and what it does', async () => {
    const res = await expectStatus(
      request(app).get(`${API}/t/roadstar/settings`).set(bearer(owner)),
      200,
    );
    expect(res.body.settings).toHaveLength(20);
    const cutoff = res.body.settings.find(
      (s: { key: string }) => s.key === 'booking.cancellation_cutoff_hours',
    );
    expect(cutoff).toMatchObject({ value: 3, default: 3, isDefault: true });
    expect(cutoff.description).toMatch(/cancel/i);
  });

  it('a text setting that looks like a number stays text (the SAC code on invoices)', async () => {
    const res = await expectStatus(
      request(app).get(`${API}/t/roadstar/settings`).set(bearer(owner)),
      200,
    );
    const sac = res.body.settings.find((s: { key: string }) => s.key === 'billing.sac_code');
    expect(sac.value).toBe('999293'); // not the number 999293
    expect(
      await withTenant(ids.roadstar, (tx) => getSetting(tx, ids.roadstar, 'billing.sac_code')),
    ).toBe('999293');
  });

  it('changes are validated, saved, audited and readable by other modules', async () => {
    const res = await expectStatus(
      patch({ 'booking.cancellation_cutoff_hours': 4, 'reminders.lesson_reminder_time': '19:30' }),
      200,
    );
    const cutoff = res.body.settings.find(
      (s: { key: string }) => s.key === 'booking.cancellation_cutoff_hours',
    );
    expect(cutoff).toMatchObject({ value: 4, isDefault: false });

    // the typed reader the booking module will use
    const read = await withTenant(ids.roadstar, (tx) =>
      getSetting(tx, ids.roadstar, 'booking.cancellation_cutoff_hours'),
    );
    expect(read).toBe(4);
    // another school is unaffected
    const other = await withTenant(ids.firstgear, (tx) =>
      getSetting(tx, ids.firstgear, 'booking.cancellation_cutoff_hours'),
    );
    expect(other).toBe(3);

    const admin = await connectAs('platform');
    const { rows } = await admin.query(
      `SELECT changes FROM audit_logs WHERE tenant_id = $1 AND entity_type = 'settings' ORDER BY id DESC LIMIT 1`,
      [ids.roadstar],
    );
    expect(rows[0].changes['booking.cancellation_cutoff_hours']).toEqual([3, 4]);

    await expectStatus(
      patch({ 'booking.cancellation_cutoff_hours': 3, 'reminders.lesson_reminder_time': '18:00' }),
      200,
    ); // restore
  });

  it('rejects bad values with the exact key in the error', async () => {
    const bad = await patch({
      'billing.gst_rate_bps': 1700,
      'booking.operating_hours': { start: '20:00', end: '06:00' },
    });
    expect(bad.status).toBe(400);
    const paths = bad.body.error.details.issues.map((i: { path: string }) => i.path);
    expect(paths).toContain('values.billing.gst_rate_bps');
    expect(paths.some((p: string) => p.startsWith('values.booking.operating_hours'))).toBe(true);
  });

  it('rejects unknown keys and an empty change', async () => {
    const unknown = await patch({ 'made.up_key': 1 });
    expect(unknown.status).toBe(400);
    expect(unknown.body.error.details.issues[0].message).toMatch(/unknown/i);
    expect((await patch({})).status).toBe(400);
  });

  it('everything is saved or nothing is (one bad value blocks the whole change)', async () => {
    const res = await patch({ 'booking.max_advance_days': 30, 'billing.gst_rate_bps': 1 });
    expect(res.status).toBe(400);
    const now = await withTenant(ids.roadstar, (tx) =>
      getSetting(tx, ids.roadstar, 'booking.max_advance_days'),
    );
    expect(now).toBe(21);
  });

  it('breakdown alerts can only go to people in this school', async () => {
    const admin = await connectAs('platform');
    const fgOwner = (
      await admin.query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [
        DEV_USERS.owner.email,
      ])
    ).rows[0]!.id;
    const ownRs = (
      await admin.query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [
        DEV_USERS.roadstarOwner.email,
      ])
    ).rows[0]!.id;
    const outsider = await patch({ 'routing.vehicle_breakdown_user_ids': [fgOwner] });
    expect(outsider.status).toBe(400);
    expect(outsider.body.error.details.issues[0].message).toMatch(/not an active member/);
    await expectStatus(patch({ 'routing.vehicle_breakdown_user_ids': [ownRs] }), 200);
  });

  it('only owner and manager; learners and staff cannot even read them', async () => {
    const staff = await staffToken(app, DEV_USERS.staff.email, 'firstgear');
    await request(app).get(`${API}/t/firstgear/settings`).set(bearer(staff)).expect(403);
    await request(app)
      .patch(`${API}/t/firstgear/settings`)
      .set(bearer(staff))
      .send({ values: { 'booking.slot_step_minutes': 30 } })
      .expect(403);
    // Priya is a MANAGER at Roadstar: allowed there
    const asManager = await staffToken(app, DEV_USERS.staff.email, 'roadstar');
    await expectStatus(request(app).get(`${API}/t/roadstar/settings`).set(bearer(asManager)), 200);
  });

  it("one school can never read or write another school's settings", async () => {
    const fgOwner = await staffToken(app, DEV_USERS.owner.email, 'firstgear');
    await request(app).get(`${API}/t/roadstar/settings`).set(bearer(fgOwner)).expect(404);
    await request(app)
      .patch(`${API}/t/roadstar/settings`)
      .set(bearer(fgOwner))
      .send({ values: { 'booking.slot_step_minutes': 5 } })
      .expect(404);
  });
});
