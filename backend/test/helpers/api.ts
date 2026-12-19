import request from 'supertest';
import type { Express } from 'express';
import { DEV_PASSWORD } from '@/db/seed/dev-credentials';

export const API = '/api/v1';

export async function loginStaff(app: Express, email: string, password = DEV_PASSWORD) {
  const res = await request(app).post(`${API}/auth/login`).send({ email, password });
  if (res.status !== 200) {
    throw new Error(`staff login failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body as {
    accessToken: string;
    user: { id: string; fullName: string; isPlatformAdmin: boolean };
    memberships: { slug: string; roles: string[] }[];
  };
}

export async function loginOtp(app: Express, phone: string, code = '123456') {
  const reqRes = await request(app).post(`${API}/auth/otp/request`).send({ phone });
  if (reqRes.status !== 202) {
    throw new Error(`otp request failed (${reqRes.status}): ${JSON.stringify(reqRes.body)}`);
  }
  const res = await request(app).post(`${API}/auth/otp/verify`).send({ phone, code });
  if (res.status !== 200) {
    throw new Error(`otp verify failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body as {
    accessToken: string;
    user: { id: string; fullName: string; isPlatformAdmin: boolean };
    memberships: { slug: string; roles: string[] }[];
  };
}

export async function selectTenant(
  app: Express,
  accessToken: string,
  slug: string,
): Promise<string> {
  const res = await request(app)
    .post(`${API}/auth/select-tenant`)
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ slug });
  if (res.status !== 200) {
    throw new Error(`select-tenant(${slug}) failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return (res.body as { accessToken: string }).accessToken;
}

export async function staffBearer(app: Express, email: string, slug: string) {
  const session = await loginStaff(app, email);
  const token = await selectTenant(app, session.accessToken, slug);
  return { token, auth: { Authorization: `Bearer ${token}` }, userId: session.user.id };
}

export async function otpBearer(app: Express, phone: string, slug: string) {
  const session = await loginOtp(app, phone);
  const token = await selectTenant(app, session.accessToken, slug);
  return { token, auth: { Authorization: `Bearer ${token}` }, userId: session.user.id };
}
