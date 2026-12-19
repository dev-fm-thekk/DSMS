import { Router } from 'express';
import { z } from 'zod';
import {
  can,
  createInstructorSchema,
  createLeaveSchema,
  createPayRateSchema,
  decideLeaveSchema,
  idSchema,
  listInstructorsQuerySchema,
  listLeavesQuerySchema,
  replaceRosterSchema,
  updateInstructorSchema,
} from '@dsms/shared';
import { requireAnyPermission, requirePermission } from '@/core/middleware/auth';
import { validate, valid } from '@/core/middleware/validate';
import * as service from './instructors.service';

export const instructorsRouter: Router = Router();
export const leavesRouter: Router = Router();
export const shiftTemplatesRouter: Router = Router();

const idParams = z.object({ id: idSchema });

instructorsRouter.get(
  '/',
  requirePermission('instructor:read'),
  validate({ query: listInstructorsQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listInstructorsQuerySchema>(req, 'query');
    res.json(await service.listInstructors(req.tenant!.id, req.auth!.userId, req.scope!, q));
  },
);

instructorsRouter.post(
  '/',
  requirePermission('instructor:manage'),
  validate({ body: createInstructorSchema }),
  async (req, res) => {
    const body = valid<typeof createInstructorSchema>(req, 'body');
    const created = await service.createInstructor(
      req.tenant!.id,
      req.auth!.userId,
      { name: req.tenant!.name, slug: req.tenant!.slug },
      body,
    );
    res.status(201).json(created);
  },
);

instructorsRouter.get(
  '/:id',
  requirePermission('instructor:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.getInstructor(req.tenant!.id, req.auth!.userId, req.scope!, id));
  },
);

instructorsRouter.patch(
  '/:id',
  requirePermission('instructor:manage'),
  validate({ params: idParams, body: updateInstructorSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof updateInstructorSchema>(req, 'body');
    res.json(await service.updateInstructor(req.tenant!.id, req.auth!.userId, id, body));
  },
);

instructorsRouter.get(
  '/:id/pay-rates',
  requirePermission('instructor:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.getPayRates(req.tenant!.id, req.auth!.userId, req.scope!, id));
  },
);

instructorsRouter.post(
  '/:id/pay-rates',
  requirePermission('instructor:manage'),
  validate({ params: idParams, body: createPayRateSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof createPayRateSchema>(req, 'body');
    const created = await service.addPayRate(req.tenant!.id, req.auth!.userId, id, body);
    res.status(201).json(created);
  },
);

instructorsRouter.get(
  '/:id/roster',
  requirePermission('instructor:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.getRoster(req.tenant!.id, req.auth!.userId, req.scope!, id));
  },
);

instructorsRouter.put(
  '/:id/roster',
  requirePermission('instructor:manage'),
  validate({ params: idParams, body: replaceRosterSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof replaceRosterSchema>(req, 'body');
    res.json(await service.replaceRoster(req.tenant!.id, req.auth!.userId, id, body.assignments));
  },
);

shiftTemplatesRouter.get('/', requirePermission('instructor:read'), async (req, res) => {
  res.json(await service.listShiftTemplates(req.tenant!.id, req.auth!.userId));
});

leavesRouter.get(
  '/',
  requirePermission('leave:read'),
  validate({ query: listLeavesQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listLeavesQuerySchema>(req, 'query');
    res.json(await service.listLeaves(req.tenant!.id, req.auth!.userId, req.scope!, q));
  },
);

leavesRouter.post(
  '/',
  requireAnyPermission('leave:request', 'leave:decide'),
  validate({ body: createLeaveSchema }),
  async (req, res) => {
    const body = valid<typeof createLeaveSchema>(req, 'body');
    const canManage = can(req.auth!.roles, 'leave:decide');
    const created = await service.requestLeave(req.tenant!.id, req.auth!.userId, canManage, body);
    res.status(201).json(created);
  },
);

leavesRouter.post(
  '/:id/approve',
  requirePermission('leave:decide'),
  validate({ params: idParams, body: decideLeaveSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof decideLeaveSchema>(req, 'body');
    res.json(await service.approveLeave(req.tenant!.id, req.auth!.userId, id, body.reason));
  },
);

leavesRouter.post(
  '/:id/reject',
  requirePermission('leave:decide'),
  validate({ params: idParams, body: decideLeaveSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof decideLeaveSchema>(req, 'body');
    res.json(await service.rejectLeave(req.tenant!.id, req.auth!.userId, id, body.reason));
  },
);

leavesRouter.post(
  '/:id/cancel',
  requireAnyPermission('leave:request', 'leave:decide'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const canManage = can(req.auth!.roles, 'leave:decide');
    res.json(await service.cancelLeave(req.tenant!.id, req.auth!.userId, canManage, id));
  },
);
