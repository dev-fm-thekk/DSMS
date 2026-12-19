import type { RequestHandler } from 'express';
import {
  can,
  isTenantUsable,
  permissionScope,
  type Permission,
  type PlanFeature,
  type UserRole,
} from '@dsms/shared';
import { AppError } from '@/core/errors/app-error';
import { requireContext } from '@/core/context/request-context';
import { verifyAccessToken } from '@/core/security/tokens';
import { lookupMemberRoles, lookupTenantBySlug } from '@/core/tenancy/tenant-directory';

/** Requires `Authorization: Bearer <access token>`; fills req.auth. */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.header('authorization');
  const m = header?.match(/^Bearer\s+(.+)$/i);
  if (!m) throw new AppError('UNAUTHENTICATED');
  const claims = await verifyAccessToken(m[1]!);
  req.auth = {
    userId: claims.sub,
    tenantId: claims.tid,
    roles: (claims.roles ?? []) as UserRole[],
    isPlatformAdmin: claims.pa === true,
  };
  const ctx = requireContext();
  ctx.userId = claims.sub;
  ctx.isPlatformAdmin = claims.pa === true;
  next();
};

/**
 * Layer 1 of tenant isolation (PLAN.md §3A.2). For `/t/:tenantSlug/...`:
 *   1. slug → school (unknown school = 404)
 *   2. the token must be scoped to THAT school (`tid`), otherwise 404 (never reveals the school exists)
 *   3. the person must still have an active membership; roles come from the database, not the token
 *   4. the school must be usable (suspended/cancelled => 403 TENANT_SUSPENDED), except for routes allowed in `opts`
 */
export function resolveTenant(opts: { allowSuspendedPaths?: string[] } = {}): RequestHandler {
  return async (req, _res, next) => {
    const auth = req.auth;
    if (!auth) throw new AppError('UNAUTHENTICATED');
    const slug = String(req.params.tenantSlug ?? '').toLowerCase();
    const tenant = await lookupTenantBySlug(slug);
    if (!tenant || auth.tenantId !== tenant.id) throw new AppError('NOT_A_MEMBER');
    const roles = await lookupMemberRoles(tenant.id, auth.userId);
    if (!roles) throw new AppError('NOT_A_MEMBER');

    if (!isTenantUsable(tenant.status) && !opts.allowSuspendedPaths?.includes(req.path)) {
      throw new AppError('TENANT_SUSPENDED', { details: { status: tenant.status } });
    }

    req.tenant = tenant;
    auth.roles = roles;
    const ctx = requireContext();
    ctx.tenant = tenant;
    ctx.roles = roles;
    next();
  };
}

/** Role/permission gate. Sets `req.scope` (any | linked | own) for the service to apply. */
export const requirePermission =
  (permission: Permission): RequestHandler =>
  (req, _res, next) => {
    const roles = req.auth?.roles ?? [];
    const scope = permissionScope(roles, permission);
    if (!scope) throw new AppError('FORBIDDEN');
    req.scope = scope;
    requireContext().scope = scope;
    next();
  };

export const requireAnyPermission =
  (...permissions: Permission[]): RequestHandler =>
  (req, _res, next) => {
    const roles = req.auth?.roles ?? [];
    if (!permissions.some((p) => can(roles, p))) throw new AppError('FORBIDDEN');
    next();
  };

/** Plan feature gate (e.g. payroll). 403 FEATURE_NOT_IN_PLAN when the school's plan lacks it. */
export const requireFeature =
  (feature: PlanFeature): RequestHandler =>
  (req, _res, next) => {
    if (!req.tenant?.features[feature]) {
      throw new AppError('FEATURE_NOT_IN_PLAN', {
        details: { feature, plan: req.tenant?.planCode },
      });
    }
    next();
  };

/** Platform admin area only. */
export const requirePlatformAdmin: RequestHandler = (req, _res, next) => {
  if (!req.auth?.isPlatformAdmin) throw new AppError('FORBIDDEN');
  next();
};
