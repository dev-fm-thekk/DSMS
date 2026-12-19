import { Router } from 'express';
import { z } from 'zod';
import {
  createPlanSchema,
  createPlatformTenantSchema,
  idSchema,
  listPlatformAuditQuerySchema,
  listPlatformTenantsQuerySchema,
  setTenantStatusSchema,
  suspendTenantSchema,
  updatePlanSchema,
  updatePlatformTenantSchema,
  updateTenantPlanSchema,
} from '@dsms/shared';
import { authenticate, requirePlatformAdmin } from '@/core/middleware/auth';
import { validate, valid } from '@/core/middleware/validate';
import * as service from './platform.service';

export const platformRouter: Router = Router();
const idParams = z.object({ id: idSchema });

platformRouter.use(authenticate, requirePlatformAdmin);

platformRouter.get(
  '/tenants',
  validate({ query: listPlatformTenantsQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listPlatformTenantsQuerySchema>(req, 'query');
    res.json(await service.listTenants(q));
  },
);

platformRouter.post(
  '/tenants',
  validate({ body: createPlatformTenantSchema }),
  async (req, res) => {
    const body = valid<typeof createPlatformTenantSchema>(req, 'body');
    res.status(201).json(await service.createTenant(req.auth!.userId, body));
  },
);

platformRouter.get('/tenants/:id', validate({ params: idParams }), async (req, res) => {
  const { id } = valid<typeof idParams>(req, 'params');
  res.json(await service.getTenant(id));
});

platformRouter.patch(
  '/tenants/:id',
  validate({ params: idParams, body: updatePlatformTenantSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof updatePlatformTenantSchema>(req, 'body');
    res.json(await service.updateTenant(req.auth!.userId, id, body));
  },
);

platformRouter.post(
  '/tenants/:id/suspend',
  validate({ params: idParams, body: suspendTenantSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof suspendTenantSchema>(req, 'body');
    res.json(await service.suspendTenant(req.auth!.userId, id, body.reason));
  },
);

platformRouter.post('/tenants/:id/reactivate', validate({ params: idParams }), async (req, res) => {
  const { id } = valid<typeof idParams>(req, 'params');
  res.json(await service.reactivateTenant(req.auth!.userId, id));
});

platformRouter.post(
  '/tenants/:id/status',
  validate({ params: idParams, body: setTenantStatusSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof setTenantStatusSchema>(req, 'body');
    res.json(await service.changeTenantStatus(req.auth!.userId, id, body.status, body.reason));
  },
);

platformRouter.put(
  '/tenants/:id/plan',
  validate({ params: idParams, body: updateTenantPlanSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof updateTenantPlanSchema>(req, 'body');
    res.json(await service.updateTenantPlan(req.auth!.userId, id, body));
  },
);

platformRouter.get('/plans', async (_req, res) => {
  res.json(await service.listPlans());
});

platformRouter.post('/plans', validate({ body: createPlanSchema }), async (req, res) => {
  const body = valid<typeof createPlanSchema>(req, 'body');
  res.status(201).json(await service.createPlan(req.auth!.userId, body));
});

platformRouter.patch(
  '/plans/:id',
  validate({ params: idParams, body: updatePlanSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof updatePlanSchema>(req, 'body');
    res.json(await service.updatePlan(req.auth!.userId, id, body));
  },
);

platformRouter.get(
  '/audit',
  validate({ query: listPlatformAuditQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listPlatformAuditQuerySchema>(req, 'query');
    res.json(await service.listAudit(q));
  },
);
