import type { Request, Response } from 'express';
import type { SignupInput } from '@dsms/shared';
import { setRefreshCookie } from '@/core/http/cookies';
import * as signupService from './signup.service';

const client = (req: Request) => ({ ip: req.ip, userAgent: req.header('user-agent') });

export async function listPlans(_req: Request, res: Response): Promise<void> {
  res.json({ plans: await signupService.listPlans() });
}

export async function slugAvailable(req: Request, res: Response): Promise<void> {
  const { slug } = req.valid.query as { slug: string };
  res.json(await signupService.slugAvailability(slug));
}

export async function getSchool(req: Request, res: Response): Promise<void> {
  res.json(await signupService.publicSchool(String(req.params.slug ?? '')));
}

export async function getLogo(req: Request, res: Response): Promise<void> {
  const url = await signupService.publicSchoolLogo(String(req.params.slug ?? ''));
  if (!url) {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'This school has no logo.', requestId: req.requestId },
    });
    return;
  }
  res.set('Cache-Control', 'public, max-age=60').redirect(302, url);
}

export async function sendSignupCode(req: Request, res: Response): Promise<void> {
  const { phone } = req.valid.body as { phone: string };
  await signupService.sendSignupCode(phone, client(req));
  res.status(202).json({ message: 'A code has been sent to this number.' });
}

export async function signup(req: Request, res: Response): Promise<void> {
  const { response, refreshToken } = await signupService.signup(
    req.valid.body as SignupInput,
    client(req),
  );
  setRefreshCookie(res, refreshToken);
  res.status(201).json(response);
}
