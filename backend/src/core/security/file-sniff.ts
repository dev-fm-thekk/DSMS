import { ALLOWED_UPLOAD_TYPES, type UploadMimeType } from '@dsms/shared';

/**
 * What is this file REALLY? Decided from its first bytes, never from the name or the Content-Type the sender claims.
 * (A renamed .exe or HTML page must not be stored as a "photo".)
 */
export function sniffMimeType(b: Buffer): UploadMimeType | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (
    b.length >= 8 &&
    b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return 'image/png';
  if (
    b.length >= 12 &&
    b.subarray(0, 4).toString('latin1') === 'RIFF' &&
    b.subarray(8, 12).toString('latin1') === 'WEBP'
  )
    return 'image/webp';
  if (b.length >= 5 && b.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  return null;
}

export const isAllowedMime = (m: string): m is UploadMimeType =>
  (ALLOWED_UPLOAD_TYPES as readonly string[]).includes(m);

const EXT: Record<UploadMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};
export const extensionFor = (m: UploadMimeType): string => EXT[m];

/** A name that is safe to show and to put in a header: no paths, no control characters, bounded length. */
export function safeFileName(raw: string | undefined, mime: UploadMimeType): string {
  const fallback = `document.${EXT[mime]}`;
  if (!raw) return fallback;
  const base = [...raw]
    .filter((c) => c.charCodeAt(0) > 31 && c.charCodeAt(0) !== 127) // drop control characters
    .join('')
    .replace(/[\\/]+/g, '_') // no path parts
    .replace(/["<>|:*?]/g, '') // characters that are risky in file names and headers
    .trim()
    .replace(/^\.+/, '') // no hidden files / ".."
    .trim()
    .slice(0, 120);
  const stem = base.replace(/\.[^.]*$/, '') || 'document';
  return `${stem}.${EXT[mime]}`; // the extension always matches the real content
}

/** Content-Disposition for a download: images may be shown in the page, PDFs are saved. */
export function contentDisposition(mime: UploadMimeType, fileName: string): string {
  const type = mime === 'application/pdf' ? 'attachment' : 'inline';
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}
