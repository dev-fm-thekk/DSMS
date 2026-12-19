import { Router } from 'express';
import { z } from 'zod';
import {
  applyDisruptionSchema,
  availabilityQuerySchema,
  bookLessonSchema,
  cancelLessonSchema,
  completeLessonSchema,
  createClassSessionSchema,
  dayScheduleQuerySchema,
  idSchema,
  listClassSessionsQuerySchema,
  listDisruptionsQuerySchema,
  listLessonsQuerySchema,
  moveLessonSchema,
  putClassAttendanceSchema,
  startLessonSchema,
  updateClassSessionSchema,
  updateLessonSchema,
  waiveLessonSchema,
} from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { validate, valid } from '@/core/middleware/validate';
import * as service from './scheduling.service';

export const schedulingRouter: Router = Router();
export const lessonsRouter: Router = Router();
export const classSessionsRouter: Router = Router();
export const disruptionsRouter: Router = Router();

const idParams = z.object({ id: idSchema });

function parseIfMatch(header?: string): number | undefined {
  if (!header) return undefined;
  const cleaned = header.replace(/^W\//, '').replace(/"/g, '').trim();
  const n = Number.parseInt(cleaned, 10);
  return Number.isFinite(n) ? n : undefined;
}

schedulingRouter.get(
  '/availability',
  requirePermission('lesson:book'),
  validate({ query: availabilityQuerySchema }),
  async (req, res) => {
    const q = valid<typeof availabilityQuerySchema>(req, 'query');
    const selfService = q.selfService ?? (req.scope === 'own' || req.scope === 'linked');
    res.json(
      await service.getAvailability(req.tenant!.id, req.auth!.userId, { ...q, selfService }),
    );
  },
);

schedulingRouter.get(
  '/day',
  requirePermission('schedule:read'),
  validate({ query: dayScheduleQuerySchema }),
  async (req, res) => {
    const q = valid<typeof dayScheduleQuerySchema>(req, 'query');
    res.json(await service.getDaySchedule(req.tenant!.id, req.auth!.userId, q.date));
  },
);

lessonsRouter.get(
  '/',
  requirePermission('lesson:read'),
  validate({ query: listLessonsQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listLessonsQuerySchema>(req, 'query');
    res.json(
      await service.listLessons(req.tenant!.id, req.auth!.userId, req.auth!.roles, req.scope!, q),
    );
  },
);

lessonsRouter.post(
  '/',
  requirePermission('lesson:book'),
  validate({ body: bookLessonSchema }),
  async (req, res) => {
    const body = valid<typeof bookLessonSchema>(req, 'body');
    const idempotencyKey = req.header('idempotency-key')?.trim() || undefined;
    const result = await service.bookLesson(
      req.tenant!.id,
      req.auth!.userId,
      req.auth!.roles,
      req.scope!,
      body,
      idempotencyKey,
    );
    res.status(result.status).json(result.body);
  },
);

lessonsRouter.get(
  '/:id',
  requirePermission('lesson:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(
      await service.getLesson(req.tenant!.id, req.auth!.userId, req.auth!.roles, req.scope!, id),
    );
  },
);

lessonsRouter.patch(
  '/:id',
  requirePermission('disruption:manage'),
  validate({ params: idParams, body: updateLessonSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof updateLessonSchema>(req, 'body');
    res.json(
      await service.updateLesson(
        req.tenant!.id,
        req.auth!.userId,
        id,
        body,
        parseIfMatch(req.header('if-match')),
      ),
    );
  },
);

lessonsRouter.post(
  '/:id/move',
  requirePermission('lesson:book'),
  validate({ params: idParams, body: moveLessonSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof moveLessonSchema>(req, 'body');
    res.json(
      await service.moveLesson(
        req.tenant!.id,
        req.auth!.userId,
        req.auth!.roles,
        req.scope!,
        id,
        body,
        parseIfMatch(req.header('if-match')),
      ),
    );
  },
);

lessonsRouter.post(
  '/:id/cancel',
  requirePermission('lesson:book'),
  validate({ params: idParams, body: cancelLessonSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof cancelLessonSchema>(req, 'body');
    res.json(
      await service.cancelLesson(
        req.tenant!.id,
        req.auth!.userId,
        req.auth!.roles,
        req.scope!,
        id,
        body,
      ),
    );
  },
);

lessonsRouter.post(
  '/:id/start',
  requirePermission('lesson:run'),
  validate({ params: idParams, body: startLessonSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof startLessonSchema>(req, 'body');
    res.json(
      await service.startLesson(
        req.tenant!.id,
        req.auth!.userId,
        req.scope!,
        id,
        body.startOdometerKm,
      ),
    );
  },
);

lessonsRouter.post(
  '/:id/complete',
  requirePermission('lesson:run'),
  validate({ params: idParams, body: completeLessonSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof completeLessonSchema>(req, 'body');
    res.json(
      await service.completeLesson(
        req.tenant!.id,
        req.auth!.userId,
        req.scope!,
        id,
        body.endOdometerKm,
      ),
    );
  },
);

lessonsRouter.post(
  '/:id/no-show',
  requirePermission('lesson:run'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.markNoShow(req.tenant!.id, req.auth!.userId, req.scope!, id));
  },
);

lessonsRouter.post(
  '/:id/waive',
  requirePermission('disruption:manage'),
  validate({ params: idParams, body: waiveLessonSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof waiveLessonSchema>(req, 'body');
    res.json(await service.waiveLesson(req.tenant!.id, req.auth!.userId, id, body.reason));
  },
);

// Class sessions
classSessionsRouter.get(
  '/',
  requirePermission('schedule:read'),
  validate({ query: listClassSessionsQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listClassSessionsQuerySchema>(req, 'query');
    res.json(await service.listClassSessions(req.tenant!.id, req.auth!.userId, q));
  },
);

classSessionsRouter.post(
  '/',
  requirePermission('class_session:manage'),
  validate({ body: createClassSessionSchema }),
  async (req, res) => {
    const body = valid<typeof createClassSessionSchema>(req, 'body');
    res.status(201).json(await service.createClassSession(req.tenant!.id, req.auth!.userId, body));
  },
);

classSessionsRouter.get(
  '/:id',
  requirePermission('schedule:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.getClassSession(req.tenant!.id, req.auth!.userId, id));
  },
);

classSessionsRouter.patch(
  '/:id',
  requirePermission('class_session:manage'),
  validate({ params: idParams, body: updateClassSessionSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof updateClassSessionSchema>(req, 'body');
    res.json(await service.updateClassSession(req.tenant!.id, req.auth!.userId, id, body));
  },
);

classSessionsRouter.put(
  '/:id/attendance',
  requirePermission('class_session:manage'),
  validate({ params: idParams, body: putClassAttendanceSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof putClassAttendanceSchema>(req, 'body');
    res.json(await service.putClassAttendance(req.tenant!.id, req.auth!.userId, id, body.entries));
  },
);

// Disruptions
disruptionsRouter.get(
  '/',
  requirePermission('disruption:manage'),
  validate({ query: listDisruptionsQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listDisruptionsQuerySchema>(req, 'query');
    res.json(await service.listDisruptions(req.tenant!.id, req.auth!.userId, q));
  },
);

disruptionsRouter.get(
  '/:id',
  requirePermission('disruption:manage'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.getDisruption(req.tenant!.id, req.auth!.userId, id));
  },
);

disruptionsRouter.post(
  '/:id/apply',
  requirePermission('disruption:manage'),
  validate({ params: idParams, body: applyDisruptionSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof applyDisruptionSchema>(req, 'body');
    res.json(await service.applyDisruption(req.tenant!.id, req.auth!.userId, id, body));
  },
);
