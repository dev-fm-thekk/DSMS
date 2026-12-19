import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '@/app';

describe('OpenAPI document (generated from the shared Zod schemas)', () => {
  const app = createApp();

  it('describes the auth and school routes', async () => {
    const res = await request(app).get('/api/openapi.json').expect(200);
    expect(res.body.openapi).toBe('3.1.0');
    const paths = Object.keys(res.body.paths);
    expect(paths).toEqual(
      expect.arrayContaining([
        '/api/v1/auth/otp/request',
        '/api/v1/auth/otp/verify',
        '/api/v1/auth/login',
        '/api/v1/auth/select-tenant',
        '/api/v1/auth/refresh',
        '/api/v1/t/{tenantSlug}/me',
      ]),
    );
    expect(res.body.components.securitySchemes.bearerAuth.scheme).toBe('bearer');
  });

  it('the otp/verify body schema carries the 6-digit rule', async () => {
    const res = await request(app).get('/api/openapi.json');
    const schema =
      res.body.paths['/api/v1/auth/otp/verify'].post.requestBody.content['application/json'].schema;
    expect(JSON.stringify(schema)).toMatch(/\\d\{6\}|\^\\\\d\{6\}\$/);
  });

  it('serves Swagger UI', async () => {
    const res = await request(app).get('/api/docs/').expect(200);
    expect(res.text).toMatch(/swagger/i);
  });
});
