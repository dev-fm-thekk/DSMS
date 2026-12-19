import type { Request, Response } from 'express';
import type { DocumentStatus, UploadDocumentQuery } from '@dsms/shared';
import { AppError } from '@/core/errors/app-error';
import { tenantTx } from '@/core/http/tenant-tx';
import * as service from './documents.service';

const params = (req: Request) => req.valid.params as { id: string; docId: string };

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.list(tx, actor, params(req).id)));
}

/** POST /learners/:id/documents?type=...: the file itself is the request body (raw bytes). */
export async function upload(req: Request, res: Response): Promise<void> {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw new AppError('UNSUPPORTED_FILE_TYPE', {
      message:
        'Send the file as the request body with Content-Type image/jpeg, image/png, image/webp or application/pdf.',
    });
  }
  const bytes = req.body;
  const declaredType = req.header('content-type')?.split(';')[0]?.trim().toLowerCase();
  const query = req.valid.query as UploadDocumentQuery;
  const doc = await tenantTx(req, (tx, actor) =>
    service.upload(tx, actor, params(req).id, query, bytes, declaredType),
  );
  res.status(201).json(doc);
}

export async function remove(req: Request, res: Response): Promise<void> {
  await tenantTx(req, (tx, actor) => service.remove(tx, actor, params(req).docId));
  res.status(204).end();
}

export async function download(req: Request, res: Response): Promise<void> {
  res.setHeader('Cache-Control', 'private, no-store');
  res.json(await tenantTx(req, (tx, actor) => service.downloadLink(tx, actor, params(req).docId)));
}

export async function verify(req: Request, res: Response): Promise<void> {
  res.json(await tenantTx(req, (tx, actor) => service.verify(tx, actor, params(req).docId)));
}

export async function reject(req: Request, res: Response): Promise<void> {
  const { reason } = req.valid.body as { reason: string };
  res.json(
    await tenantTx(req, (tx, actor) => service.reject(tx, actor, params(req).docId, reason)),
  );
}

export async function reviewQueue(req: Request, res: Response): Promise<void> {
  const q = req.valid.query as { status: DocumentStatus; cursor?: string; limit: number };
  res.json(await tenantTx(req, (tx, actor) => service.reviewQueue(tx, actor, q)));
}
