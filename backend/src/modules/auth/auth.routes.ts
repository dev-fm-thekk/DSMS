import { Router } from 'express';
import {
  otpRequestSchema,
  otpVerifySchema,
  refreshSchema,
  selectTenantSchema,
  staffLoginSchema,
} from '@dsms/shared';
import { authenticate } from '@/core/middleware/auth';
import { limit } from '@/core/middleware/rate-limit';
import { validate } from '@/core/middleware/validate';
import * as controller from './auth.controller';

export const authRouter: Router = Router();

const quarterHour = 15 * 60_000;

authRouter.post(
  '/otp/request',
  limit({ windowMs: quarterHour, max: 10 }),
  validate({ body: otpRequestSchema }),
  controller.requestOtp,
);
authRouter.post(
  '/otp/verify',
  limit({ windowMs: quarterHour, max: 20 }),
  validate({ body: otpVerifySchema }),
  controller.verifyOtp,
);
authRouter.post(
  '/login',
  limit({
    windowMs: quarterHour,
    max: 10,
    key: (req) => String((req.body as { email?: unknown })?.email ?? '').toLowerCase(),
  }),
  validate({ body: staffLoginSchema }),
  controller.login,
);
authRouter.post(
  '/select-tenant',
  authenticate,
  validate({ body: selectTenantSchema }),
  controller.selectTenant,
);
authRouter.post(
  '/refresh',
  limit({ windowMs: quarterHour, max: 60 }),
  validate({ body: refreshSchema }),
  controller.refresh,
);
authRouter.post('/logout', controller.logout);
authRouter.get('/me', authenticate, controller.me);
