# 0005. Uploads and file storage

**Status:** accepted (Phase 1, documents)

**Decision.**

- **Raw-body upload.** The file is the request body (`Content-Type: image/jpeg|png|webp|application/pdf`), details in the query string. A mobile PWA can `fetch(url, { method: 'POST', body: blob })` straight from the camera; no multipart library. The body is only read after the permission check passes, limited to 10 MB.
- **Trust the bytes, not the sender.** The type is decided from the file's first bytes. A declared Content-Type that disagrees, an HTML page named `.jpg`, or an empty body is refused. The stored extension and the name shown to staff always match the real content.
- **Sensitive by default.** A full ID number is rejected, not truncated: only the last 4 characters are accepted and the masked form is built server-side. Query strings are logged by the HTTP logger, so nothing sensitive may travel in them. Every download of a document is audited (`view_sensitive`).
- **One storage interface, two drivers.** `local` for development, `s3` for production (any S3-compatible service). Keys are generated server-side as `tenants/<school id>/<folder>/<uuid>.<ext>`; a client can never choose or influence a key. The bucket is private; files are only opened through links that expire in minutes. The local driver refuses any key that resolves outside its folder.
- **Signed links without an SDK.** The S3 driver uses a ~50-line SigV4 query-string signer (`integrations/storage/sigv4.ts`), tested against Amazon's published example signature. This avoids a large dependency tree for four operations.
- **Files never run in our origin.** The local download route sends `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` and `Content-Security-Policy: default-src 'none'; sandbox`; PDFs download instead of rendering.

**Known gaps (deliberate, tracked in PLAN.md):**

1. The S3 driver is proven by the signature test, not yet against a live bucket. Try it against MinIO or R2 before launch.
2. No server-side image re-encoding / EXIF stripping (needs an image library). The web app compresses camera photos in the browser (canvas), which drops metadata; a server-side step with `sharp` is the next hardening.
3. No malware scanning of PDFs.
4. If registering a document fails after the bytes were stored, the object is orphaned (the database row rolls back). A Phase 2 cleanup job should list objects with no live `files` row. Deleting a file removes the bytes best-effort.
