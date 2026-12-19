import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { closeAll, connectAs, tenantIds } from '../helpers/db';
import { API, bearer, expectStatus, staffToken, uniquePhone } from '../helpers/http';

let app: Express;
let ids: { firstgear: string; roadstar: string };
let owner: string;
let manager: string;
let staff: string;
let rsOwner: string;

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]), Buffer.alloc(200, 7)]);
const PDF = Buffer.from('%PDF-1.7\n1 0 obj<<>>endobj\n');

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
  owner = await staffToken(app, DEV_USERS.owner.email, 'firstgear');
  manager = await staffToken(app, DEV_USERS.manager.email, 'firstgear');
  staff = await staffToken(app, DEV_USERS.staff.email, 'firstgear');
  rsOwner = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
  // start clean whatever ran before
  await request(app).delete(`${base()}/tenant-profile/logo`).set(bearer(owner));
  await request(app)
    .delete(`${base('roadstar')}/tenant-profile/logo`)
    .set(bearer(rsOwner));
});
afterAll(async () => {
  await request(app).delete(`${base()}/tenant-profile/logo`).set(bearer(owner));
  await closeAll();
  await closeDb();
});

const base = (slug = 'firstgear') => `${API}/t/${slug}`;
const upload = (token: string, bytes: Buffer | string, type = 'image/png', slug = 'firstgear') =>
  request(app)
    .post(`${base(slug)}/tenant-profile/logo`)
    .set(bearer(token))
    .set('Content-Type', type)
    .send(bytes);
const profile = async (token = owner, slug = 'firstgear') =>
  (
    await expectStatus(
      request(app)
        .get(`${base(slug)}/tenant-profile`)
        .set(bearer(token)),
      200,
    )
  ).body;
const publicPath = (slug = 'firstgear') => `${API}/public/schools/${slug}/logo`;
const raw = (r: request.Test) =>
  r.buffer(true).parse((res, cb) => {
    const chunks: Buffer[] = [];
    res.on('data', (c: Buffer) => chunks.push(c));
    res.on('end', () => cb(null, Buffer.concat(chunks)));
  });

describe('the school logo', () => {
  it('starts with none; uploading sets it, and anyone can open it without signing in', async () => {
    expect((await profile()).logoUrl).toBeNull();
    expect((await request(app).get(publicPath())).status).toBe(404);
    expect((await request(app).get(`${API}/public/schools/firstgear`)).body.logoUrl).toBeNull();

    const res = await expectStatus(upload(owner, PNG), 200);
    expect(res.body.logoUrl).toMatch(/\/api\/v1\/public\/schools\/firstgear\/logo$/);
    expect(res.body).not.toHaveProperty('logoFileId'); // only the address is shown, never the file id
    expect((await request(app).get(`${API}/public/schools/firstgear`)).body.logoUrl).toBe(
      res.body.logoUrl,
    );

    // the public address sends the browser to the picture itself
    const redirect = await request(app).get(publicPath());
    expect(redirect.status).toBe(302);
    expect(redirect.headers['cache-control']).toMatch(/max-age=\d+/);
    const target = new URL(redirect.headers.location!);
    const picture = await expectStatus(raw(request(app).get(target.pathname + target.search)), 200);
    expect(picture.headers['content-type']).toMatch(/image\/png/);
    expect(picture.headers['content-disposition']).toMatch(/^inline/);
    expect(Buffer.compare(picture.body as Buffer, PNG)).toBe(0);

    // stored under the school's own branding folder
    const admin = await connectAs('platform');
    const file = (
      await admin.query(
        `SELECT f.object_key, f.deleted_at FROM tenant_profile p JOIN files f ON f.id = p.logo_file_id WHERE p.tenant_id = $1`,
        [ids.firstgear],
      )
    ).rows[0];
    expect(file.object_key).toMatch(new RegExp(`^tenants/${ids.firstgear}/branding/`));
    expect(file.deleted_at).toBeNull();
  });

  it('a new logo replaces the old one, which is removed', async () => {
    const admin = await connectAs('platform');
    const idOf = async () =>
      (
        await admin.query(`SELECT logo_file_id AS id FROM tenant_profile WHERE tenant_id = $1`, [
          ids.firstgear,
        ])
      ).rows[0].id as string;
    await expectStatus(upload(owner, PNG), 200);
    const first = await idOf();
    const res = await expectStatus(upload(manager, JPEG, 'image/jpeg'), 200); // managers can too
    expect(res.body.logoUrl).toBeTruthy();
    const second = await idOf();
    expect(second).not.toBe(first);
    expect(
      (await admin.query(`SELECT deleted_at FROM files WHERE id = $1`, [first])).rows[0].deleted_at,
    ).not.toBeNull();
    const redirect = await request(app).get(publicPath());
    const target = new URL(redirect.headers.location!);
    const picture = await expectStatus(raw(request(app).get(target.pathname + target.search)), 200);
    expect(picture.headers['content-type']).toMatch(/image\/jpeg/);
  });

  it('removing it takes the address away', async () => {
    await expectStatus(upload(owner, PNG), 200);
    const res = await expectStatus(
      request(app).delete(`${base()}/tenant-profile/logo`).set(bearer(owner)),
      200,
    );
    expect(res.body.logoUrl).toBeNull();
    expect((await request(app).get(publicPath())).status).toBe(404);
    // removing when there is none is harmless
    expect(
      (
        await expectStatus(
          request(app).delete(`${base()}/tenant-profile/logo`).set(bearer(owner)),
          200,
        )
      ).body.logoUrl,
    ).toBeNull();
  });

  it('refuses anything that is not a picture, however it is labelled', async () => {
    expect((await upload(owner, PDF, 'image/png')).status).toBe(415); // a PDF called a PNG
    expect(
      (await upload(owner, Buffer.from('<html><script>alert(1)</script></html>'), 'image/png'))
        .status,
    ).toBe(415);
    expect((await upload(owner, PNG, 'image/jpeg')).status).toBe(415); // says JPEG, is PNG
    expect((await upload(owner, PNG, 'text/html')).status).toBe(415); // not an accepted type: no body is read
    expect((await upload(owner, PNG, 'application/pdf')).status).toBe(415);
    expect((await upload(owner, Buffer.alloc(0), 'image/png')).status).toBe(415);
    expect((await profile()).logoUrl).toBeNull(); // nothing was set
  });

  it('refuses a picture over 2 MB', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024 + 10, 1)]);
    const res = await upload(owner, big);
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect((await profile()).logoUrl).toBeNull();
  });

  it('cannot be pointed at some other file through the profile (a learner’s ID, say)', async () => {
    const learner = (
      await expectStatus(
        request(app)
          .post(`${base()}/learners`)
          .set(bearer(staff))
          .send({ fullName: 'Logo Learner', phone: uniquePhone(), dateOfBirth: '1995-05-05' }),
        201,
      )
    ).body;
    const doc = (
      await expectStatus(
        request(app)
          .post(`${base()}/learners/${learner.id}/documents?type=aadhaar_card&numberLast4=1234`)
          .set(bearer(staff))
          .set('Content-Type', 'image/jpeg')
          .send(JPEG),
        201,
      )
    ).body;
    const admin = await connectAs('platform');
    const fileId = (
      await admin.query(`SELECT file_id FROM learner_documents WHERE id = $1`, [doc.id])
    ).rows[0].file_id;
    const res = await expectStatus(
      request(app)
        .patch(`${base()}/tenant-profile`)
        .set(bearer(owner))
        .send({ city: 'Pune', logoFileId: fileId }),
      200,
    );
    expect(res.body.logoUrl).toBeNull();
    expect((await request(app).get(publicPath())).status).toBe(404); // the ID card is not on the public page
    expect(
      (
        await admin.query(`SELECT logo_file_id FROM tenant_profile WHERE tenant_id = $1`, [
          ids.firstgear,
        ])
      ).rows[0].logo_file_id,
    ).toBeNull();
  });

  it('only the owner and manager can change it; each school has its own', async () => {
    expect((await upload(staff, PNG)).status).toBe(403);
    expect(
      (await request(app).delete(`${base()}/tenant-profile/logo`).set(bearer(staff))).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`${base()}/tenant-profile/logo`)
          .set('Content-Type', 'image/png')
          .send(PNG)
      ).status,
    ).toBe(401);
    // another school's token is not a member here
    expect((await upload(rsOwner, PNG, 'image/png', 'firstgear')).status).toBe(404);

    await expectStatus(upload(rsOwner, PNG, 'image/png', 'roadstar'), 200);
    expect((await profile(owner, 'firstgear')).logoUrl).toBeNull();
    expect((await profile(rsOwner, 'roadstar')).logoUrl).toMatch(/\/roadstar\/logo$/);
    expect((await request(app).get(publicPath('firstgear'))).status).toBe(404);
    expect((await request(app).get(publicPath('roadstar'))).status).toBe(302);
    expect((await request(app).get(publicPath('no-such-school'))).status).toBe(404);
    await request(app)
      .delete(`${base('roadstar')}/tenant-profile/logo`)
      .set(bearer(rsOwner));
  });
});
