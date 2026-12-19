import { AppError } from './app-error';

interface PgErrorLike {
  code?: string;
  constraint?: string;
  detail?: string;
  hint?: string;
  message?: string;
  table?: string;
  cause?: unknown;
}

/** drizzle wraps driver errors in `cause`; walk down to the pg error. */
export function findPgError(err: unknown): PgErrorLike | undefined {
  let cur: unknown = err;
  for (let i = 0; i < 5 && cur; i++) {
    const e = cur as PgErrorLike;
    if (typeof e.code === 'string' && /^[0-9A-Z]{5}$/.test(e.code)) return e;
    cur = e.cause;
  }
  return undefined;
}

const HINT_TO_CODE = {
  DL_TEST_WINDOW: 'DL_TEST_WINDOW',
  INVOICE_IMMUTABLE: 'INVOICE_IMMUTABLE',
  OVERPAYMENT: 'OVERPAYMENT',
} as const;

const RESERVATION_CONSTRAINTS: Record<string, 'instructor' | 'vehicle' | 'learner'> = {
  no_instructor_double_booking: 'instructor',
  no_vehicle_double_booking: 'vehicle',
  no_learner_double_booking: 'learner',
};

/**
 * Translate database constraint failures into API errors, so the DB stays the final guard and the
 * client still gets a precise message.
 *   23P01 exclusion_violation  → 409 SLOT_CONFLICT   (double booking)
 *   23505 unique_violation     → 409 CONFLICT
 *   23503 foreign_key_violation→ 409 CONFLICT (still referenced / missing parent)
 *   23514 check_violation      → 422 (named rule via HINT) or BUSINESS_RULE
 *   42501 insufficient_privilege (RLS WITH CHECK) → 403 FORBIDDEN
 * Returns undefined when the error is not a recognised database error.
 */
export function mapDbError(err: unknown): AppError | undefined {
  const pg = findPgError(err);
  if (!pg?.code) return undefined;
  switch (pg.code) {
    case '23P01': {
      const resource = pg.constraint ? RESERVATION_CONSTRAINTS[pg.constraint] : undefined;
      return new AppError('SLOT_CONFLICT', {
        details: { resource, constraint: pg.constraint },
        cause: err,
      });
    }
    case '23505':
      return new AppError('CONFLICT', { details: { constraint: pg.constraint }, cause: err });
    case '23503':
      return new AppError('CONFLICT', {
        message: 'This record is linked to other data or refers to something that does not exist.',
        details: { constraint: pg.constraint },
        cause: err,
      });
    case '23514': {
      const code =
        pg.hint && pg.hint in HINT_TO_CODE
          ? HINT_TO_CODE[pg.hint as keyof typeof HINT_TO_CODE]
          : undefined;
      if (code)
        return new AppError(code, { message: pg.message?.replace(/^[A-Z_]+: /, ''), cause: err });
      return new AppError('BUSINESS_RULE', {
        message:
          pg.hint === 'LAST_OWNER'
            ? 'A school must keep at least one active owner.'
            : 'This violates a data rule.',
        details: { constraint: pg.constraint, hint: pg.hint },
        cause: err,
      });
    }
    case '23502':
      return new AppError('VALIDATION_ERROR', {
        details: { constraint: pg.constraint },
        cause: err,
      });
    case '42501':
      return new AppError('FORBIDDEN', { cause: err });
    case '40001':
    case '40P01':
      return new AppError('CONFLICT', { message: 'Please try again.', cause: err });
    default:
      return undefined;
  }
}
