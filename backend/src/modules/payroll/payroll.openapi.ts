import { z } from 'zod';
import {
  createPayrollPeriodSchema,
  payPayrollEntrySchema,
  payrollAdjustmentSchema,
} from '@dsms/shared';
import { errors, ok, registry } from '@/core/openapi/registry';

export function registerPayrollOpenApi(): void {
  const base = { tags: ['Payroll'], security: [{ bearerAuth: [] }] };
  const slug = z.object({ tenantSlug: z.string() });
  const params = z.object({ tenantSlug: z.string(), id: z.uuid() });
  const json = (schema: z.ZodType) => ({ body: { content: { 'application/json': { schema } } } });
  const path = (s: string) => `/api/v1/t/{tenantSlug}/payroll${s}`;
  const period = z
    .looseObject({})
    .describe("A pay period with every instructor's pay, line by line");
  const pdf = {
    200: {
      description: 'PDF',
      content: { 'application/pdf': { schema: z.string().meta({ format: 'binary' }) } },
    },
    404: errors[404],
  };

  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/periods'),
    summary: 'Pay periods with totals (plans that include payroll; owner, manager)',
    request: { params: slug },
    responses: { 200: ok('{ data }', z.looseObject({})), 403: errors[403] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/periods'),
    summary: 'Open a pay period (it cannot overlap another)',
    request: { params: slug, ...json(createPayrollPeriodSchema) },
    responses: { 201: ok('Created', period), 409: errors[409] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/periods/{id}'),
    summary: 'One period with its entries',
    request: { params },
    responses: { 200: ok('Period', period), 404: errors[404] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/periods/{id}/compute'),
    summary:
      'Work out pay from lessons, classes and test-day duty at the rate of the day. Draft periods only. Bonuses and deductions are kept. `withoutRate` lists instructors with work but no pay rate',
    request: { params },
    responses: { 200: ok('Period', period), 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/periods/{id}/finalize'),
    summary: 'Finalise: the pay can no longer change',
    request: { params },
    responses: { 200: ok('Period', period), 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/entries/{id}/adjustments'),
    summary:
      "Add a bonus (adds) or a deduction / fine recovery (takes off) to an instructor's pay in a draft period",
    request: { params, ...json(payrollAdjustmentSchema) },
    responses: { 201: ok('Period', period), 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'post',
    path: path('/entries/{id}/pay'),
    summary:
      'Record that an instructor has been paid. When everyone is paid the period is marked paid',
    request: { params, ...json(payPayrollEntrySchema) },
    responses: { 200: ok('Period', period), 409: errors[409], 422: errors[422] },
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/entries/{id}/payslip'),
    summary:
      'A payslip as a PDF. The office can open any; an instructor only their own, once the period is finalised',
    request: { params },
    responses: pdf,
  });
  registry.registerPath({
    ...base,
    method: 'get',
    path: path('/me'),
    summary: "The signed-in instructor's own pay (finalised periods, newest first)",
    request: { params: slug },
    responses: { 200: ok('{ data }', z.looseObject({})) },
  });
}
