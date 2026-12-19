import { z } from 'zod';
import {
  REPORT_NAMES,
  dashboardQuerySchema,
  reportQuerySchema,
  shareReportSchema,
  sharedReportQuerySchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

export function registerReportsOpenApi(): void {
  const base = { tags: ['Dashboard and reports'], security: [{ bearerAuth: [] }] };
  const slug = z.object({ tenantSlug: z.string() });
  const file = (type: string) => ({
    200: {
      description: 'Report',
      content: {
        'application/json': { schema: z.looseObject({}) },
        [type]: { schema: z.string() },
      },
    },
    403: errors[403],
  });

  registry.registerPath({
    ...base,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/dashboard',
    summary:
      "The owner's numbers for today, this week or this month: billed, collected, owed, lessons, learners, enquiry conversion, car costs, pass rate (owner, manager)",
    request: { params: slug, query: dashboardQuerySchema },
    responses: { 200: ok('Dashboard', z.looseObject({})), 403: errors[403] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/reports/{report}',
    summary:
      'A report as data (format=json), a spreadsheet (csv) or a printable PDF (pdf). Default: the last 30 days',
    request: {
      params: z.object({ tenantSlug: z.string(), report: z.enum(REPORT_NAMES) }),
      query: reportQuerySchema,
    },
    responses: file('text/csv'),
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/reports/share',
    summary:
      'Make an expiring read-only link to a report, for an accountant (plans that include report sharing)',
    request: {
      params: slug,
      body: { content: { 'application/json': { schema: shareReportSchema } } },
    },
    responses: { 201: ok('{ url, expiresAt }', z.looseObject({})), 403: errors[403] },
  });
  registry.registerPath({
    tags: ['Dashboard and reports'],
    method: 'get',
    path: '/api/v1/public/schools/{slug}/reports/{token}',
    summary: 'Open a shared report (no sign-in): json, csv or pdf',
    request: {
      params: z.object({ slug: z.string(), token: z.string() }),
      query: sharedReportQuerySchema,
    },
    responses: file('text/csv'),
  });
}
