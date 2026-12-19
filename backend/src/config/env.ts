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

    /** Where uploaded files live. `local` = a folder on the server (development); `s3` = S3, Cloudflare R2, MinIO, Supabase S3. */
    STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
    STORAGE_LOCAL_DIR: z.string().default('./storage'),
    /** How the browser reaches this API (used to build short-lived download links for the local driver). */
    PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
    FILE_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(3600).default(300),
    S3_ENDPOINT: z.string().url().optional(),
    S3_REGION: z.string().default('auto'),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    /** MinIO and some providers need bucket-in-path URLs. */
    S3_FORCE_PATH_STYLE: bool.default(true),

    PUBLIC_APP_URL: z.string().url().default('http://localhost:5173'),
    TRUST_PROXY: bool.default(false),
    /** Turn off HTTP rate limiting (tests only). */
    RATE_LIMIT_ENABLED: bool.default(true),
    /** run the background jobs (reminders, expiry alerts, dues) on a timer inside this process */
    JOBS_ENABLED: bool.default(true),
  })
  .superRefine((env, ctx) => {
    if (env.STORAGE_DRIVER === 's3') {
      for (const k of [
        'S3_ENDPOINT',
        'S3_BUCKET',
        'S3_ACCESS_KEY_ID',
        'S3_SECRET_ACCESS_KEY',
      ] as const) {
        if (!env[k])
          ctx.addIssue({ code: 'custom', path: [k], message: 'required when STORAGE_DRIVER=s3' });
      }
    }
    if (env.NODE_ENV === 'production' && env.STORAGE_DRIVER === 'local') {
      ctx.addIssue({
        code: 'custom',
        path: ['STORAGE_DRIVER'],
        message: 'use s3 in production (local disk is for development)',
      });
    }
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
