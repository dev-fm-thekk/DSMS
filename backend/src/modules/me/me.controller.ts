import type { Request, Response } from 'express';
import { tenantTx } from '@/core/http/tenant-tx';
import * as service from './me.service';

export async function getMe(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.getMe(tx, actor, req.tenant!)));
}
