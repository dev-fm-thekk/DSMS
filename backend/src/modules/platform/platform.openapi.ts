import { z } from 'zod';
import {
  createPlanSchema,
  createPlatformTenantSchema,
  idSchema,
  listPlatformAuditQuerySchema,
  listPlatformTenantsQuerySchema,
  setTenantStatusSchema,
  suspendTenantSchema,
  updatePlanSchema,
  updatePlatformTenantSchema,
  updateTenantPlanSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

const bearer = [{ bearerAuth: [] }];
const idParams = z.object({ id: idSchema });
const body = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });

export function registerPlatformOpenApi(): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/platform/tenants',
    tags: ['Platform'],
    summary: 'List schools with plan usage vs limits',
    security: bearer,
    request: { query: listPlatformTenantsQuerySchema },
    responses: { 200: ok('Tenants list', z.any()), 403: errors[403] },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/platform/tenants',
    tags: ['Platform'],
    summary: 'Provision a new school',
    security: bearer,
    request: body(createPlatformTenantSchema),
    responses: { 201: ok('Created tenant', z.any()), 403: errors[403] },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/platform/tenants/{id}',
    tags: ['Platform'],
    summary: 'Get school details and usage',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Tenant detail', z.any()), 404: errors[404] },
  });
  registry.registerPath({
    method: 'patch',
    path: '/api/v1/platform/tenants/{id}',
    tags: ['Platform'],
    summary: 'Update school name or slug',
    security: bearer,
    request: { params: idParams, ...body(updatePlatformTenantSchema) },
    responses: { 200: ok('Updated tenant', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/platform/tenants/{id}/suspend',
    tags: ['Platform'],
    summary: 'Suspend a school',
    security: bearer,
    request: { params: idParams, ...body(suspendTenantSchema) },
    responses: { 200: ok('Suspended', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/platform/tenants/{id}/reactivate',
    tags: ['Platform'],
    summary: 'Reactivate a suspended school',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Reactivated', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/platform/tenants/{id}/status',
    tags: ['Platform'],
    summary: 'Set school status',
    security: bearer,
    request: { params: idParams, ...body(setTenantStatusSchema) },
    responses: { 200: ok('Updated status', z.any()) },
  });
  registry.registerPath({
    method: 'put',
    path: '/api/v1/platform/tenants/{id}/plan',
    tags: ['Platform'],
    summary: 'Change plan, overrides or trial end date',
    security: bearer,
    request: { params: idParams, ...body(updateTenantPlanSchema) },
    responses: { 200: ok('Plan updated', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/platform/plans',
    tags: ['Platform'],
    summary: 'List SaaS plans',
    security: bearer,
    responses: { 200: ok('Plans', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/platform/plans',
    tags: ['Platform'],
    summary: 'Create a SaaS plan',
    security: bearer,
    request: body(createPlanSchema),
    responses: { 201: ok('Created plan', z.any()) },
  });
  registry.registerPath({
    method: 'patch',
    path: '/api/v1/platform/plans/{id}',
    tags: ['Platform'],
    summary: 'Update a SaaS plan',
    security: bearer,
    request: { params: idParams, ...body(updatePlanSchema) },
    responses: { 200: ok('Updated plan', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/platform/audit',
    tags: ['Platform'],
    summary: 'View platform audit log',
    security: bearer,
    request: { query: listPlatformAuditQuerySchema },
    responses: { 200: ok('Audit log', z.any()) },
  });
}
