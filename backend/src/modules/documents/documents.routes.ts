import express, { Router } from 'express';
import { z } from 'zod';
import {
  ALLOWED_UPLOAD_TYPES,
  MAX_UPLOAD_BYTES,
  rejectDocumentSchema,
  reviewQueueQuerySchema,
  uploadDocumentQuerySchema,
} from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { limit } from '@/core/middleware/rate-limit';
import { validate } from '@/core/middleware/validate';
import * as controller from './documents.controller';

/** Mounted at /api/v1/t/:tenantSlug/learners/:id/documents */
export const learnerDocumentsRouter: Router = Router({ mergeParams: true });
/** Mounted at /api/v1/t/:tenantSlug/documents */
export const documentsRouter: Router = Router();

const learnerParams = z.object({ id: z.uuid() });
const docParams = z.object({ docId: z.uuid() });
const learnerDocParams = learnerParams.extend({ docId: z.uuid() });

learnerDocumentsRouter.get(
  '/',
  requirePermission('document:read'),
  validate({ params: learnerParams }),
  controller.list,
);
learnerDocumentsRouter.post(
  '/',
  requirePermission('document:upload'), // permission first: nobody unauthorised makes us read 10 MB
  limit({ windowMs: 15 * 60_000, max: 60 }),
  validate({ params: learnerParams, query: uploadDocumentQuerySchema }),
  express.raw({ type: [...ALLOWED_UPLOAD_TYPES], limit: MAX_UPLOAD_BYTES }),
  controller.upload,
);
learnerDocumentsRouter.delete(
  '/:docId',
  requirePermission('document:upload'),
  validate({ params: learnerDocParams }),
  controller.remove,
);

documentsRouter.get(
  '/review-queue',
  requirePermission('document:verify'),
  validate({ query: reviewQueueQuerySchema }),
  controller.reviewQueue,
);
documentsRouter.get(
  '/:docId/download',
  requirePermission('document:read'),
  validate({ params: docParams }),
  controller.download,
);
documentsRouter.post(
  '/:docId/verify',
  requirePermission('document:verify'),
  validate({ params: docParams }),
  controller.verify,
);
documentsRouter.post(
  '/:docId/reject',
  requirePermission('document:verify'),
  validate({ params: docParams, body: rejectDocumentSchema }),
  controller.reject,
);
