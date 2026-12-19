import { Router } from 'express';
import { z } from 'zod';
import {
  createPayrollPeriodSchema,
  payPayrollEntrySchema,
  payrollAdjustmentSchema,
} from '@dsms/shared';
import { requireFeature, requirePermission } from '@/core/middleware/auth';
import { validate, valid } from '@/core/middleware/validate';
import { tenantTx } from '@/core/http/tenant-tx';
import * as service from './payroll.service';

/** Mounted at /api/v1/t/:tenantSlug/payroll. Payroll is part of the plans that include it. */
export const payrollRouter: Router = Router();
payrollRouter.use(requireFeature('payroll'));

const manage = requirePermission('payroll:manage');
const id = z.object({ id: z.uuid() });

payrollRouter.get('/periods', manage, async (req, res) => {
  res.json(await tenantTx(req, (tx, actor) => service.listPeriods(tx, actor)));
});
payrollRouter.post(
  '/periods',
  manage,
  validate({ body: createPayrollPeriodSchema }),
  async (req, res) => {
    const body = valid<typeof createPayrollPeriodSchema>(req, 'body');
    res.status(201).json(await tenantTx(req, (tx, actor) => service.createPeriod(tx, actor, body)));
  },
);
payrollRouter.get('/periods/:id', manage, validate({ params: id }), async (req, res) => {
  const { id: pid } = valid<typeof id>(req, 'params');
  res.json(await tenantTx(req, (tx, actor) => service.getPeriod(tx, actor, pid)));
});
payrollRouter.post('/periods/:id/compute', manage, validate({ params: id }), async (req, res) => {
  const { id: pid } = valid<typeof id>(req, 'params');
  res.json(await tenantTx(req, (tx, actor) => service.compute(tx, actor, pid)));
});
payrollRouter.post('/periods/:id/finalize', manage, validate({ params: id }), async (req, res) => {
  const { id: pid } = valid<typeof id>(req, 'params');
  res.json(await tenantTx(req, (tx, actor) => service.finalize(tx, actor, pid)));
});
payrollRouter.post(
  '/entries/:id/adjustments',
  manage,
  validate({ params: id, body: payrollAdjustmentSchema }),
  async (req, res) => {
    const { id: eid } = valid<typeof id>(req, 'params');
    const body = valid<typeof payrollAdjustmentSchema>(req, 'body');
    res
      .status(201)
      .json(await tenantTx(req, (tx, actor) => service.addAdjustment(tx, actor, eid, body)));
  },
);
payrollRouter.post(
  '/entries/:id/pay',
  manage,
  validate({ params: id, body: payPayrollEntrySchema }),
  async (req, res) => {
    const { id: eid } = valid<typeof id>(req, 'params');
    const { reference } = valid<typeof payPayrollEntrySchema>(req, 'body');
    res.json(await tenantTx(req, (tx, actor) => service.pay(tx, actor, eid, reference)));
  },
);
/** an instructor's own pay (finalised periods only) */
payrollRouter.get('/me', requirePermission('payroll:read'), async (req, res) => {
  res.json(await tenantTx(req, (tx, actor) => service.mine(tx, actor)));
});

/** a payslip as a PDF: the office can open anyone's, an instructor only their own once the period is finalised */
payrollRouter.get(
  '/entries/:id/payslip',
  requirePermission('payroll:read'),
  validate({ params: id }),
  async (req, res) => {
    const { id: eid } = valid<typeof id>(req, 'params');
    const file = await tenantTx(req, (tx, actor) => service.payslip(tx, actor, eid));
    res
      .set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${file.fileName}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      .send(file.bytes);
  },
);
