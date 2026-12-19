import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { invalidateTenantCache } from '@/core/tenancy/tenant-directory';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { closeAll, connectAs } from '../../../../test/helpers/db';
import { API, loginStaff, selectTenant } from '../../../../test/helpers/api';

let app: Express;
let platformAuth: { Authorization: string };
let ownerAuth: { Authorization: string };

beforeAll(async () => {
  app = createApp();
  const pa = await loginStaff(app, DEV_USERS.platformAdmin.email);
  platformAuth = { Authorization: `Bearer ${pa.accessToken}` };
  const owner = await loginStaff(app, DEV_USERS.owner.email);
  ownerAuth = { Authorization: `Bearer ${owner.accessToken}` };
});

afterAll(async () => {
  await closeAll();
  await closeDb();
});

describe('platform admin module', () => {
  it('blocks non-platform-admins from /platform routes', async () => {
    await request(app).get(`${API}/platform/tenants`).set(ownerAuth).expect(403);
    await request(app).get(`${API}/platform/plans`).set(ownerAuth).expect(403);
    await request(app).get(`${API}/platform/audit`).set(ownerAuth).expect(403);
  });

  it('lists tenants with plan usage and lists plans', async () => {
    const res = await request(app)
      .get(`${API}/platform/tenants?q=firstgear`)
      .set(platformAuth)
      .expect(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].slug).toBe('firstgear');
    expect(Number(res.body.data[0].instructors)).toBe(10);

    const plans = await request(app).get(`${API}/platform/plans`).set(platformAuth).expect(200);
    expect(plans.body.data.map((p: { code: string }) => p.code)).toEqual(
      expect.arrayContaining(['starter', 'growth', 'scale']),
    );
  });

  it('provisions a school, updates plan/overrides, suspends, reactivates and writes platform audit log', async () => {
    const suffix = String(Date.now()).slice(-6);
    const slug = `pa-school-${suffix}`;
    const email = `owner-${suffix}@paschool.test`;

    const created = await request(app)
      .post(`${API}/platform/tenants`)
      .set(platformAuth)
      .send({
        slug,
        name: 'PA Test Driving School',
        planCode: 'starter',
        status: 'trialing',
        profile: {
          legalName: 'PA Test Driving School Pvt Ltd',
          stateCode: '27',
          address: '123 Test Road, Pune',
          invoicePrefix: 'PA',
        },
        owner: {
          fullName: 'PA Test Owner',
          email,
        },
      })
      .expect(201);
    const tenantId = created.body.id as string;

    // Duplicate slug is rejected with 409 SLUG_TAKEN
    const dup = await request(app)
      .post(`${API}/platform/tenants`)
      .set(platformAuth)
      .send({
        slug,
        name: 'Duplicate School',
        planCode: 'starter',
        profile: {
          legalName: 'Dup Pvt Ltd',
          stateCode: '27',
          address: 'Addr',
          invoicePrefix: 'DP',
        },
        owner: { fullName: 'Dup Owner', email: `dup-${suffix}@paschool.test` },
      });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('SLUG_TAKEN');

    // Change plan + overrides
    const planUpdated = await request(app)
      .put(`${API}/platform/tenants/${tenantId}/plan`)
      .set(platformAuth)
      .send({
        planCode: 'growth',
        planOverrides: { max_vehicles: 40 },
      })
      .expect(200);
    expect(planUpdated.body.plan_code).toBe('growth');
    expect(Number(planUpdated.body.max_vehicles)).toBe(40);

    // Suspend & reactivate
    const suspended = await request(app)
      .post(`${API}/platform/tenants/${tenantId}/suspend`)
      .set(platformAuth)
      .send({ reason: 'Overdue payment' })
      .expect(200);
    expect(suspended.body.status).toBe('suspended');

    const reactivated = await request(app)
      .post(`${API}/platform/tenants/${tenantId}/reactivate`)
      .set(platformAuth)
      .expect(200);
    expect(reactivated.body.status).toBe('active');

    // Audit log includes tenant entries
    const audit = await request(app)
      .get(`${API}/platform/audit?tenantId=${tenantId}`)
      .set(platformAuth)
      .expect(200);
    expect(audit.body.data.length).toBeGreaterThanOrEqual(3);

    // Ensure platform admin cannot use a tenant-less token on tenant routes
    const pa = await loginStaff(app, DEV_USERS.platformAdmin.email);
    await request(app)
      .get(`${API}/t/${slug}/me`)
      .set('Authorization', `Bearer ${pa.accessToken}`)
      .expect(404);
    await expect(selectTenant(app, pa.accessToken, slug)).rejects.toThrow(/404/);

    // Clean up test tenant
    const p = await connectAs('platform');
    await p.query(`UPDATE tenants SET status = 'cancelled', cancelled_at = now() WHERE id = $1`, [
      tenantId,
    ]);
    invalidateTenantCache(slug);
  });
});
