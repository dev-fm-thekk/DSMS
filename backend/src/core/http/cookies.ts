import type { CookieOptions, Request, Response } from 'express';
import { env } from '@/config/env';

export const REFRESH_COOKIE = 'dsms_rt';
const REFRESH_PATH = '/api/v1/auth';

const refreshOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: env().COOKIE_SECURE,
  sameSite: 'strict',
  path: REFRESH_PATH,
});

export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, {
    ...refreshOptions(),
    maxAge: env().REFRESH_TOKEN_TTL_DAYS * 86_400_000,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, refreshOptions());
}

/** Minimal cookie reader (avoids a dependency for one cookie). */
export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    if (part.slice(0, i).trim() === name) {
      try {
        return decodeURIComponent(part.slice(i + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}
