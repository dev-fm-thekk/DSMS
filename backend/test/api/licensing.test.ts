import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { setSmsSender, consoleSms } from '@/integrations/sms';
import { closeAll, connectAs, tenantIds } from '../helpers/db';
import {
  API,
  bearer,
  expectStatus,
  phoneToken,
  staffToken,
  unique,
  uniquePhone,
} from '../helpers/http';

let app: Express;
let ids: { firstgear: string; roadstar: string };
let staff: string;
let manager: string;
let rsOwner: string;
let instructor: string;
let carId: string;
let instructorId: string;
const course: Record<string, { id: string }> = {};

const SIGNATURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

beforeAll(async () => {
  setSmsSender({ send: async () => {} });
  app = createApp();
  ids = await tenantIds();
  staff = await staffToken(app, DEV_USERS.staff.email, 'firstgear');
  manager = await staffToken(app, DEV_USERS.manager.email, 'firstgear');
  rsOwner = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
  instructor = await phoneToken(app, '+919900000101', 'firstgear');
  const admin = await connectAs('platform');
  carId = (
    await admin.query(
      `SELECT id FROM vehicles WHERE tenant_id = $1 AND vehicle_type = 'car' ORDER BY display_name LIMIT 1`,
      [ids.firstgear],
    )
  ).rows[0].id;
  instructorId = (
    await admin.query(
      `SELECT id FROM instructors WHERE tenant_id = $1 ORDER BY employee_code LIMIT 1`,
      [ids.firstgear],
    )
  ).rows[0].id;
  for (const c of (
    await expectStatus(request(app).get(`${base()}/courses`).set(bearer(staff)), 200)
  ).body.courses)
    course[c.code] = c;
});
afterAll(async () => {
  setSmsSender(consoleSms);
  await closeAll();
  await closeDb();
});

const base = (slug = 'firstgear') => `${API}/t/${slug}`;
const get = (token: string, path: string, slug = 'firstgear') =>
  request(app)
    .get(`${base(slug)}${path}`)
    .set(bearer(token));
const post = (token: string, path: string, body: unknown = {}, slug = 'firstgear') =>
  request(app)
    .post(`${base(slug)}${path}`)
    .set(bearer(token))
    .send(body as object);
const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const at = (offset: number, hour = 10) =>
  `${day(offset)}T${String(hour).padStart(2, '0')}:00:00.000Z`;
const licNo = (p: string) => unique(p).toUpperCase().slice(0, 20);

async function newLearner(over: Record<string, unknown> = {}) {
  const phone = uniquePhone();
  const r = await expectStatus(
    post(staff, '/learners', {
      fullName: 'Licence Learner',
      phone,
      dateOfBirth: '1996-04-04',
      ...over,
    }),
    201,
  );
  return { id: r.body.id as string, phone };
}
const journeyFor = async (learnerId: string, enrollmentId: string | null = null) =>
  (
    await expectStatus(
      post(staff, '/licensing/journeys', { learnerId, enrollmentId, licenceClass: 'lmv' }),
      201,
    )
  ).body;
const stage = (id: string, s: string, extra: Record<string, unknown> = {}) =>
  post(staff, `/licensing/journeys/${id}/stage`, { stage: s, ...extra });

/** A learner whose learner licence was issued `daysAgo` days ago (so the driving test can be booked). */
async function withLearnerLicence(daysAgo = 40, enrollmentId: string | null = null) {
  const learner = await newLearner();
  const j = await journeyFor(learner.id, enrollmentId);
  const done = (
    await expectStatus(
      post(staff, `/licensing/journeys/${j.id}/learner-licence`, {
        licenceNumber: licNo('LL'),
        issuedOn: day(-daysAgo),
        issuingRto: 'RTO Pune',
      }),
      201,
    )
  ).body;
  return { learner, journey: done };
}
const dlTest = (journeyId: string, over: Record<string, unknown> = {}) =>
  post(staff, `/licensing/journeys/${journeyId}/dl-tests`, {
    scheduledAt: at(5),
    vehicleId: carId,
    bookTestDayLesson: false,
    ...over,
  });

describe('the journey from documents to driving licence', () => {
  it('walks every stage, keeps a history, and the licences end up recorded', async () => {
    const learner = await newLearner();
    let j = await journeyFor(learner.id);
    expect(j).toMatchObject({
      stage: 'documents_pending',
      licenceClass: 'lmv',
      learnerLicence: null,
      tests: [],
    });

    j = (await expectStatus(stage(j.id, 'documents_verified'), 200)).body;
    j = (await expectStatus(stage(j.id, 'll_applied', { applicationNumber: 'APP-123456' }), 200))
      .body;
    expect(j).toMatchObject({ stage: 'll_applied', llApplicationNumber: 'APP-123456' });

    j = (
      await expectStatus(
        post(staff, `/licensing/journeys/${j.id}/ll-tests`, { scheduledAt: at(3) }),
        201,
      )
    ).body;
    expect(j.stage).toBe('ll_test_scheduled');
    expect(j.tests).toEqual([
      expect.objectContaining({
        type: 'll_online_test',
        attempt: 1,
        result: 'scheduled',
        rtoOffice: 'RTO Pune',
      }),
    ]);

    // passed, with the licence in hand
    const lic = licNo('LL');
    j = (
      await expectStatus(
        post(staff, `/licensing/tests/${j.tests[0].id}/result`, {
          result: 'passed',
          licence: { licenceNumber: lic, issuedOn: day(-40), issuingRto: 'RTO Pune' },
        }),
        200,
      )
    ).body;
    expect(j.stage).toBe('ll_issued');
    expect(j.learnerLicence).toMatchObject({
      kind: 'learner_licence',
      licenceNumber: lic,
      issuedOn: day(-40),
      status: 'active',
      source: 'obtained_via_school',
      classes: ['lmv'],
    });
    // valid for six months from issue
    const expiry = new Date(`${day(-40)}T00:00:00Z`);
    expiry.setUTCMonth(expiry.getUTCMonth() + 6);
    expect(j.learnerLicence.expiresOn).toBe(expiry.toISOString().slice(0, 10));

    // the driving test, in the car chosen
    const booked = (await expectStatus(dlTest(j.id), 201)).body;
    expect(booked.journey.stage).toBe('dl_test_booked');
    expect(booked.test).toMatchObject({
      type: 'dl_driving_test',
      attempt: 1,
      vehicleId: carId,
      result: 'scheduled',
    });
    j = (
      await expectStatus(
        post(staff, `/licensing/tests/${booked.test.id}/result`, { result: 'passed' }),
        200,
      )
    ).body;
    expect(j.stage).toBe('dl_test_passed');

    j = (
      await expectStatus(
        post(staff, `/licensing/journeys/${j.id}/driving-licence`, {
          licenceNumber: licNo('DL'),
          issuedOn: day(0),
          expiresOn: day(7000),
          issuingRto: 'RTO Pune',
        }),
        201,
      )
    ).body;
    expect(j.stage).toBe('dl_issued');
    expect(j.drivingLicence).toMatchObject({ kind: 'driving_licence', status: 'active' });
    const admin = await connectAs('platform');
    const ll = (
      await admin.query(`SELECT status FROM licences WHERE id = $1`, [j.learnerLicence.id])
    ).rows[0];
    expect(ll.status).toBe('superseded'); // the driving licence replaces the learner licence

    expect(j.events.map((e: { to: string }) => e.to)).toEqual([
      'documents_pending',
      'documents_verified',
      'll_applied',
      'll_test_scheduled',
      'll_issued',
      'dl_test_booked',
      'dl_test_passed',
      'dl_issued',
    ]);
  });

  it('a learner who already holds a learner licence joins at the right stage', async () => {
    const learner = await newLearner();
    const j = await journeyFor(learner.id);
    const done = (
      await expectStatus(
        post(staff, `/licensing/journeys/${j.id}/learner-licence`, {
          licenceNumber: licNo('EXT'),
          issuedOn: day(-20),
          source: 'external',
        }),
        201,
      )
    ).body;
    expect(done.stage).toBe('ll_issued');
    expect(done.learnerLicence.source).toBe('external');
    expect(
      (
        await post(staff, `/licensing/journeys/${j.id}/learner-licence`, {
          licenceNumber: licNo('EXT'),
          issuedOn: day(-20),
        })
      ).status,
    ).toBe(409); // already recorded
  });

  it('the learner licence cannot be in the future, already expired, or reuse a number', async () => {
    const learner = await newLearner();
    const j = await journeyFor(learner.id);
    const rec = (body: Record<string, unknown>) =>
      post(staff, `/licensing/journeys/${j.id}/learner-licence`, {
        licenceNumber: licNo('LLX'),
        issuedOn: day(-10),
        ...body,
      });
    expect((await rec({ issuedOn: day(5) })).status).toBe(422);
    expect((await rec({ issuedOn: day(-400) })).status).toBe(422); // six months ago and more: expired
    expect((await rec({ expiresOn: day(-12) })).status).toBe(400); // expires before it was issued
    const used = licNo('USED');
    await expectStatus(rec({ licenceNumber: used }), 201);
    const other = await journeyFor((await newLearner()).id);
    expect(
      (
        await post(staff, `/licensing/journeys/${other.id}/learner-licence`, {
          licenceNumber: used,
          issuedOn: day(-10),
        })
      ).status,
    ).toBe(409);
  });
});

describe('the driving test rules', () => {
  it('not before 30 days after the learner licence, and not after it expires', async () => {
    const { journey } = await withLearnerLicence(10);
    const early = await dlTest(journey.id, { scheduledAt: at(5) }); // only 15 days after issue
    expect(early.status).toBe(422);
    expect(early.body.error.code).toBe('DL_TEST_WINDOW');
    expect(early.body.error.message).toMatch(/earliest driving test date/);
    const fine = await dlTest(journey.id, { scheduledAt: at(25) }); // 35 days after issue
    expect(fine.status).toBe(201);

    const old = await withLearnerLicence(170); // expires in about 10 days
    const late = await dlTest(old.journey.id, { scheduledAt: at(30) });
    expect(late.status).toBe(422);
    expect(late.body.error.code).toBe('DL_TEST_WINDOW');
    expect(late.body.error.message).toMatch(/expires/);
  });

  it('after a failed test the re-test needs a gap; attempts are counted', async () => {
    const { journey } = await withLearnerLicence(60);
    const first = (await expectStatus(dlTest(journey.id, { scheduledAt: at(2) }), 201)).body;
    expect((await dlTest(journey.id, { scheduledAt: at(4) })).status).toBe(422); // one test at a time: the learner is already booked
    const failed = (
      await expectStatus(
        post(staff, `/licensing/tests/${first.test.id}/result`, {
          result: 'failed',
          remarks: 'Missed the mirror check',
        }),
        200,
      )
    ).body;
    expect(failed.stage).toBe('dl_test_failed');
    expect(
      (await post(staff, `/licensing/tests/${first.test.id}/result`, { result: 'passed' })).status,
    ).toBe(409); // already has a result

    const tooSoon = await dlTest(journey.id, { scheduledAt: at(5) });
    expect(tooSoon.status).toBe(422);
    expect(tooSoon.body.error.message).toMatch(/re-test/);
    const second = (await expectStatus(dlTest(journey.id, { scheduledAt: at(12) }), 201)).body;
    expect(second.test.attempt).toBe(2);
    expect(second.journey.stage).toBe('dl_test_booked');
    expect(second.journey.tests.map((t: { result: string }) => t.result)).toEqual([
      'failed',
      'scheduled',
    ]);
  });

  it('a cancelled test sends the learner back to waiting; not turning up counts as a fail', async () => {
    const { journey } = await withLearnerLicence(60);
    const t1 = (await expectStatus(dlTest(journey.id, { scheduledAt: at(2) }), 201)).body.test;
    const back = (
      await expectStatus(
        post(staff, `/licensing/tests/${t1.id}/result`, { result: 'cancelled' }),
        200,
      )
    ).body;
    expect(back.stage).toBe('ll_issued');
    const t2 = (await expectStatus(dlTest(journey.id, { scheduledAt: at(3) }), 201)).body.test;
    expect(t2.attempt).toBe(2);
    const absent = (
      await expectStatus(post(staff, `/licensing/tests/${t2.id}/result`, { result: 'absent' }), 200)
    ).body;
    expect(absent.stage).toBe('dl_test_failed');
  });

  it('takes the car from the enrollment, or the one most used, and says if there is none', async () => {
    // from the enrollment
    const learner = await newLearner();
    const enr = (
      await expectStatus(
        post(staff, '/enrollments', {
          learnerId: learner.id,
          courseId: course.CAR_LEARNER!.id,
          primaryVehicleId: carId,
          primaryInstructorId: instructorId,
        }),
        201,
      )
    ).body;
    const j = await journeyFor(learner.id, enr.id);
    await expectStatus(
      post(staff, `/licensing/journeys/${j.id}/learner-licence`, {
        licenceNumber: licNo('LL'),
        issuedOn: day(-40),
      }),
      201,
    );
    const withEnr = (
      await expectStatus(
        post(staff, `/licensing/journeys/${j.id}/dl-tests`, {
          scheduledAt: at(5),
          bookTestDayLesson: false,
        }),
        201,
      )
    ).body;
    expect(withEnr.test.vehicleId).toBe(carId);

    // nothing to go on
    const bare = await withLearnerLicence(40);
    const none = await post(staff, `/licensing/journeys/${bare.journey.id}/dl-tests`, {
      scheduledAt: at(5),
      bookTestDayLesson: false,
    });
    expect(none.status).toBe(422);
    expect(none.body.error.message).toMatch(/choose the car/i);
  });

  it('booking the test makes the "before the test" instalment fall due', async () => {
    const learner = await newLearner();
    const enr = (
      await expectStatus(
        post(staff, '/enrollments', { learnerId: learner.id, courseId: course.CAR_LEARNER!.id }),
        201,
      )
    ).body;
    const shown = async () =>
      (await expectStatus(get(staff, `/enrollments/${enr.id}/agreement`), 200)).body;
    await expectStatus(
      post(staff, `/enrollments/${enr.id}/agreement`, {
        signer: { relation: 'self' },
        sendSms: false,
      }),
      201,
    );
    await expectStatus(
      post(staff, `/enrollments/${enr.id}/agreement/sign-in-person`, {
        signerName: 'Licence Learner',
        signatureImage: SIGNATURE,
        accepted: true,
        contentHash: (await shown()).contentHash,
      }),
      200,
    );
    await expectStatus(post(staff, `/enrollments/${enr.id}/activate`), 200);
    expect(
      (await expectStatus(get(staff, `/enrollments/${enr.id}`), 200)).body.installments.map(
        (i: { status: string }) => i.status,
      ),
    ).toEqual(['due', 'upcoming']);
    const j = await journeyFor(learner.id, enr.id);
    await expectStatus(
      post(staff, `/licensing/journeys/${j.id}/learner-licence`, {
        licenceNumber: licNo('LL'),
        issuedOn: day(-40),
      }),
      201,
    );
    await expectStatus(
      post(staff, `/licensing/journeys/${j.id}/dl-tests`, {
        scheduledAt: at(5),
        vehicleId: carId,
        bookTestDayLesson: false,
      }),
      201,
    );
    expect(
      (await expectStatus(get(staff, `/enrollments/${enr.id}`), 200)).body.installments.map(
        (i: { status: string }) => i.status,
      ),
    ).toEqual(['due', 'due']);
    const dues = (await expectStatus(get(staff, `/billing/dues?learnerId=${learner.id}`), 200))
      .body;
    expect(dues.items[0].dueNowPaise).toBe(dues.items[0].balancePaise); // the whole balance is now due
  });

  it('reserves the car and instructor on test day with a test-day lesson, or explains why not', async () => {
    const learner = await newLearner();
    const enr = (
      await expectStatus(
        post(staff, '/enrollments', {
          learnerId: learner.id,
          courseId: course.CAR_LEARNER!.id,
          primaryVehicleId: carId,
          primaryInstructorId: instructorId,
        }),
        201,
      )
    ).body;
    const j = await journeyFor(learner.id, enr.id);
    await expectStatus(
      post(staff, `/licensing/journeys/${j.id}/learner-licence`, {
        licenceNumber: licNo('LL'),
        issuedOn: day(-40),
      }),
      201,
    );
    const res = (
      await expectStatus(
        post(staff, `/licensing/journeys/${j.id}/dl-tests`, { scheduledAt: at(5) }),
        201,
      )
    ).body;
    // the test is booked either way; the lesson is made, or the reason is given
    expect(res.test.vehicleId).toBe(carId);
    expect(res.testDayLesson !== null || typeof res.testDayLessonProblem === 'string').toBe(true);

    // no instructor anywhere: the test stands and the answer says no lesson was made
    const bare = await withLearnerLicence(40);
    const none = (
      await expectStatus(
        post(staff, `/licensing/journeys/${bare.journey.id}/dl-tests`, {
          scheduledAt: at(5),
          vehicleId: carId,
        }),
        201,
      )
    ).body;
    expect(none.testDayLesson).toBeNull();
    expect(none.testDayLessonProblem).toMatch(/no instructor/i);
  });
});

describe('the rules of the board', () => {
  it('only the paperwork steps can be set by hand, in order', async () => {
    const j = await journeyFor((await newLearner()).id);
    expect((await stage(j.id, 'll_issued')).status).toBe(400); // done by recording the licence
    expect((await stage(j.id, 'dl_issued')).status).toBe(400);
    expect((await stage(j.id, 'll_applied')).status).toBe(422); // documents first
    await expectStatus(stage(j.id, 'documents_verified'), 200);
    expect(
      (await post(staff, `/licensing/journeys/${j.id}/ll-tests`, { scheduledAt: at(3) })).status,
    ).toBe(422); // apply first
    expect(
      (
        await post(staff, `/licensing/journeys/${j.id}/dl-tests`, {
          scheduledAt: at(40),
          vehicleId: carId,
          bookTestDayLesson: false,
        })
      ).status,
    ).toBe(422); // no learner licence yet
    expect(
      (
        await post(staff, `/licensing/journeys/${j.id}/driving-licence`, {
          licenceNumber: licNo('DL'),
          issuedOn: day(0),
          expiresOn: day(7000),
        })
      ).status,
    ).toBe(422);
    const out = (await expectStatus(stage(j.id, 'withdrawn', { note: 'Moved city' }), 200)).body;
    expect(out.stage).toBe('withdrawn');
    expect((await stage(j.id, 'documents_verified')).status).toBe(422); // finished
  });

  it('one open journey per learner and class; a finished one frees it', async () => {
    const learner = await newLearner();
    const j = await journeyFor(learner.id);
    expect(
      (await post(staff, '/licensing/journeys', { learnerId: learner.id, licenceClass: 'lmv' }))
        .status,
    ).toBe(409);
    expect(
      (await post(staff, '/licensing/journeys', { learnerId: learner.id, licenceClass: 'mcwg' }))
        .status,
    ).toBe(201); // a different class
    await expectStatus(stage(j.id, 'withdrawn'), 200);
    await journeyFor(learner.id);
  });

  it('a learner licence test failure goes back to booking another', async () => {
    const j0 = await journeyFor((await newLearner()).id);
    await expectStatus(stage(j0.id, 'documents_verified'), 200);
    await expectStatus(stage(j0.id, 'll_applied'), 200);
    const booked = (
      await expectStatus(
        post(staff, `/licensing/journeys/${j0.id}/ll-tests`, { scheduledAt: at(2) }),
        201,
      )
    ).body;
    const failed = (
      await expectStatus(
        post(staff, `/licensing/tests/${booked.tests[0].id}/result`, { result: 'failed' }),
        200,
      )
    ).body;
    expect(failed.stage).toBe('ll_test_failed');
    const again = (
      await expectStatus(
        post(staff, `/licensing/journeys/${j0.id}/ll-tests`, { scheduledAt: at(9) }),
        201,
      )
    ).body;
    expect(again.tests.map((t: { attempt: number }) => t.attempt)).toEqual([1, 2]);
    // a pass without the licence number yet keeps waiting at the same stage
    const waiting = (
      await expectStatus(
        post(staff, `/licensing/tests/${again.tests[1].id}/result`, { result: 'passed' }),
        200,
      )
    ).body;
    expect(waiting.stage).toBe('ll_test_scheduled');
    const issued = (
      await expectStatus(
        post(staff, `/licensing/journeys/${j0.id}/learner-licence`, {
          licenceNumber: licNo('LL'),
          issuedOn: day(-1),
        }),
        201,
      )
    ).body;
    expect(issued.stage).toBe('ll_issued');
  });

  it('the board lists journeys and counts them by stage', async () => {
    const a = await journeyFor((await newLearner()).id);
    await expectStatus(stage(a.id, 'documents_verified'), 200);
    const board = (await expectStatus(get(staff, '/licensing/journeys'), 200)).body;
    expect(board.counts.documents_verified).toBeGreaterThanOrEqual(1);
    const only = (
      await expectStatus(get(staff, '/licensing/journeys?stage=documents_verified'), 200)
    ).body;
    expect(only.data.every((x: { stage: string }) => x.stage === 'documents_verified')).toBe(true);
    expect(only.data.find((x: { id: string }) => x.id === a.id)).toMatchObject({
      learner: { fullName: 'Licence Learner' },
      nextTestAt: null,
    });
    const one = (
      await expectStatus(get(staff, `/licensing/journeys?learnerId=${a.learner.id}`), 200)
    ).body;
    expect(one.data).toHaveLength(1);
    const openOnly = (await expectStatus(get(staff, '/licensing/journeys?open=true'), 200)).body;
    expect(
      openOnly.data.some((x: { stage: string }) => ['dl_issued', 'withdrawn'].includes(x.stage)),
    ).toBe(false);
  });
});

describe('fees and expiry', () => {
  it("bills the school's fee with GST and government fees without", async () => {
    const { journey, learner } = await withLearnerLicence(40);
    const inv = (
      await expectStatus(
        post(staff, `/licensing/journeys/${journey.id}/invoice`, {
          lines: [
            {
              kind: 'service_fee',
              description: 'Licence application service',
              amountPaise: 118_000,
            },
            { kind: 'government_fee', description: 'RTO test fee', amountPaise: 50_000 },
          ],
        }),
        201,
      )
    ).body;
    expect(inv).toMatchObject({
      status: 'issued',
      learner: { id: learner.id },
      totalPaise: 168_000,
      nonTaxablePaise: 50_000,
      taxableValuePaise: 100_000,
      cgstPaise: 9_000,
      sgstPaise: 9_000,
    });
    expect(inv.lines.map((l: { lineType: string }) => l.lineType)).toEqual([
      'licence_service_fee',
      'government_fee',
    ]);
  });

  it('lists licences that are about to run out, soonest first', async () => {
    const soon = await withLearnerLicence(172); // six months from 172 days ago: about 10 days left
    const later = await withLearnerLicence(100);
    const list = (await expectStatus(get(staff, '/licensing/expiring?days=30'), 200)).body.data;
    const mine = list.find((l: { learner: { id: string } }) => l.learner.id === soon.learner.id);
    expect(mine).toMatchObject({ kind: 'learner_licence', status: 'active' });
    expect(mine.daysLeft).toBeGreaterThanOrEqual(5);
    expect(mine.daysLeft).toBeLessThanOrEqual(15);
    expect(list.some((l: { learner: { id: string } }) => l.learner.id === later.learner.id)).toBe(
      false,
    ); // plenty of time
    const days = list.map((l: { daysLeft: number }) => l.daysLeft);
    expect(days).toEqual([...days].sort((a, b) => a - b));
    expect((await get(staff, '/licensing/expiring?days=0')).status).toBe(400);
  });
});

describe('who may do what, and isolation', () => {
  it('learners see their own journey, staff do the work, other schools see nothing', async () => {
    const phone = uniquePhone();
    const learner = await newLearner({ phone });
    await expectStatus(post(staff, `/learners/${learner.id}/invite`), 200);
    const token = await phoneToken(app, phone, 'firstgear');
    const j = await journeyFor(learner.id);
    const strangerJourney = await journeyFor((await newLearner()).id);

    expect((await expectStatus(get(token, `/licensing/journeys/${j.id}`), 200)).body.id).toBe(j.id);
    expect((await get(token, `/licensing/journeys/${strangerJourney.id}`)).status).toBe(404);
    expect(
      (await expectStatus(get(token, '/licensing/journeys'), 200)).body.data.map(
        (x: { id: string }) => x.id,
      ),
    ).toEqual([j.id]);
    expect(
      (await post(token, `/licensing/journeys/${j.id}/stage`, { stage: 'withdrawn' })).status,
    ).toBe(403);
    expect(
      (await post(token, '/licensing/journeys', { learnerId: learner.id, licenceClass: 'mcwg' }))
        .status,
    ).toBe(403);

    expect((await expectStatus(get(instructor, `/licensing/journeys/${j.id}`), 200)).body.id).toBe(
      j.id,
    ); // instructors can look
    expect(
      (await post(instructor, `/licensing/journeys/${j.id}/stage`, { stage: 'withdrawn' })).status,
    ).toBe(403);
    expect((await request(app).get(`${base()}/licensing/journeys`)).status).toBe(401);

    const other = (path: string) => get(rsOwner, path, 'roadstar');
    expect((await other(`/licensing/journeys/${j.id}`)).status).toBe(404);
    expect(
      (await post(rsOwner, `/licensing/journeys/${j.id}/stage`, { stage: 'withdrawn' }, 'roadstar'))
        .status,
    ).toBe(404);
    expect(
      (
        await post(
          rsOwner,
          '/licensing/journeys',
          { learnerId: learner.id, licenceClass: 'lmv' },
          'roadstar',
        )
      ).status,
    ).toBe(404);
    expect(
      (await expectStatus(other('/licensing/journeys'), 200)).body.data.map(
        (x: { id: string }) => x.id,
      ),
    ).not.toContain(j.id);
    expect((await get(manager, `/licensing/journeys/${j.id}`)).status).toBe(200);
  });
});
