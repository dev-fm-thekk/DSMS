import express, { Router } from 'express';
import { updateTenantProfileSchema } from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { validate } from '@/core/middleware/validate';
import * as controller from './tenants.controller';

/** School-scoped: mounted inside /api/v1/t/:tenantSlug. Owner and manager only. */
export const tenantsRouter: Router = Router();

tenantsRouter.get('/tenant-profile', requirePermission('settings:manage'), controller.getProfile);
tenantsRouter.patch(
  '/tenant-profile',
  requirePermission('settings:manage'),
  validate({ body: updateTenantProfileSchema }),
  controller.updateProfile,
);
/** The logo is the picture itself in the request body (not a form), checked by its bytes, up to 2 MB. */
tenantsRouter.post(
  '/tenant-profile/logo',
  requirePermission('settings:manage'),
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: 2 * 1024 * 1024 }),
  controller.uploadLogo,
);
tenantsRouter.delete(
  '/tenant-profile/logo',
  requirePermission('settings:manage'),
  controller.deleteLogo,
);
tenantsRouter.get('/usage', requirePermission('settings:manage'), controller.getUsage);
tenantsRouter.get(
  '/setup-checklist',
  requirePermission('settings:manage'),
  controller.getSetupChecklist,
);
