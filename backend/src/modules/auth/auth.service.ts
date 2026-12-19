import { hash, verify } from '@node-rs/argon2';
import type { AuthSession, MembershipSummary, RefreshResponse, TenantSession } from '@dsms/shared';
import type { UserRole } from '@dsms/shared';
import { env } from '@/config/env';
import { withPlatform, type Tx } from '@/db/client';
import { sql } from '@/db/sql';
import { AppError } from '@/core/errors/app-error';
import { logger } from '@/core/logger';
import { getSmsSender } from '@/integrations/sms';
import {
  hashOtp,
  newOpaqueToken,
  newOtpCode,
  safeEqualHex,
  sha256,
  signAccessToken,
} from '@/core/security/tokens';
import { lookupTenantBySlug } from '@/core/tenancy/tenant-directory';
import * as repo from './auth.repository';
import { randomUUID } from 'node:crypto';

const ARGON2 = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string): Promise<string> => hash(password, ARGON2);

// A real hash to burn the same time when the email is unknown (prevents user enumeration by timing).
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword('not-a-real-password'));

export interface ClientInfo {
  ip?: string;
  userAgent?: string;
}

interface Issued {
  session: AuthSession;
  refreshToken: string;
}

const toSummary = (m: repo.MembershipRow): MembershipSummary => ({
  tenantId: m.tenant_id,
  slug: m.slug,
  name: m.name,
  status: m.status,
  roles: m.roles as UserRole[],
});

async function buildSession(tx: Tx, user: repo.UserRow): Promise<AuthSession> {
  const [memberships, isPa] = await Promise.all([
    repo.listMemberships(tx, user.id),
    repo.isPlatformAdmin(tx, user.id),
  ]);
  const { token, expiresInSeconds } = await signAccessToken({
    userId: user.id,
    isPlatformAdmin: isPa,
  });
  return {
    accessToken: token,
    expiresInSeconds,
    user: {
      id: user.id,
      fullName: user.full_name,
      phone: user.phone,
      email: user.email,
      isPlatformAdmin: isPa,
    },
    memberships: memberships.map(toSummary),
  };
}

async function startSession(tx: Tx, user: repo.UserRow, client: ClientInfo): Promise<Issued> {
  const refreshToken = newOpaqueToken();
  await repo.insertSession(tx, {
    userId: user.id,
    tokenHash: sha256(refreshToken),
    familyId: randomUUID(),
    expiresAt: new Date(Date.now() + env().REFRESH_TOKEN_TTL_DAYS * 86_400_000),
    ...client,
  });
  return { session: await buildSession(tx, user), refreshToken };
}

const usable = (u: repo.UserRow | undefined): u is repo.UserRow =>
  !!u && (u.status === 'active' || u.status === 'invited') && !u.deleted_at;

// ── Phone OTP ───────────────────────────────────────────────────────────────

/** Always succeeds from the caller's point of view: never reveals whether the phone has an account. */
export async function requestOtp(phone: string, client: ClientInfo): Promise<void> {
  const code = env().OTP_DEV_FIXED_CODE ?? newOtpCode();
  const send = await withPlatform(async (tx) => {
    const user = await repo.findUserByPhone(tx, phone);
    if (!usable(user)) return false;
    const recent = await repo.countRecentOtpRequests(tx, phone, new Date(Date.now() - 15 * 60_000));
    if (recent >= env().OTP_MAX_REQUESTS_PER_15_MIN) throw new AppError('RATE_LIMITED');
    await repo.insertOtpChallenge(tx, {
      destination: phone,
      purpose: 'login',
      codeHash: hashOtp(phone, code),
      expiresAt: new Date(Date.now() + env().OTP_TTL_SECONDS * 1000),
      ip: client.ip,
    });
    return true;
  });
  if (send) {
    // outside the transaction: a slow SMS provider must not hold a database connection
    await getSmsSender()
      .send(
        phone,
        `${code} is your login code. It expires in ${Math.round(env().OTP_TTL_SECONDS / 60)} minutes.`,
      )
      .catch((err) => logger().error({ err }, 'sending OTP failed'));
  }
}

type VerifyOutcome = { ok: true; issued: Issued } | { ok: false; error: AppError };

export async function verifyOtp(phone: string, code: string, client: ClientInfo): Promise<Issued> {
  // The outcome is returned (not thrown) so failed-attempt counters are committed.
  const outcome = await withPlatform<VerifyOutcome>(async (tx) => {
    const challenge = await repo.latestOpenChallenge(tx, phone, 'login');
    if (!challenge) return { ok: false, error: new AppError('OTP_INVALID') };
    if (new Date(challenge.expires_at).getTime() < Date.now())
      return { ok: false, error: new AppError('OTP_EXPIRED') };
    if (challenge.attempts >= env().OTP_MAX_ATTEMPTS)
      return { ok: false, error: new AppError('OTP_LOCKED') };
    if (!safeEqualHex(hashOtp(phone, code), challenge.code_hash)) {
      await repo.bumpOtpAttempts(tx, challenge.id);
      return { ok: false, error: new AppError('OTP_INVALID') };
    }
    const user = await repo.findUserByPhone(tx, phone);
    if (!usable(user)) return { ok: false, error: new AppError('OTP_INVALID') };
    await repo.consumeOtp(tx, challenge.id);
    await repo.markLoggedIn(tx, user.id, { phoneVerified: true });
    return { ok: true, issued: await startSession(tx, user, client) };
  });
  if (!outcome.ok) throw outcome.error;
  return outcome.issued;
}

// ── Staff email + password ──────────────────────────────────────────────────
export async function staffLogin(
  email: string,
  password: string,
  client: ClientInfo,
): Promise<Issued> {
  const user = await withPlatform((tx) => repo.findUserByEmail(tx, email));
  const ok = user?.password_hash
    ? await verify(user.password_hash, password).catch(() => false)
    : (await verify(await getDummyHash(), password).catch(() => false), false);
  if (!ok || !usable(user)) throw new AppError('INVALID_CREDENTIALS');
  return withPlatform(async (tx) => {
    await repo.markLoggedIn(tx, user.id);
    return startSession(tx, user, client);
  });
}

// ── School selection ────────────────────────────────────────────────────────
async function tenantSessionFor(tx: Tx, userId: string, slug: string): Promise<TenantSession> {
  const tenant = await lookupTenantBySlug(slug.toLowerCase());
  if (!tenant) throw new AppError('NOT_A_MEMBER');
  const membership = await repo.membershipFor(tx, tenant.id, userId);
  if (!membership) throw new AppError('NOT_A_MEMBER');
  const isPa = await repo.isPlatformAdmin(tx, userId);
  const { token, expiresInSeconds } = await signAccessToken({
    userId,
    tenantId: tenant.id,
    roles: membership.roles,
    isPlatformAdmin: isPa,
  });
  await tx.execute(
    sql`UPDATE tenant_memberships SET last_active_at = now() WHERE tenant_id = ${tenant.id} AND user_id = ${userId}`,
  );
  return { accessToken: token, expiresInSeconds, tenant: toSummary(membership) };
}

export const selectTenant = (userId: string, slug: string): Promise<TenantSession> =>
  withPlatform((tx) => tenantSessionFor(tx, userId, slug));

// ── Refresh / logout ────────────────────────────────────────────────────────
type RefreshOutcome =
  { ok: true; response: RefreshResponse; refreshToken: string } | { ok: false; error: AppError };

/** Rotating refresh tokens. Re-using a rotated token revokes the whole family (theft detection). */
export async function refresh(
  presented: string | undefined,
  slug: string | undefined,
  client: ClientInfo,
): Promise<{ response: RefreshResponse; refreshToken: string }> {
  if (!presented) throw new AppError('UNAUTHENTICATED');
  const outcome = await withPlatform<RefreshOutcome>(async (tx) => {
    const s = await repo.findSessionByHash(tx, sha256(presented));
    if (!s) return { ok: false, error: new AppError('UNAUTHENTICATED') };
    if (s.revoked_at || s.rotated_at) {
      await repo.revokeFamily(tx, s.family_id, 'refresh token reuse');
      return { ok: false, error: new AppError('REFRESH_REUSED') };
    }
    if (new Date(s.expires_at).getTime() < Date.now())
      return { ok: false, error: new AppError('TOKEN_EXPIRED') };
    const user = await repo.findUserById(tx, s.user_id);
    if (!usable(user)) {
      await repo.revokeFamily(tx, s.family_id, 'user not active');
      return { ok: false, error: new AppError('UNAUTHENTICATED') };
    }
    await repo.markSessionRotated(tx, s.id);
    const next = newOpaqueToken();
    await repo.insertSession(tx, {
      userId: user.id,
      tokenHash: sha256(next),
      familyId: s.family_id,
      expiresAt: new Date(Date.now() + env().REFRESH_TOKEN_TTL_DAYS * 86_400_000),
      ...client,
    });
    const session = await buildSession(tx, user);
    const response: RefreshResponse = { ...session };
    if (slug) {
      const ts = await tenantSessionFor(tx, user.id, slug);
      response.accessToken = ts.accessToken;
      response.expiresInSeconds = ts.expiresInSeconds;
      response.tenant = ts.tenant;
    }
    return { ok: true, response, refreshToken: next };
  });
  if (!outcome.ok) throw outcome.error;
  return { response: outcome.response, refreshToken: outcome.refreshToken };
}

export async function logout(presented: string | undefined): Promise<void> {
  if (!presented) return;
  await withPlatform(async (tx) => {
    const s = await repo.findSessionByHash(tx, sha256(presented));
    if (s) await repo.revokeFamily(tx, s.family_id, 'logout');
  });
}

export async function me(userId: string): Promise<AuthSession> {
  return withPlatform(async (tx) => {
    const user = await repo.findUserById(tx, userId);
    if (!usable(user)) throw new AppError('UNAUTHENTICATED');
    return buildSession(tx, user);
  });
}
