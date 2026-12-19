import { Router } from 'express';
import { z } from 'zod';
import {
  REPORT_NAMES,
  dashboardQuerySchema,
  reportQuerySchema,
  shareReportSchema,
  sharedReportQuerySchema,
} from '@dsms/shared';
import { requireFeature, requirePermission } from '@/core/middleware/auth';
import { limit } from '@/core/middleware/rate-limit';
import { validate, valid } from '@/core/middleware/validate';
import { tenantTx } from '@/core/http/tenant-tx';
import * as service from './reports.service';

/** Mounted at /api/v1/t/:tenantSlug */
export const reportsRouter: Router = Router();
/** Mounted at /api/v1/public/schools/:slug/reports: a shared report, no sign-in */
export const sharedReportsRouter: Router = Router({ mergeParams: true });

const view = requirePermission('report:view');

const pdfHeaders = (fileName: string) => ({
  'Content-Type': 'application/pdf',
  'Content-Disposition': `inline; filename="${fileName}"`,
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
});

reportsRouter.get(
  '/dashboard',
  view,
  validate({ query: dashboardQuerySchema }),
  async (req, res) => {
    const { period } = valid<typeof dashboardQuerySchema>(req, 'query');
    res.json(await tenantTx(req, (tx, actor) => service.dashboard(tx, actor, period)));
  },
);

reportsRouter.get(
  '/reports/:report',
  view,
  validate({ params: z.object({ report: z.enum(REPORT_NAMES) }), query: reportQuerySchema }),
  async (req, res) => {
    const { report } = valid<
      z.ZodObject<{ report: z.ZodEnum<{ revenue: 'revenue'; payments: 'payments'; dues: 'dues' }> }>
    >(req, 'params');
    const q = valid<typeof reportQuerySchema>(req, 'query');
    const { out, school } = await tenantTx(req, async (tx, actor) => ({
      out: await service.buildReport(tx, actor, report, q),
      school: q.format === 'pdf' ? await service.schoolFor(tx, actor.tenantId) : null,
    }));
    if (q.format === 'pdf') {
      res
        .set(pdfHeaders(`${report}-${out.from}-to-${out.to}.pdf`))
        .send(await service.reportPdf(out, school!));
      return;
    }
    if (q.format === 'csv') {
      res
        .set({
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${report}-${out.from}-to-${out.to}.csv"`,
          'Cache-Control': 'no-store',
        })
        .send(service.toCsv(out.columns, out.rows));
      return;
    }
    res.json(out);
  },
);

reportsRouter.post(
  '/reports/share',
  requirePermission('report:share'),
  requireFeature('report_sharing'),
  validate({ body: shareReportSchema }),
  async (req, res) => {
    const body = valid<typeof shareReportSchema>(req, 'body');
    res
      .status(201)
      .json(
        await tenantTx(req, (tx, actor) => service.shareReport(tx, actor, body, req.tenant!.slug)),
      );
  },
);

sharedReportsRouter.get(
  '/:token',
  limit({ windowMs: 15 * 60_000, max: 60 }),
  validate({
    params: z.object({ slug: z.string().min(2).max(60), token: z.string().min(20).max(100) }),
    query: sharedReportQuerySchema,
  }),
  async (req, res) => {
    const { slug, token } = valid<z.ZodObject<{ slug: z.ZodString; token: z.ZodString }>>(
      req,
      'params',
    );
    const { format } = valid<typeof sharedReportQuerySchema>(req, 'query');
    const { school, ...out } = await service.openSharedReport(slug, token); // the school's details stay out of the data
    res.set('Cache-Control', 'no-store');
    if (format === 'pdf') {
      res.set(pdfHeaders(`${out.report}.pdf`)).send(await service.reportPdf(out, school));
      return;
    }
    if (format === 'csv') {
      res
        .set({
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${out.report}.csv"`,
        })
        .send(service.toCsv(out.columns, out.rows));
      return;
    }
    res.json(out);
  },
);
