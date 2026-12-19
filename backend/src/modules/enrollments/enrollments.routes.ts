import { Router } from 'express';
import { z } from 'zod';
import {
  activateEnrollmentSchema,
  createAgreementSchema,
  createEnrollmentSchema,
  enrollmentListQuerySchema,
  reasonSchema,
  signInAppSchema,
  signInPersonSchema,
  updateEnrollmentSchema,
} from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { limit } from '@/core/middleware/rate-limit';
import { validate } from '@/core/middleware/validate';
import * as controller from './enrollments.controller';

/** Mounted at /api/v1/t/:tenantSlug/enrollments */
export const enrollmentsRouter: Router = Router();

const idParam = z.object({ id: z.uuid() });

enrollmentsRouter.get(
  '/',
  requirePermission('enrollment:read'),
  validate({ query: enrollmentListQuerySchema }),
  controller.list,
);
enrollmentsRouter.post(
  '/',
  requirePermission('enrollment:write'),
  validate({ body: createEnrollmentSchema }),
  controller.create,
);
enrollmentsRouter.get(
  '/:id',
  requirePermission('enrollment:read'),
  validate({ params: idParam }),
  controller.get,
);
enrollmentsRouter.patch(
  '/:id',
  requirePermission('enrollment:write'),
  validate({ params: idParam, body: updateEnrollmentSchema }),
  controller.update,
);
enrollmentsRouter.get(
  '/:id/usage',
  requirePermission('enrollment:read'),
  validate({ params: idParam }),
  controller.usage,
);

// lifecycle (staff)
enrollmentsRouter.get(
  '/:id/readiness',
  requirePermission('enrollment:write'),
  validate({ params: idParam }),
  controller.readiness,
);
enrollmentsRouter.post(
  '/:id/activate',
  requirePermission('enrollment:write'),
  validate({ params: idParam, body: activateEnrollmentSchema }),
  controller.activate,
);
enrollmentsRouter.post(
  '/:id/hold',
  requirePermission('enrollment:write'),
  validate({ params: idParam, body: reasonSchema }),
  controller.hold,
);
enrollmentsRouter.post(
  '/:id/resume',
  requirePermission('enrollment:write'),
  validate({ params: idParam }),
  controller.resume,
);
enrollmentsRouter.post(
  '/:id/complete',
  requirePermission('enrollment:write'),
  validate({ params: idParam }),
  controller.complete,
);
enrollmentsRouter.post(
  '/:id/cancel',
  requirePermission('enrollment:write'),
  validate({ params: idParam, body: reasonSchema }),
  controller.cancel,
);

// the agreement
enrollmentsRouter.get(
  '/:id/agreement',
  requirePermission('enrollment:read'),
  validate({ params: idParam }),
  controller.agreementView,
);
enrollmentsRouter.post(
  '/:id/agreement',
  requirePermission('enrollment:write'),
  limit({ windowMs: 15 * 60_000, max: 60 }), // each call can send an SMS
  validate({ params: idParam, body: createAgreementSchema }),
  controller.agreementCreate,
);
enrollmentsRouter.get(
  '/:id/agreement/pdf',
  requirePermission('enrollment:read'),
  validate({ params: idParam }),
  controller.agreementPdf,
);
enrollmentsRouter.post(
  '/:id/agreement/sign',
  requirePermission('agreement:sign'),
  validate({ params: idParam, body: signInAppSchema }),
  controller.agreementSignInApp,
);
enrollmentsRouter.post(
  '/:id/agreement/sign-in-person',
  requirePermission('enrollment:write'),
  validate({ params: idParam, body: signInPersonSchema }),
  controller.agreementSignInPerson,
);
