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

// Where the two halves of the system meet: lessons (scheduling) billed by billing, trials moving enquiries.
let app: Express;
let ids: { firstgear: string; roadstar: string };
let staff: string;
let instructorToken: string;
let fg: Awaited<ReturnType<typeof pick>>;
const course: Record<string, { id: string }> = {};
const SIGNATURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

beforeAll(async () => {
  setSmsSender({ send: async () => {} });
  app = createApp();
  ids = await tenantIds();
  staff = await staffToken(app, DEV_USERS.staff.email, 'firstgear');
  instructorToken = await phoneToken(app, '+919900000101', 'firstgear');
  fg = await pick(await connectAs('platform'), ids.firstgear);
  for (const c of (
    await expectStatus(request(app).get(`${base()}/courses`).set(bearer(staff)), 200)
  ).body.courses)
    course[c.code] = c;
});
afterAll(async () => {
  setNowForTests(null);
  setSmsSender(consoleSms);
  await closeAll();
  await closeDb();
});

const base = () => `${API}/t/firstgear`;
const get = (path: string, token = staff) =>
  request(app).get(`${base()}${path}`).set(bearer(token));
const post = (path: string, body: unknown = {}, token = staff) =>
  request(app)
    .post(`${base()}${path}`)
    .set(bearer(token))
    .send(body as object);

async function activeEnrollment(code: string) {
  const phone = uniquePhone();
  const learner = (
    await expectStatus(
      post('/learners', { fullName: 'Hand Off', phone, dateOfBirth: '1995-05-05' }),
      201,
    )
  ).body;
  const e = (
    await expectStatus(
      post('/enrollments', { learnerId: learner.id, courseId: course[code]!.id }),
      201,
    )
  ).body;
  await expectStatus(
    post(`/enrollments/${e.id}/agreement`, { signer: { relation: 'self' }, sendSms: false }),
    201,
  );
  const shown = (await expectStatus(get(`/enrollments/${e.id}/agreement`), 200)).body;
  await expectStatus(
    post(`/enrollments/${e.id}/agreement/sign-in-person`, {
      signerName: 'Hand Off',
      signatureImage: SIGNATURE,
      accepted: true,
      contentHash: shown.contentHash,
    }),
    200,
  );
  await expectStatus(post(`/enrollments/${e.id}/activate`), 200);
  return { learnerId: learner.id as string, enrollmentId: e.id as string };
}
const lesson = (over: Record<string, unknown>) => ({
  instructorId: fg.instructors[0]!,
  vehicleId: fg.cars[0]!,
  ...over,
});

describe('a lesson that is charged on its own is invoiced when it is taken', () => {
  it('a refresher lesson costs the price agreed at enrollment and is billed on completion', async () => {
    const { learnerId, enrollmentId } = await activeEnrollment('REFRESHER');
    const booked = (
      await expectStatus(
        post(
          '/lessons',
          lesson({
            lessonType: 'refresher',
            learnerId,
            enrollmentId,
            startsAt: '2027-09-07T03:00:00.000Z',
            endsAt: '2027-09-07T03:45:00.000Z',
          }),
        ),
        201,
      )
    ).body;
    expect(booked).toMatchObject({ billingStatus: 'billable', unitPricePaise: 70_000 });
    // nothing is billed before the lesson happens
    expect((await expectStatus(get(`/invoices?learnerId=${learnerId}`), 200)).body.data).toEqual(
      [],
    );

    setNowForTests(new Date('2027-09-07T02:55:00.000Z')); // just before it
    await expectStatus(
      post(`/lessons/${booked.id}/start`, { startOdometerKm: 1000 }, instructorToken),
      200,
    );
    await expectStatus(
      post(`/lessons/${booked.id}/complete`, { endOdometerKm: 1010 }, instructorToken),
      200,
    );

    const invoices = (await expectStatus(get(`/invoices?learnerId=${learnerId}`), 200)).body.data;
    expect(invoices).toHaveLength(1);
    const inv = (await expectStatus(get(`/invoices/${invoices[0].id}`), 200)).body;
    expect(inv).toMatchObject({ status: 'issued', totalPaise: 70_000, enrollmentId });
    expect(inv.lines).toEqual([
      expect.objectContaining({ lineType: 'refresher_lesson', lineTotalPaise: 70_000 }),
    ]);
    expect((await expectStatus(get(`/lessons/${booked.id}`), 200)).body.billingStatus).toBe(
      'invoiced',
    );

    // and the learner can pay it
    const paid = (
      await expectStatus(post('/payments', { learnerId, amountPaise: 70_000, method: 'cash' }), 201)
    ).body;
    expect(paid.allocations).toEqual([
      expect.objectContaining({ invoiceId: inv.id, amountPaise: 70_000 }),
    ]);
  });
});

describe('a trial lesson moves its enquiry along', () => {
  it('booked, then taken', async () => {
    const enquiry = (
      await expectStatus(
        post('/enquiries', {
          fullName: 'Trial Person',
          phone: uniquePhone(),
          source: 'walk_in',
          dateOfBirth: '1996-01-01',
        }),
        201,
      )
    ).body;
    const learnerId = (await expectStatus(post(`/enquiries/${enquiry.id}/learner`), 201)).body
      .learnerId;

    const trial = (
      await expectStatus(
        post(
          '/lessons',
          lesson({
            lessonType: 'trial',
            learnerId,
            enquiryId: enquiry.id,
            startsAt: '2027-09-08T03:00:00.000Z',
            endsAt: '2027-09-08T03:45:00.000Z',
          }),
        ),
        201,
      )
    ).body;
    expect((await expectStatus(get(`/enquiries/${enquiry.id}`), 200)).body.status).toBe(
      'trial_scheduled',
    );

    setNowForTests(new Date('2027-09-08T02:55:00.000Z'));
    await expectStatus(
      post(`/lessons/${trial.id}/start`, { startOdometerKm: 2000 }, instructorToken),
      200,
    );
    await expectStatus(
      post(`/lessons/${trial.id}/complete`, { endOdometerKm: 2008 }, instructorToken),
      200,
    );
    expect((await expectStatus(get(`/enquiries/${enquiry.id}`), 200)).body.status).toBe(
      'trial_completed',
    );
  });

  it('never blocks the booking when the enquiry has already moved on', async () => {
    const enquiry = (
      await expectStatus(
        post('/enquiries', {
          fullName: 'Late Trial',
          phone: uniquePhone(),
          source: 'walk_in',
          dateOfBirth: '1996-01-01',
        }),
        201,
      )
    ).body;
    const learnerId = (await expectStatus(post(`/enquiries/${enquiry.id}/learner`), 201)).body
      .learnerId;
    await expectStatus(post(`/enquiries/${enquiry.id}/lost`, { reason: 'not_interested' }), 200);
    await expectStatus(
      post(
        '/lessons',
        lesson({
          lessonType: 'trial',
          learnerId,
          enquiryId: enquiry.id,
          startsAt: '2027-09-09T03:00:00.000Z',
          endsAt: '2027-09-09T03:45:00.000Z',
        }),
      ),
      201,
    );
  });
});
