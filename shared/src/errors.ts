/**
 * Error code catalogue. The API returns
 *   { "error": { "code": "SLOT_CONFLICT", "message": "...", "details": {...}, "requestId": "..." } }
 * and the HTTP status comes from this table, so backend and frontend agree on both.
 */
export const ERROR_CATALOGUE = {
  // generic
  VALIDATION_ERROR: { status: 400, message: 'The request is not valid.' },
  UNAUTHENTICATED: { status: 401, message: 'You need to sign in.' },
  FORBIDDEN: { status: 403, message: 'You are not allowed to do this.' },
  NOT_FOUND: { status: 404, message: 'Not found.' },
  CONFLICT: { status: 409, message: 'This conflicts with existing data.' },
  VERSION_MISMATCH: { status: 412, message: 'This record changed. Reload and try again.' },
  BUSINESS_RULE: { status: 422, message: 'This is not allowed by a business rule.' },
  PAYLOAD_TOO_LARGE: { status: 413, message: 'That is too large.' },
  UNSUPPORTED_FILE_TYPE: {
    status: 415,
    message: 'Only JPEG, PNG, WebP or PDF files are accepted.',
  },
  RATE_LIMITED: { status: 429, message: 'Too many requests. Try again shortly.' },
  IDEMPOTENCY_CONFLICT: {
    status: 409,
    message: 'This Idempotency-Key was used with a different request.',
  },
  INTERNAL: { status: 500, message: 'Something went wrong.' },

  // auth
  INVALID_CREDENTIALS: { status: 401, message: 'Wrong email/phone or password.' },
  OTP_INVALID: { status: 401, message: 'That code is not correct.' },
  OTP_EXPIRED: { status: 401, message: 'That code has expired. Request a new one.' },
  OTP_LOCKED: { status: 429, message: 'Too many wrong codes. Request a new one.' },
  TOKEN_EXPIRED: { status: 401, message: 'Your session expired.' },
  REFRESH_REUSED: { status: 401, message: 'Session is no longer valid. Sign in again.' },

  // tenancy / SaaS
  TENANT_SUSPENDED: { status: 403, message: 'This school is suspended.' },
  PLAN_LIMIT_REACHED: { status: 403, message: 'Your plan limit has been reached.' },
  FEATURE_NOT_IN_PLAN: { status: 403, message: 'This feature is not part of your plan.' },
  SLUG_TAKEN: { status: 409, message: 'That school address is already taken.' },
  NOT_A_MEMBER: { status: 404, message: 'Not found.' },

  // scheduling
  SLOT_CONFLICT: { status: 409, message: 'That time was just taken.' },
  ENTITLEMENT_EXHAUSTED: { status: 422, message: 'No lessons left in this course.' },
  EXTRA_CHARGE_CONFIRMATION_REQUIRED: {
    status: 402,
    message: 'This lesson is charged extra. Please confirm.',
  },
  LESSON_NOT_MOVABLE: { status: 422, message: 'This lesson can no longer be moved.' },

  // licensing
  DL_TEST_WINDOW: { status: 422, message: 'The driving test is not allowed on that date.' },

  // billing
  INVOICE_IMMUTABLE: {
    status: 409,
    message: 'An issued invoice cannot be changed. Issue a credit note.',
  },
  OVERPAYMENT: { status: 422, message: 'Payment is more than the amount due.' },
} as const;

export type ErrorCode = keyof typeof ERROR_CATALOGUE;

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}
