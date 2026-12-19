import { z } from 'zod';
import {
  addGuardianSchema,
  addressSchema,
  createAddressSchema,
  createLearnerResponseSchema,
  createLearnerSchema,
  guardianLinkSchema,
  inviteResultSchema,
  learnerListQuerySchema,
  learnerListSchema,
  learnerSchema,
  setLearnerStatusSchema,
  timelineEventSchema,
  updateAddressSchema,
  updateGuardianLinkSchema,
  updateLearnerSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

export function registerLearnersOpenApi(): void {
  const base = { tags: ['Learners'], security: [{ bearerAuth: [] }] };
  const slug = { tenantSlug: z.string() };
  const params = z.object({ ...slug, id: z.uuid() });
  const json = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });
  const path = (tail = '') => `/api/v1/t/{tenantSlug}/learners${tail}`;

  registry.registerPath({
    ...base,
    method: 'get',
    path: path(),
    summary:
      'List or search learners (name, phone digits, learner code). Learners and guardians only get their own',
    request: { params: z.object(slug), query: learnerListQuerySchema },
    responses: { 200: ok('Learners', learnerListSchema), 403: errors[403], 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path(),
    summary:
      'Add a learner (prospect). Returns possibleDuplicates for the same phone: siblings legitimately share a number',
    request: { params: z.object(slug), ...json(createLearnerSchema) },
    responses: {
      201: ok('Created', createLearnerResponseSchema),
      400: errors[400],
      403: errors[403],
    },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/{id}'),
    summary: 'One learner with addresses and guardians',
    request: { params },
    responses: { 200: ok('Learner', learnerSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'patch',
    path: path('/{id}'),
    summary: 'Edit details (only the fields sent)',
    request: { params, ...json(updateLearnerSchema) },
    responses: {
      200: ok('Updated', learnerSchema),
      400: errors[400],
      403: errors[403],
      404: errors[404],
    },
  });
  registry.registerPath({
    ...base,
    method: 'delete',
    path: path('/{id}'),
    summary: 'Delete a learner who has no history; otherwise mark inactive',
    request: { params },
    responses: {
      204: { description: 'Deleted' },
      403: errors[403],
      404: errors[404],
      409: errors[409],
    },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/status'),
    summary: 'Move to active / inactive / completed (activating counts toward the plan limit)',
    request: { params, ...json(setLearnerStatusSchema) },
    responses: {
      200: ok('Updated', learnerSchema),
      403: errors[403],
      404: errors[404],
      422: errors[422],
    },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/invite'),
    summary: 'Give the learner a phone-number login',
    request: { params },
    responses: {
      200: ok('Invited', inviteResultSchema),
      403: errors[403],
      404: errors[404],
      409: errors[409],
    },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/{id}/timeline'),
    summary: 'History with the school, newest first',
    request: { params },
    responses: {
      200: ok('Events', z.object({ events: z.array(timelineEventSchema) })),
      404: errors[404],
    },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/addresses'),
    summary: 'Add an address (the first one becomes the pickup address)',
    request: { params, ...json(createAddressSchema) },
    responses: { 201: ok('Created', addressSchema), 400: errors[400], 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'patch',
    path: path('/{id}/addresses/{addressId}'),
    summary: 'Edit an address',
    request: { params: params.extend({ addressId: z.uuid() }), ...json(updateAddressSchema) },
    responses: { 200: ok('Updated', addressSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'delete',
    path: path('/{id}/addresses/{addressId}'),
    summary: 'Remove an address',
    request: { params: params.extend({ addressId: z.uuid() }) },
    responses: { 204: { description: 'Removed' }, 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/guardians'),
    summary: 'Link a parent/guardian (reused by phone: one parent, several children)',
    request: { params, ...json(addGuardianSchema) },
    responses: {
      201: ok('Guardians', z.object({ guardians: z.array(guardianLinkSchema) })),
      409: errors[409],
      404: errors[404],
    },
  });
  registry.registerPath({
    ...base,
    method: 'patch',
    path: path('/{id}/guardians/{guardianId}'),
    summary: 'Change relationship, payer, primary contact, progress access',
    request: { params: params.extend({ guardianId: z.uuid() }), ...json(updateGuardianLinkSchema) },
    responses: {
      200: ok('Guardians', z.object({ guardians: z.array(guardianLinkSchema) })),
      404: errors[404],
    },
  });
  registry.registerPath({
    ...base,
    method: 'delete',
    path: path('/{id}/guardians/{guardianId}'),
    summary: 'Unlink a guardian',
    request: { params: params.extend({ guardianId: z.uuid() }) },
    responses: { 204: { description: 'Unlinked' }, 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/guardians/{guardianId}/invite'),
    summary: 'Give the guardian a phone-number login',
    request: { params: params.extend({ guardianId: z.uuid() }) },
    responses: { 200: ok('Invited', inviteResultSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/me/learners',
    summary: 'The learner(s) I am, or am the guardian of',
    request: { params: z.object(slug) },
    responses: {
      200: ok('Learners', z.object({ learners: z.array(learnerSchema) })),
      403: errors[403],
    },
  });
}
