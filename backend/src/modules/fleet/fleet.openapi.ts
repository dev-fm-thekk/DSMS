import { z } from 'zod';
import {
  createFineSchema,
  createFuelLogSchema,
  createUsageLogSchema,
  createVehicleDocumentSchema,
  createVehicleSchema,
  createVehicleServiceSchema,
  idSchema,
  listFinesQuerySchema,
  listVehiclesQuerySchema,
  reportBreakdownSchema,
  updateFineSchema,
  updateIncidentSchema,
  updateVehicleSchema,
  updateVehicleServiceSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

const bearer = [{ bearerAuth: [] }];
const tenantParams = z.object({ tenantSlug: z.string() });
const idParams = tenantParams.extend({ id: idSchema });
const body = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });

export function registerFleetOpenApi(): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/vehicles',
    tags: ['Fleet'],
    summary: 'List vehicles',
    security: bearer,
    request: { params: tenantParams, query: listVehiclesQuerySchema },
    responses: { 200: ok('Vehicles list', z.any()), 401: errors[401] },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/vehicles',
    tags: ['Fleet'],
    summary: 'Create vehicle (enforces plan limit)',
    security: bearer,
    request: { params: tenantParams, ...body(createVehicleSchema) },
    responses: { 201: ok('Created', z.any()), 403: errors[403] },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/vehicles/{id}',
    tags: ['Fleet'],
    summary: 'Get vehicle',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Vehicle', z.any()), 404: errors[404] },
  });
  registry.registerPath({
    method: 'patch',
    path: '/api/v1/t/{tenantSlug}/vehicles/{id}',
    tags: ['Fleet'],
    summary: 'Update vehicle',
    security: bearer,
    request: { params: idParams, ...body(updateVehicleSchema) },
    responses: { 200: ok('Updated', z.any()), 404: errors[404] },
  });
  registry.registerPath({
    method: 'delete',
    path: '/api/v1/t/{tenantSlug}/vehicles/{id}',
    tags: ['Fleet'],
    summary: 'Retire/delete vehicle',
    security: bearer,
    request: { params: idParams },
    responses: { 204: { description: 'Deleted' }, 404: errors[404] },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/vehicles/{id}/documents',
    tags: ['Fleet'],
    summary: 'Add vehicle document',
    security: bearer,
    request: { params: idParams, ...body(createVehicleDocumentSchema) },
    responses: { 201: ok('Document added', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/vehicles/{id}/services',
    tags: ['Fleet'],
    summary: 'Add vehicle service record',
    security: bearer,
    request: { params: idParams, ...body(createVehicleServiceSchema) },
    responses: { 201: ok('Service added', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/vehicles/{id}/fuel-logs',
    tags: ['Fleet'],
    summary: 'Log fuel refill',
    security: bearer,
    request: { params: idParams, ...body(createFuelLogSchema) },
    responses: { 201: ok('Fuel logged', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/vehicles/{id}/usage-logs',
    tags: ['Fleet'],
    summary: 'Log vehicle usage',
    security: bearer,
    request: { params: idParams, ...body(createUsageLogSchema) },
    responses: { 201: ok('Usage logged', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/vehicles/{id}/breakdown',
    tags: ['Fleet'],
    summary: 'One-tap breakdown report (opens disruption and alerts fleet contacts)',
    security: bearer,
    request: { params: idParams, ...body(reportBreakdownSchema) },
    responses: { 201: ok('Breakdown reported', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/incidents',
    tags: ['Fleet'],
    summary: 'List vehicle incidents',
    security: bearer,
    request: { params: tenantParams },
    responses: { 200: ok('Incidents', z.any()) },
  });
  registry.registerPath({
    method: 'patch',
    path: '/api/v1/t/{tenantSlug}/incidents/{id}',
    tags: ['Fleet'],
    summary: 'Update or resolve incident',
    security: bearer,
    request: { params: idParams, ...body(updateIncidentSchema) },
    responses: { 200: ok('Updated incident', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/fines',
    tags: ['Fleet'],
    summary: 'List traffic fines',
    security: bearer,
    request: { params: tenantParams, query: listFinesQuerySchema },
    responses: { 200: ok('Fines', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/fines',
    tags: ['Fleet'],
    summary: 'Record traffic fine',
    security: bearer,
    request: { params: tenantParams, ...body(createFineSchema) },
    responses: { 201: ok('Fine recorded', z.any()) },
  });
  registry.registerPath({
    method: 'patch',
    path: '/api/v1/t/{tenantSlug}/fines/{id}',
    tags: ['Fleet'],
    summary: 'Update traffic fine',
    security: bearer,
    request: { params: idParams, ...body(updateFineSchema) },
    responses: { 200: ok('Updated fine', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/fines/{id}/trace',
    tags: ['Fleet'],
    summary: 'Trace driver from offence timestamp against lessons/usage logs',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Trace result', z.any()) },
  });

  const vehicleSub = (suffix: string, summary: string) =>
    registry.registerPath({
      method: 'get',
      path: `/api/v1/t/{tenantSlug}/vehicles/{id}/${suffix}`,
      tags: ['Fleet'],
      summary,
      security: bearer,
      request: { params: idParams },
      responses: { 200: ok('List', z.any()), 404: errors[404] },
    });
  vehicleSub(
    'documents',
    'Papers on file for this vehicle (insurance, PUC, fitness...) with expiry',
  );
  vehicleSub('services', 'Service history and what is due');
  vehicleSub('fuel-logs', 'Fuel fills with cost');
  vehicleSub('usage-logs', 'Who drove the vehicle and when (lessons, test trips, service trips)');
  registry.registerPath({
    method: 'patch',
    path: '/api/v1/t/{tenantSlug}/vehicles/{id}/services/{serviceId}',
    tags: ['Fleet'],
    summary: 'Update a service record: start, complete with cost, reschedule',
    security: bearer,
    request: {
      params: idParams.extend({ serviceId: idSchema }),
      ...body(updateVehicleServiceSchema),
    },
    responses: { 200: ok('Updated service', z.any()), 404: errors[404], 422: errors[422] },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/incidents/{id}',
    tags: ['Fleet'],
    summary: 'One incident (breakdown, accident...) with its disruption and affected lessons',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Incident', z.any()), 404: errors[404] },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/fines/{id}',
    tags: ['Fleet'],
    summary: 'One traffic fine',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Fine', z.any()), 404: errors[404] },
  });
}
