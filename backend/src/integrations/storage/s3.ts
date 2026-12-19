import { contentDisposition } from '@/core/security/file-sniff';
import { presignUrl } from './sigv4';
import type { StorageDriver } from './types';

export interface S3Options {
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle: boolean;
}

/** S3-compatible object storage. Uploads and deletes use presigned requests; downloads hand the browser a presigned GET. */
export function createS3Storage(o: S3Options): StorageDriver {
  const sign = (
    method: 'GET' | 'PUT' | 'DELETE',
    key: string,
    expiresSeconds: number,
    query?: Record<string, string>,
  ) => presignUrl({ method, key, expiresSeconds, query, ...o });
  return {
    provider: 's3',
    bucket: o.bucket,
    async put(key, bytes, contentType) {
      const res = await fetch(sign('PUT', key, 300), {
        method: 'PUT',
        body: new Uint8Array(bytes),
        headers: { 'content-type': contentType },
      });
      if (!res.ok) throw new Error(`object storage upload failed (${res.status})`);
    },
    async delete(key) {
      const res = await fetch(sign('DELETE', key, 300), { method: 'DELETE' });
      if (!res.ok && res.status !== 404)
        throw new Error(`object storage delete failed (${res.status})`);
    },
    async signedUrl(key, { fileName, contentType, ttlSeconds }) {
      return sign('GET', key, ttlSeconds, {
        'response-content-disposition': contentDisposition(contentType, fileName),
        'response-content-type': contentType,
      });
    },
  };
}
