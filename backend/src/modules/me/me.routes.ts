import { Router } from 'express';
import {
  PERMISSION_MATRIX,
  permissionScope,
  type Permission,
  type TenantMe,
  type UserRole,
} from '@dsms/shared';
import { withTenant } from '@/db/client';
import { one, sql } from '@/db/sql';
import { AppError } from '@/core/errors/app-error';

export const meRouter: Router = Router();

/** GET /t/:slug/me — who am I in this school, and what may I do. Allowed even when the school is suspended. */
meRouter.get('/', async (req, res) => {
  const tenant = req.tenant!;
  const userId = req.auth!.userId;
  const roles = req.auth!.roles as UserRole[];

  // Runs on the RLS-enforced role: reading `users` only works because this person is a member of this school.
  const { user, profile } = await withTenant(
    tenant.id,
    async (tx) => ({
      user: await one<{
        id: string;
        full_name: string;
        phone: string | null;
        email: string | null;
      }>(
        tx,
        sql`SELECT id, full_name, phone, email::text AS email FROM users WHERE id = ${userId}`,
      ),
      profile: await one<{ display_name: string; timezone: string; brand_colour: string | null }>(
        tx,
        sql`SELECT display_name, timezone, brand_colour FROM tenant_profile`,
      ),
    }),
    { userId },
  );
  if (!user) throw new AppError('NOT_A_MEMBER');

  const permissions: TenantMe['permissions'] = {};
  for (const p of Object.keys(PERMISSION_MATRIX) as Permission[]) {
    const scope = permissionScope(roles, p);
    if (scope) permissions[p] = scope;
  }

  const body: TenantMe = {
    user: { id: user.id, fullName: user.full_name, phone: user.phone, email: user.email },
    tenant: {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      status: tenant.status,
      planCode: tenant.planCode,
      features: tenant.features as Record<string, boolean>,
      profile: profile
        ? {
            displayName: profile.display_name,
            timezone: profile.timezone,
            brandColour: profile.brand_colour,
          }
        : null,
    },
    roles,
    permissions,
  };
  res.json(body);
});
