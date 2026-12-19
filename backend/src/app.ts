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
import { publicRouter, registerTenantsOpenApi, tenantsRouter } from '@/modules/tenants';
import { registerSettingsOpenApi, settingsRouter } from '@/modules/settings';
import { coursesRouter, registerCoursesOpenApi } from '@/modules/courses';
import {
  enquiriesRouter,
  publicEnquiriesRouter,
  registerEnquiriesOpenApi,
  registerEnquiryTimeline,
} from '@/modules/enquiries';
import {
  documentsRouter,
  learnerDocumentsRouter,
  registerDocumentsOpenApi,
  registerDocumentsTimeline,
} from '@/modules/documents';
import {
  enrollmentsRouter,
  registerEnrollmentsOpenApi,
  registerEnrollmentsTimeline,
  signingLinkRouter,
} from '@/modules/enrollments';
import {
  billingRouter,
  registerBillingHooks,
  registerBillingOpenApi,
  registerBillingTimeline,
} from '@/modules/billing';
import { filesRouter } from '@/modules/files';
import { licensingRouter, registerLicensingOpenApi } from '@/modules/licensing';
import { payrollRouter, registerPayrollOpenApi } from '@/modules/payroll';
import { registerReportsOpenApi, reportsRouter, sharedReportsRouter } from '@/modules/reports';
import { learnersRouter, myLearnersRouter, registerLearnersOpenApi } from '@/modules/learners';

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
  r.use(tenantsRouter); // /tenant-profile, /usage, /setup-checklist
  r.use('/settings', settingsRouter);
  r.use('/courses', coursesRouter);
  r.use('/enquiries', enquiriesRouter);
  r.use('/learners/:id/documents', learnerDocumentsRouter);
  r.use('/learners', learnersRouter);
  r.use('/documents', documentsRouter);
  r.use('/enrollments', enrollmentsRouter);
  r.use('/licensing', licensingRouter);
  r.use('/payroll', payrollRouter);
  r.use(reportsRouter); // /dashboard, /reports/*
  r.use(billingRouter); // /invoices, /payments, /credit-notes, /billing
  r.use('/me/learners', myLearnersRouter);
  return r;
}

export function createApp(): Express {
  registerEnquiryTimeline(); // the enquiry's history shows up on the learner's timeline
  registerDocumentsTimeline(); // so do document uploads and reviews
  registerEnrollmentsTimeline(); // and enrollments and signed forms
  registerBillingTimeline(); // and invoices, payments, credit notes
  registerBillingHooks(); // an enrollment that starts gets its course invoice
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
      registerTenantsOpenApi();
      registerSettingsOpenApi();
      registerCoursesOpenApi();
      registerEnquiriesOpenApi();
      registerLearnersOpenApi();
      registerDocumentsOpenApi();
      registerEnrollmentsOpenApi();
      registerBillingOpenApi();
      registerLicensingOpenApi();
      registerPayrollOpenApi();
      registerReportsOpenApi();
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
  v1.use('/public/schools/:slug/reports', sharedReportsRouter); // an accountant's shared report: no sign-in
  v1.use('/public/schools/:slug/agreements', signingLinkRouter); // a learner's signing link: no sign-in
  v1.use('/public', publicRouter);
  v1.use('/public', publicEnquiriesRouter);
  v1.use('/files', filesRouter); // short-lived download links (local storage driver)
  v1.use(
    '/t/:tenantSlug',
    authenticate,
    resolveTenant({ allowSuspendedPaths: ['/me', '/usage'] }),
    tenantRouter(),
  );
  app.use('/api/v1', v1);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
