import { z } from 'zod';
import {
  createEnquiryResponseSchema,
  createEnquirySchema,
  enquiryDetailSchema,
  enquiryLearnerLinkSchema,
  enquiryListQuerySchema,
  enquiryListSchema,
  enquirySchema,
  logActivitySchema,
  markLostSchema,
  pipelineSummarySchema,
  publicEnquiryResponseSchema,
  publicEnquirySchema,
  reopenSchema,
  updateEnquirySchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

export function registerEnquiriesOpenApi(): void {
  const base = { tags: ['Enquiries'], security: [{ bearerAuth: [] }] };
  const slug = { tenantSlug: z.string() };
  const params = z.object({ ...slug, id: z.uuid() });
  const json = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });
  const path = (tail = '') => `/api/v1/t/{tenantSlug}/enquiries${tail}`;

  registry.registerPath({
    ...base,
    method: 'get',
    path: path(),
    summary:
      'Enquiry board / list. Filters: status, open, source, assignedTo (me | unassigned | user), followUp (overdue | today), q',
    request: { params: z.object(slug), query: enquiryListQuerySchema },
    responses: { 200: ok('Enquiries', enquiryListSchema), 403: errors[403], 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/summary'),
    summary: 'Pipeline counts, overdue and due-today follow-ups, 30-day created vs converted',
    request: { params: z.object(slug) },
    responses: { 200: ok('Summary', pipelineSummarySchema), 403: errors[403] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path(),
    summary:
      'Log an enquiry (call, walk-in, WhatsApp…). Only name, phone and source are required. Returns possibleDuplicates',
    request: { params: z.object(slug), ...json(createEnquirySchema) },
    responses: {
      201: ok('Created', createEnquiryResponseSchema),
      400: errors[400],
      403: errors[403],
    },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/{id}'),
    summary: 'One enquiry with its activity history',
    request: { params },
    responses: { 200: ok('Enquiry', enquiryDetailSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'patch',
    path: path('/{id}'),
    summary:
      'Edit details (status moves through activities, lost/reopen and the trial/enrollment flow)',
    request: { params, ...json(updateEnquirySchema) },
    responses: { 200: ok('Updated', enquirySchema), 400: errors[400], 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/activities'),
    summary: 'Log a call/visit/note; set the next follow-up; mark contacted or follow-up',
    request: { params, ...json(logActivitySchema) },
    responses: {
      201: ok('Updated enquiry', enquiryDetailSchema),
      404: errors[404],
      422: errors[422],
    },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/lost'),
    summary: 'Mark as lost with a reason',
    request: { params, ...json(markLostSchema) },
    responses: { 200: ok('Updated enquiry', enquiryDetailSchema), 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/reopen'),
    summary: 'Reopen a lost enquiry',
    request: { params, ...json(reopenSchema) },
    responses: { 200: ok('Updated enquiry', enquiryDetailSchema), 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/{id}/learner'),
    summary:
      'Create the prospect learner from this enquiry (guardian and pickup address included). Idempotent',
    request: { params },
    responses: {
      201: ok('Created', enquiryLearnerLinkSchema),
      200: ok('Already had a learner', enquiryLearnerLinkSchema),
      422: errors[422],
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/public/schools/{slug}/enquiries',
    tags: ['Signup'],
    summary:
      "The enquiry form on a school's website (no sign-in; rate limited; honeypot field `website` must stay empty)",
    request: { params: z.object({ slug: z.string() }), ...json(publicEnquirySchema) },
    responses: {
      201: ok('Received', publicEnquiryResponseSchema),
      400: errors[400],
      404: errors[404],
      429: errors[429],
    },
  });
}
