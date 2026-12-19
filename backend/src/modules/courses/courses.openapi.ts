import { z } from 'zod';
import {
  courseListQuerySchema,
  coursePriceHistoryEntrySchema,
  courseSchema,
  createCourseSchema,
  updateCourseSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

export function registerCoursesOpenApi(): void {
  const tenantSlug = z.string();
  const base = { tags: ['Courses'], security: [{ bearerAuth: [] }] };
  const params = z.object({ tenantSlug, id: z.uuid() });
  const json = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });

  registry.registerPath({
    ...base,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/courses',
    summary:
      'Courses. Learners and staff see active ones; owner/manager can include inactive and archived',
    request: { params: z.object({ tenantSlug }), query: courseListQuerySchema },
    responses: {
      200: ok('Courses', z.object({ courses: z.array(courseSchema) })),
      403: errors[403],
      404: errors[404],
    },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/courses',
    summary: 'Create a course (owner, manager)',
    request: { params: z.object({ tenantSlug }), ...json(createCourseSchema) },
    responses: {
      201: ok('Created', courseSchema),
      400: errors[400],
      403: errors[403],
      409: errors[409],
    },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/courses/{id}',
    summary: 'One course with its components and GST price breakdown',
    request: { params },
    responses: { 200: ok('Course', courseSchema), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'patch',
    path: '/api/v1/t/{tenantSlug}/courses/{id}',
    summary:
      'Edit a course. A price change is recorded in the history and applies to NEW enrollments only',
    request: { params, ...json(updateCourseSchema) },
    responses: {
      200: ok('Updated', courseSchema),
      400: errors[400],
      403: errors[403],
      404: errors[404],
    },
  });
  registry.registerPath({
    ...base,
    method: 'delete',
    path: '/api/v1/t/{tenantSlug}/courses/{id}',
    summary: 'Archive a course (never a hard delete)',
    request: { params },
    responses: { 204: { description: 'Archived' }, 403: errors[403], 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/courses/{id}/restore',
    summary: 'Bring an archived course back (it stays inactive until switched on)',
    request: { params },
    responses: { 200: ok('Restored', courseSchema), 403: errors[403], 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/courses/{id}/price-history',
    summary: 'Every price this course has had, newest first',
    request: { params },
    responses: {
      200: ok('History', z.object({ history: z.array(coursePriceHistoryEntrySchema) })),
      403: errors[403],
      404: errors[404],
    },
  });
}
