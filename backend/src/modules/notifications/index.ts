export {
  notificationsRouter,
  pushSubscriptionsRouter,
  notificationPreferencesRouter,
} from './notifications.routes';
export { registerNotificationsOpenApi } from './notifications.openapi';
export {
  createNotification,
  notifyUsers,
  dispatchQueuedNotifications,
  type CreateNotificationInput,
} from './notifications.service';
