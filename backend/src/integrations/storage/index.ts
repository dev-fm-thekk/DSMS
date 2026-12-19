import { env } from '@/config/env';
import { createLocalStorage } from './local';
import { createS3Storage } from './s3';
import type { StorageDriver } from './types';

export type { StorageDriver, LocalStorageDriver } from './types';

let driver: StorageDriver | undefined;

/** The configured storage driver (STORAGE_DRIVER=local|s3). */
export function getStorage(): StorageDriver {
  if (!driver) {
    const e = env();
    driver =
      e.STORAGE_DRIVER === 's3'
        ? createS3Storage({
            endpoint: e.S3_ENDPOINT!,
            bucket: e.S3_BUCKET!,
            region: e.S3_REGION,
            accessKeyId: e.S3_ACCESS_KEY_ID!,
            secretAccessKey: e.S3_SECRET_ACCESS_KEY!,
            forcePathStyle: e.S3_FORCE_PATH_STYLE,
          })
        : createLocalStorage(e.STORAGE_LOCAL_DIR);
  }
  return driver;
}

/** Swap the driver (tests use a temporary folder or an in-memory fake). */
export const setStorage = (next: StorageDriver | undefined): void => {
  driver = next;
};
