import type { Request, Response } from 'express';
import type { UpdateTenantProfileInput } from '@dsms/shared';
import { tenantTx } from '@/core/http/tenant-tx';
import * as service from './tenants.service';

export async function getProfile(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.getProfile(tx, actor)));
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as UpdateTenantProfileInput;
  res.json(await tenantTx(req, (tx, actor) => service.updateProfile(tx, actor, input)));
}

export async function getUsage(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.getUsage(tx, actor, req.tenant!)));
}

export async function getSetupChecklist(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.getSetupChecklist(tx, actor)));
}
