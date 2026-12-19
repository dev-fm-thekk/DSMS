import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { SignJWT, jwtVerify, errors as joseErrors } from 'jose';
import type { AccessTokenClaims } from '@dsms/shared';
import { env } from '@/config/env';
import { AppError } from '@/core/errors/app-error';

const secretKey = () => new TextEncoder().encode(env().JWT_ACCESS_SECRET);

export interface AccessTokenInput {
  userId: string;
  tenantId?: string;
  roles?: string[];
  isPlatformAdmin?: boolean;
}

export async function signAccessToken(
  input: AccessTokenInput,
): Promise<{ token: string; expiresInSeconds: number }> {
  const ttl = env().ACCESS_TOKEN_TTL_SECONDS;
  const claims: Omit<AccessTokenClaims, 'sub'> = {
    ...(input.tenantId ? { tid: input.tenantId, roles: input.roles ?? [] } : {}),
    ...(input.isPlatformAdmin ? { pa: true } : {}),
  };
  const token = await new SignJWT(claims as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(input.userId)
    .setIssuer(env().JWT_ISSUER)
    .setAudience(env().JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(secretKey());
  return { token, expiresInSeconds: ttl };
}

export async function verifyAccessToken(token: string): Promise<AccessTokenClaims> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      issuer: env().JWT_ISSUER,
      audience: env().JWT_AUDIENCE,
      algorithms: ['HS256'],
    });
    if (!payload.sub) throw new AppError('UNAUTHENTICATED');
    return payload as unknown as AccessTokenClaims;
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err instanceof joseErrors.JWTExpired) throw new AppError('TOKEN_EXPIRED');
    throw new AppError('UNAUTHENTICATED');
  }
}

// ── opaque tokens (refresh tokens, link tokens) ─────────────────────────────
export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

/** 256-bit URL-safe random token. Store only `sha256(token)`. */
export const newOpaqueToken = (): string => randomBytes(32).toString('base64url');

// ── OTP codes ───────────────────────────────────────────────────────────────
export const newOtpCode = (): string => String(randomInt(0, 1_000_000)).padStart(6, '0');

/** HMAC so a leaked table of hashes cannot be brute-forced offline without the server secret. */
export function hashOtp(destination: string, code: string): string {
  return createHmac('sha256', env().JWT_ACCESS_SECRET)
    .update(`${destination}:${code}`)
    .digest('hex');
}

export function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
