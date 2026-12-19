import type { Request } from 'express';
import type { PermissionScope, UserRole } from '@dsms/shared';
import { withTenant, type Tx } from '@/db/client';

/** Who is doing this, and in which school. Passed to services instead of the raw request. */
export interface Actor {
  tenantId: string;
  userId: string;
  roles: UserRole[];
  /** scope granted by the route's requirePermission(): any | linked | own */
  scope: PermissionScope | undefined;
}

export function actorOf(req: Request): Actor {
  if (!req.tenant || !req.auth) throw new Error('actorOf() called outside a school route');
  return {
    tenantId: req.tenant.id,
    userId: req.auth.userId,
    roles: req.auth.roles,
    scope: req.scope,
  };
}

/**
 * Run a controller's work inside ONE transaction for the current school (RLS applies).
 * Controllers call this and hand `tx` + `actor` to services; services compose by passing `tx` along.
 */
export function tenantTx<T>(req: Request, fn: (tx: Tx, actor: Actor) => Promise<T>): Promise<T> {
  const actor = actorOf(req);
  return withTenant(actor.tenantId, (tx) => fn(tx, actor), { userId: actor.userId });
}

/** `If-Match: 3` (optimistic locking). Returns undefined when the header is absent. */
export function ifMatchVersion(req: Request): number | undefined {
  const raw = req.header('if-match');
  if (!raw) return undefined;
  const n = Number(raw.replace(/^W\/|"/g, ''));
  return Number.isInteger(n) ? n : undefined;
}
