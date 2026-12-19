import { Router } from 'express';
import { z } from 'zod';
import {
  createFineSchema,
  createFuelLogSchema,
  createUsageLogSchema,
  createVehicleDocumentSchema,
  createVehicleSchema,
  createVehicleServiceSchema,
  idSchema,
  incidentStatusSchema,
  listFinesQuerySchema,
  listVehiclesQuerySchema,
  paginationQuerySchema,
  reportBreakdownSchema,
  updateFineSchema,
  updateIncidentSchema,
  updateVehicleSchema,
  updateVehicleServiceSchema,
} from '@dsms/shared';
import { requirePermission } from '@/core/middleware/auth';
import { validate, valid } from '@/core/middleware/validate';
import * as service from './fleet.service';

export const vehiclesRouter: Router = Router();
export const incidentsRouter: Router = Router();
export const finesRouter: Router = Router();

const idParams = z.object({ id: idSchema });
const serviceParams = z.object({ id: idSchema, serviceId: idSchema });
const listIncidentsQuery = paginationQuerySchema.extend({
  vehicleId: idSchema.optional(),
  status: incidentStatusSchema.optional(),
});

vehiclesRouter.get(
  '/',
  requirePermission('fleet:read'),
  validate({ query: listVehiclesQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listVehiclesQuerySchema>(req, 'query');
    res.json(await service.listVehicles(req.tenant!.id, req.auth!.userId, q));
  },
);

vehiclesRouter.post(
  '/',
  requirePermission('fleet:write'),
  validate({ body: createVehicleSchema }),
  async (req, res) => {
    const body = valid<typeof createVehicleSchema>(req, 'body');
    res.status(201).json(await service.createVehicle(req.tenant!.id, req.auth!.userId, body));
  },
);

vehiclesRouter.get(
  '/:id',
  requirePermission('fleet:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.getVehicle(req.tenant!.id, req.auth!.userId, id));
  },
);

vehiclesRouter.patch(
  '/:id',
  requirePermission('fleet:write'),
  validate({ params: idParams, body: updateVehicleSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof updateVehicleSchema>(req, 'body');
    res.json(await service.updateVehicle(req.tenant!.id, req.auth!.userId, id, body));
  },
);

vehiclesRouter.delete(
  '/:id',
  requirePermission('fleet:write'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    await service.deleteVehicle(req.tenant!.id, req.auth!.userId, id);
    res.status(204).end();
  },
);

vehiclesRouter.get(
  '/:id/documents',
  requirePermission('fleet:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.listDocuments(req.tenant!.id, req.auth!.userId, id));
  },
);

vehiclesRouter.post(
  '/:id/documents',
  requirePermission('fleet:write'),
  validate({ params: idParams, body: createVehicleDocumentSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof createVehicleDocumentSchema>(req, 'body');
    res.status(201).json(await service.addDocument(req.tenant!.id, req.auth!.userId, id, body));
  },
);

vehiclesRouter.get(
  '/:id/services',
  requirePermission('fleet:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.listServices(req.tenant!.id, req.auth!.userId, id));
  },
);

vehiclesRouter.post(
  '/:id/services',
  requirePermission('fleet:write'),
  validate({ params: idParams, body: createVehicleServiceSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof createVehicleServiceSchema>(req, 'body');
    res.status(201).json(await service.addService(req.tenant!.id, req.auth!.userId, id, body));
  },
);

vehiclesRouter.patch(
  '/:id/services/:serviceId',
  requirePermission('fleet:write'),
  validate({ params: serviceParams, body: updateVehicleServiceSchema }),
  async (req, res) => {
    const { id, serviceId } = valid<typeof serviceParams>(req, 'params');
    const body = valid<typeof updateVehicleServiceSchema>(req, 'body');
    res.json(await service.updateService(req.tenant!.id, req.auth!.userId, id, serviceId, body));
  },
);

vehiclesRouter.get(
  '/:id/fuel-logs',
  requirePermission('fleet:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.listFuelLogs(req.tenant!.id, req.auth!.userId, id));
  },
);

vehiclesRouter.post(
  '/:id/fuel-logs',
  requirePermission('fleet:log_fuel'),
  validate({ params: idParams, body: createFuelLogSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof createFuelLogSchema>(req, 'body');
    res.status(201).json(await service.addFuelLog(req.tenant!.id, req.auth!.userId, id, body));
  },
);

vehiclesRouter.get(
  '/:id/usage-logs',
  requirePermission('fleet:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.listUsageLogs(req.tenant!.id, req.auth!.userId, id));
  },
);

vehiclesRouter.post(
  '/:id/usage-logs',
  requirePermission('fleet:write'),
  validate({ params: idParams, body: createUsageLogSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof createUsageLogSchema>(req, 'body');
    res.status(201).json(await service.addUsageLog(req.tenant!.id, req.auth!.userId, id, body));
  },
);

vehiclesRouter.post(
  '/:id/breakdown',
  requirePermission('fleet:report_breakdown'),
  validate({ params: idParams, body: reportBreakdownSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof reportBreakdownSchema>(req, 'body');
    res.status(201).json(await service.reportBreakdown(req.tenant!.id, req.auth!.userId, id, body));
  },
);

incidentsRouter.get(
  '/',
  requirePermission('fleet:read'),
  validate({ query: listIncidentsQuery }),
  async (req, res) => {
    const q = valid<typeof listIncidentsQuery>(req, 'query');
    res.json(await service.listIncidents(req.tenant!.id, req.auth!.userId, q));
  },
);

incidentsRouter.get(
  '/:id',
  requirePermission('fleet:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.getIncident(req.tenant!.id, req.auth!.userId, id));
  },
);

incidentsRouter.patch(
  '/:id',
  requirePermission('fleet:write'),
  validate({ params: idParams, body: updateIncidentSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof updateIncidentSchema>(req, 'body');
    res.json(await service.updateIncident(req.tenant!.id, req.auth!.userId, id, body));
  },
);

finesRouter.get(
  '/',
  requirePermission('fine:read'),
  validate({ query: listFinesQuerySchema }),
  async (req, res) => {
    const q = valid<typeof listFinesQuerySchema>(req, 'query');
    res.json(await service.listFines(req.tenant!.id, req.auth!.userId, req.scope!, q));
  },
);

finesRouter.post(
  '/',
  requirePermission('fine:write'),
  validate({ body: createFineSchema }),
  async (req, res) => {
    const body = valid<typeof createFineSchema>(req, 'body');
    res.status(201).json(await service.createFine(req.tenant!.id, req.auth!.userId, body));
  },
);

finesRouter.get(
  '/:id',
  requirePermission('fine:read'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.getFine(req.tenant!.id, req.auth!.userId, req.scope!, id));
  },
);

finesRouter.patch(
  '/:id',
  requirePermission('fine:write'),
  validate({ params: idParams, body: updateFineSchema }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    const body = valid<typeof updateFineSchema>(req, 'body');
    res.json(await service.updateFine(req.tenant!.id, req.auth!.userId, id, body));
  },
);

finesRouter.post(
  '/:id/trace',
  requirePermission('fine:write'),
  validate({ params: idParams }),
  async (req, res) => {
    const { id } = valid<typeof idParams>(req, 'params');
    res.json(await service.traceFine(req.tenant!.id, req.auth!.userId, id));
  },
);
