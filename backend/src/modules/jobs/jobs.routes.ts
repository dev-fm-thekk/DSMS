import { Router } from 'express';
import { JOB_NAMES, runJobBodySchema } from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { validate, valid } from '@/core/middleware/validate';
import * as service from './jobs.service';

export const jobsRouter: Router = Router();

jobsRouter.get('/', requirePermission('settings:manage'), (_req, res) => {
  res.json({ jobs: JOB_NAMES });
});

jobsRouter.post(
  '/run',
  requirePermission('settings:manage'),
  validate({ body: runJobBodySchema }),
  async (req, res) => {
    const body = valid<typeof runJobBodySchema>(req, 'body');
    const result = await service.runTenantJob(req.tenant!.id, body.jobName);
    res.json(result);
  },
);
