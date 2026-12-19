import { z } from 'zod';
import {
  createSkillSchema,
  idSchema,
  listSkillsQuerySchema,
  submitLessonReportSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

const bearer = [{ bearerAuth: [] }];
const tenantParams = z.object({ tenantSlug: z.string() });
const idParams = tenantParams.extend({ id: idSchema });
const body = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });

export function registerProgressOpenApi(): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/skills',
    tags: ['Progress'],
    summary: 'List skill catalogue (platform + school)',
    security: bearer,
    request: { params: tenantParams, query: listSkillsQuerySchema },
    responses: { 200: ok('Skills', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/skills',
    tags: ['Progress'],
    summary: 'Add a school-specific skill',
    security: bearer,
    request: { params: tenantParams, ...body(createSkillSchema) },
    responses: { 201: ok('Created skill', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/lessons/{id}/report',
    tags: ['Progress'],
    summary: 'Submit post-lesson report (idempotent by clientGeneratedId)',
    security: bearer,
    request: { params: idParams, ...body(submitLessonReportSchema) },
    responses: { 201: ok('Report saved', z.any()), 200: ok('Replayed report', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/learners/{id}/progress',
    tags: ['Progress'],
    summary: 'Learner skill matrix and readiness',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Progress', z.any()), 404: errors[404] },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/learners/{id}/reports',
    tags: ['Progress'],
    summary: 'Learner lesson report history',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Reports', z.any()), 404: errors[404] },
  });
}
