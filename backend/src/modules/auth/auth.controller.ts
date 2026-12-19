import type { Request, Response } from 'express';
import type { AuthSession } from '@dsms/shared';
import {
  clearRefreshCookie,
  readCookie,
  REFRESH_COOKIE,
  setRefreshCookie,
} from '@/core/http/cookies';
import * as service from './auth.service';

const client = (req: Request) => ({ ip: req.ip, userAgent: req.header('user-agent') });

export async function requestOtp(req: Request, res: Response): Promise<void> {
  const { phone } = req.valid.body as { phone: string };
  await service.requestOtp(phone, client(req));
  // identical answer whether or not the number has an account
  res.status(202).json({ message: 'If this number is registered, a code has been sent.' });
}

export async function verifyOtp(req: Request, res: Response): Promise<void> {
  const { phone, code } = req.valid.body as { phone: string; code: string };
  const { session, refreshToken } = await service.verifyOtp(phone, code, client(req));
  setRefreshCookie(res, refreshToken);
  res.json(session satisfies AuthSession);
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.valid.body as { email: string; password: string };
  const { session, refreshToken } = await service.staffLogin(email, password, client(req));
  setRefreshCookie(res, refreshToken);
  res.json(session satisfies AuthSession);
}

export async function selectTenant(req: Request, res: Response): Promise<void> {
  const { slug } = req.valid.body as { slug: string };
  res.json(await service.selectTenant(req.auth!.userId, slug));
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const { slug } = req.valid.body as { slug?: string };
  const { response, refreshToken } = await service.refresh(
    readCookie(req, REFRESH_COOKIE),
    slug,
    client(req),
  );
  setRefreshCookie(res, refreshToken);
  res.json(response);
}

export async function logout(req: Request, res: Response): Promise<void> {
  await service.logout(readCookie(req, REFRESH_COOKIE));
  clearRefreshCookie(res);
  res.status(204).end();
}

export async function me(req: Request, res: Response): Promise<void> {
  res.json(await service.me(req.auth!.userId));
}
