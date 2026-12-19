import { shouldRunJobsFor, type TenantStatus } from '@dsms/shared';
import { withPlatform } from '@/db/client';
import { rows, sql } from '@/db/sql';

export interface ActiveTenantForJob {
  id: string;
  slug: string;
  status: TenantStatus;
  timezone: string;
}

/**
 * List tenants eligible for background jobs (trialing, active, past_due).
 * Lives under `src/jobs/fanout/` so `withPlatform` usage is isolated per ESLint boundary rules.
 */
export async function listTenantsForJobs(): Promise<ActiveTenantForJob[]> {
  const result = await withPlatform((tx) =>
    rows<{ id: string; slug: string; status: TenantStatus; timezone: string | null }>(
      tx,
      sql`SELECT t.id, t.slug, t.status, p.timezone
          FROM tenants t
          LEFT JOIN tenant_profile p ON p.tenant_id = t.id
          WHERE t.status IN ('trialing', 'active', 'past_due')
          ORDER BY t.slug ASC`,
    ),
  );
  return result
    .filter((t) => shouldRunJobsFor(t.status))
    .map((t) => ({
      id: t.id,
      slug: t.slug,
      status: t.status,
      timezone: t.timezone ?? 'Asia/Kolkata',
    }));
}

/** Delete expired OTP challenges and old revoked sessions (global maintenance). */
export async function cleanupGlobalAuthArtifacts(): Promise<{
  otpsDeleted: number;
  sessionsDeleted: number;
}> {
  return withPlatform(async (tx) => {
    const otpRes = await tx.execute(
      sql`DELETE FROM otp_challenges WHERE expires_at < now() - interval '1 day' OR consumed_at < now() - interval '7 days'`,
    );
    const sesRes = await tx.execute(
      sql`DELETE FROM auth_sessions WHERE expires_at < now() - interval '7 days' OR revoked_at < now() - interval '30 days'`,
    );
    return {
      otpsDeleted: otpRes.rowCount ?? 0,
      sessionsDeleted: sesRes.rowCount ?? 0,
    };
  });
}
