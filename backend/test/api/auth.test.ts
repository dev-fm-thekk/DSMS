import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { invalidateTenantCache } from '@/core/tenancy/tenant-directory';
import { DEV_PASSWORD, DEV_USERS } from '@/db/seed/dev-credentials';
import { closeAll, connectAs, tenantIds } from '../helpers/db';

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

const API = '/api/v1';
/** await a request and insist on 200, showing the body when it is not */
const ok = async (p: Promise<request.Response>) => {
  const r = await p;
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r;
};
const cookieOf = (res: request.Response) =>
  (res.headers['set-cookie'] as unknown as string[] | undefined)?.find((c) =>
    c.startsWith('dsms_rt='),
  );
const rt = (cookie: string) => cookie.split(';')[0]!;

async function otpLogin(phone: string) {
  await request(app).post(`${API}/auth/otp/request`).send({ phone }).expect(202);
  return request(app).post(`${API}/auth/otp/verify`).send({ phone, code: '123456' });
}
async function staffLogin(email: string, password = DEV_PASSWORD) {
  return request(app).post(`${API}/auth/login`).send({ email, password });
}
async function tenantToken(accessToken: string, slug: string) {
  const res = await request(app)
    .post(`${API}/auth/select-tenant`)
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ slug });
  return res;
}

describe('phone OTP login', () => {
  it('learner: request code → verify → schools list; sets an httpOnly refresh cookie', async () => {
    const res = await ok(otpLogin(DEV_USERS.learner.phone));
    expect(res.body.user.fullName).toBe('Aarav Patil');
    expect(res.body.memberships.map((m: { slug: string }) => m.slug)).toEqual(['firstgear']);
    expect(res.body.memberships[0].roles).toEqual(['learner']);
    const cookie = cookieOf(res)!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Path=\/api\/v1\/auth/);
  });

  it('accepts a phone typed the Indian way (98765 43210 style) and normalises it', async () => {
    await request(app).post(`${API}/auth/otp/request`).send({ phone: '99000 00201' }).expect(202);
    await request(app)
      .post(`${API}/auth/otp/verify`)
      .send({ phone: '09900000201', code: '123456' })
      .expect(200);
  });

  it('never reveals whether a number has an account', async () => {
    const known = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ phone: DEV_USERS.learner.phone });
    const unknown = await request(app)
      .post(`${API}/auth/otp/request`)
      .send({ phone: '+919111111111' });
    expect(unknown.status).toBe(known.status);
    expect(unknown.body).toEqual(known.body);
    // and the unknown number cannot log in
    const res = await request(app)
      .post(`${API}/auth/otp/verify`)
      .send({ phone: '+919111111111', code: '123456' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('OTP_INVALID');
  });

  it('wrong codes are counted and lock the challenge after 5 attempts', async () => {
    const phone = DEV_USERS.guardian.phone;
    await request(app).post(`${API}/auth/otp/request`).send({ phone }).expect(202);
    for (let i = 0; i < 5; i++) {
      const bad = await request(app).post(`${API}/auth/otp/verify`).send({ phone, code: '000000' });
      expect(bad.body.error.code).toBe('OTP_INVALID');
    }
    const locked = await request(app)
      .post(`${API}/auth/otp/verify`)
      .send({ phone, code: '123456' });
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe('OTP_LOCKED');
    // a fresh code works again
    await ok(otpLogin(phone));
  });

  it('rejects a malformed code before touching the database', async () => {
    const res = await request(app)
      .post(`${API}/auth/otp/verify`)
      .send({ phone: DEV_USERS.learner.phone, code: 'abc' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.requestId).toBeTruthy();
  });
});

describe('staff email + password login', () => {
  it('owner logs in; platform admin is flagged', async () => {
    const res = await ok(staffLogin(DEV_USERS.owner.email));
    expect(res.body.user.isPlatformAdmin).toBe(false);
    const pa = await ok(staffLogin(DEV_USERS.platformAdmin.email));
    expect(pa.body.user.isPlatformAdmin).toBe(true);
    expect(pa.body.memberships).toEqual([]);
  });

  it('wrong password and unknown email look identical', async () => {
    const wrong = await staffLogin(DEV_USERS.owner.email, 'nope-nope-nope');
    const unknown = await staffLogin('nobody@nowhere.test', 'nope-nope-nope');
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });
});

describe('one person, several schools', () => {
  it('Priya sees both schools with different roles and can open each', async () => {
    const login = await ok(staffLogin(DEV_USERS.staff.email));
    const byslug = Object.fromEntries(
      login.body.memberships.map((m: { slug: string; roles: string[] }) => [m.slug, m.roles]),
    );
    expect(byslug).toEqual({ firstgear: ['office_staff'], roadstar: ['manager'] });

    const fg = await ok(tenantToken(login.body.accessToken, 'firstgear'));
    const rs = await ok(tenantToken(login.body.accessToken, 'roadstar'));
    const meFg = await request(app)
      .get(`${API}/t/firstgear/me`)
      .set('Authorization', `Bearer ${fg.body.accessToken}`)
      .expect(200);
    const meRs = await request(app)
      .get(`${API}/t/roadstar/me`)
      .set('Authorization', `Bearer ${rs.body.accessToken}`)
      .expect(200);
    expect(meFg.body.roles).toEqual(['office_staff']);
    expect(meRs.body.roles).toEqual(['manager']);
    expect(meFg.body.tenant.name).toBe('FirstGear Driving School');
    expect(meRs.body.tenant.name).toBe('Roadstar Motor Training');
    // office staff cannot manage settings; a manager can
    expect(meFg.body.permissions['settings:manage']).toBeUndefined();
    expect(meRs.body.permissions['settings:manage']).toBe('any');
  });

  it('you cannot select a school you do not belong to', async () => {
    const owner = await ok(staffLogin(DEV_USERS.owner.email));
    const res = await tenantToken(owner.body.accessToken, 'roadstar');
    expect(res.status).toBe(404);
    const missing = await tenantToken(owner.body.accessToken, 'no-such-school');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe(res.body.error.code); // same answer: no school enumeration
  });
});

describe('tenant isolation at the HTTP layer', () => {
  it("a token for school A is useless on school B's URL", async () => {
    const owner = await ok(staffLogin(DEV_USERS.owner.email));
    const fg = await ok(tenantToken(owner.body.accessToken, 'firstgear'));
    const res = await request(app)
      .get(`${API}/t/roadstar/me`)
      .set('Authorization', `Bearer ${fg.body.accessToken}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_A_MEMBER');
  });

  it('a tenant-less token cannot open any school route', async () => {
    const owner = await ok(staffLogin(DEV_USERS.owner.email));
    const res = await request(app)
      .get(`${API}/t/firstgear/me`)
      .set('Authorization', `Bearer ${owner.body.accessToken}`);
    expect(res.status).toBe(404);
  });

  it('no token → 401; garbage token → 401', async () => {
    await request(app).get(`${API}/t/firstgear/me`).expect(401);
    await request(app)
      .get(`${API}/t/firstgear/me`)
      .set('Authorization', 'Bearer not.a.jwt')
      .expect(401);
  });

  it('roles come from the database, so a learner gets learner permissions only', async () => {
    const login = await ok(otpLogin(DEV_USERS.learner.phone));
    const t = await ok(tenantToken(login.body.accessToken, 'firstgear'));
    const me = await request(app)
      .get(`${API}/t/firstgear/me`)
      .set('Authorization', `Bearer ${t.body.accessToken}`)
      .expect(200);
    expect(me.body.roles).toEqual(['learner']);
    expect(me.body.permissions['lesson:book']).toBe('own');
    expect(me.body.permissions['enquiry:read']).toBeUndefined();
    expect(me.body.permissions['payroll:manage']).toBeUndefined();
  });

  it('a removed member loses access immediately (after the short membership cache)', async () => {
    const platform = await connectAs('platform');
    const login = await ok(staffLogin(DEV_USERS.staff.email));
    const t = await ok(tenantToken(login.body.accessToken, 'roadstar'));
    await request(app)
      .get(`${API}/t/roadstar/me`)
      .set('Authorization', `Bearer ${t.body.accessToken}`)
      .expect(200);
    try {
      await platform.query(
        `UPDATE tenant_memberships SET status = 'suspended' WHERE tenant_id = $1 AND user_id = (SELECT id FROM users WHERE email = $2)`,
        [ids.roadstar, DEV_USERS.staff.email],
      );
      invalidateTenantCache();
      await request(app)
        .get(`${API}/t/roadstar/me`)
        .set('Authorization', `Bearer ${t.body.accessToken}`)
        .expect(404);
    } finally {
      await platform.query(
        `UPDATE tenant_memberships SET status = 'active' WHERE tenant_id = $1 AND user_id = (SELECT id FROM users WHERE email = $2)`,
        [ids.roadstar, DEV_USERS.staff.email],
      );
      invalidateTenantCache();
    }
  });
});

describe('suspended schools', () => {
  it('everything except /me answers 403 TENANT_SUSPENDED until reactivated', async () => {
    const platform = await connectAs('platform');
    const owner = await ok(staffLogin(DEV_USERS.roadstarOwner.email));
    const t = await ok(tenantToken(owner.body.accessToken, 'roadstar'));
    const auth = { Authorization: `Bearer ${t.body.accessToken}` };
    try {
      await platform.query(
        `UPDATE tenants SET status = 'suspended', suspended_at = now() WHERE id = $1`,
        [ids.roadstar],
      );
      invalidateTenantCache();
      const blocked = await request(app).get(`${API}/t/roadstar/anything`).set(auth);
      expect(blocked.status).toBe(403);
      expect(blocked.body.error.code).toBe('TENANT_SUSPENDED');
      await request(app).get(`${API}/t/roadstar/me`).set(auth).expect(200); // the owner can still see why
    } finally {
      await platform.query(
        `UPDATE tenants SET status = 'trialing', suspended_at = NULL WHERE id = $1`,
        [ids.roadstar],
      );
      invalidateTenantCache();
    }
    const back = await request(app).get(`${API}/t/roadstar/anything`).set(auth);
    expect(back.status).toBe(404); // reachable again (no such route)
  });
});

describe('refresh tokens', () => {
  it('rotate on every use, and re-using an old token revokes the whole session family', async () => {
    const login = await ok(staffLogin(DEV_USERS.owner.email));
    const first = rt(cookieOf(login)!);

    const r1 = await request(app)
      .post(`${API}/auth/refresh`)
      .set('Cookie', first)
      .send({ slug: 'firstgear' })
      .expect(200);
    expect(r1.body.tenant.slug).toBe('firstgear');
    const second = rt(cookieOf(r1)!);
    expect(second).not.toBe(first);

    // the new access token really is scoped to the school
    await request(app)
      .get(`${API}/t/firstgear/me`)
      .set('Authorization', `Bearer ${r1.body.accessToken}`)
      .expect(200);

    // replaying the OLD token = theft signal
    const replay = await request(app).post(`${API}/auth/refresh`).set('Cookie', first).send({});
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe('REFRESH_REUSED');
    // ...and the legitimate newer token is dead too
    const dead = await request(app).post(`${API}/auth/refresh`).set('Cookie', second).send({});
    expect(dead.status).toBe(401);
  });

  it('logout revokes the session', async () => {
    const login = await ok(staffLogin(DEV_USERS.owner.email));
    const cookie = rt(cookieOf(login)!);
    await request(app).post(`${API}/auth/logout`).set('Cookie', cookie).expect(204);
    await request(app).post(`${API}/auth/refresh`).set('Cookie', cookie).send({}).expect(401);
  });

  it('no cookie → 401', async () => {
    await request(app).post(`${API}/auth/refresh`).send({}).expect(401);
  });
});

describe('platform basics', () => {
  it('health and readiness', async () => {
    await request(app).get('/healthz').expect(200);
    await request(app).get('/readyz').expect(200);
  });

  it('unknown routes use the error envelope', async () => {
    const res = await request(app).get(`${API}/nope`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.headers['x-request-id']).toBeTruthy();
  });
});
