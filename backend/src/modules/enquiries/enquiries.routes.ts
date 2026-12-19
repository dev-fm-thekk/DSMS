import { Router } from 'express';
import { z } from 'zod';
import {
  createEnquirySchema,
  enquiryLearnerRequestSchema,
  enquiryListQuerySchema,
  logActivitySchema,
  markLostSchema,
  publicEnquirySchema,
  reopenSchema,
  updateEnquirySchema,
} from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { limit } from '@/core/middleware/rate-limit';
import { validate } from '@/core/middleware/validate';
import * as controller from './enquiries.controller';

/** Mounted at /api/v1/t/:tenantSlug/enquiries (office staff, manager, owner). */
export const enquiriesRouter: Router = Router();
/** Mounted at /api/v1/public: the form on a school's website. */
export const publicEnquiriesRouter: Router = Router();

const id = z.object({ id: z.uuid() });
const read = requirePermission('enquiry:read');
const write = requirePermission('enquiry:write');

enquiriesRouter.get('/summary', read, controller.summary); // before /:id
enquiriesRouter.get('/', read, validate({ query: enquiryListQuerySchema }), controller.list);
enquiriesRouter.post('/', write, validate({ body: createEnquirySchema }), controller.create);
enquiriesRouter.get('/:id', read, validate({ params: id }), controller.get);
enquiriesRouter.patch(
  '/:id',
  write,
  validate({ params: id, body: updateEnquirySchema }),
  controller.update,
);
enquiriesRouter.post(
  '/:id/activities',
  write,
  validate({ params: id, body: logActivitySchema }),
  controller.logActivity,
);
enquiriesRouter.post(
  '/:id/lost',
  write,
  validate({ params: id, body: markLostSchema }),
  controller.markLost,
);
enquiriesRouter.post(
  '/:id/reopen',
  write,
  validate({ params: id, body: reopenSchema }),
  controller.reopen,
);
enquiriesRouter.post(
  '/:id/learner',
  write,
  validate({ params: id, body: enquiryLearnerRequestSchema }),
  controller.createLearner,
);

publicEnquiriesRouter.post(
  '/schools/:slug/enquiries',
  limit({ windowMs: 15 * 60_000, max: 10 }),
  validate({ body: publicEnquirySchema }),
  controller.createPublic,
);
