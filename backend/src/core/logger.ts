import pino from 'pino';
import { env } from '@/config/env';
import { getContext } from '@/core/context/request-context';

let instance: pino.Logger | undefined;

export function logger(): pino.Logger {
  instance ??= pino({
    level: env().LOG_LEVEL,
    base: { service: 'dsms-api' },
    // every log line carries who/where, so a problem can be traced to one school
    mixin() {
      const c = getContext();
      return c ? { requestId: c.requestId, tenantId: c.tenant?.id, userId: c.userId } : {};
    },
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
        '*.password',
        '*.otp',
        '*.accessToken',
        '*.refreshToken',
      ],
      censor: '[redacted]',
    },
    ...(env().NODE_ENV === 'development'
      ? {
          transport: {
            target: 'pino-pretty',
            options: { colorize: true, translateTime: 'HH:MM:ss' },
          },
        }
      : {}),
  });
  return instance;
}
