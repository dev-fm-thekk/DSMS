import { createHash, randomUUID } from 'node:crypto';
import { MAX_UPLOAD_BYTES, type DownloadLink, type UploadMimeType } from '@dsms/shared';
import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import { env } from '@/config/env';
import { AppError, notFound } from '@/core/errors/app-error';
import { logger } from '@/core/logger';
import {
  extensionFor,
  isAllowedMime,
  safeFileName,
  sniffMimeType,
} from '@/core/security/file-sniff';
import { getStorage } from '@/integrations/storage';
import * as repo from './files.repository';

export interface StoredFile {
  id: string;
  mimeType: UploadMimeType;
  fileName: string;
  sizeBytes: number;
}

/**
 * Validate, store and register an uploaded file for the current school.
 *  - the real type comes from the bytes; a declared Content-Type that disagrees is refused
 *  - size is 1 byte .. 10 MB
 *  - the object key always starts with tenants/<school id>/ and is generated here, never taken from the client
 *  - if registering the file fails after the bytes were stored, the stored bytes are removed again
 */
export async function storeUpload(
  tx: Tx,
  /** the school and (when there is one) the person; public flows such as signing a form have no signed-in user */
  who: { tenantId: string; userId?: string | null },
  input: { bytes: Buffer; declaredType?: string; fileName?: string; folder: string },
): Promise<StoredFile> {
  const { bytes } = input;
  if (bytes.length === 0) throw new AppError('VALIDATION_ERROR', { message: 'The file is empty.' });
  if (bytes.length > MAX_UPLOAD_BYTES)
    throw new AppError('PAYLOAD_TOO_LARGE', { message: 'Files can be up to 10 MB.' });

  const real = sniffMimeType(bytes);
  if (!real) throw new AppError('UNSUPPORTED_FILE_TYPE');
  if (input.declaredType && isAllowedMime(input.declaredType) && input.declaredType !== real) {
    throw new AppError('UNSUPPORTED_FILE_TYPE', {
      message: 'The file content does not match its declared type.',
    });
  }

  const id = randomUUID();
  const key = `tenants/${who.tenantId}/${input.folder}/${id}.${extensionFor(real)}`;
  const fileName = safeFileName(input.fileName, real);
  const storage = getStorage();

  await storage.put(key, bytes, real);
  try {
    await repo.insert(tx, {
      id,
      tenantId: who.tenantId,
      provider: storage.provider,
      bucket: storage.bucket,
      objectKey: key,
      originalName: fileName,
      mimeType: real,
      sizeBytes: bytes.length,
      checksumSha256: createHash('sha256').update(bytes).digest('hex'),
      uploadedBy: who.userId ?? null,
    });
  } catch (err) {
    await storage
      .delete(key)
      .catch((e) => logger().error({ err: e, key }, 'could not clean up stored file'));
    throw err;
  }
  return { id, mimeType: real, fileName, sizeBytes: bytes.length };
}

/** A short-lived link to open one file. Only files of the current school can be found (RLS + explicit filter). */
export async function createDownloadLink(
  tx: Tx,
  actor: Actor,
  fileId: string,
): Promise<DownloadLink> {
  const file = await repo.find(tx, actor.tenantId, fileId);
  if (!file) throw notFound('File not found.');
  const ttl = env().FILE_URL_TTL_SECONDS;
  const contentType = file.mimeType as UploadMimeType;
  const url = await getStorage().signedUrl(file.objectKey, {
    fileName: file.originalName,
    contentType,
    ttlSeconds: ttl,
  });
  return {
    url,
    expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
    fileName: file.originalName,
    contentType,
  };
}

/** Mark the file deleted and remove its bytes (best effort: a leftover object is harmless, it is unreachable). */
export async function removeFile(tx: Tx, actor: Actor, fileId: string): Promise<void> {
  const file = await repo.find(tx, actor.tenantId, fileId);
  if (!file) return;
  await repo.markDeleted(tx, actor.tenantId, fileId);
  await getStorage()
    .delete(file.objectKey)
    .catch((err) => logger().warn({ err, key: file.objectKey }, 'could not delete stored object'));
}
