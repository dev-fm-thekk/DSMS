import { z } from 'zod';

const bool = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),

    /** app_runtime: API + workers for all tenant work. RLS is enforced for this role. */
    DATABASE_URL: z.string().url(),
    /** app_platform: ONLY platform admin, tenant provisioning, auth/identity, job fan-out. */
    DATABASE_URL_PLATFORM: z.string().url(),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),

    JWT_ACCESS_SECRET: z.string().min(32, 'use at least 32 characters'),
    JWT_ISSUER: z.string().default('dsms'),
    JWT_AUDIENCE: z.string().default('dsms-api'),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).default(30),
    COOKIE_SECURE: bool.optional(),
    /** Serve Swagger UI at /api/docs and the spec at /api/openapi.json (default: everywhere except production). */
    ENABLE_API_DOCS: bool.optional(),

    /** Comma separated list of allowed browser origins. */
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:5173')
      .transform((v) =>
        v
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ),

    OTP_TTL_SECONDS: z.coerce.number().int().min(60).default(300),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
    OTP_MAX_REQUESTS_PER_15_MIN: z.coerce.number().int().min(1).default(5),
    /** DEV/TEST ONLY: every OTP is this code. Refused in production. */
    OTP_DEV_FIXED_CODE: z
      .string()
      .regex(/^\d{6}$/)
      .optional(),

    PUBLIC_APP_URL: z.string().url().default('http://localhost:5173'),
    TRUST_PROXY: bool.default(false),
    /** Turn off HTTP rate limiting (tests only). */
    RATE_LIMIT_ENABLED: bool.default(true),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (env.OTP_DEV_FIXED_CODE) {
        ctx.addIssue({
          code: 'custom',
          path: ['OTP_DEV_FIXED_CODE'],
          message: 'must not be set in production',
        });
      }
      if (env.DATABASE_URL === env.DATABASE_URL_PLATFORM) {
        ctx.addIssue({
          code: 'custom',
          path: ['DATABASE_URL_PLATFORM'],
          message: 'the runtime and platform connections must use different roles',
        });
      }
    }
  });

export type Env = z.infer<typeof schema> & { COOKIE_SECURE: boolean; ENABLE_API_DOCS: boolean };

export function parseEnv(raw: Record<string, string | undefined>): Env {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const lines = result.error.issues.map(
      (i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`,
    );
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  const data = result.data;
  return {
    ...data,
    COOKIE_SECURE: data.COOKIE_SECURE ?? data.NODE_ENV === 'production',
    ENABLE_API_DOCS: data.ENABLE_API_DOCS ?? data.NODE_ENV !== 'production',
  };
}

let cached: Env | undefined;

/** Validated environment (fails fast on first use). */
export function env(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}

/** For tests: replace the cached environment. */
export function setEnvForTests(next: Env | undefined): void {
  cached = next;
}
