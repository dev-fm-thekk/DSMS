import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { closeAll, connectAs } from '../helpers/db';
import { API, bearer, expectStatus, phoneToken, unique, uniquePhone } from '../helpers/http';

// These tests use a school of their own, so they never change the counts other tests rely on.
let app: Express;
let slug: string;
let owner: string;

beforeAll(async () => {
  app = createApp();
  slug = unique('inst-');
  const phone = uniquePhone();
  await expectStatus(request(app).post(`${API}/public/signup/otp`).send({ phone }), 202);
  const res = await expectStatus(
    request(app)
      .post(`${API}/public/signup`)
      .send({
        phone,
        code: '123456',
        owner: { fullName: 'Ritu Sane' },
        school: { name: 'Sane Driving', slug, stateCode: '27', address: '1 Park Street, Pune' },
      }),
    201,
  );
  owner = res.body.accessToken;
});
afterAll(async () => {
  await closeAll();
  await closeDb();
});

const url = () => `${API}/t/${slug}/instructors`;
const body = (over: Record<string, unknown> = {}) => ({
  person: { fullName: 'Mohan Patil', phone: uniquePhone() },
  employeeCode: unique('INS').slice(0, 20),
  gender: 'male',
  drivingLicenceNumber: 'MH1220150099',
  drivingLicenceExpiresOn: '2030-01-01',
  employmentType: 'part_time',
  joinedOn: '2026-12-01',
  vehicleTypes: ['car'],
  hourlyRatePaise: 30000,
  ...over,
});

describe('adding an instructor who is not yet in the school', () => {
  it('gives them a login, the instructor role and a pay rate in one step', async () => {
    const b = body();
    const made = (await expectStatus(request(app).post(url()).set(bearer(owner)).send(b), 201))
      .body;
    expect(made.fullName).toBe('Mohan Patil');
    expect(made.phone).toBe(b.person.phone);
    expect(made.vehicleTypes).toEqual(['car']);
    const rates = (
      await expectStatus(request(app).get(`${url()}/${made.id}/pay-rates`).set(bearer(owner)), 200)
    ).body;
    expect(rates.data[0].hourlyRatePaise).toBe(30000);
    // they can now sign in with their phone and are an instructor of this school
    const token = await phoneToken(app, b.person.phone, slug);
    const me = (await expectStatus(request(app).get(`${API}/t/${slug}/me`).set(bearer(token)), 200))
      .body;
    expect(me.roles).toEqual(['instructor']);
  });

  it('needs exactly one of userId or person', async () => {
    await expectStatus(
      request(app)
        .post(url())
        .set(bearer(owner))
        .send(body({ person: undefined })),
      400,
    );
  });

  it('does not accept the same staff code twice', async () => {
    const first = body();
    await expectStatus(request(app).post(url()).set(bearer(owner)).send(first), 201);
    const again = body({ employeeCode: first.employeeCode });
    const res = await request(app).post(url()).set(bearer(owner)).send(again);
    expect([400, 409]).toContain(res.status);
  });

  it('stops at the plan limit without leaving a stray login', async () => {
    // the starter plan allows 3 instructors; two exist now, add the third, then the fourth must be refused
    await expectStatus(request(app).post(url()).set(bearer(owner)).send(body()), 201);
    const extra = body();
    const res = await request(app).post(url()).set(bearer(owner)).send(extra);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PLAN_LIMIT_REACHED');
    const admin = await connectAs('platform');
    const { rows } = await admin.query('SELECT 1 FROM users WHERE phone = $1', [
      extra.person.phone,
    ]);
    expect(rows).toHaveLength(0);
  });
});
