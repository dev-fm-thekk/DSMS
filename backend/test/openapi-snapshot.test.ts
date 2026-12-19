import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createApp } from '@/app';
import { buildOpenApiDocument } from '@/core/openapi/registry';

describe('the API description in docs/api/openapi.json', () => {
  it('matches the code: run `pnpm openapi:snapshot` and commit when an endpoint or a contract changes', () => {
    createApp(); // registers every module's endpoints
    const fresh = JSON.parse(JSON.stringify(buildOpenApiDocument('/')));
    const saved = JSON.parse(
      readFileSync(resolve(__dirname, '../../docs/api/openapi.json'), 'utf-8'),
    );
    expect(Object.keys(fresh.paths).sort()).toEqual(Object.keys(saved.paths).sort());
    expect(fresh).toEqual(saved);
  });

  it('describes the endpoints the frontend will use', () => {
    createApp();
    const doc = buildOpenApiDocument('/');
    const has = (path: string, method: string) =>
      Boolean((doc.paths as Record<string, Record<string, unknown>>)[path]?.[method]);
    for (const [method, path] of [
      ['post', '/api/v1/auth/login'],
      ['get', '/api/v1/t/{tenantSlug}/dashboard'],
      ['post', '/api/v1/t/{tenantSlug}/enrollments'],
      ['post', '/api/v1/t/{tenantSlug}/payments'],
      ['get', '/api/v1/t/{tenantSlug}/invoices/{id}/pdf'],
      ['post', '/api/v1/t/{tenantSlug}/licensing/journeys/{id}/dl-tests'],
      ['get', '/api/v1/t/{tenantSlug}/payroll/entries/{id}/payslip'],
      ['get', '/api/v1/t/{tenantSlug}/reports/{report}'],
      ['post', '/api/v1/t/{tenantSlug}/tenant-profile/logo'],
      ['post', '/api/v1/t/{tenantSlug}/lessons'],
      ['get', '/api/v1/platform/tenants'],
    ] as const) {
      expect(has(path, method), `${method.toUpperCase()} ${path}`).toBe(true);
    }
  });
});
