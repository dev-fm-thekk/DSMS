import type { UploadMimeType } from '@dsms/shared';

/** Where uploaded files live. Drivers: local disk (development) and S3-compatible storage (production). */
export interface StorageDriver {
  readonly provider: 'local' | 's3';
  readonly bucket: string;
  put(key: string, bytes: Buffer, contentType: UploadMimeType): Promise<void>;
  delete(key: string): Promise<void>;
  /** A link the browser can open without signing in, valid for `ttlSeconds`. */
  signedUrl(
    key: string,
    opts: { fileName: string; contentType: UploadMimeType; ttlSeconds: number },
  ): Promise<string>;
}

export interface LocalStorageDriver extends StorageDriver {
  readonly provider: 'local';
  read(key: string): Promise<Buffer>;
}
