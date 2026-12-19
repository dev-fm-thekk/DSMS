import { Router } from 'express';
import { signupOtpRequestSchema, signupSchema, slugAvailabilityQuerySchema } from '@dsms/shared';
import { limit } from '@/core/middleware/rate-limit';
import { validate } from '@/core/middleware/validate';
import * as controller from './public.controller';

/** No sign-in needed: mounted at /api/v1/public. Everything here is rate limited per IP. */
export const publicRouter: Router = Router();

const quarterHour = 15 * 60_000;

publicRouter.get('/plans', controller.listPlans);
publicRouter.get(
  '/schools/:slug',
  limit({ windowMs: quarterHour, max: 120 }),
  controller.getSchool,
);
publicRouter.get(
  '/schools/:slug/logo',
  limit({ windowMs: quarterHour, max: 300 }),
  controller.getLogo,
);
publicRouter.get(
  '/slug-available',
  limit({ windowMs: quarterHour, max: 120 }),
  validate({ query: slugAvailabilityQuerySchema }),
  controller.slugAvailable,
);
publicRouter.post(
  '/signup/otp',
  limit({ windowMs: quarterHour, max: 10 }),
  validate({ body: signupOtpRequestSchema }),
  controller.sendSignupCode,
);
publicRouter.post(
  '/signup',
  limit({ windowMs: 60 * 60_000, max: 10 }),
  validate({ body: signupSchema }),
  controller.signup,
);
