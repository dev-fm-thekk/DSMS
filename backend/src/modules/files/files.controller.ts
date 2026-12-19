import type { Request, Response } from 'express';
import type { UploadMimeType } from '@dsms/shared';
import { AppError } from '@/core/errors/app-error';
import { contentDisposition } from '@/core/security/file-sniff';
import { verifyLink } from '@/core/security/signed-links';
import { getStorage, type LocalStorageDriver } from '@/integrations/storage';

/**
 * GET /api/v1/files/dl/:token: the link handed out by the LOCAL storage driver (development).
 * The token is the authorisation: it is signed, expires in minutes and names exactly one object.
 * S3 deployments never use this route: their links point straight at the object store.
 */
export async function downloadLocal(req: Request, res: Response): Promise<void> {
  const storage = getStorage();
  const link = storage.provider === 'local' ? verifyLink(String(req.params.token ?? '')) : null;
  if (!link) throw new AppError('NOT_FOUND', { message: 'This link is invalid or has expired.' });
  let bytes: Buffer;
  try {
    bytes = await (storage as LocalStorageDriver).read(link.key);
  } catch {
    throw new AppError('NOT_FOUND', { message: 'This link is invalid or has expired.' });
  }
  res.setHeader('Content-Type', link.type);
  res.setHeader('Content-Disposition', contentDisposition(link.type as UploadMimeType, link.name));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox"); // an uploaded file can never run script in our origin
  res.setHeader('Content-Length', String(bytes.length));
  res.end(bytes);
}
