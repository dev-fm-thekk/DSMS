import request from 'supertest';
import { expect } from 'vitest';
import type { Express } from 'express';
import { DEV_PASSWORD } from '@/db/seed/dev-credentials';

export const API = '/api/v1';
export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** await a request and insist on a status, showing the body when it differs */
export async function expectStatus(
  p: Promise<request.Response>,
  status: number,
): Promise<request.Response> {
  const r = await p;
  expect(r.status, JSON.stringify(r.body)).toBe(status);
  return r;
}

/** Staff sign in (email + password), pick a school, return the school-scoped access token. */
export async function staffToken(app: Express, email: string, slug: string): Promise<string> {
  const login = await expectStatus(
    request(app).post(`${API}/auth/login`).send({ email, password: DEV_PASSWORD }),
    200,
  );
  const sel = await expectStatus(
    request(app)
      .post(`${API}/auth/select-tenant`)
      .set(bearer(login.body.accessToken))
      .send({ slug }),
    200,
  );
  return sel.body.accessToken as string;
}

/** Phone + OTP sign in (needs OTP_DEV_FIXED_CODE), pick a school, return the school-scoped access token. */
export async function phoneToken(app: Express, phone: string, slug: string): Promise<string> {
  await expectStatus(request(app).post(`${API}/auth/otp/request`).send({ phone }), 202);
  const login = await expectStatus(
    request(app).post(`${API}/auth/otp/verify`).send({ phone, code: '123456' }),
    200,
  );
  const sel = await expectStatus(
    request(app)
      .post(`${API}/auth/select-tenant`)
      .set(bearer(login.body.accessToken))
      .send({ slug }),
    200,
  );
  return sel.body.accessToken as string;
}

let counter = 0;
/** unique-per-run values so tests never collide on slugs, codes or phones */
export const unique = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`.toLowerCase();
export const uniquePhone = () =>
  `+9197${String(Date.now()).slice(-6)}${String(counter++ % 100).padStart(2, '0')}`;
