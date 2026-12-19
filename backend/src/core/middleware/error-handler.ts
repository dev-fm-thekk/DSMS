import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import type { ApiErrorBody } from '@dsms/shared';
import { AppError, isAppError } from '@/core/errors/app-error';
import { mapDbError } from '@/core/errors/db-errors';
import { logger } from '@/core/logger';

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError('NOT_FOUND', { message: `No route for ${req.method} ${req.path}` }));
};

/** Last middleware. Every failure becomes `{ error: { code, message, details?, requestId } }`. */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let appErr: AppError;
  if (isAppError(err)) appErr = err;
  else if (err instanceof ZodError) {
    appErr = new AppError('VALIDATION_ERROR', {
      details: { issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) },
    });
  } else if ((err as { type?: string })?.type === 'entity.parse.failed') {
    appErr = new AppError('VALIDATION_ERROR', { message: 'The request body is not valid JSON.' });
  } else if ((err as { type?: string })?.type === 'entity.too.large') {
    appErr = new AppError('PAYLOAD_TOO_LARGE', { message: 'The request body is too large.' });
  } else {
    appErr = mapDbError(err) ?? new AppError('INTERNAL', { cause: err });
  }

  const log = logger();
  if (appErr.status >= 500) log.error({ err, path: req.path }, 'request failed');
  else if (appErr.status === 403 && appErr.cause)
    log.warn({ err: appErr.cause, path: req.path }, 'forbidden by database');
  else log.debug({ code: appErr.code, path: req.path }, 'request rejected');

  const body: ApiErrorBody = {
    error: {
      code: appErr.code,
      // never leak internals of unexpected errors
      message: appErr.code === 'INTERNAL' ? 'Something went wrong.' : appErr.message,
      ...(appErr.details !== undefined ? { details: appErr.details } : {}),
      requestId: req.requestId,
    },
  };
  res.status(appErr.status).json(body);
};
