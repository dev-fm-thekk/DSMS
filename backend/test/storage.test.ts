import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { presignUrl } from '@/integrations/storage/sigv4';
import { createLocalStorage } from '@/integrations/storage/local';
import { signLink, verifyLink } from '@/core/security/signed-links';
import { contentDisposition, safeFileName, sniffMimeType } from '@/core/security/file-sniff';

describe('SigV4 presigned URLs (S3, R2, MinIO…)', () => {
  it("reproduces Amazon's documented example signature exactly", () => {
    // https://docs.aws.amazon.com/AmazonS3/latest/API/sigv4-query-string-auth.html
    const url = presignUrl({
      method: 'GET',
      endpoint: 'https://s3.amazonaws.com',
      bucket: 'examplebucket',
      key: 'test.txt',
      region: 'us-east-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      expiresSeconds: 86400,
      forcePathStyle: false,
      now: new Date('2013-05-24T00:00:00Z'),
    });
    expect(url).toBe(
      'https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404',
    );
  });

  it('path-style URLs (MinIO, R2) put the bucket in the path, encode awkward keys, and sign extra query params', () => {
    const base = {
      method: 'GET' as const,
      endpoint: 'http://localhost:9000',
      bucket: 'dsms',
      region: 'auto',
      accessKeyId: 'k',
      secretAccessKey: 's',
      expiresSeconds: 300,
      forcePathStyle: true,
      now: new Date('2026-12-19T10:00:00Z'),
    };
    const url = new URL(
      presignUrl({
        ...base,
        key: 'tenants/abc/documents/my file (1).jpg',
        query: { 'response-content-type': 'image/jpeg' },
      }),
    );
    expect(url.host).toBe('localhost:9000');
    expect(url.pathname).toBe('/dsms/tenants/abc/documents/my%20file%20%281%29.jpg');
    expect(url.searchParams.get('response-content-type')).toBe('image/jpeg');
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/);
    // the method is part of the signature: a GET link cannot be used to PUT or DELETE
    const sig = (m: 'GET' | 'PUT' | 'DELETE') =>
      new URL(presignUrl({ ...base, method: m, key: 'k' })).searchParams.get('X-Amz-Signature');
    expect(new Set([sig('GET'), sig('PUT'), sig('DELETE')]).size).toBe(3);
  });
});

describe('file type detection (by content, not by name)', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  const webp = Buffer.concat([
    Buffer.from('RIFF'),
    Buffer.from([0, 0, 0, 0]),
    Buffer.from('WEBPVP8 '),
  ]);
  const pdf = Buffer.from('%PDF-1.7\n...');

  it('recognises the four allowed types', () => {
    expect(sniffMimeType(jpeg)).toBe('image/jpeg');
    expect(sniffMimeType(png)).toBe('image/png');
    expect(sniffMimeType(webp)).toBe('image/webp');
    expect(sniffMimeType(pdf)).toBe('application/pdf');
  });

  it('rejects everything else, including disguised files', () => {
    expect(sniffMimeType(Buffer.from('<html><script>alert(1)</script>'))).toBeNull();
    expect(sniffMimeType(Buffer.from('MZ\x90\x00 this is an exe'))).toBeNull();
    expect(sniffMimeType(Buffer.from('GIF89a'))).toBeNull();
    expect(sniffMimeType(Buffer.alloc(0))).toBeNull();
    expect(sniffMimeType(Buffer.from('RIFF....WAVE'))).toBeNull(); // RIFF but not WebP
  });

  it('file names are made safe and always carry the real extension', () => {
    expect(safeFileName('../../etc/passwd', 'image/jpeg')).not.toMatch(/[\\/]/);
    expect(safeFileName('Aadhaar front.PNG', 'image/jpeg')).toBe('Aadhaar front.jpg'); // it is a JPEG whatever the name says
    expect(safeFileName('evil.html', 'application/pdf')).toBe('evil.pdf');
    expect(safeFileName('  .hidden  ', 'image/png')).toBe('hidden.png');
    expect(safeFileName(undefined, 'image/webp')).toBe('document.webp');
    expect(safeFileName('x'.repeat(500), 'image/png').length).toBeLessThanOrEqual(124);
    expect(safeFileName('line\nbreak"quote.jpg', 'image/jpeg')).toBe('linebreakquote.jpg');
  });

  it('images show in the page, PDFs download', () => {
    expect(contentDisposition('image/jpeg', 'a.jpg')).toMatch(/^inline;/);
    expect(contentDisposition('application/pdf', 'a.pdf')).toMatch(/^attachment;/);
    expect(contentDisposition('image/png', 'नाम.png')).toContain("filename*=UTF-8''%E0%A4%A8");
  });
});

describe('short-lived signed download links (local driver)', () => {
  it('verifies a good link, and refuses tampering and expiry', () => {
    const token = signLink({
      key: 'tenants/a/documents/x.jpg',
      exp: Math.floor(Date.now() / 1000) + 60,
      name: 'x.jpg',
      type: 'image/jpeg',
    });
    expect(verifyLink(token)).toMatchObject({ key: 'tenants/a/documents/x.jpg' });
    const [body, sig] = token.split('.');
    const forged = Buffer.from(
      JSON.stringify({
        key: 'tenants/OTHER/documents/y.jpg',
        exp: 9999999999,
        name: 'y',
        type: 'image/jpeg',
      }),
    ).toString('base64url');
    expect(verifyLink(`${forged}.${sig}`)).toBeNull(); // same signature, different content
    expect(verifyLink(`${body}.${sig!.slice(0, -2)}AA`)).toBeNull();
    expect(verifyLink('nonsense')).toBeNull();
    expect(verifyLink(token, Date.now() + 120_000)).toBeNull(); // expired
  });
});

describe('local storage driver', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dsms-store-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const store = createLocalStorage(dir);

  it('stores, reads and deletes', async () => {
    await store.put('tenants/t1/documents/a.jpg', Buffer.from('hello'), 'image/jpeg');
    expect((await store.read('tenants/t1/documents/a.jpg')).toString()).toBe('hello');
    await store.delete('tenants/t1/documents/a.jpg');
    expect(existsSync(join(dir, 'tenants/t1/documents/a.jpg'))).toBe(false);
    await store.delete('tenants/t1/documents/a.jpg'); // deleting twice is fine
  });

  it('never writes outside its folder', async () => {
    await expect(store.put('../escape.txt', Buffer.from('x'), 'image/jpeg')).rejects.toThrow(
      /escapes/,
    );
    await expect(store.read('tenants/../../outside')).rejects.toThrow(/escapes/);
  });
});
