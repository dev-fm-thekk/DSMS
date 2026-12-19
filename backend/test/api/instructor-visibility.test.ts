import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { setNowForTests } from '@/core/clock';
import { closeDb } from '@/db/client';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { setSmsSender, consoleSms } from '@/integrations/sms';
import { closeAll, connectAs, tenantIds } from '../helpers/db';
import { pick } from '../helpers/fixtures';
import { API, bearer, expectStatus, phoneToken, staffToken, uniquePhone } from '../helpers/http';

// An instructor sees the learners they teach, and not the money.
let app: Express;
let staff: string;
let anil: string; // +919900000101, teaches fg.instructors[0]
let fg: Awaited<ReturnType<typeof pick>>;
let courseId: string;
let mine: string; // a learner with a lesson with Anil
let notMine: string; // a learner Anil has never taught
const SIGNATURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

// a weekday soon enough to be inside the new enrollment's validity
const day = (() => {
  const d = new Date(Date.now() + 10 * 86_400_000);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
})();

const base = () => `${API}/t/firstgear`;
const get = (path: string, token = staff) =>
  request(app).get(`${base()}${path}`).set(bearer(token));
const post = (path: string, body: unknown = {}, token = staff) =>
  request(app)
    .post(`${base()}${path}`)
    .set(bearer(token))
    .send(body as object);

beforeAll(async () => {
  setSmsSender({ send: async () => {} });
  app = createApp();
  const ids = await tenantIds();
  staff = await staffToken(app, DEV_USERS.staff.email, 'firstgear');
  anil = await phoneToken(app, '+919900000101', 'firstgear');
  fg = await pick(await connectAs('platform'), ids.firstgear);
  const courses = (await expectStatus(get('/courses'), 200)).body.courses as {
    id: string;
    code: string;
  }[];
  courseId = courses.find((c) => c.code === 'CAR_LEARNER')!.id;

  const newLearner = async (name: string) =>
    (
      await expectStatus(
        post('/learners', { fullName: name, phone: uniquePhone(), dateOfBirth: '1995-05-05' }),
        201,
      )
    ).body.id as string;
  mine = await newLearner('Taught By Anil');
  notMine = await newLearner('Never Taught By Anil');

  // enrol and activate "mine" so an invoice exists, then book a lesson with Anil
  const e = (await expectStatus(post('/enrollments', { learnerId: mine, courseId }), 201)).body;
  await expectStatus(
    post(`/enrollments/${e.id}/agreement`, { signer: { relation: 'self' }, sendSms: false }),
    201,
  );
  const shown = (await expectStatus(get(`/enrollments/${e.id}/agreement`), 200)).body;
  await expectStatus(
    post(`/enrollments/${e.id}/agreement/sign-in-person`, {
      signerName: 'Taught By Anil',
      signatureImage: SIGNATURE,
      accepted: true,
      contentHash: shown.contentHash,
    }),
    200,
  );
  await expectStatus(post(`/enrollments/${e.id}/activate`), 200);
  await expectStatus(
    post('/lessons', {
      lessonType: 'practical',
      learnerId: mine,
      enrollmentId: e.id,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      startsAt: `${day}T03:00:00.000Z`,
      endsAt: `${day}T03:45:00.000Z`,
    }),
    201,
  );
});
afterAll(async () => {
  setNowForTests(null);
  setSmsSender(consoleSms);
  await closeAll();
  await closeDb();
});

describe('what an instructor can see of learners', () => {
  it('opens the learners they teach and nobody else', async () => {
    const own = await expectStatus(get(`/learners/${mine}`, anil), 200);
    expect(own.body.fullName).toBe('Taught By Anil');
    await expectStatus(get(`/learners/${notMine}`, anil), 404);
    await expectStatus(get(`/learners/${notMine}/timeline`, anil), 404);
  });

  it('lists only the learners they teach', async () => {
    const list = (await expectStatus(get('/learners?limit=100', anil), 200)).body.data as {
      id: string;
    }[];
    const seen = list.map((l) => l.id);
    expect(seen).toContain(mine);
    expect(seen).not.toContain(notMine);
    // staff still see everyone
    const all = (await expectStatus(get('/learners?limit=100'), 200)).body.data as { id: string }[];
    expect(all.map((l) => l.id)).toEqual(expect.arrayContaining([mine, notMine]));
  });

  it('keeps invoices and payments out of the timeline they read, while staff still see them', async () => {
    const theirs = (await expectStatus(get(`/learners/${mine}/timeline`, anil), 200)).body
      .events as { type: string }[];
    expect(theirs.length).toBeGreaterThan(0);
    expect(theirs.filter((e) => /invoice|payment|credit_note/.test(e.type))).toEqual([]);
    const staffs = (await expectStatus(get(`/learners/${mine}/timeline`), 200)).body.events as {
      type: string;
    }[];
    expect(staffs.some((e) => e.type === 'invoice_issued')).toBe(true);
  });
});
