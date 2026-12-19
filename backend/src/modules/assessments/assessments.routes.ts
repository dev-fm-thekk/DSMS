import { Router } from 'express';
import { z } from 'zod';
import {
  can,
  createQuestionSchema,
  idSchema,
  listAttemptsQuerySchema,
  listQuestionsQuerySchema,
  listReadinessQuerySchema,
  saveAttemptAnswerSchema,
  startPracticeAttemptSchema,
  updateQuestionSchema,
} from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { validate, valid } from '@/core/middleware/validate';
import * as service from './assessments.service';

export const questionsRouter: Router = Router();
export const practiceAttemptsRouter: Router = Router();
export const readinessRouter: Router = Router();

const idParams = z.object({ id: idSchema });
const answerParams = z.object({ id: idSchema, questionId: idSchema });

questionsRouter.get(
  '/',
  requirePermission('practice_test:read'),
  validate({ query: listQuestionsQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listQuestionsQuerySchema>(req, 'query');
    const canManage = can(req.auth!.roles, 'question_bank:manage');
    res.json(await service.listQuestions(req.tenant!.id, req.auth!.userId, canManage, q));
  },
);

questionsRouter.post(
  '/',
  requirePermission('question_bank:manage'),
  validate({ body: createQuestionSchema }),
  async (req, res) => {
    const body = valid<typeof createQuestionSchema>(req, 'body');
    res.status(201).json(await service.createQuestion(req.tenant!.id, req.auth!.userId, body));
  },
);

questionsRouter.get(
  '/:id',
  requirePermission('practice_test:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const canManage = can(req.auth!.roles, 'question_bank:manage');
    res.json(await service.getQuestion(req.tenant!.id, req.auth!.userId, canManage, id));
  },
);

questionsRouter.patch(
  '/:id',
  requirePermission('question_bank:manage'),
  validate({ params: idParams, body: updateQuestionSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof updateQuestionSchema>(req, 'body');
    res.json(await service.updateQuestion(req.tenant!.id, req.auth!.userId, id, body));
  },
);

questionsRouter.delete(
  '/:id',
  requirePermission('question_bank:manage'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    await service.deleteQuestion(req.tenant!.id, req.auth!.userId, id);
    res.status(204).end();
  },
);

practiceAttemptsRouter.get(
  '/',
  requirePermission('practice_test:read'),
  validate({ query: listAttemptsQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listAttemptsQuerySchema>(req, 'query');
    res.json(await service.listAttempts(req.tenant!.id, req.auth!.userId, req.scope!, q));
  },
);

practiceAttemptsRouter.post(
  '/',
  requirePermission('practice_test:take'),
  validate({ body: startPracticeAttemptSchema }),
  async (req, res) => {
    const body = valid<typeof startPracticeAttemptSchema>(req, 'body');
    res
      .status(201)
      .json(await service.startPracticeAttempt(req.tenant!.id, req.auth!.userId, body));
  },
);

practiceAttemptsRouter.get(
  '/:id',
  requirePermission('practice_test:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.getAttempt(req.tenant!.id, req.auth!.userId, req.scope!, id));
  },
);

practiceAttemptsRouter.put(
  '/:id/answers/:questionId',
  requirePermission('practice_test:take'),
  validate({ params: answerParams, body: saveAttemptAnswerSchema }),
  async (req, res) => {
    const { id, questionId } = valid<typeof answerParams>(req, 'params');
    const body = valid<typeof saveAttemptAnswerSchema>(req, 'body');
    res.json(
      await service.saveAnswer(
        req.tenant!.id,
        req.auth!.userId,
        id,
        questionId,
        body.selectedOptionId,
      ),
    );
  },
);

practiceAttemptsRouter.post(
  '/:id/submit',
  requirePermission('practice_test:take'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.submitAttempt(req.tenant!.id, req.auth!.userId, id));
  },
);

readinessRouter.get(
  '/readiness',
  requirePermission('progress:read'),
  validate({ query: listReadinessQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listReadinessQuerySchema>(req, 'query');
    if (req.scope !== 'any') {
      // Non-staff callers can only view their own/linked readiness via /learners/:id/readiness
      res.json({ data: [], nextCursor: null });
      return;
    }
    res.json(await service.listReadinessBoard(req.tenant!.id, req.auth!.userId, q));
  },
);

readinessRouter.get(
  '/learners/:id/readiness',
  requirePermission('progress:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.getLearnerReadiness(req.tenant!.id, req.auth!.userId, req.scope!, id));
  },
);
