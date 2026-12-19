import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '@/config/env';

/**
 * Short-lived, tamper-proof download links for the LOCAL storage driver (S3 signs its own URLs).
 * The token carries the object key, an expiry and the file's name/type; it is signed with a key derived from the server secret.
 */
export interface LinkPayload {
  key: string;
  /** unix seconds */
  exp: number;
  name: string;
  type: string;
}

const hmac = (data: string) =>
  createHmac('sha256', createHmac('sha256', env().JWT_ACCESS_SECRET).update('file-links').digest())
    .update(data)
    .digest('base64url');

export function signLink(p: LinkPayload): string {
  const body = Buffer.from(JSON.stringify(p)).toString('base64url');
  return `${body}.${hmac(body)}`;
}

export function verifyLink(token: string, now = Date.now()): LinkPayload | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = hmac(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as LinkPayload;
    if (typeof p.key !== 'string' || typeof p.exp !== 'number' || p.exp * 1000 < now) return null;
    return p;
  } catch {
    return null;
  }
}
