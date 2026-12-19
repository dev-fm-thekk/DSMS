import type { PlanFeature, TenantStatus, UserRole } from '@dsms/shared';
import { PLAN_FEATURES } from '@dsms/shared';
import { withPlatform } from '@/db/client';
import { one, sql } from '@/db/sql';
import type { TenantInfo } from '@/core/context/request-context';

/**
 * Looks schools and memberships up on the platform role. This is the ONE place request handling touches
 * `tenants` before a tenant context exists. Small TTL cache keeps the hot path off the database.
 */
interface TenantDbRow extends Record<string, unknown> {
  id: string;
  slug: string;
  name: string;
  status: TenantStatus;
  plan_code: string;
  plan_overrides: Record<string, unknown> | null;
  plan_features: Record<string, boolean> | null;
}

const TENANT_TTL_MS = 10_000;
const MEMBER_TTL_MS = 15_000;

interface Entry<T> {
  value: T;
  expires: number;
}
const tenantCache = new Map<string, Entry<TenantInfo | null>>();
const memberCache = new Map<string, Entry<UserRole[] | null>>();

export function invalidateTenantCache(slug?: string): void {
  if (slug) tenantCache.delete(slug);
  else tenantCache.clear();
  memberCache.clear();
}

function toInfo(r: TenantDbRow): TenantInfo {
  const overrides = (r.plan_overrides ?? {}) as { features?: Record<string, boolean> } & Record<
    string,
    unknown
  >;
  const features: Partial<Record<PlanFeature, boolean>> = {};
  for (const f of PLAN_FEATURES) {
    features[f] = overrides.features?.[f] ?? r.plan_features?.[f] ?? false;
  }
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    status: r.status,
    planCode: r.plan_code,
    planOverrides: overrides,
    features,
  };
}

export async function lookupTenantBySlug(slug: string): Promise<TenantInfo | null> {
  const hit = tenantCache.get(slug);
  if (hit && hit.expires > Date.now()) return hit.value;
  const row = await withPlatform((tx) =>
    one<TenantDbRow>(
      tx,
      sql`SELECT t.id, t.slug, t.name, t.status, p.code AS plan_code, t.plan_overrides, p.features AS plan_features
          FROM tenants t JOIN plans p ON p.id = t.plan_id WHERE t.slug = ${slug}`,
    ),
  );
  const value = row ? toInfo(row) : null;
  tenantCache.set(slug, { value, expires: Date.now() + TENANT_TTL_MS });
  return value;
}

/** Roles the user holds in the school, or null when there is no active membership. */
export async function lookupMemberRoles(
  tenantId: string,
  userId: string,
): Promise<UserRole[] | null> {
  const key = `${tenantId}:${userId}`;
  const hit = memberCache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const row = await withPlatform((tx) =>
    one<{ roles: UserRole[] }>(
      tx,
      sql`SELECT array_agg(r.role::text) AS roles
          FROM tenant_memberships m
          JOIN membership_roles r ON r.tenant_id = m.tenant_id AND r.user_id = m.user_id
          JOIN users u ON u.id = m.user_id
          WHERE m.tenant_id = ${tenantId} AND m.user_id = ${userId}
            AND m.status = 'active' AND u.status = 'active' AND u.deleted_at IS NULL`,
    ),
  );
  const value = row?.roles?.length ? row.roles : null;
  memberCache.set(key, { value, expires: Date.now() + MEMBER_TTL_MS });
  return value;
}
