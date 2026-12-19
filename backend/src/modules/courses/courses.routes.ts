import { Router } from 'express';
import { z } from 'zod';
import { courseListQuerySchema, createCourseSchema, updateCourseSchema } from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { validate } from '@/core/middleware/validate';
import * as controller from './courses.controller';

/** Mounted at /api/v1/t/:tenantSlug/courses */
export const coursesRouter: Router = Router();

const idParam = z.object({ id: z.uuid() });

coursesRouter.get(
  '/',
  requirePermission('course:read'),
  validate({ query: courseListQuerySchema }),
  controller.list,
);
coursesRouter.post(
  '/',
  requirePermission('course:manage'),
  validate({ body: createCourseSchema }),
  controller.create,
);
coursesRouter.get(
  '/:id',
  requirePermission('course:read'),
  validate({ params: idParam }),
  controller.get,
);
coursesRouter.patch(
  '/:id',
  requirePermission('course:manage'),
  validate({ params: idParam, body: updateCourseSchema }),
  controller.update,
);
coursesRouter.delete(
  '/:id',
  requirePermission('course:manage'),
  validate({ params: idParam }),
  controller.archive,
);
coursesRouter.post(
  '/:id/restore',
  requirePermission('course:manage'),
  validate({ params: idParam }),
  controller.restore,
);
coursesRouter.get(
  '/:id/price-history',
  requirePermission('course:manage'),
  validate({ params: idParam }),
  controller.priceHistory,
);
