import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { signLink } from '@/core/security/signed-links';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { closeAll, connectAs, tenantIds } from '../helpers/db';
import { API, bearer, expectStatus, phoneToken, staffToken, uniquePhone } from '../helpers/http';

let app: Express;
let ids: { firstgear: string; roadstar: string };
let staff: string;
let manager: string;
let rsOwner: string;
let aarav: string;
let sunil: string;
let instructor: string;
let aaravId: string;

const jpeg = (n = 64) =>
  Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]), Buffer.alloc(n, 7)]);
const png = () =>
  Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(40, 1),
  ]);
const pdf = () => Buffer.from('%PDF-1.7\n1 0 obj<<>>endobj\n');

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
  staff = await staffToken(app, DEV_USERS.staff.email, 'firstgear');
  manager = await staffToken(app, DEV_USERS.manager.email, 'firstgear');
  rsOwner = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
  aarav = await phoneToken(app, DEV_USERS.learner.phone, 'firstgear');
  sunil = await phoneToken(app, DEV_USERS.guardian.phone, 'firstgear');
  instructor = await phoneToken(app, '+919900000101', 'firstgear');
  const admin = await connectAs('platform');
  aaravId = (
    await admin.query(`SELECT id FROM learners WHERE tenant_id = $1 AND phone = $2`, [
      ids.firstgear,
      DEV_USERS.learner.phone,
    ])
  ).rows[0].id;
});
afterAll(async () => {
  await closeAll();
  await closeDb();
});

const base = (slug = 'firstgear') => `${API}/t/${slug}`;
async function newLearner(token = staff, slug = 'firstgear'): Promise<string> {
  const r = await expectStatus(
    request(app)
      .post(`${base(slug)}/learners`)
      .set(bearer(token))
      .send({ fullName: 'Doc Learner', phone: uniquePhone() }),
    201,
  );
  return r.body.id as string;
}
function upload(
  token: string,
  learnerId: string,
  bytes: Buffer | string,
  opts: { contentType?: string; slug?: string } & Record<string, string> = {},
) {
  const { contentType = 'image/jpeg', slug = 'firstgear', ...query } = opts;
  return request(app)
    .post(`${base(slug)}/learners/${learnerId}/documents`)
    .query({ type: 'aadhaar_card', ...query })
    .set(bearer(token))
    .set('Content-Type', contentType)
    .send(bytes);
}
const uploaded = async (
  token: string,
  learnerId: string,
  bytes: Buffer = jpeg(),
  opts: Record<string, string> = {},
) => (await expectStatus(upload(token, learnerId, bytes, opts), 201)).body;
const pathOf = (link: string) => new URL(link).pathname;

describe('uploading', () => {
  it('stores a document for review; the type comes from the file, the number is masked, the name is made safe', async () => {
    const l = await newLearner();
    const d = await uploaded(staff, l, jpeg(), {
      numberLast4: '1234',
      issuedOn: '2020-01-01',
      expiresOn: '2040-01-01',
      filename: '../../Aadhaar front.PNG',
    });
    expect(d).toMatchObject({
      learnerId: l,
      type: 'aadhaar_card',
      status: 'pending_review',
      effectiveStatus: 'pending_review',
      mimeType: 'image/jpeg',
      numberMasked: 'XXXX-XXXX-1234',
      issuedOn: '2020-01-01',
      expiresOn: '2040-01-01',
      uploadedBy: { fullName: DEV_USERS.staff.fullName },
      reviewedAt: null,
    });
    expect(d.fileName).not.toMatch(/[\\/]/);
    expect(d.fileName).toMatch(/\.jpg$/); // it IS a JPEG, whatever the name said
    expect(d.sizeBytes).toBe(jpeg().length);
  });

  it('accepts JPEG, PNG, WebP and PDF', async () => {
    const l = await newLearner();
    const webp = Buffer.concat([
      Buffer.from('RIFF'),
      Buffer.from([0, 0, 0, 0]),
      Buffer.from('WEBPVP8 '),
      Buffer.alloc(20),
    ]);
    expect(
      (await uploaded(staff, l, png(), { contentType: 'image/png', type: 'passport_photo' }))
        .mimeType,
    ).toBe('image/png');
    expect(
      (await uploaded(staff, l, webp, { contentType: 'image/webp', type: 'signature' })).mimeType,
    ).toBe('image/webp');
    expect(
      (await uploaded(staff, l, pdf(), { contentType: 'application/pdf', type: 'address_proof' }))
        .mimeType,
    ).toBe('application/pdf');
  });

  it('refuses files that are not what they claim to be', async () => {
    const l = await newLearner();
    const html = await upload(staff, l, '<html><script>alert(1)</script></html>', {
      contentType: 'image/jpeg',
    });
    expect(html.status).toBe(415);
    expect(html.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
    const mismatch = await upload(staff, l, png(), { contentType: 'image/jpeg' }); // a PNG sent as JPEG
    expect(mismatch.status).toBe(415);
    expect(mismatch.body.error.message).toMatch(/does not match/);
    expect((await upload(staff, l, 'plain text', { contentType: 'text/plain' })).status).toBe(415);
    expect((await upload(staff, l, Buffer.alloc(0), { contentType: 'image/jpeg' })).status).toBe(
      415,
    );
    expect(
      (
        await expectStatus(
          request(app).get(`${base()}/learners/${l}/documents`).set(bearer(staff)),
          200,
        )
      ).body.documents,
    ).toHaveLength(0);
  });

  it('refuses files over 10 MB', async () => {
    const l = await newLearner();
    const big = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff]),
      Buffer.alloc(10 * 1024 * 1024 + 1, 1),
    ]);
    const res = await upload(staff, l, big);
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('validates the details, and never takes a full ID number', async () => {
    const l = await newLearner();
    const status = async (q: Record<string, string>) => (await upload(staff, l, jpeg(), q)).status;
    expect(await status({ type: 'driving_school_secret' })).toBe(400);
    expect(await status({ type: 'signed_enrollment_form' })).toBe(400); // only the system makes these
    expect(await status({ numberLast4: '123412341234' })).toBe(400); // a full Aadhaar number is refused, not truncated
    expect(await status({ numberLast4: '12' })).toBe(400);
    expect(await status({ issuedOn: '2024-01-01', expiresOn: '2023-01-01' })).toBe(400);
    expect(await status({ expiresOn: '2001-01-01' })).toBe(400); // already expired
    expect(await status({ issuedOn: 'yesterday' })).toBe(400);
  });

  it('a learner can hold up to 30 documents', async () => {
    const l = await newLearner();
    for (let i = 0; i < 30; i++) await uploaded(staff, l, jpeg(10 + i), { type: 'other' });
    const res = await upload(staff, l, jpeg(), { type: 'other' });
    expect(res.status).toBe(422);
    expect(res.body.error.message).toMatch(/up to 30/);
  });
});

describe('requirements: collected once, checked once', () => {
  it('tracks what is missing and when the learner is ready for the paperwork', async () => {
    const l = await newLearner();
    const list = async () =>
      (
        await expectStatus(
          request(app).get(`${base()}/learners/${l}/documents`).set(bearer(staff)),
          200,
        )
      ).body;
    const state = (body: { requirements: { key: string; state: string }[] }, key: string) =>
      body.requirements.find((r) => r.key === key)!.state;

    let body = await list();
    expect(body.complete).toBe(false);
    expect(
      ['identity_proof', 'address_proof', 'passport_photo'].map((k) => state(body, k)),
    ).toEqual(['missing', 'missing', 'missing']);

    const aadhaar = await uploaded(staff, l, jpeg(), { type: 'aadhaar_card', numberLast4: '9999' });
    const photo = await uploaded(staff, l, jpeg(), { type: 'passport_photo' });
    body = await list();
    expect(
      ['identity_proof', 'address_proof', 'passport_photo'].map((k) => state(body, k)),
    ).toEqual(['pending_review', 'pending_review', 'pending_review']); // one Aadhaar covers ID and address
    expect(body.complete).toBe(false);

    await expectStatus(
      request(app).post(`${base()}/documents/${aadhaar.id}/verify`).set(bearer(staff)),
      200,
    );
    await expectStatus(
      request(app).post(`${base()}/documents/${photo.id}/verify`).set(bearer(manager)),
      200,
    );
    body = await list();
    expect(body.complete).toBe(true);
    expect(state(body, 'signature')).toBe('missing'); // optional, does not block
  });
});

describe('review', () => {
  it('verifies once (repeat is harmless); records who and when', async () => {
    const l = await newLearner();
    const d = await uploaded(staff, l);
    const v = await expectStatus(
      request(app).post(`${base()}/documents/${d.id}/verify`).set(bearer(manager)),
      200,
    );
    expect(v.body).toMatchObject({
      status: 'verified',
      reviewedBy: { fullName: DEV_USERS.manager.fullName },
      rejectionReason: null,
    });
    expect(v.body.reviewedAt).toBeTruthy();
    const again = await expectStatus(
      request(app).post(`${base()}/documents/${d.id}/verify`).set(bearer(staff)),
      200,
    );
    expect(again.body.reviewedAt).toBe(v.body.reviewedAt); // unchanged
  });

  it('rejects with a reason the learner can read; a new upload then counts; a rejected one cannot be verified', async () => {
    const l = await newLearner();
    const d = await uploaded(staff, l, jpeg(), { type: 'passport_photo' });
    expect(
      (await request(app).post(`${base()}/documents/${d.id}/reject`).set(bearer(staff)).send({}))
        .status,
    ).toBe(400);
    const r = await expectStatus(
      request(app)
        .post(`${base()}/documents/${d.id}/reject`)
        .set(bearer(staff))
        .send({ reason: 'Photo is blurry' }),
      200,
    );
    expect(r.body).toMatchObject({
      status: 'rejected',
      effectiveStatus: 'rejected',
      rejectionReason: 'Photo is blurry',
    });
    expect(
      (await request(app).post(`${base()}/documents/${d.id}/verify`).set(bearer(staff))).status,
    ).toBe(422);
    expect(
      (
        await request(app)
          .post(`${base()}/documents/${d.id}/reject`)
          .set(bearer(staff))
          .send({ reason: 'again' })
      ).status,
    ).toBe(422);

    let list = (await request(app).get(`${base()}/learners/${l}/documents`).set(bearer(staff)))
      .body;
    expect(
      list.requirements.find((x: { key: string }) => x.key === 'passport_photo'),
    ).toMatchObject({ state: 'rejected', rejectionReason: 'Photo is blurry' });
    await uploaded(staff, l, jpeg(99), { type: 'passport_photo' });
    list = (await request(app).get(`${base()}/learners/${l}/documents`).set(bearer(staff))).body;
    expect(list.requirements.find((x: { key: string }) => x.key === 'passport_photo').state).toBe(
      'pending_review',
    );
    expect(list.documents).toHaveLength(2); // history is kept
  });

  it('an expired document reads as expired and cannot be verified', async () => {
    const l = await newLearner();
    const d = await uploaded(staff, l, jpeg(), { type: 'passport', expiresOn: '2099-01-01' });
    const admin = await connectAs('platform');
    await admin.query(`UPDATE learner_documents SET expires_on = '2020-01-01' WHERE id = $1`, [
      d.id,
    ]);
    const list = (await request(app).get(`${base()}/learners/${l}/documents`).set(bearer(staff)))
      .body;
    expect(list.documents[0]).toMatchObject({
      status: 'pending_review',
      effectiveStatus: 'expired',
    });
    expect(list.requirements.find((x: { key: string }) => x.key === 'identity_proof').state).toBe(
      'expired',
    );
    expect(
      (await request(app).post(`${base()}/documents/${d.id}/verify`).set(bearer(staff))).status,
    ).toBe(422);
  });

  it('the review queue lists what is waiting, newest first, in pages', async () => {
    const l = await newLearner();
    const made: string[] = [];
    for (let i = 0; i < 3; i++)
      made.push((await uploaded(staff, l, jpeg(20 + i), { type: 'other' })).id);
    const first = await expectStatus(
      request(app).get(`${base()}/documents/review-queue`).query({ limit: 2 }).set(bearer(staff)),
      200,
    );
    expect(first.body.data).toHaveLength(2);
    expect(first.body.data[0]).toMatchObject({
      id: made[2],
      learner: { id: l, fullName: 'Doc Learner' },
    });
    expect(first.body.nextCursor).toBeTruthy();
    const second = await expectStatus(
      request(app)
        .get(`${base()}/documents/review-queue`)
        .query({ limit: 2, cursor: first.body.nextCursor })
        .set(bearer(staff)),
      200,
    );
    expect(
      second.body.data.every(
        (x: { id: string }) => !first.body.data.some((f: { id: string }) => f.id === x.id),
      ),
    ).toBe(true);
    await expectStatus(
      request(app).post(`${base()}/documents/${made[2]}/verify`).set(bearer(staff)),
      200,
    );
    const verified = await expectStatus(
      request(app)
        .get(`${base()}/documents/review-queue`)
        .query({ status: 'verified', limit: 100 })
        .set(bearer(staff)),
      200,
    );
    expect(verified.body.data.map((x: { id: string }) => x.id)).toContain(made[2]);
  });
});

describe('downloading (short-lived links)', () => {
  it('gives a link that serves exactly the uploaded bytes with safe headers, and records the download', async () => {
    const l = await newLearner();
    const bytes = jpeg(500);
    const d = await uploaded(staff, l, bytes);
    const link = await expectStatus(
      request(app).get(`${base()}/documents/${d.id}/download`).set(bearer(staff)),
      200,
    );
    expect(link.headers['cache-control']).toMatch(/no-store/);
    expect(link.body).toMatchObject({ fileName: d.fileName, contentType: 'image/jpeg' });
    expect(new Date(link.body.expiresAt).getTime() - Date.now()).toBeLessThanOrEqual(300_000);

    const file = await request(app)
      .get(pathOf(link.body.url))
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(file.status).toBe(200);
    expect(Buffer.compare(file.body as Buffer, bytes)).toBe(0);
    expect(file.headers['content-type']).toBe('image/jpeg');
    expect(file.headers['content-disposition']).toMatch(/^inline;/);
    expect(file.headers['x-content-type-options']).toBe('nosniff');
    expect(file.headers['content-security-policy']).toMatch(/sandbox/);
    expect(file.headers['cache-control']).toMatch(/no-store/);

    const admin = await connectAs('platform');
    const { rows } = await admin.query(
      `SELECT actor_user_id, changes FROM audit_logs WHERE entity_type = 'document' AND entity_id = $1 AND action = 'view_sensitive'`,
      [d.id],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].changes).toMatchObject({ learnerId: l, type: 'aadhaar_card' });
  });

  it('PDFs are saved, not opened in the page', async () => {
    const l = await newLearner();
    const d = await uploaded(staff, l, pdf(), {
      contentType: 'application/pdf',
      type: 'address_proof',
    });
    const link = await expectStatus(
      request(app).get(`${base()}/documents/${d.id}/download`).set(bearer(staff)),
      200,
    );
    const file = await expectStatus(request(app).get(pathOf(link.body.url)), 200);
    expect(file.headers['content-disposition']).toMatch(/^attachment;/);
  });

  it('refuses tampered, expired and made-up links', async () => {
    const l = await newLearner();
    const d = await uploaded(staff, l);
    const link = await expectStatus(
      request(app).get(`${base()}/documents/${d.id}/download`).set(bearer(staff)),
      200,
    );
    const token = pathOf(link.body.url).split('/').pop()!;
    expect((await request(app).get(`${API}/files/dl/${token.slice(0, -3)}abc`)).status).toBe(404); // altered signature
    expect((await request(app).get(`${API}/files/dl/not-a-token`)).status).toBe(404);
    const expired = signLink({
      key: 'tenants/x/documents/y.jpg',
      exp: Math.floor(Date.now() / 1000) - 5,
      name: 'y.jpg',
      type: 'image/jpeg',
    });
    expect((await request(app).get(`${API}/files/dl/${expired}`)).status).toBe(404);
    const traversal = signLink({
      key: '../../etc/passwd',
      exp: Math.floor(Date.now() / 1000) + 60,
      name: 'p',
      type: 'image/jpeg',
    });
    expect((await request(app).get(`${API}/files/dl/${traversal}`)).status).toBe(404);
  });

  it("stores every object under the school's own prefix", async () => {
    const l = await newLearner();
    await uploaded(staff, l);
    const rsLearner = await newLearner(rsOwner, 'roadstar');
    await expectStatus(upload(rsOwner, rsLearner, jpeg(), { slug: 'roadstar' }), 201);
    const admin = await connectAs('platform');
    const { rows } = await admin.query<{
      tenant_id: string;
      object_key: string;
      checksum_sha256: string;
      provider: string;
    }>(`SELECT tenant_id, object_key, checksum_sha256, provider FROM files`);
    expect(rows.length).toBeGreaterThan(1);
    for (const r of rows) {
      expect(r.object_key).toMatch(
        new RegExp(`^tenants/${r.tenant_id}/(documents|agreements|branding)/`),
      );
      expect(r.checksum_sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(r.provider).toBe('local');
    }
  });
});

describe('deleting', () => {
  it('staff can remove an unverified document; the file is gone; a verified one is protected', async () => {
    const l = await newLearner();
    const d = await uploaded(staff, l);
    const link = await expectStatus(
      request(app).get(`${base()}/documents/${d.id}/download`).set(bearer(staff)),
      200,
    );
    await request(app)
      .delete(`${base()}/learners/${l}/documents/${d.id}`)
      .set(bearer(staff))
      .expect(204);
    await request(app).get(`${base()}/documents/${d.id}/download`).set(bearer(staff)).expect(404);
    expect((await request(app).get(pathOf(link.body.url))).status).toBe(404); // even a link issued earlier no longer works

    const v = await uploaded(staff, l);
    await expectStatus(
      request(app).post(`${base()}/documents/${v.id}/verify`).set(bearer(staff)),
      200,
    );
    const del = await request(app)
      .delete(`${base()}/learners/${l}/documents/${v.id}`)
      .set(bearer(staff));
    expect(del.status).toBe(409);
    expect(del.body.error.message).toMatch(/Reject it first/);
  });
});

describe('who may do what', () => {
  it('a learner uploads and sees their own documents only, and cannot review', async () => {
    const mine = await uploaded(aarav, aaravId, jpeg(), { type: 'passport_photo' });
    expect(mine).toMatchObject({
      status: 'pending_review',
      uploadedBy: { fullName: DEV_USERS.learner.fullName },
    });
    const list = await expectStatus(
      request(app).get(`${base()}/learners/${aaravId}/documents`).set(bearer(aarav)),
      200,
    );
    expect(list.body.documents.some((d: { id: string }) => d.id === mine.id)).toBe(true);
    await expectStatus(
      request(app).get(`${base()}/documents/${mine.id}/download`).set(bearer(aarav)),
      200,
    );

    const other = await newLearner();
    expect(
      (await request(app).get(`${base()}/learners/${other}/documents`).set(bearer(aarav))).status,
    ).toBe(404);
    expect((await upload(aarav, other, jpeg())).status).toBe(404);
    expect(
      (await request(app).post(`${base()}/documents/${mine.id}/verify`).set(bearer(aarav))).status,
    ).toBe(403);
    expect(
      (await request(app).get(`${base()}/documents/review-queue`).set(bearer(aarav))).status,
    ).toBe(403);
  });

  it('a learner can remove their own upload but not a document staff uploaded', async () => {
    const own = await uploaded(aarav, aaravId, jpeg(33), { type: 'other' });
    await request(app)
      .delete(`${base()}/learners/${aaravId}/documents/${own.id}`)
      .set(bearer(aarav))
      .expect(204);
    const staffs = await uploaded(staff, aaravId, jpeg(34), { type: 'other' });
    const res = await request(app)
      .delete(`${base()}/learners/${aaravId}/documents/${staffs.id}`)
      .set(bearer(aarav));
    expect(res.status).toBe(403);
    expect(res.body.error.message).toMatch(/you uploaded/);
  });

  it('a guardian can upload for a linked child and not for anyone else', async () => {
    const d = await uploaded(sunil, aaravId, jpeg(), { type: 'age_proof' });
    expect(d.uploadedBy.fullName).toBe(DEV_USERS.guardian.fullName);
    const other = await newLearner();
    expect((await upload(sunil, other, jpeg())).status).toBe(404);
    // when progress access is switched off the parent loses the vault too
    const l = await newLearner();
    const g = (
      await expectStatus(
        request(app).post(`${base()}/learners/${l}/guardians`).set(bearer(staff)).send({
          fullName: 'Fresh Parent',
          phone: DEV_USERS.guardian.phone,
          relationship: 'father',
          canViewProgress: false,
        }),
        201,
      )
    ).body.guardians[0];
    expect(g.canViewProgress).toBe(false);
    expect((await upload(sunil, l, jpeg())).status).toBe(404);
  });

  it('instructors and unauthenticated callers get nothing', async () => {
    const l = await newLearner();
    expect(
      (await request(app).get(`${base()}/learners/${l}/documents`).set(bearer(instructor))).status,
    ).toBe(403);
    expect((await upload(instructor, l, jpeg())).status).toBe(403);
    expect((await request(app).get(`${base()}/learners/${l}/documents`)).status).toBe(401);
  });
});

describe('timeline', () => {
  it('uploads and decisions appear on the learner timeline', async () => {
    const l = await newLearner();
    const d = await uploaded(staff, l, jpeg(), { type: 'passport_photo' });
    await expectStatus(
      request(app)
        .post(`${base()}/documents/${d.id}/reject`)
        .set(bearer(manager))
        .send({ reason: 'Too dark' }),
      200,
    );
    const tl = await expectStatus(
      request(app).get(`${base()}/learners/${l}/timeline`).set(bearer(staff)),
      200,
    );
    const titles = tl.body.events.map((e: { title: string }) => e.title);
    expect(titles).toContain('Passport photo uploaded');
    expect(titles).toContain('Passport photo rejected');
    expect(
      tl.body.events.find((e: { title: string }) => e.title === 'Passport photo rejected'),
    ).toMatchObject({ detail: 'Too dark', actor: { fullName: DEV_USERS.manager.fullName } });
  });
});

describe('isolation between schools', () => {
  it("another school's documents cannot be listed, uploaded to, downloaded, reviewed or deleted", async () => {
    const l = await newLearner();
    const d = await uploaded(staff, l, jpeg(), { type: 'aadhaar_card' });
    const calls: [string, () => request.Test][] = [
      ['list', () => request(app).get(`${base('roadstar')}/learners/${l}/documents`)],
      [
        'upload',
        () =>
          request(app)
            .post(`${base('roadstar')}/learners/${l}/documents`)
            .query({ type: 'other' })
            .set('Content-Type', 'image/jpeg')
            .send(jpeg()),
      ],
      ['download', () => request(app).get(`${base('roadstar')}/documents/${d.id}/download`)],
      ['verify', () => request(app).post(`${base('roadstar')}/documents/${d.id}/verify`)],
      [
        'reject',
        () =>
          request(app)
            .post(`${base('roadstar')}/documents/${d.id}/reject`)
            .send({ reason: 'hacked' }),
      ],
      ['delete', () => request(app).delete(`${base('roadstar')}/learners/${l}/documents/${d.id}`)],
    ];
    for (const [label, make] of calls) {
      const res = await make().set(bearer(rsOwner));
      expect(res.status, label).toBe(404);
      expect(res.body.error.code, label).toBe('NOT_FOUND');
    }
    const queue = await expectStatus(
      request(app)
        .get(`${base('roadstar')}/documents/review-queue`)
        .query({ limit: 100 })
        .set(bearer(rsOwner)),
      200,
    );
    expect(queue.body.data.map((x: { id: string }) => x.id)).not.toContain(d.id);
    const still = await expectStatus(
      request(app).get(`${base()}/documents/${d.id}/download`).set(bearer(staff)),
      200,
    );
    expect(still.body.fileName).toBe(d.fileName);
  });

  it("a school's token is useless on another school's document routes", async () => {
    await request(app).get(`${base()}/documents/review-queue`).set(bearer(rsOwner)).expect(404);
  });
});
