import { Router } from 'express';
import {
  otpRequestSchema,
  otpVerifySchema,
  refreshSchema,
  selectTenantSchema,
  staffLoginSchema,
  type AuthSession,
} from '@dsms/shared';
import { authenticate } from '@/core/middleware/auth';
import { limit } from '@/core/middleware/rate-limit';
import { validate } from '@/core/middleware/validate';
import {
  clearRefreshCookie,
  readCookie,
  REFRESH_COOKIE,
  setRefreshCookie,
} from '@/core/http/cookies';
import { requireContext } from '@/core/context/request-context';
import * as service from './auth.service';

const client = (req: { ip?: string; header(name: string): string | undefined }) => ({
  ip: req.ip,
  userAgent: req.header('user-agent'),
});

export const authRouter: Router = Router();

const quarterHour = 15 * 60_000;

authRouter.post(
  '/otp/request',
  limit({ windowMs: quarterHour, max: 10 }),
  validate({ body: otpRequestSchema }),
  async (req, res) => {
    const { phone } = req.valid.body as { phone: string };
    await service.requestOtp(phone, client(req));
    // identical answer whether or not the number has an account
    res.status(202).json({ message: 'If this number is registered, a code has been sent.' });
  },
);

authRouter.post(
  '/otp/verify',
  limit({ windowMs: quarterHour, max: 20 }),
  validate({ body: otpVerifySchema }),
  async (req, res) => {
    const { phone, code } = req.valid.body as { phone: string; code: string };
    const { session, refreshToken } = await service.verifyOtp(phone, code, client(req));
    setRefreshCookie(res, refreshToken);
    res.json(session satisfies AuthSession);
  },
);

authRouter.post(
  '/login',
  limit({
    windowMs: quarterHour,
    max: 10,
    key: (req) => String((req.body as { email?: unknown })?.email ?? '').toLowerCase(),
  }),
  validate({ body: staffLoginSchema }),
  async (req, res) => {
    const { email, password } = req.valid.body as { email: string; password: string };
    const { session, refreshToken } = await service.staffLogin(email, password, client(req));
    setRefreshCookie(res, refreshToken);
    res.json(session satisfies AuthSession);
  },
);

authRouter.post(
  '/select-tenant',
  authenticate,
  validate({ body: selectTenantSchema }),
  async (req, res) => {
    const { slug } = req.valid.body as { slug: string };
    res.json(await service.selectTenant(req.auth!.userId, slug));
  },
);

authRouter.post(
  '/refresh',
  limit({ windowMs: quarterHour, max: 60 }),
  validate({ body: refreshSchema }),
  async (req, res) => {
    const { slug } = req.valid.body as { slug?: string };
    const { response, refreshToken } = await service.refresh(
      readCookie(req, REFRESH_COOKIE),
      slug,
      client(req),
    );
    setRefreshCookie(res, refreshToken);
    res.json(response);
  },
);

authRouter.post('/logout', async (req, res) => {
  await service.logout(readCookie(req, REFRESH_COOKIE));
  clearRefreshCookie(res);
  res.status(204).end();
});

authRouter.get('/me', authenticate, async (req, res) => {
  requireContext();
  res.json(await service.me(req.auth!.userId));
});
