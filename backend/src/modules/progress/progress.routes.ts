import { Router } from 'express';
import { z } from 'zod';
import {
  createSkillSchema,
  idSchema,
  listReportsQuerySchema,
  listSkillsQuerySchema,
  submitLessonReportSchema,
} from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { validate, valid } from '@/core/middleware/validate';
import * as service from './progress.service';

export const skillsRouter: Router = Router();
export const progressRouter: Router = Router();

const idParams = z.object({ id: idSchema });

skillsRouter.get(
  '/',
  requirePermission('progress:read'),
  validate({ query: listSkillsQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listSkillsQuerySchema>(req, 'query');
    res.json(await service.listSkills(req.tenant!.id, req.auth!.userId, q));
  },
);

skillsRouter.post(
  '/',
  requirePermission('settings:manage'),
  validate({ body: createSkillSchema }),
  async (req, res) => {
    const body = valid<typeof createSkillSchema>(req, 'body');
    res.status(201).json(await service.createSkill(req.tenant!.id, req.auth!.userId, body));
  },
);

// Mounted under /lessons/:id/report and /learners/:id/progress, /learners/:id/reports
progressRouter.post(
  '/lessons/:id/report',
  requirePermission('lesson_report:write'),
  validate({ params: idParams, body: submitLessonReportSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof submitLessonReportSchema>(req, 'body');
    const result = await service.submitLessonReport(
      req.tenant!.id,
      req.auth!.userId,
      req.scope!,
      id,
      body,
    );
    res.status(result.status).json(result.body);
  },
);

progressRouter.get(
  '/learners/:id/progress',
  requirePermission('progress:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.getLearnerProgress(req.tenant!.id, req.auth!.userId, req.scope!, id));
  },
);

progressRouter.get(
  '/learners/:id/reports',
  requirePermission('progress:read'),
  validate({ params: idParams, query: listReportsQuerySchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const q = valid<typeof listReportsQuerySchema>(req, 'query');
    res.json(await service.getLearnerReports(req.tenant!.id, req.auth!.userId, req.scope!, id, q));
  },
);
