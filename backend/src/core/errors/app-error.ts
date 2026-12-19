import { ERROR_CATALOGUE, type ErrorCode } from '@dsms/shared';

/** An error the API intentionally reports to the client. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(
    code: ErrorCode,
    opts: { message?: string; details?: unknown; cause?: unknown } = {},
  ) {
    super(opts.message ?? ERROR_CATALOGUE[code].message, { cause: opts.cause });
    this.name = 'AppError';
    this.code = code;
    this.status = ERROR_CATALOGUE[code].status;
    this.details = opts.details;
  }
}

export const notFound = (what = 'Not found.') => new AppError('NOT_FOUND', { message: what });
export const forbidden = (message?: string) => new AppError('FORBIDDEN', { message });
export const unauthenticated = (message?: string) => new AppError('UNAUTHENTICATED', { message });
export const businessRule = (message: string, details?: unknown) =>
  new AppError('BUSINESS_RULE', { message, details });

export function isAppError(e: unknown): e is AppError {
  return e instanceof AppError;
}
