import { Router } from 'express';
import { z } from 'zod';
import { signViaLinkSchema } from '@dsms/shared';
import { limit } from '@/core/middleware/rate-limit';
import { validate } from '@/core/middleware/validate';
import * as controller from './signing-link.controller';

/**
 * The signing link a learner or parent opens on their phone: no sign-in. Mounted at
 * /api/v1/public/schools/:slug/agreements. The token is 256 bits of randomness and works for one agreement only;
 * everything is rate limited per IP, and the one-time code is limited per phone.
 */
export const signingLinkRouter: Router = Router({ mergeParams: true });

const params = z.object({ slug: z.string().min(2).max(60), token: z.string().min(20).max(100) });
const quarterHour = 15 * 60_000;

signingLinkRouter.get(
  '/:token',
  limit({ windowMs: quarterHour, max: 120 }),
  validate({ params }),
  controller.view,
);
signingLinkRouter.post(
  '/:token/otp',
  limit({ windowMs: quarterHour, max: 10 }),
  validate({ params }),
  controller.sendCode,
);
signingLinkRouter.post(
  '/:token/sign',
  limit({ windowMs: quarterHour, max: 20 }),
  validate({ params, body: signViaLinkSchema }),
  controller.sign,
);
