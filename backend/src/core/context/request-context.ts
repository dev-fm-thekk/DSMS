import { AsyncLocalStorage } from 'node:async_hooks';
import type { PermissionScope, PlanFeature, TenantStatus, UserRole } from '@dsms/shared';

export interface TenantInfo {
  id: string;
  slug: string;
  name: string;
  status: TenantStatus;
  planCode: string;
  planOverrides: Record<string, unknown>;
  /** feature flags after applying the school's plan overrides */
  features: Partial<Record<PlanFeature, boolean>>;
}

export interface RequestContext {
  requestId: string;
  userId?: string;
  isPlatformAdmin?: boolean;
  tenant?: TenantInfo;
  roles?: UserRole[];
  ip?: string;
  userAgent?: string;
  /** permission scope for the route currently being served (set by requirePermission) */
  scope?: PermissionScope;
}

const storage = new AsyncLocalStorage<RequestContext>();

export const runWithContext = <T>(ctx: RequestContext, fn: () => T): T => storage.run(ctx, fn);
export const getContext = (): RequestContext | undefined => storage.getStore();

export function requireContext(): RequestContext {
  const ctx = storage.getStore();
  if (!ctx) throw new Error('No request context (called outside a request?)');
  return ctx;
}

/** The current school. Throws when called outside a tenant route. */
export function currentTenant(): TenantInfo {
  const t = requireContext().tenant;
  if (!t) throw new Error('No tenant in request context');
  return t;
}

export function currentUserId(): string {
  const id = requireContext().userId;
  if (!id) throw new Error('No user in request context');
  return id;
}
