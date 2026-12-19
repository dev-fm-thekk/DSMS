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
  listLessonsQuerySchema,
  moveLessonSchema,
  putClassAttendanceSchema,
  startLessonSchema,
  waiveLessonSchema,
  updateLessonSchema,
  updateClassSessionSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

const bearer = [{ bearerAuth: [] }];
const tenantParams = z.object({ tenantSlug: z.string() });
const idParams = tenantParams.extend({ id: idSchema });
const body = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });

export function registerSchedulingOpenApi(): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/scheduling/availability',
    tags: ['Scheduling'],
    summary: 'Compute free slots (ranked by continuity and instructor load)',
    security: bearer,
    request: { params: tenantParams, query: availabilityQuerySchema },
    responses: { 200: ok('Available slots', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/scheduling/day',
    tags: ['Scheduling'],
    summary: 'Day grid (lessons, leaves, classes)',
    security: bearer,
    request: { params: tenantParams, query: dayScheduleQuerySchema },
    responses: { 200: ok('Day grid', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/lessons',
    tags: ['Scheduling'],
    summary: 'List lessons',
    security: bearer,
    request: { params: tenantParams, query: listLessonsQuerySchema },
    responses: { 200: ok('Lessons', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/lessons',
    tags: ['Scheduling'],
    summary: 'Book lesson (idempotent, DB exclusion constraints)',
    security: bearer,
    request: { params: tenantParams, ...body(bookLessonSchema) },
    responses: {
      201: ok('Lesson booked', z.any()),
      402: { description: 'Extra charge confirmation required' },
      409: { description: 'SLOT_CONFLICT with alternatives' },
    },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/lessons/{id}',
    tags: ['Scheduling'],
    summary: 'Get lesson details and event history',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Lesson', z.any()), 404: errors[404] },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/lessons/{id}/move',
    tags: ['Scheduling'],
    summary: 'Move/reschedule a lesson',
    security: bearer,
    request: { params: idParams, ...body(moveLessonSchema) },
    responses: { 200: ok('Moved', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/lessons/{id}/cancel',
    tags: ['Scheduling'],
    summary: 'Cancel a lesson (applies late cancellation rule)',
    security: bearer,
    request: { params: idParams, ...body(cancelLessonSchema) },
    responses: { 200: ok('Cancelled', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/lessons/{id}/start',
    tags: ['Scheduling'],
    summary: 'Start a lesson',
    security: bearer,
    request: { params: idParams, ...body(startLessonSchema) },
    responses: { 200: ok('Started', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/lessons/{id}/complete',
    tags: ['Scheduling'],
    summary: 'Complete a lesson',
    security: bearer,
    request: { params: idParams, ...body(completeLessonSchema) },
    responses: { 200: ok('Completed', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/lessons/{id}/no-show',
    tags: ['Scheduling'],
    summary: 'Mark learner as no-show',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('No-show recorded', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/lessons/{id}/waive',
    tags: ['Scheduling'],
    summary: 'Waive credit consumption on a late cancel/no-show',
    security: bearer,
    request: { params: idParams, ...body(waiveLessonSchema) },
    responses: { 200: ok('Waived', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/class-sessions',
    tags: ['Scheduling'],
    summary: 'List group class sessions',
    security: bearer,
    request: { params: tenantParams },
    responses: { 200: ok('Class sessions', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/class-sessions',
    tags: ['Scheduling'],
    summary: 'Create group class session',
    security: bearer,
    request: { params: tenantParams, ...body(createClassSessionSchema) },
    responses: { 201: ok('Created', z.any()) },
  });
  registry.registerPath({
    method: 'put',
    path: '/api/v1/t/{tenantSlug}/class-sessions/{id}/attendance',
    tags: ['Scheduling'],
    summary: 'Record group class attendance',
    security: bearer,
    request: { params: idParams, ...body(putClassAttendanceSchema) },
    responses: { 200: ok('Attendance saved', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/disruptions',
    tags: ['Scheduling'],
    summary: 'List disruptions',
    security: bearer,
    request: { params: tenantParams },
    responses: { 200: ok('Disruptions', z.any()) },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/disruptions/{id}',
    tags: ['Scheduling'],
    summary: 'Get disruption with impacts and suggestions',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Disruption detail', z.any()) },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/disruptions/{id}/apply',
    tags: ['Scheduling'],
    summary: 'Apply disruption resolutions (bulk or per lesson)',
    security: bearer,
    request: { params: idParams, ...body(applyDisruptionSchema) },
    responses: { 200: ok('Resolutions applied', z.any()) },
  });

  registry.registerPath({
    method: 'patch',
    path: '/api/v1/t/{tenantSlug}/lessons/{id}',
    tags: ['Scheduling'],
    summary: "Change a lesson's pick-up, instructor or vehicle (to move its time use /move)",
    security: bearer,
    request: { params: idParams, ...body(updateLessonSchema) },
    responses: { 200: ok('Updated lesson', z.any()), 404: errors[404], 409: errors[409] },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/class-sessions/{id}',
    tags: ['Scheduling'],
    summary: 'One group class with its attendance',
    security: bearer,
    request: { params: idParams },
    responses: { 200: ok('Class session', z.any()), 404: errors[404] },
  });
  registry.registerPath({
    method: 'patch',
    path: '/api/v1/t/{tenantSlug}/class-sessions/{id}',
    tags: ['Scheduling'],
    summary: 'Change a group class: title, time, capacity, location, cancel',
    security: bearer,
    request: { params: idParams, ...body(updateClassSessionSchema) },
    responses: { 200: ok('Updated class session', z.any()), 404: errors[404] },
  });
}
