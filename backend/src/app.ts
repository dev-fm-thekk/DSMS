import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { pinoHttp } from 'pino-http';
import { env } from '@/config/env';
import { logger } from '@/core/logger';
import { runtimePool } from '@/db/client';
import { assignRequestId, bindContext } from '@/core/middleware/request-id';
import { authenticate, resolveTenant } from '@/core/middleware/auth';
import { errorHandler, notFoundHandler } from '@/core/middleware/error-handler';
import swaggerUi from 'swagger-ui-express';
import { buildOpenApiDocument } from '@/core/openapi/registry';
import { authRouter, registerAuthOpenApi } from '@/modules/auth';
import { meRouter, registerMeOpenApi } from '@/modules/me';
import {
  instructorsRouter,
  leavesRouter,
  registerInstructorsOpenApi,
  shiftTemplatesRouter,
} from '@/modules/instructors';
import {
  finesRouter,
  incidentsRouter,
  registerFleetOpenApi,
  vehiclesRouter,
} from '@/modules/fleet';
import {
  classSessionsRouter,
  disruptionsRouter,
  lessonsRouter,
  registerSchedulingOpenApi,
  schedulingRouter,
} from '@/modules/scheduling';
import { progressRouter, registerProgressOpenApi, skillsRouter } from '@/modules/progress';
import {
  practiceAttemptsRouter,
  questionsRouter,
  readinessRouter,
  registerAssessmentsOpenApi,
} from '@/modules/assessments';
import {
  notificationPreferencesRouter,
  notificationsRouter,
  pushSubscriptionsRouter,
  registerNotificationsOpenApi,
} from '@/modules/notifications';
import { jobsRouter, registerJobsOpenApi } from '@/modules/jobs';
import { platformRouter, registerPlatformOpenApi } from '@/modules/platform';

let docsRegistered = false;

/** Routes that live inside a school: /api/v1/t/:tenantSlug/... Feature routers are mounted here. */
function tenantRouter(): Router {
  const r = Router({ mergeParams: true });
  r.use('/me', meRouter);
  r.use('/instructors', instructorsRouter);
  r.use('/shift-templates', shiftTemplatesRouter);
  r.use('/leaves', leavesRouter);
  r.use('/vehicles', vehiclesRouter);
  r.use('/incidents', incidentsRouter);
  r.use('/fines', finesRouter);
  r.use('/scheduling', schedulingRouter);
  r.use('/lessons', lessonsRouter);
  r.use('/class-sessions', classSessionsRouter);
  r.use('/disruptions', disruptionsRouter);
  r.use('/skills', skillsRouter);
  r.use('/questions', questionsRouter);
  r.use('/practice-attempts', practiceAttemptsRouter);
  r.use('/notifications', notificationsRouter);
  r.use('/push-subscriptions', pushSubscriptionsRouter);
  r.use('/notification-preferences', notificationPreferencesRouter);
  r.use('/jobs', jobsRouter);
  r.use('/', progressRouter);
  r.use('/', readinessRouter);
  return r;
}

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  if (env().TRUST_PROXY) app.set('trust proxy', 1);

  app.use(assignRequestId);
  app.use(
    pinoHttp({
      logger: logger(),
      genReqId: (req) => (req as express.Request).requestId,
      autoLogging: { ignore: (req) => req.url === '/healthz' || req.url === '/readyz' },
      customLogLevel: (_req, res, err) =>
        err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
    }),
  );
  // API docs (own CSP: Swagger UI needs inline scripts, so they are mounted before helmet)
  if (env().ENABLE_API_DOCS) {
    if (!docsRegistered) {
      registerAuthOpenApi();
      registerMeOpenApi();
      registerInstructorsOpenApi();
      registerFleetOpenApi();
      registerSchedulingOpenApi();
      registerProgressOpenApi();
      registerAssessmentsOpenApi();
      registerNotificationsOpenApi();
      registerJobsOpenApi();
      registerPlatformOpenApi();
      docsRegistered = true; // createApp() may run more than once (tests); register routes once
    }
    const spec = buildOpenApiDocument();
    app.get('/api/openapi.json', (_req, res) => void res.json(spec));
    app.use(
      '/api/docs',
      swaggerUi.serve,
      swaggerUi.setup(spec, { customSiteTitle: 'Driving School SaaS API' }),
    );
  }

  app.use(helmet());
  app.use(cors({ origin: env().CORS_ORIGINS, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(bindContext);

  // Liveness: the process is up. Readiness: it can reach the database.
  app.get('/healthz', (_req, res) => void res.json({ status: 'ok' }));
  app.get('/readyz', async (_req, res) => {
    try {
      await runtimePool().query('select 1');
      res.json({ status: 'ready' });
    } catch {
      res.status(503).json({ status: 'database unavailable' });
    }
  });

  const v1 = Router();
  v1.use('/auth', authRouter);
  v1.use('/platform', platformRouter);
  v1.use(
    '/t/:tenantSlug',
    authenticate,
    resolveTenant({ allowSuspendedPaths: ['/me'] }),
    tenantRouter(),
  );
  app.use('/api/v1', v1);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
