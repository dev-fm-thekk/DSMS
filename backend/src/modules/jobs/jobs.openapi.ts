import { z } from 'zod';
import { runJobBodySchema } from '@dsms/shared';
import { ok, registry } from '@/core/openapi/registry';

const bearer = [{ bearerAuth: [] }];
const tenantParams = z.object({ tenantSlug: z.string() });

export function registerJobsOpenApi(): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/jobs',
    tags: ['Jobs'],
    summary: 'List registered background job names',
    security: bearer,
    request: { params: tenantParams },
    responses: { 200: ok('Job names', z.object({ jobs: z.array(z.string()) })) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/jobs/run',
    tags: ['Jobs'],
    summary: 'Run a tenant-scoped background job now',
    security: bearer,
    request: {
      params: tenantParams,
      body: { content: { 'application/json': { schema: runJobBodySchema } } },
    },
    responses: { 200: ok('Job execution result', z.any()) },
  });
}
