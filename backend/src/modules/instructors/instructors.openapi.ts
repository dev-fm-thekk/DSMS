import { z } from 'zod';
import {
  createInstructorSchema,
  createLeaveSchema,
  createPayRateSchema,
  decideLeaveSchema,
  idSchema,
  listInstructorsQuerySchema,
  listLeavesQuerySchema,
  replaceRosterSchema,
  updateInstructorSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

const bearer = [{ bearerAuth: [] }];
const tenantParams = z.object({ tenantSlug: z.string() });
const idParams = tenantParams.extend({ id: idSchema });
const body = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });

export function registerInstructorsOpenApi(): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/instructors',
    tags: ['Instructors'],
    summary: 'List instructors',
    security: bearer,
    request: { params: tenantParams, query: listInstructorsQuerySchema },
    responses: { 200: ok('Instructors list', z.any()), 401: errors[401], 403: errors[403] },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/instructors',
    tags: ['Instructors'],
    summary: 'Create instructor profile (enforces plan limit)',
    security: bearer,
    request: { params: tenantParams, ...body(createInstructorSchema) },
    responses: { 201: ok('Created', z.any()), 400: errors[400], 403: errors[403] },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/instructors/{id}',
    tags: ['Instructors'],
    summary: 'Get instructor profile',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Instructor detail', z.any()), 404: errors[404] },
  });
  registry.registerPath({
    method: 'patch',
    path: '/api/v1/t/{tenantSlug}/instructors/{id}',
    tags: ['Instructors'],
    summary: 'Update instructor profile or qualifications',
    security: bearer,
    request: { params: idParams, ...body(updateInstructorSchema) },
    responses: { 200: ok('Updated', z.any()), 404: errors[404] },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/instructors/{id}/pay-rates',
    tags: ['Instructors'],
    summary: 'List instructor pay rates',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Pay rates', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/instructors/{id}/pay-rates',
    tags: ['Instructors'],
    summary: 'Add instructor pay rate',
    security: bearer,
    request: { params: idParams, ...body(createPayRateSchema) },
    responses: { 201: ok('Created', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/instructors/{id}/roster',
    tags: ['Instructors'],
    summary: 'Get instructor shift roster',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Roster', z.any()) },
  });
  registry.registerPath({
    method: 'put',
    path: '/api/v1/t/{tenantSlug}/instructors/{id}/roster',
    tags: ['Instructors'],
    summary: 'Replace instructor shift roster',
    security: bearer,
    request: { params: idParams, ...body(replaceRosterSchema) },
    responses: { 200: ok('Updated roster', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/shift-templates',
    tags: ['Instructors'],
    summary: 'List shift templates',
    security: bearer,
    request: { params: tenantParams },
    responses: { 200: ok('Shift templates', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/leaves',
    tags: ['Instructors'],
    summary: 'List leave requests',
    security: bearer,
    request: { params: tenantParams, query: listLeavesQuerySchema },
    responses: { 200: ok('Leaves list', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/leaves',
    tags: ['Instructors'],
    summary: 'Request instructor leave',
    security: bearer,
    request: { params: tenantParams, ...body(createLeaveSchema) },
    responses: { 201: ok('Leave created', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/leaves/{id}/approve',
    tags: ['Instructors'],
    summary: 'Approve leave (creates reservation or opens disruption)',
    security: bearer,
    request: { params: idParams, ...body(decideLeaveSchema) },
    responses: { 200: ok('Leave approved', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/leaves/{id}/reject',
    tags: ['Instructors'],
    summary: 'Reject leave',
    security: bearer,
    request: { params: idParams, ...body(decideLeaveSchema) },
    responses: { 200: ok('Leave rejected', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/leaves/{id}/cancel',
    tags: ['Instructors'],
    summary: 'Cancel leave and deactivate its reservation',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Leave cancelled', z.any()) },
  });
}
