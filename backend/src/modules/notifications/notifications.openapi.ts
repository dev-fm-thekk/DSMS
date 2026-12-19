import { z } from 'zod';
import {
  idSchema,
  listNotificationsQuerySchema,
  putNotificationPreferencesSchema,
  registerPushSubscriptionSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

const bearer = [{ bearerAuth: [] }];
const tenantParams = z.object({ tenantSlug: z.string() });
const body = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });

export function registerNotificationsOpenApi(): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/notifications',
    tags: ['Notifications'],
    summary: 'List current user notifications',
    security: bearer,
    request: { params: tenantParams, query: listNotificationsQuerySchema },
    responses: {
      200: ok(
        'Notifications page',
        z.object({ data: z.array(z.any()), nextCursor: z.string().nullable() }),
      ),
      401: errors[401],
      404: errors[404],
    },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/notifications/{id}/read',
    tags: ['Notifications'],
    summary: 'Mark notification as read',
    security: bearer,
    request: { params: tenantParams.extend({ id: idSchema }) },
    responses: { 200: ok('Updated notification', z.any()), 404: errors[404] },
  });
  registry.registerPath({
    method: 'post',
    path: '/api/v1/t/{tenantSlug}/push-subscriptions',
    tags: ['Notifications'],
    summary: 'Register a Web Push subscription',
    security: bearer,
    request: { params: tenantParams, ...body(registerPushSubscriptionSchema) },
    responses: { 201: ok('Subscription saved', z.any()), 400: errors[400] },
  });
  registry.registerPath({
    method: 'delete',
    path: '/api/v1/t/{tenantSlug}/push-subscriptions/{id}',
    tags: ['Notifications'],
    summary: 'Remove a Web Push subscription',
    security: bearer,
    request: { params: tenantParams.extend({ id: idSchema }) },
    responses: { 204: { description: 'Deleted' }, 404: errors[404] },
  });
  registry.registerPath({
    method: 'get',
    path: '/api/v1/t/{tenantSlug}/notification-preferences',
    tags: ['Notifications'],
    summary: 'Get notification channel preferences',
    security: bearer,
    request: { params: tenantParams },
    responses: { 200: ok('Preferences', z.any()) },
  });
  registry.registerPath({
    method: 'put',
    path: '/api/v1/t/{tenantSlug}/notification-preferences',
    tags: ['Notifications'],
    summary: 'Update notification channel preferences',
    security: bearer,
    request: { params: tenantParams, ...body(putNotificationPreferencesSchema) },
    responses: { 200: ok('Updated preferences', z.any()) },
  });
}
