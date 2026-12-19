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
import { errors, ok, registry } from '@/core/openapi/registry';

/** Responses are described in words: the request bodies are the exact contracts. */
export function registerLicensingOpenApi(): void {
  const base = { tags: ['Licensing'], security: [{ bearerAuth: [] }] };
  const slug = z.object({ tenantSlug: z.string() });
  const params = z.object({ tenantSlug: z.string(), id: z.uuid() });
  const json = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });
  const path = (s: string) => `/api/v1/t/{tenantSlug}/licensing${s}`;
  const journey = z
    .looseObject({})
    .describe('A licence journey: learner, stage, licences, tests and stage history');

  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/journeys'),
    summary: 'The board: journeys (newest change first) and how many are in each stage',
    request: { params: slug, query: journeyListQuerySchema },
    responses: { 200: ok('{ counts, data }', z.looseObject({})) },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/journeys'),
    summary: 'Start a licence journey for a learner (one open journey per learner and class)',
    request: { params: slug, ...json(createJourneySchema) },
    responses: { 201: ok('Created', journey), 409: errors[409] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/journeys/{id}'),
    summary: 'One journey with licences, tests and history',
    request: { params },
    responses: { 200: ok('Journey', journey), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/journeys/{id}/stage'),
    summary:
      'Set a paperwork stage by hand: documents verified, learner licence applied, withdrawn',
    request: { params, ...json(moveStageSchema) },
    responses: { 200: ok('Journey', journey), 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/journeys/{id}/learner-licence'),
    summary:
      'Record the learner licence (6 months validity unless given). Moves the learner to "learner licence issued"',
    request: { params, ...json(recordLearnerLicenceSchema) },
    responses: { 201: ok('Journey', journey), 409: errors[409], 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/journeys/{id}/ll-tests'),
    summary: 'Book a learner licence test',
    request: { params, ...json(bookLlTestSchema) },
    responses: { 201: ok('Journey', journey), 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/journeys/{id}/dl-tests'),
    summary:
      'Book the driving test: 30 days after the learner licence, before it expires, re-test gap after a fail (DL_TEST_WINDOW). Also reserves the car and instructor on test day when it can',
    request: { params, ...json(bookDlTestSchema) },
    responses: {
      201: ok(
        '{ journey, test, vehicleId, testDayLesson, testDayLessonProblem }',
        z.looseObject({}),
      ),
      422: errors[422],
    },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/tests/{id}/result'),
    summary: 'Record a test result: passed, failed, absent or cancelled',
    request: { params, ...json(testResultSchema) },
    responses: { 200: ok('Journey', journey), 409: errors[409] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/journeys/{id}/driving-licence'),
    summary: 'Record the driving licence once the driving test is passed',
    request: { params, ...json(recordDrivingLicenceSchema) },
    responses: { 201: ok('Journey', journey), 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/journeys/{id}/invoice'),
    summary: 'Invoice the licence service fee (with GST) and government fees (no GST) together',
    request: { params, ...json(journeyInvoiceSchema) },
    responses: { 201: ok('The issued invoice', z.looseObject({})) },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/expiring'),
    summary: 'Licences that run out within the given days (default 30), soonest first',
    request: { params: slug, query: expiringQuerySchema },
    responses: { 200: ok('{ data }', z.looseObject({})) },
  });
}
