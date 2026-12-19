import type { Tx } from '@/db/client';
import { one, rows, sql } from '@/db/sql';

/**
 * Identity queries. These run on the PLATFORM role (global tables, pre-tenant): users, sessions, OTPs, memberships.
 * Nothing here accepts a tenant id from a request body.
 */

export interface UserRow extends Record<string, unknown> {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  password_hash: string | null;
  status: 'invited' | 'active' | 'suspended' | 'deactivated';
  deleted_at: string | Date | null;
}

const USER_COLS = sql`id, full_name, email::text AS email, phone, password_hash, status, deleted_at`;

export const findUserByPhone = (tx: Tx, phone: string) =>
  one<UserRow>(
    tx,
    sql`SELECT ${USER_COLS} FROM users WHERE phone = ${phone} AND deleted_at IS NULL`,
  );

export const findUserByEmail = (tx: Tx, email: string) =>
  one<UserRow>(
    tx,
    sql`SELECT ${USER_COLS} FROM users WHERE email = ${email} AND deleted_at IS NULL`,
  );

export const findUserById = (tx: Tx, id: string) =>
  one<UserRow>(tx, sql`SELECT ${USER_COLS} FROM users WHERE id = ${id} AND deleted_at IS NULL`);

export async function markLoggedIn(
  tx: Tx,
  userId: string,
  opts: { phoneVerified?: boolean } = {},
): Promise<void> {
  await tx.execute(sql`
    UPDATE users SET
      last_login_at = now(),
      status = CASE WHEN status = 'invited' THEN 'active'::user_status ELSE status END,
      phone_verified_at = CASE WHEN ${opts.phoneVerified ?? false} THEN COALESCE(phone_verified_at, now()) ELSE phone_verified_at END
    WHERE id = ${userId}`);
}

export const isPlatformAdmin = async (tx: Tx, userId: string): Promise<boolean> =>
  !!(await one(tx, sql`SELECT 1 AS x FROM platform_admins WHERE user_id = ${userId}`));

// ── OTP ─────────────────────────────────────────────────────────────────────
export interface OtpRow extends Record<string, unknown> {
  id: string;
  code_hash: string;
  attempts: number;
  /** drizzle returns raw-SQL timestamps as strings; wrap in new Date() before comparing */
  expires_at: string | Date;
}

export const countRecentOtpRequests = async (
  tx: Tx,
  destination: string,
  since: Date,
): Promise<number> =>
  Number(
    (
      await one<{ n: number }>(
        tx,
        sql`SELECT count(*)::int AS n FROM otp_challenges WHERE destination = ${destination} AND created_at >= ${since.toISOString()}`,
      )
    )?.n ?? 0,
  );

export const insertOtpChallenge = (
  tx: Tx,
  v: { destination: string; purpose: string; codeHash: string; expiresAt: Date; ip?: string },
) =>
  tx.execute(sql`
    INSERT INTO otp_challenges (destination, purpose, code_hash, expires_at, ip)
    VALUES (${v.destination}, ${v.purpose}::otp_purpose, ${v.codeHash}, ${v.expiresAt.toISOString()}, ${v.ip ?? null}::inet)`);

/** Newest unconsumed challenge (locked so concurrent verifies cannot both burn attempts incorrectly). */
export const latestOpenChallenge = (tx: Tx, destination: string, purpose: string) =>
  one<OtpRow>(
    tx,
    sql`SELECT id, code_hash, attempts, expires_at FROM otp_challenges
        WHERE destination = ${destination} AND purpose = ${purpose}::otp_purpose AND consumed_at IS NULL
        ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
  );

export const bumpOtpAttempts = (tx: Tx, id: string) =>
  tx.execute(sql`UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ${id}`);

export const consumeOtp = (tx: Tx, id: string) =>
  tx.execute(sql`UPDATE otp_challenges SET consumed_at = now() WHERE id = ${id}`);

// ── Sessions (refresh tokens) ───────────────────────────────────────────────
export interface SessionRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  family_id: string;
  expires_at: string | Date;
  rotated_at: string | Date | null;
  revoked_at: string | Date | null;
}

export const insertSession = (
  tx: Tx,
  v: {
    userId: string;
    tokenHash: string;
    familyId: string;
    expiresAt: Date;
    userAgent?: string;
    ip?: string;
  },
) =>
  tx.execute(sql`
    INSERT INTO auth_sessions (user_id, refresh_token_hash, family_id, expires_at, user_agent, ip)
    VALUES (${v.userId}, ${v.tokenHash}, ${v.familyId}, ${v.expiresAt.toISOString()}, ${v.userAgent ?? null}, ${v.ip ?? null}::inet)`);

export const findSessionByHash = (tx: Tx, hash: string) =>
  one<SessionRow>(
    tx,
    sql`SELECT id, user_id, family_id, expires_at, rotated_at, revoked_at FROM auth_sessions
        WHERE refresh_token_hash = ${hash} FOR UPDATE`,
  );

export const markSessionRotated = (tx: Tx, id: string) =>
  tx.execute(sql`UPDATE auth_sessions SET rotated_at = now() WHERE id = ${id}`);

export const revokeFamily = (tx: Tx, familyId: string, reason: string) =>
  tx.execute(sql`UPDATE auth_sessions SET revoked_at = now(), revoke_reason = ${reason}
                 WHERE family_id = ${familyId} AND revoked_at IS NULL`);

// ── Schools ─────────────────────────────────────────────────────────────────
export interface MembershipRow extends Record<string, unknown> {
  tenant_id: string;
  slug: string;
  name: string;
  status: 'trialing' | 'active' | 'past_due' | 'suspended' | 'cancelled';
  roles: string[];
}

/** Schools a person can open: active membership, school not cancelled. */
export const listMemberships = (tx: Tx, userId: string) =>
  rows<MembershipRow>(
    tx,
    sql`SELECT t.id AS tenant_id, t.slug, t.name, t.status,
               array_agg(r.role::text ORDER BY r.role) AS roles
        FROM tenant_memberships m
        JOIN tenants t ON t.id = m.tenant_id
        JOIN membership_roles r ON r.tenant_id = m.tenant_id AND r.user_id = m.user_id
        WHERE m.user_id = ${userId} AND m.status = 'active' AND t.status <> 'cancelled'
        GROUP BY t.id, t.slug, t.name, t.status
        ORDER BY t.name`,
  );

export const membershipFor = (tx: Tx, tenantId: string, userId: string) =>
  one<MembershipRow>(
    tx,
    sql`SELECT t.id AS tenant_id, t.slug, t.name, t.status,
               array_agg(r.role::text ORDER BY r.role) AS roles
        FROM tenant_memberships m
        JOIN tenants t ON t.id = m.tenant_id
        JOIN membership_roles r ON r.tenant_id = m.tenant_id AND r.user_id = m.user_id
        WHERE m.tenant_id = ${tenantId} AND m.user_id = ${userId} AND m.status = 'active'
        GROUP BY t.id, t.slug, t.name, t.status`,
  );

// ── Inviting people into a school (learners, guardians, later instructors) ──────────────────────
export const insertInvitedUser = async (
  tx: Tx,
  v: { fullName: string; phone: string; email?: string | null },
) =>
  (await one<{ id: string }>(
    tx,
    sql`INSERT INTO users (full_name, phone, email, status) VALUES (${v.fullName}, ${v.phone}, ${v.email ?? null}, 'invited') RETURNING id`,
  ))!.id;

export const addMembership = async (
  tx: Tx,
  tenantId: string,
  userId: string,
  role: string,
  invitedBy: string,
) => {
  await tx.execute(sql`
    INSERT INTO tenant_memberships (tenant_id, user_id, status, invited_by, joined_at)
    VALUES (${tenantId}, ${userId}, 'active', ${invitedBy}, now())
    ON CONFLICT (tenant_id, user_id) DO UPDATE SET status = 'active', joined_at = COALESCE(tenant_memberships.joined_at, now())`);
  await tx.execute(sql`
    INSERT INTO membership_roles (tenant_id, user_id, role, granted_by)
    VALUES (${tenantId}, ${userId}, ${role}::user_role, ${invitedBy}) ON CONFLICT DO NOTHING`);
};
