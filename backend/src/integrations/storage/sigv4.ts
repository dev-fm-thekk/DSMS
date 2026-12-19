import { createHash, createHmac } from 'node:crypto';

/**
 * AWS Signature Version 4 query-string signing ("presigned URLs") for S3 and every S3-compatible service
 * (Cloudflare R2, MinIO, Supabase Storage S3, Backblaze...). No SDK needed.
 * Verified against Amazon's published example in test/storage.test.ts.
 */
export interface PresignInput {
  method: 'GET' | 'PUT' | 'DELETE';
  endpoint: string; // https://s3.amazonaws.com | https://<account>.r2.cloudflarestorage.com | http://localhost:9000
  bucket: string;
  key: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  expiresSeconds: number;
  forcePathStyle: boolean;
  /** extra signed query parameters, e.g. response-content-disposition */
  query?: Record<string, string>;
  now?: Date;
}

const sha256hex = (s: string) => createHash('sha256').update(s).digest('hex');
const hmac = (key: string | Buffer, data: string) =>
  createHmac('sha256', key).update(data).digest();

/** RFC 3986 encoding as SigV4 requires (encodeURIComponent leaves !'()* alone). */
const enc = (s: string) =>
  encodeURIComponent(s).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
const encPath = (p: string) => p.split('/').map(enc).join('/');

export function presignUrl(i: PresignInput): string {
  const ep = new URL(i.endpoint);
  const host = i.forcePathStyle ? ep.host : `${i.bucket}.${ep.host}`;
  const path = '/' + (i.forcePathStyle ? `${i.bucket}/` : '') + i.key;
  const canonicalUri = encPath(path);

  const now = i.now ?? new Date();
  const amzDate = now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, ''); // 20130524T000000Z
  const date = amzDate.slice(0, 8);
  const scope = `${date}/${i.region}/s3/aws4_request`;

  const params: Record<string, string> = {
    ...(i.query ?? {}),
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${i.accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(i.expiresSeconds),
    'X-Amz-SignedHeaders': 'host',
  };
  const canonicalQuery = Object.keys(params)
    .sort()
    .map((k) => `${enc(k)}=${enc(params[k]!)}`)
    .join('&');

  const canonicalRequest = [
    i.method,
    canonicalUri,
    canonicalQuery,
    `host:${host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(canonicalRequest)].join('\n');
  const signingKey = hmac(
    hmac(hmac(hmac(`AWS4${i.secretAccessKey}`, date), i.region), 's3'),
    'aws4_request',
  );
  const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  return `${ep.protocol}//${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
