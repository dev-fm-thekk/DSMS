import type { Request, Response } from 'express';
import type { UpdateTenantProfileInput } from '@dsms/shared';
import { AppError } from '@/core/errors/app-error';
import { tenantTx } from '@/core/http/tenant-tx';
import * as service from './tenants.service';

export async function getProfile(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.getProfile(tx, actor)));
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  const input = req.valid.body as UpdateTenantProfileInput;
  res.json(await tenantTx(req, (tx, actor) => service.updateProfile(tx, actor, input)));
}

export async function uploadLogo(req: Request, res: Response): Promise<void> {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw new AppError('UNSUPPORTED_FILE_TYPE', {
      message:
        'Send the picture as the request body with Content-Type image/jpeg, image/png or image/webp.',
    });
  }
  const bytes = req.body;
  const type = req.header('content-type')?.split(';')[0]?.trim().toLowerCase();
  res.json(await tenantTx(req, (tx, actor) => service.setLogo(tx, actor, bytes, type)));
}

export async function deleteLogo(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.removeLogo(tx, actor)));
}

export async function getUsage(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.getUsage(tx, actor, req.tenant!)));
}

export async function getSetupChecklist(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.getSetupChecklist(tx, actor)));
}
