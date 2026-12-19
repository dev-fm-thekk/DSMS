import { Router } from 'express';
import { z } from 'zod';
import {
  idSchema,
  listNotificationsQuerySchema,
  putNotificationPreferencesSchema,
  registerPushSubscriptionSchema,
} from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { validate, valid } from '@/core/middleware/validate';
import * as service from './notifications.service';

export const notificationsRouter: Router = Router();
export const pushSubscriptionsRouter: Router = Router();
export const notificationPreferencesRouter: Router = Router();

const idParams = z.object({ id: idSchema });

notificationsRouter.get(
  '/',
  requirePermission('notification:read'),
  validate({ query: listNotificationsQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listNotificationsQuerySchema>(req, 'query');
    res.json(await service.listMyNotifications(req.tenant!.id, req.auth!.userId, q));
  },
);

notificationsRouter.post(
  '/:id/read',
  requirePermission('notification:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.markRead(req.tenant!.id, req.auth!.userId, id));
  },
);

pushSubscriptionsRouter.post(
  '/',
  requirePermission('notification:read'),
  validate({ body: registerPushSubscriptionSchema }),
  async (req, res) => {
    const body = valid<typeof registerPushSubscriptionSchema>(req, 'body');
    const created = await service.savePushSubscription(req.tenant!.id, req.auth!.userId, {
      ...body,
      userAgent: body.userAgent ?? req.header('user-agent'),
    });
    res.status(201).json(created);
  },
);

pushSubscriptionsRouter.delete(
  '/:id',
  requirePermission('notification:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    await service.removePushSubscription(req.tenant!.id, req.auth!.userId, id);
    res.status(204).end();
  },
);

notificationPreferencesRouter.get('/', requirePermission('notification:read'), async (req, res) => {
  res.json(await service.getPreferences(req.tenant!.id, req.auth!.userId));
});

notificationPreferencesRouter.put(
  '/',
  requirePermission('notification:read'),
  validate({ body: putNotificationPreferencesSchema }),
  async (req, res) => {
    const body = valid<typeof putNotificationPreferencesSchema>(req, 'body');
    res.json(await service.putPreferences(req.tenant!.id, req.auth!.userId, body.preferences));
  },
);
