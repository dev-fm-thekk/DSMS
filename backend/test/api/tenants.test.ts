import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb, withTenant } from '@/db/client';
import { invalidateTenantCache } from '@/core/tenancy/tenant-directory';
import { assertWithinPlanLimit } from '@/modules/tenants';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { closeAll, connectAs, tenantIds } from '../helpers/db';
import {
  API,
  bearer,
  expectStatus,
  phoneToken,
  staffToken,
  unique,
  uniquePhone,
} from '../helpers/http';

let app: Express;
let ids: { firstgear: string; roadstar: string };

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
});
afterAll(async () => {
  await closeAll();
  await closeDb();
});

const signupBody = (over: Record<string, unknown> = {}) => {
  const slug = unique('s-');
  return {
    phone: uniquePhone(),
    code: '123456',
    owner: { fullName: 'Nikhil Rao' },
    school: {
      name: 'Rao Driving Academy',
      slug,
      stateCode: '27',
      address: '12 MG Road, Pune',
      city: 'Pune',
      pincode: '411001',
    },
    ...over,
  };
};

describe('public catalogue', () => {
  it('lists the plans a school can start on', async () => {
    const res = await expectStatus(request(app).get(`${API}/public/plans`), 200);
    expect(res.body.plans.map((p: { code: string }) => p.code)).toEqual([
      'starter',
      'growth',
      'scale',
    ]);
    expect(res.body.plans[0]).toMatchObject({
      maxVehicles: 5,
      maxInstructors: 3,
      maxActiveLearners: 100,
    });
    expect(res.body.plans[2].maxVehicles).toBeNull(); // unlimited
  });

  it('checks whether a school address is free', async () => {
    const check = async (slug: string) =>
      (await request(app).get(`${API}/public/slug-available`).query({ slug })).body;
    expect(await check('firstgear')).toMatchObject({ available: false, reason: 'taken' });
    expect(await check('api')).toMatchObject({ available: false, reason: 'reserved' });
    expect(await check('-bad-')).toMatchObject({ available: false, reason: 'invalid' });
    expect(await check(unique('free-'))).toMatchObject({ available: true });
    expect(await check('FirstGear')).toMatchObject({ slug: 'firstgear', available: false });
  });
});

describe('self-serve signup', () => {
  it('creates a school with starter courses, default settings and a trial, and signs the owner in', async () => {
    const body = signupBody();
    await expectStatus(
      request(app).post(`${API}/public/signup/otp`).send({ phone: body.phone }),
      202,
    );
    const res = await expectStatus(request(app).post(`${API}/public/signup`).send(body), 201);

    expect(res.body.tenant).toMatchObject({
      slug: body.school.slug,
      name: 'Rao Driving Academy',
      status: 'trialing',
      roles: ['owner'],
    });
    expect([res.headers['set-cookie']].flat().join(';')).toMatch(/dsms_rt=.*HttpOnly/i);

    const token = res.body.accessToken as string;
    const me = await expectStatus(
      request(app).get(`${API}/t/${body.school.slug}/me`).set(bearer(token)),
      200,
    );
    expect(me.body.roles).toEqual(['owner']);
    expect(me.body.tenant.planCode).toBe('starter');
    expect(me.body.tenant.features.payroll).toBe(false); // starter plan

    const courses = await expectStatus(
      request(app).get(`${API}/t/${body.school.slug}/courses`).set(bearer(token)),
      200,
    );
    expect(courses.body.courses.map((c: { code: string }) => c.code)).toEqual([
      'TWO_WHEELER',
      'CAR_LEARNER',
      'CAR_LICENCE',
      'REFRESHER',
    ]);

    const profile = await expectStatus(
      request(app).get(`${API}/t/${body.school.slug}/tenant-profile`).set(bearer(token)),
      200,
    );
    expect(profile.body).toMatchObject({
      invoicePrefix: 'RDA',
      timezone: 'Asia/Kolkata',
      phone: body.phone,
      invoicePrefixEditable: true,
    });

    const usage = await expectStatus(
      request(app).get(`${API}/t/${body.school.slug}/usage`).set(bearer(token)),
      200,
    );
    expect(usage.body.trialDaysLeft).toBeGreaterThanOrEqual(13);
    expect(usage.body.limits.maxVehicles).toBe(5);
  });

  it('refuses a taken address WITHOUT using up the code', async () => {
    const body = signupBody();
    await expectStatus(
      request(app).post(`${API}/public/signup/otp`).send({ phone: body.phone }),
      202,
    );
    const taken = await request(app)
      .post(`${API}/public/signup`)
      .send({ ...body, school: { ...body.school, slug: 'firstgear' } });
    expect(taken.status).toBe(409);
    expect(taken.body.error.code).toBe('SLUG_TAKEN');
    // the same code still works for a free address
    await expectStatus(request(app).post(`${API}/public/signup`).send(body), 201);
  });

  it('a wrong code creates nothing and counts the attempt', async () => {
    const body = signupBody();
    await expectStatus(
      request(app).post(`${API}/public/signup/otp`).send({ phone: body.phone }),
      202,
    );
    const bad = await request(app)
      .post(`${API}/public/signup`)
      .send({ ...body, code: '000000' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('OTP_INVALID');
    const free = await request(app)
      .get(`${API}/public/slug-available`)
      .query({ slug: body.school.slug });
    expect(free.body.available).toBe(true);
  });

  it('needs a code that was really requested for that phone and purpose', async () => {
    const res = await request(app).post(`${API}/public/signup`).send(signupBody());
    expect(res.status).toBe(401);
    // a LOGIN code cannot be used to sign up
    await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ phone: DEV_USERS.learner.phone })
      .expect(202);
    const cross = await request(app)
      .post(`${API}/public/signup`)
      .send(signupBody({ phone: DEV_USERS.learner.phone }));
    expect(cross.status).toBe(401);
  });

  it('rejects an email that belongs to another account, and bots that fill the hidden field', async () => {
    const body = signupBody({
      owner: { fullName: 'X Y', email: DEV_USERS.owner.email, password: 'a-long-password' },
    });
    await expectStatus(
      request(app).post(`${API}/public/signup/otp`).send({ phone: body.phone }),
      202,
    );
    const clash = await request(app).post(`${API}/public/signup`).send(body);
    expect(clash.status).toBe(409);
    const bot = await request(app)
      .post(`${API}/public/signup`)
      .send(signupBody({ website: 'http://spam' }));
    expect(bot.status).toBe(400);
  });

  it('an existing person becomes owner of an additional school and keeps their account', async () => {
    const phone = DEV_USERS.manager.phone; // Rohan: manager at FirstGear
    const body = signupBody({ phone, owner: { fullName: 'Rohan D' } });
    await expectStatus(request(app).post(`${API}/public/signup/otp`).send({ phone }), 202);
    const res = await expectStatus(request(app).post(`${API}/public/signup`).send(body), 201);
    const slugs = res.body.memberships.map(
      (m: { slug: string; roles: string[] }) => `${m.slug}:${m.roles.join('+')}`,
    );
    expect(slugs).toContain('firstgear:manager');
    expect(slugs).toContain(`${body.school.slug}:owner`);
    // original password login still works
    await staffToken(app, DEV_USERS.manager.email, 'firstgear');
  });

  it('can also give the owner an email + password login', async () => {
    const email = `${unique('owner')}@signup.test`;
    const body = signupBody({
      owner: { fullName: 'Pw Owner', email, password: 'correct-horse-battery' },
    });
    await expectStatus(
      request(app).post(`${API}/public/signup/otp`).send({ phone: body.phone }),
      202,
    );
    await expectStatus(request(app).post(`${API}/public/signup`).send(body), 201);
    await expectStatus(
      request(app).post(`${API}/auth/login`).send({ email, password: 'correct-horse-battery' }),
      200,
    );
  });
});

describe('school profile', () => {
  it('owner reads and edits it; changes are audited', async () => {
    const t = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
    const before = await expectStatus(
      request(app).get(`${API}/t/roadstar/tenant-profile`).set(bearer(t)),
      200,
    );
    expect(before.body.invoicePrefix).toBe('RS');
    const res = await expectStatus(
      request(app)
        .patch(`${API}/t/roadstar/tenant-profile`)
        .set(bearer(t))
        .send({ phone: '98200 11111', brandColour: '#1D4ED8', city: 'Pune' }),
      200,
    );
    expect(res.body).toMatchObject({ phone: '+919820011111', brandColour: '#1D4ED8' });
    const admin = await connectAs('platform');
    const { rows } = await admin.query(
      `SELECT changes FROM audit_logs WHERE tenant_id = $1 AND entity_type = 'tenant_profile' ORDER BY id DESC LIMIT 1`,
      [ids.roadstar],
    );
    expect(rows[0].changes.phone[1]).toBe('+919820011111');
  });

  it('GSTIN must match the state code', async () => {
    const t = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
    const bad = await request(app)
      .patch(`${API}/t/roadstar/tenant-profile`)
      .set(bearer(t))
      .send({ gstin: '29AABCR1234A1Z5' });
    expect(bad.status).toBe(400);
    expect(JSON.stringify(bad.body.error.details)).toMatch(/GSTIN/);
    await expectStatus(
      request(app)
        .patch(`${API}/t/roadstar/tenant-profile`)
        .set(bearer(t))
        .send({ gstin: '27AABCR1234A1Z5' }),
      200,
    );
    const malformed = await request(app)
      .patch(`${API}/t/roadstar/tenant-profile`)
      .set(bearer(t))
      .send({ gstin: 'NOPE' });
    expect(malformed.status).toBe(400);
  });

  it('the invoice prefix locks once an invoice has been issued', async () => {
    const body = signupBody();
    await request(app).post(`${API}/public/signup/otp`).send({ phone: body.phone });
    const s = await expectStatus(request(app).post(`${API}/public/signup`).send(body), 201);
    const token = s.body.accessToken as string;
    const url = `${API}/t/${body.school.slug}/tenant-profile`;
    await expectStatus(
      request(app).patch(url).set(bearer(token)).send({ invoicePrefix: 'abc' }),
      200,
    ); // free to change, upper-cased

    // issue an invoice the way billing will
    const admin = await connectAs('platform');
    const tenant = (
      await admin.query<{ id: string }>(`SELECT id FROM tenants WHERE slug = $1`, [
        body.school.slug,
      ])
    ).rows[0]!.id;
    const learner = (
      await admin.query<{ id: string }>(
        `INSERT INTO learners (tenant_id, full_name, phone) VALUES ($1, 'L', '+919800000001') RETURNING id`,
        [tenant],
      )
    ).rows[0]!.id;
    await admin.query(
      `INSERT INTO invoices (tenant_id, learner_id, status, invoice_number, issue_date, issued_at, bill_to_name, place_of_supply_state)
       VALUES ($1, $2, 'issued', 'ABC/2026-27/INV/000001', '2026-05-10', now(), 'L', '27')`,
      [tenant, learner],
    );
    const locked = await request(app).patch(url).set(bearer(token)).send({ invoicePrefix: 'XYZ' });
    expect(locked.status).toBe(422);
    expect(locked.body.error.code).toBe('BUSINESS_RULE');
    const get = await expectStatus(request(app).get(url).set(bearer(token)), 200);
    expect(get.body).toMatchObject({ invoicePrefix: 'ABC', invoicePrefixEditable: false });
    await expectStatus(
      request(app).patch(url).set(bearer(token)).send({ invoicePrefix: 'ABC', city: 'Nashik' }),
      200,
    ); // unchanged prefix is fine
  });

  it('only owner and manager may see or change it', async () => {
    const staff = await staffToken(app, DEV_USERS.staff.email, 'firstgear'); // office_staff
    await request(app).get(`${API}/t/firstgear/tenant-profile`).set(bearer(staff)).expect(403);
    await request(app)
      .patch(`${API}/t/firstgear/tenant-profile`)
      .set(bearer(staff))
      .send({ city: 'X' })
      .expect(403);
    const learner = await phoneToken(app, DEV_USERS.learner.phone, 'firstgear');
    await request(app).get(`${API}/t/firstgear/tenant-profile`).set(bearer(learner)).expect(403);
    const mgr = await staffToken(app, DEV_USERS.manager.email, 'firstgear');
    await expectStatus(request(app).get(`${API}/t/firstgear/tenant-profile`).set(bearer(mgr)), 200);
  });

  it('is invisible across schools: each owner only ever gets their own', async () => {
    const fg = await staffToken(app, DEV_USERS.owner.email, 'firstgear');
    const rs = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
    const a = await expectStatus(
      request(app).get(`${API}/t/firstgear/tenant-profile`).set(bearer(fg)),
      200,
    );
    const b = await expectStatus(
      request(app).get(`${API}/t/roadstar/tenant-profile`).set(bearer(rs)),
      200,
    );
    expect(a.body.invoicePrefix).toBe('FG');
    expect(b.body.invoicePrefix).toBe('RS');
    await request(app).get(`${API}/t/firstgear/tenant-profile`).set(bearer(rs)).expect(404);
  });
});

describe('usage, limits and the setup checklist', () => {
  it('shows plan usage against limits', async () => {
    const rs = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
    const u = await expectStatus(request(app).get(`${API}/t/roadstar/usage`).set(bearer(rs)), 200);
    expect(u.body).toMatchObject({
      plan: { code: 'starter' },
      status: 'trialing',
      usage: { vehicles: 5, instructors: 0 },
      limits: { maxVehicles: 5, maxInstructors: 3 },
    });
    const fg = await staffToken(app, DEV_USERS.owner.email, 'firstgear');
    const f = await expectStatus(request(app).get(`${API}/t/firstgear/usage`).set(bearer(fg)), 200);
    expect(f.body).toMatchObject({
      plan: { code: 'scale' },
      usage: { vehicles: 20, instructors: 10 },
      limits: { maxVehicles: null },
      trialDaysLeft: null,
    });
  });

  it('usage is still readable while a school is suspended', async () => {
    const platform = await connectAs('platform');
    const rs = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
    try {
      await platform.query(
        `UPDATE tenants SET status = 'suspended', suspended_at = now() WHERE id = $1`,
        [ids.roadstar],
      );
      invalidateTenantCache();
      await expectStatus(request(app).get(`${API}/t/roadstar/usage`).set(bearer(rs)), 200);
      await request(app).get(`${API}/t/roadstar/settings`).set(bearer(rs)).expect(403);
    } finally {
      await platform.query(
        `UPDATE tenants SET status = 'trialing', suspended_at = NULL WHERE id = $1`,
        [ids.roadstar],
      );
      invalidateTenantCache();
    }
  });

  it('blocks creating more than the plan allows (PLAN_LIMIT_REACHED) and honours overrides', async () => {
    const attempt = (tenant: string, resource: 'vehicles' | 'instructors' | 'active_learners') =>
      withTenant(tenant, (tx) => assertWithinPlanLimit(tx, tenant, resource));
    await expect(attempt(ids.roadstar, 'vehicles')).rejects.toMatchObject({
      code: 'PLAN_LIMIT_REACHED',
      details: { resource: 'vehicles', limit: 5, current: 5, plan: 'starter' },
    });
    await expect(attempt(ids.roadstar, 'instructors')).resolves.toBeUndefined(); // 0 of 3
    await expect(attempt(ids.firstgear, 'vehicles')).resolves.toBeUndefined(); // unlimited plan

    const platform = await connectAs('platform');
    try {
      await platform.query(
        `UPDATE tenants SET plan_overrides = '{"max_vehicles": 6}' WHERE id = $1`,
        [ids.roadstar],
      );
      await expect(attempt(ids.roadstar, 'vehicles')).resolves.toBeUndefined();
    } finally {
      await platform.query(`UPDATE tenants SET plan_overrides = '{}' WHERE id = $1`, [
        ids.roadstar,
      ]);
    }
  });

  it('the checklist reflects what exists', async () => {
    const fg = await staffToken(app, DEV_USERS.owner.email, 'firstgear');
    const f = await expectStatus(
      request(app).get(`${API}/t/firstgear/setup-checklist`).set(bearer(fg)),
      200,
    );
    const done = Object.fromEntries(
      f.body.items.map((i: { key: string; done: boolean }) => [i.key, i.done]),
    );
    expect(done).toMatchObject({
      courses: true,
      vehicles: true,
      instructors: true,
      team: true,
    });

    const body = signupBody();
    await request(app).post(`${API}/public/signup/otp`).send({ phone: body.phone });
    const s = await expectStatus(request(app).post(`${API}/public/signup`).send(body), 201);
    const fresh = await expectStatus(
      request(app)
        .get(`${API}/t/${body.school.slug}/setup-checklist`)
        .set(bearer(s.body.accessToken)),
      200,
    );
    expect(fresh.body).toMatchObject({ completed: 2, total: 6 }); // profile + starter courses
  });
});
