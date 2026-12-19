import { z } from 'zod';
import {
  ALLOWED_UPLOAD_TYPES,
  documentListSchema,
  documentSchema,
  downloadLinkSchema,
  rejectDocumentSchema,
  reviewQueueQuerySchema,
  reviewQueueSchema,
  uploadDocumentQuerySchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

export function registerDocumentsOpenApi(): void {
  const base = { tags: ['Documents'], security: [{ bearerAuth: [] }] };
  const slug = { tenantSlug: z.string() };
  const learner = z.object({ ...slug, id: z.uuid() });
  const doc = z.object({ ...slug, docId: z.uuid() });
  const learnerDoc = z.object({ ...slug, id: z.uuid(), docId: z.uuid() });
  const rawFile = Object.fromEntries(
    ALLOWED_UPLOAD_TYPES.map((t) => [t, { schema: z.string().describe('the file bytes') }]),
  );

  registry.registerPath({
    ...base,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/learners/{id}/documents',
    summary:
      "A learner's documents, and which requirements (ID, address proof, photo) are still missing",
    request: { params: learner },
    responses: { 200: ok('Documents', documentListSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/learners/{id}/documents',
    summary:
      'Upload a document: the file is the request body (Content-Type image/jpeg | image/png | image/webp | application/pdf, up to 10 MB); details go in the query string',
    description:
      'The type is checked from the file content. Send only the last 4 characters of an ID number (numberLast4); a full number is never stored. Staff, the learner, or a linked guardian can upload; it waits for staff review.',
    request: { params: learner, query: uploadDocumentQuerySchema, body: { content: rawFile } },
    responses: {
      201: ok('Uploaded', documentSchema),
      400: errors[400],
      403: errors[403],
      404: errors[404],
      413: { description: 'Larger than 10 MB' },
      415: { description: 'Not a JPEG, PNG, WebP or PDF' },
      422: errors[422],
    },
  });
  registry.registerPath({
    ...base,
    method: 'delete',
    path: '/api/v1/t/{tenantSlug}/learners/{id}/documents/{docId}',
    summary:
      'Remove a document that is not verified (staff: any; learner/guardian: their own uploads)',
    request: { params: learnerDoc },
    responses: {
      204: { description: 'Removed' },
      403: errors[403],
      404: errors[404],
      409: errors[409],
    },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/documents/review-queue',
    summary: 'Documents waiting for a decision, newest first (staff)',
    request: { params: z.object(slug), query: reviewQueueQuerySchema },
    responses: { 200: ok('Queue', reviewQueueSchema), 403: errors[403] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/documents/{docId}/download',
    summary:
      'A link that opens the file for a few minutes. Every download is recorded in the audit trail',
    request: { params: doc },
    responses: { 200: ok('Link', downloadLinkSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/documents/{docId}/verify',
    summary: 'Mark a document as checked against the original (staff)',
    request: { params: doc },
    responses: {
      200: ok('Verified', documentSchema),
      403: errors[403],
      404: errors[404],
      422: errors[422],
    },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/documents/{docId}/reject',
    summary: 'Reject with a reason the learner can read (staff)',
    request: {
      params: doc,
      body: { content: { 'application/json': { schema: rejectDocumentSchema } } },
    },
    responses: {
      200: ok('Rejected', documentSchema),
      400: errors[400],
      404: errors[404],
      422: errors[422],
    },
  });
}
