import type { Request, RequestHandler } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { env } from '@/config/env';
import { AppError } from '@/core/errors/app-error';

const passthrough: RequestHandler = (_req, _res, next) => next();

/** Per-IP (and optional extra key) limiter that reports through the normal error envelope. */
export function limit(opts: {
  windowMs: number;
  max: number;
  key?: (req: Request) => string;
}): RequestHandler {
  if (!env().RATE_LIMIT_ENABLED) return passthrough;
  return rateLimit({
    windowMs: opts.windowMs,
    limit: opts.max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}${opts.key ? ':' + opts.key(req) : ''}`,
    handler: (_req, _res, next) => next(new AppError('RATE_LIMITED')),
  });
}
