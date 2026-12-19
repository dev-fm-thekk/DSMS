import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { runWithContext, type RequestContext } from '@/core/context/request-context';

/** First middleware: every request gets an id (echoed back in `x-request-id` and in every error body). */
export const assignRequestId: RequestHandler = (req, res, next) => {
  const incoming = req.header('x-request-id');
  req.requestId = incoming && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID();
  req.valid = {};
  res.setHeader('x-request-id', req.requestId);
  next();
};

/**
 * Opens the AsyncLocalStorage context for the rest of the chain (user, school, request id are available
 * anywhere below without passing them around). Mount it AFTER the body parser: stream callbacks would
 * otherwise drop the store.
 */
export const bindContext: RequestHandler = (req, _res, next) => {
  const ctx: RequestContext = {
    requestId: req.requestId,
    ip: req.ip,
    userAgent: req.header('user-agent'),
  };
  runWithContext(ctx, () => next());
};
