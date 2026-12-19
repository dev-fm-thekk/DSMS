import type { Request, Response } from 'express';
import type { UpdateSettingsInput } from '@dsms/shared';
import { tenantTx } from '@/core/http/tenant-tx';
import * as service from './settings.service';

export async function list(req: Request, res: Response): Promise<void> {
  res.json({ settings: await tenantTx(req, (tx, actor) => service.list(tx, actor)) });
}

export async function update(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as UpdateSettingsInput;
  res.json({ settings: await tenantTx(req, (tx, actor) => service.update(tx, actor, input)) });
}
