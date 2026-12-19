import { z } from 'zod';
import {
  createQuestionSchema,
  idSchema,
  listQuestionsQuerySchema,
  saveAttemptAnswerSchema,
  startPracticeAttemptSchema,
  updateQuestionSchema,
  listAttemptsQuerySchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

const bearer = [{ bearerAuth: [] }];
const tenantParams = z.object({ tenantSlug: z.string() });
const idParams = tenantParams.extend({ id: idSchema });
const body = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });

export function registerAssessmentsOpenApi(): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/questions',
    tags: ['Assessments'],
    summary: 'List question bank (platform + school)',
    security: bearer,
    request: { params: tenantParams, query: listQuestionsQuerySchema },
    responses: { 200: ok('Questions', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/questions',
    tags: ['Assessments'],
    summary: 'Add a school-specific question',
    security: bearer,
    request: { params: tenantParams, ...body(createQuestionSchema) },
    responses: { 201: ok('Created', z.any()) },
  });
  registry.registerPath({
    method: 'patch',
    path: '/api/v1/t/{tenantSlug}/questions/{id}',
    tags: ['Assessments'],
    summary: 'Update a school-specific question',
    security: bearer,
    request: { params: idParams, ...body(updateQuestionSchema) },
    responses: { 200: ok('Updated', z.any()) },
  });
  registry.registerPath({
    method: 'delete',
    path: '/api/v1/t/{tenantSlug}/questions/{id}',
    tags: ['Assessments'],
    summary: 'Delete a school-specific question',
    security: bearer,
    request: { params: idParams },
    responses: { 204: { description: 'Deleted' } },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/practice-attempts',
    tags: ['Assessments'],
    summary: 'Start a mock LL test or category practice attempt',
    security: bearer,
    request: { params: tenantParams, ...body(startPracticeAttemptSchema) },
    responses: { 201: ok('Attempt started', z.any()) },
  });
  registry.registerPath({
    method: 'put',
    path: '/api/v1/t/{tenantSlug}/practice-attempts/{id}/answers/{questionId}',
    tags: ['Assessments'],
    summary: 'Save an answer for a practice attempt',
    security: bearer,
    request: {
      params: idParams.extend({ questionId: idSchema }),
      ...body(saveAttemptAnswerSchema),
    },
    responses: { 200: ok('Answer saved', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/practice-attempts/{id}/submit',
    tags: ['Assessments'],
    summary: 'Submit and score a practice attempt',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Attempt scored', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/readiness',
    tags: ['Assessments'],
    summary: 'LL/DL readiness board',
    security: bearer,
    request: { params: tenantParams },
    responses: { 200: ok('Readiness board', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/learners/{id}/readiness',
    tags: ['Assessments'],
    summary: 'Single learner LL/DL readiness',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Readiness', z.any()), 404: errors[404] },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/questions/{id}',
    tags: ['Assessments'],
    summary: 'One question (answers are hidden from learners)',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Question', z.any()), 404: errors[404] },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/practice-attempts',
    tags: ['Assessments'],
    summary: 'Practice and mock test attempts (a learner sees their own)',
    security: bearer,
    request: { params: tenantParams, query: listAttemptsQuerySchema },
    responses: { 200: ok('Attempts', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/practice-attempts/{id}',
    tags: ['Assessments'],
    summary: 'One attempt with its answers and score',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Attempt', z.any()), 404: errors[404] },
  });
}
