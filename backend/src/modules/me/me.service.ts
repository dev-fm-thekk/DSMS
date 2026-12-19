import { PERMISSION_MATRIX, permissionScope, type Permission, type TenantMe } from '@dsms/shared';
import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import type { TenantInfo } from '@/core/context/request-context';
import { AppError } from '@/core/errors/app-error';
import * as repo from './me.repository';

/** Who am I in this school, with my roles and what I may do. */
export async function getMe(tx: Tx, actor: Actor, tenant: TenantInfo): Promise<TenantMe> {
  // one connection per transaction: queries run one after another
  const user = await repo.findUser(tx, actor.userId);
  const profile = await repo.findProfileBasics(tx);
  if (!user) throw new AppError('NOT_A_MEMBER');

  const permissions: TenantMe['permissions'] = {};
  for (const p of Object.keys(PERMISSION_MATRIX) as Permission[]) {
    const scope = permissionScope(actor.roles, p);
    if (scope) permissions[p] = scope;
  }

  return {
    user: { id: user.id, fullName: user.fullName, phone: user.phone, email: user.email },
    tenant: {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      status: tenant.status,
      planCode: tenant.planCode,
      features: tenant.features as Record<string, boolean>,
      profile: profile
        ? {
            displayName: profile.displayName,
            timezone: profile.timezone,
            brandColour: profile.brandColour,
          }
        : null,
    },
    roles: actor.roles,
    permissions,
  };
}
