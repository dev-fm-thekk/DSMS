import { Router } from 'express';
import { updateSettingsSchema } from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { validate } from '@/core/middleware/validate';
import * as controller from './settings.controller';

/** Mounted at /api/v1/t/:tenantSlug/settings. Owner and manager only. */
export const settingsRouter: Router = Router();

settingsRouter.get('/', requirePermission('settings:manage'), controller.list);
settingsRouter.patch(
  '/',
  requirePermission('settings:manage'),
  validate({ body: updateSettingsSchema }),
  controller.update,
);
