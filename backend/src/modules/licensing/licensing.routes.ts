import { Router } from 'express';
import { z } from 'zod';
import {
  bookDlTestSchema,
  bookLlTestSchema,
  createJourneySchema,
  expiringQuerySchema,
  journeyInvoiceSchema,
  journeyListQuerySchema,
  moveStageSchema,
  recordDrivingLicenceSchema,
  recordLearnerLicenceSchema,
  testResultSchema,
} from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { validate, valid } from '@/core/middleware/validate';
import { tenantTx } from '@/core/http/tenant-tx';
import { isAppError } from '@/core/errors/app-error';
import { bookLesson } from '@/modules/scheduling';
import * as service from './licensing.service';

/** Mounted at /api/v1/t/:tenantSlug/licensing */
export const licensingRouter: Router = Router();

const read = requirePermission('licence:read');
const write = requirePermission('licence:write');
const id = z.object({ id: z.uuid() });

licensingRouter.get(
  '/journeys',
  read,
  validate({ query: journeyListQuerySchema }),
  async (req, res) => {
    const q = valid<typeof journeyListQuerySchema>(req, 'query');
    res.json(await tenantTx(req, (tx, actor) => service.list(tx, actor, q)));
  },
);

licensingRouter.post(
  '/journeys',
  write,
  validate({ body: createJourneySchema }),
  async (req, res) => {
    const body = valid<typeof createJourneySchema>(req, 'body');
    res.status(201).json(await tenantTx(req, (tx, actor) => service.create(tx, actor, body)));
  },
);

licensingRouter.get('/journeys/:id', read, validate({ params: id }), async (req, res) => {
  const { id: jid } = valid<typeof id>(req, 'params');
  res.json(await tenantTx(req, (tx, actor) => service.get(tx, actor, jid)));
});

licensingRouter.post(
  '/journeys/:id/stage',
  write,
  validate({ params: id, body: moveStageSchema }),
  async (req, res) => {
    const { id: jid } = valid<typeof id>(req, 'params');
    const body = valid<typeof moveStageSchema>(req, 'body');
    res.json(await tenantTx(req, (tx, actor) => service.moveStage(tx, actor, jid, body)));
  },
);

licensingRouter.post(
  '/journeys/:id/learner-licence',
  write,
  validate({ params: id, body: recordLearnerLicenceSchema }),
  async (req, res) => {
    const { id: jid } = valid<typeof id>(req, 'params');
    const body = valid<typeof recordLearnerLicenceSchema>(req, 'body');
    res
      .status(201)
      .json(await tenantTx(req, (tx, actor) => service.recordLearnerLicence(tx, actor, jid, body)));
  },
);

licensingRouter.post(
  '/journeys/:id/ll-tests',
  write,
  validate({ params: id, body: bookLlTestSchema }),
  async (req, res) => {
    const { id: jid } = valid<typeof id>(req, 'params');
    const body = valid<typeof bookLlTestSchema>(req, 'body');
    res
      .status(201)
      .json(await tenantTx(req, (tx, actor) => service.bookLlTest(tx, actor, jid, body)));
  },
);

/**
 * Books the driving test, then (unless turned off) reserves the car and instructor on test day with a test-day lesson.
 * The lesson is booked after the test is saved: if the car or instructor is busy the test still stands and the answer
 * says why the lesson was not made, so the office can book it another way.
 */
licensingRouter.post(
  '/journeys/:id/dl-tests',
  write,
  validate({ params: id, body: bookDlTestSchema }),
  async (req, res) => {
    const { id: jid } = valid<typeof id>(req, 'params');
    const body = valid<typeof bookDlTestSchema>(req, 'body');
    const out = await tenantTx(req, (tx, actor) => service.bookDlTest(tx, actor, jid, body));
    let testDayLesson: unknown = null;
    let testDayLessonProblem: string | null = null;
    if (out.testDayLesson) {
      try {
        testDayLesson = await bookLesson(
          req.tenant!.id,
          req.auth!.userId,
          req.auth!.roles,
          'any',
          out.testDayLesson,
        );
      } catch (e) {
        if (!isAppError(e)) throw e;
        testDayLessonProblem = e.message;
      }
    } else if (body.bookTestDayLesson) {
      testDayLessonProblem =
        'No instructor was given and the enrollment has none, so no test-day lesson was booked.';
    }
    res.status(201).json({
      journey: out.journey,
      test: out.test,
      vehicleId: out.test.vehicleId,
      testDayLesson,
      testDayLessonProblem,
    });
  },
);

licensingRouter.post(
  '/tests/:id/result',
  write,
  validate({ params: id, body: testResultSchema }),
  async (req, res) => {
    const { id: tid } = valid<typeof id>(req, 'params');
    const body = valid<typeof testResultSchema>(req, 'body');
    res.json(await tenantTx(req, (tx, actor) => service.recordTestResult(tx, actor, tid, body)));
  },
);

licensingRouter.post(
  '/journeys/:id/driving-licence',
  write,
  validate({ params: id, body: recordDrivingLicenceSchema }),
  async (req, res) => {
    const { id: jid } = valid<typeof id>(req, 'params');
    const body = valid<typeof recordDrivingLicenceSchema>(req, 'body');
    res
      .status(201)
      .json(await tenantTx(req, (tx, actor) => service.recordDrivingLicence(tx, actor, jid, body)));
  },
);

licensingRouter.post(
  '/journeys/:id/invoice',
  write,
  validate({ params: id, body: journeyInvoiceSchema }),
  async (req, res) => {
    const { id: jid } = valid<typeof id>(req, 'params');
    const body = valid<typeof journeyInvoiceSchema>(req, 'body');
    res
      .status(201)
      .json(await tenantTx(req, (tx, actor) => service.invoiceJourney(tx, actor, jid, body)));
  },
);

licensingRouter.get(
  '/expiring',
  read,
  validate({ query: expiringQuerySchema }),
  async (req, res) => {
    const { days } = valid<typeof expiringQuerySchema>(req, 'query');
    res.json(await tenantTx(req, (tx, actor) => service.expiring(tx, actor, days)));
  },
);
