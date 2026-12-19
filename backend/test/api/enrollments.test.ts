import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { setSmsSender, consoleSms } from '@/integrations/sms';
import { onEnrollmentEvent, type EnrollmentEvent } from '@/modules/enrollments';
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

/** Today in the school's own calendar (India), not UTC: between 18:30 and midnight UTC the two differ. */
const schoolDay = (daysAgo = 0): string =>
  new Date(Date.now() - daysAgo * 86_400_000 + 5.5 * 3_600_000).toISOString().slice(0, 10);

let app: Express;
let ids: { firstgear: string; roadstar: string };
let staff: string; // office_staff
let manager: string;
let owner: string;
let rsOwner: string;
let sunil: string; // guardian of Aarav
let instructor: string;
let aaravId: string;
let instructorId: string;
const course: Record<string, { id: string; pricePaise: number; validityDays: number | null }> = {};
const sms: { to: string; text: string }[] = [];
const events: EnrollmentEvent[] = [];

// a real 1x1 PNG, drawn as a "signature"
const SIGNATURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

beforeAll(async () => {
  setSmsSender({ send: async (to, text) => void sms.push({ to, text }) });
  onEnrollmentEvent(async (_tx, _actor, e) => void events.push(e));
  app = createApp();
  ids = await tenantIds();
  staff = await staffToken(app, DEV_USERS.staff.email, 'firstgear');
  manager = await staffToken(app, DEV_USERS.manager.email, 'firstgear');
  owner = await staffToken(app, DEV_USERS.owner.email, 'firstgear');
  rsOwner = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
  sunil = await phoneToken(app, DEV_USERS.guardian.phone, 'firstgear');
  instructor = await phoneToken(app, '+919900000101', 'firstgear');
  const admin = await connectAs('platform');
  aaravId = (
    await admin.query(`SELECT id FROM learners WHERE tenant_id = $1 AND phone = $2`, [
      ids.firstgear,
      DEV_USERS.learner.phone,
    ])
  ).rows[0].id;
  instructorId = (
    await admin.query(
      `SELECT id FROM instructors WHERE tenant_id = $1 ORDER BY employee_code LIMIT 1`,
      [ids.firstgear],
    )
  ).rows[0].id;
  const cs = await expectStatus(request(app).get(`${base()}/courses`).set(bearer(owner)), 200);
  for (const c of cs.body.courses) course[c.code] = c;
});
afterAll(async () => {
  setSmsSender(consoleSms);
  // archive the courses these tests made (other test files expect only the starter courses)
  for (const [slug, token] of [
    ['firstgear', owner],
    ['roadstar', rsOwner],
  ] as const) {
    const all = await request(app)
      .get(`${base(slug)}/courses`)
      .query({ includeInactive: true })
      .set(bearer(token));
    for (const c of (all.body.courses ?? []) as {
      id: string;
      code: string;
      archivedAt: string | null;
    }[]) {
      if (!c.archivedAt && /^(SNAP|OLD|KID|PL)_/.test(c.code)) {
        await request(app)
          .delete(`${base(slug)}/courses/${c.id}`)
          .set(bearer(token));
      }
    }
  }
  await closeAll();
  await closeDb();
});

const base = (slug = 'firstgear') => `${API}/t/${slug}`;
const url = (tail = '', slug = 'firstgear') => `${base(slug)}/enrollments${tail}`;
const publicLink = (slug: string, token: string, tail = '') =>
  `${API}/public/schools/${slug}/agreements/${token}${tail}`;
const tokenOf = (signUrl: string) => signUrl.split('/').at(-1)!;

async function newLearner(
  over: Record<string, unknown> = {},
): Promise<{ id: string; phone: string }> {
  const phone = uniquePhone();
  const r = await expectStatus(
    request(app)
      .post(`${base()}/learners`)
      .set(bearer(staff))
      .send({ fullName: 'Enrol Learner', phone, dateOfBirth: '1996-04-04', ...over }),
    201,
  );
  return { id: r.body.id, phone };
}
const post = (token: string, path: string, body: unknown = {}) =>
  request(app)
    .post(url(path))
    .set(bearer(token))
    .send(body as object);
async function draft(
  learnerId: string,
  code = 'TWO_WHEELER',
  over: Record<string, unknown> = {},
  token = staff,
) {
  return (
    await expectStatus(post(token, '', { learnerId, courseId: course[code]!.id, ...over }), 201)
  ).body;
}
async function sendAgreement(
  enrollmentId: string,
  signer: Record<string, unknown> = { relation: 'self' },
) {
  const r = await expectStatus(post(staff, `/${enrollmentId}/agreement`, { signer }), 201);
  return { ...r.body, token: tokenOf(r.body.signUrl) as string };
}
async function signByLink(slug: string, token: string, over: Record<string, unknown> = {}) {
  const v = await expectStatus(request(app).get(publicLink(slug, token)), 200);
  await expectStatus(
    request(app)
      .post(publicLink(slug, token, '/otp'))
      .send({}),
    200,
  );
  return request(app)
    .post(publicLink(slug, token, '/sign'))
    .send({
      signerName: 'Signer Name',
      signatureImage: SIGNATURE,
      accepted: true,
      contentHash: v.body.contentHash,
      code: '123456',
      ...over,
    });
}
/** a signed, ready-to-activate enrollment */
async function signedDraft(code = 'TWO_WHEELER', over: Record<string, unknown> = {}) {
  const l = await newLearner();
  const e = await draft(l.id, code, over);
  const a = await sendAgreement(e.id);
  await expectStatus(signByLink('firstgear', a.token), 200);
  return { learner: l, enrollment: e, ...a };
}
const get = (token: string, id: string) =>
  request(app)
    .get(url(`/${id}`))
    .set(bearer(token));

describe('starting an enrollment', () => {
  it('copies the course as it is today: price, extra-lesson price and what is included', async () => {
    const l = await newLearner();
    const e = await draft(l.id, 'TWO_WHEELER');
    expect(e).toMatchObject({
      status: 'draft',
      listPricePaise: 350_000,
      discountPaise: 0,
      netPricePaise: 350_000,
      paymentPlan: 'split_50_50',
      learner: { id: l.id },
      course: { code: 'TWO_WHEELER', pricingModel: 'package' },
      agreement: null,
      enrolledAt: null,
    });
    expect(e.code).toMatch(/^E/);
    expect(e.entitlements.length).toBeGreaterThan(0);
    expect(e.installments).toEqual([
      expect.objectContaining({
        sequenceNo: 1,
        trigger: 'on_enrollment',
        amountPaise: 175_000,
        status: 'upcoming',
      }),
      expect.objectContaining({
        sequenceNo: 2,
        trigger: 'before_dl_test',
        amountPaise: 175_000,
        status: 'upcoming',
      }),
    ]);
  });

  it('later price changes never touch an existing enrollment', async () => {
    const code = unique('SNAP_')
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '');
    const made = await expectStatus(
      request(app)
        .post(`${base()}/courses`)
        .set(bearer(owner))
        .send({
          code,
          name: 'Snapshot Course',
          vehicleType: 'car',
          pricingModel: 'package',
          pricePaise: 200_000,
          extraLessonPricePaise: 30_000,
          lessonDurationMinutes: 30,
          components: [{ type: 'practical_lesson', quantity: 8, durationMinutes: 30 }],
        }),
      201,
    );
    const l = await newLearner();
    const e = (
      await expectStatus(post(staff, '', { learnerId: l.id, courseId: made.body.id }), 201)
    ).body;
    await expectStatus(
      request(app)
        .patch(`${base()}/courses/${made.body.id}`)
        .set(bearer(owner))
        .send({
          pricePaise: 999_900,
          components: [{ type: 'practical_lesson', quantity: 2, durationMinutes: 30 }],
        }),
      200,
    );
    const again = (await expectStatus(get(staff, e.id), 200)).body;
    expect(again.listPricePaise).toBe(200_000);
    expect(again.extraLessonPricePaise).toBe(30_000);
    expect(again.entitlements).toEqual([
      { type: 'practical_lesson', quantityTotal: 8, durationMinutes: 30 },
    ]);
  });

  it('builds the schedule for every plan; an odd amount still adds up to the paisa', async () => {
    const l = await newLearner();
    const full = await draft(l.id, 'TWO_WHEELER', { paymentPlan: 'full_upfront' });
    expect(full.installments).toEqual([
      expect.objectContaining({ trigger: 'on_enrollment', amountPaise: 350_000 }),
    ]);

    const l2 = await newLearner();
    const odd = await draft(l2.id, 'TWO_WHEELER', {
      discountPaise: 1,
      discountReason: 'Rounding test',
    });
    expect(odd.netPricePaise).toBe(349_999);
    expect(odd.installments.map((i: { amountPaise: number }) => i.amountPaise)).toEqual([
      174_999, 175_000,
    ]);

    const l3 = await newLearner();
    const custom = await draft(l3.id, 'TWO_WHEELER', {
      paymentPlan: 'custom',
      installments: [
        { label: 'Booking', amountPaise: 100_000, trigger: 'on_enrollment' },
        { label: 'Mid-way', amountPaise: 150_000, trigger: 'fixed_date', dueDate: '2030-01-15' },
        { label: 'Before test', amountPaise: 100_000, trigger: 'before_dl_test' },
      ],
    });
    expect(custom.installments).toHaveLength(3);
    expect(custom.installments[1]).toMatchObject({ trigger: 'fixed_date', dueDate: '2030-01-15' });
  });

  it('refuses a custom schedule that does not add up, and bad input', async () => {
    const l = await newLearner();
    const short = await post(staff, '', {
      learnerId: l.id,
      courseId: course.TWO_WHEELER!.id,
      paymentPlan: 'custom',
      installments: [{ label: 'Only', amountPaise: 100_000, trigger: 'on_enrollment' }],
    });
    expect(short.status).toBe(422);
    expect(short.body.error.details).toMatchObject({
      installmentsTotalPaise: 100_000,
      amountPayablePaise: 350_000,
    });

    const bad = async (over: Record<string, unknown>) =>
      (await post(staff, '', { learnerId: l.id, courseId: course.TWO_WHEELER!.id, ...over }))
        .status;
    expect(await bad({ discountPaise: 5000 })).toBe(400); // a discount needs a reason
    expect(
      await bad({
        paymentPlan: 'split_50_50',
        installments: [{ label: 'x', amountPaise: 1, trigger: 'on_enrollment' }],
      }),
    ).toBe(400);
    expect(await bad({ paymentPlan: 'custom' })).toBe(400);
    expect(
      await bad({
        paymentPlan: 'custom',
        installments: [{ label: 'x', amountPaise: 350_000, trigger: 'fixed_date' }],
      }),
    ).toBe(400); // no date
    expect(await bad({ discountPaise: 999_999_999, discountReason: 'too much' })).toBe(422);
    expect(await bad({ courseId: 'nope' })).toBe(400);
  });

  it('pay-as-you-go: nothing up front; every lesson is charged at the per-lesson price', async () => {
    const l = await newLearner();
    const e = await draft(l.id, 'REFRESHER');
    expect(e).toMatchObject({
      listPricePaise: 0,
      netPricePaise: 0,
      extraLessonPricePaise: 70_000,
      paymentPlan: 'full_upfront',
      installments: [],
    });
    const l2 = await newLearner();
    const withDiscount = await post(staff, '', {
      learnerId: l2.id,
      courseId: course.REFRESHER!.id,
      discountPaise: 100,
      discountReason: 'x y z',
    });
    expect(withDiscount.status).toBe(422);
  });

  it('checks minimum age and needs a date of birth', async () => {
    const young = await newLearner({
      dateOfBirth: new Date(Date.now() - 16 * 365.25 * 86_400_000).toISOString().slice(0, 10),
    });
    const tooYoung = await post(staff, '', {
      learnerId: young.id,
      courseId: course.CAR_LEARNER!.id,
    });
    expect(tooYoung.status).toBe(422);
    expect(tooYoung.body.error.details).toMatchObject({ minAgeYears: expect.any(Number) });
    const noDob = await newLearner({ dateOfBirth: null });
    const res = await post(staff, '', { learnerId: noDob.id, courseId: course.TWO_WHEELER!.id });
    expect(res.status).toBe(422);
    expect(res.body.error.message).toMatch(/date of birth/i);
  });

  it('one open enrollment per learner per course; a cancelled one frees the course', async () => {
    const l = await newLearner();
    const first = await draft(l.id);
    const dup = await post(staff, '', { learnerId: l.id, courseId: course.TWO_WHEELER!.id });
    expect(dup.status).toBe(409);
    expect(dup.body.error.details).toMatchObject({ enrollmentId: first.id });
    await expectStatus(post(staff, `/${first.id}/cancel`, { reason: 'Changed mind' }), 200);
    await draft(l.id); // fine now
  });

  it('refuses archived courses, unknown learners, and a pickup address that is not theirs', async () => {
    const l = await newLearner();
    const other = await newLearner({ address: { line1: '5 Some Road', pincode: '411045' } });
    const otherAddress = (
      await expectStatus(request(app).get(`${base()}/learners/${other.id}`).set(bearer(staff)), 200)
    ).body.addresses[0].id;
    expect(
      (
        await post(staff, '', {
          learnerId: l.id,
          courseId: course.TWO_WHEELER!.id,
          pickupAddressId: otherAddress,
        })
      ).status,
    ).toBe(422);
    expect(
      (
        await post(staff, '', {
          learnerId: '00000000-0000-4000-8000-000000000000',
          courseId: course.TWO_WHEELER!.id,
        })
      ).status,
    ).toBe(404);

    const code = unique('OLD_')
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '');
    const c = await expectStatus(
      request(app)
        .post(`${base()}/courses`)
        .set(bearer(owner))
        .send({
          code,
          name: 'Old',
          vehicleType: 'car',
          pricingModel: 'package',
          pricePaise: 100_000,
          extraLessonPricePaise: 10_000,
          lessonDurationMinutes: 30,
          components: [{ type: 'practical_lesson', quantity: 2, durationMinutes: 30 }],
        }),
      201,
    );
    await expectStatus(
      request(app).delete(`${base()}/courses/${c.body.id}`).set(bearer(owner)),
      204,
    );
    expect((await post(staff, '', { learnerId: l.id, courseId: c.body.id })).status).toBe(404);
  });
});

describe('editing', () => {
  it('a draft can change its discount and plan; the schedule is rebuilt; stale edits are refused', async () => {
    const l = await newLearner();
    const e = await draft(l.id);
    const res = await expectStatus(
      request(app)
        .patch(url(`/${e.id}`))
        .set(bearer(staff))
        .set('If-Match', String(e.version))
        .send({ discountPaise: 50_000, discountReason: 'Early bird' }),
      200,
    );
    expect(res.body).toMatchObject({
      netPricePaise: 300_000,
      discountReason: 'Early bird',
      version: e.version + 1,
    });
    expect(res.body.installments.map((i: { amountPaise: number }) => i.amountPaise)).toEqual([
      150_000, 150_000,
    ]);

    const stale = await request(app)
      .patch(url(`/${e.id}`))
      .set(bearer(staff))
      .set('If-Match', String(e.version))
      .send({ paymentPlan: 'full_upfront' });
    expect(stale.status).toBe(412);
    expect(stale.body.error.code).toBe('VERSION_MISMATCH');

    // removing the discount clears its reason; only what was sent changes
    const cleared = await expectStatus(
      request(app)
        .patch(url(`/${e.id}`))
        .set(bearer(staff))
        .send({ discountPaise: 0 }),
      200,
    );
    expect(cleared.body).toMatchObject({
      discountPaise: 0,
      discountReason: null,
      netPricePaise: 350_000,
    });
    expect(
      (
        await request(app)
          .patch(url(`/${e.id}`))
          .set(bearer(staff))
          .send({})
      ).status,
    ).toBe(400);
  });

  it('changing the terms voids an agreement link that was already sent; the signed one is locked', async () => {
    const l = await newLearner();
    const e = await draft(l.id);
    const a = await sendAgreement(e.id);
    await expectStatus(
      request(app)
        .patch(url(`/${e.id}`))
        .set(bearer(staff))
        .send({ paymentPlan: 'full_upfront' }),
      200,
    );
    expect((await request(app).get(publicLink('firstgear', a.token))).status).toBe(404); // the old link is dead
    const again = await sendAgreement(e.id);
    await expectStatus(signByLink('firstgear', again.token), 200);
    const locked = await request(app)
      .patch(url(`/${e.id}`))
      .set(bearer(staff))
      .send({ discountPaise: 100, discountReason: 'late' });
    expect(locked.status).toBe(422);
    expect(locked.body.error.message).toMatch(/signed/i);
  });

  it('once running, only the instructor, vehicle and pickup can change', async () => {
    const s = await signedDraft();
    await expectStatus(post(manager, `/${s.enrollment.id}/activate`), 200);
    const ok = await expectStatus(
      request(app)
        .patch(url(`/${s.enrollment.id}`))
        .set(bearer(staff))
        .send({ primaryInstructorId: instructorId }),
      200,
    );
    expect(ok.body.primaryInstructorId).toBe(instructorId);
    expect(
      (
        await request(app)
          .patch(url(`/${s.enrollment.id}`))
          .set(bearer(staff))
          .send({ paymentPlan: 'full_upfront' })
      ).status,
    ).toBe(422);
  });
});

describe('the agreement', () => {
  it('goes to the learner by SMS with a link; the page shows the exact numbers and a fingerprint', async () => {
    const l = await newLearner();
    const e = await draft(l.id, 'TWO_WHEELER', {
      discountPaise: 50_000,
      discountReason: 'Referral',
    });
    sms.length = 0;
    const a = await sendAgreement(e.id);
    expect(a.smsSent).toBe(true);
    expect(sms.at(-1)).toMatchObject({ to: l.phone });
    expect(sms.at(-1)!.text).toContain(a.signUrl);

    const page = (await expectStatus(request(app).get(publicLink('firstgear', a.token)), 200)).body;
    expect(page).toMatchObject({
      status: 'pending',
      learnerName: 'Enrol Learner',
      signer: { relation: 'self' },
    });
    expect(page.contentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(page.signer.phoneHint).toMatch(/^•+\d{3}$/);
    const text = JSON.stringify(page.sections);
    expect(text).toContain('Rs. 3,500.00'); // course fee
    expect(text).toContain('Rs. 500.00'); // discount
    expect(text).toContain('Rs. 3,000.00'); // payable
    expect(text).toContain('Rs. 1,500.00'); // each half
  });

  it('a school can hand over the link without SMS', async () => {
    const l = await newLearner();
    const e = await draft(l.id);
    sms.length = 0;
    const r = await expectStatus(
      post(staff, `/${e.id}/agreement`, { signer: { relation: 'self' }, sendSms: false }),
      201,
    );
    expect(r.body).toMatchObject({ smsSent: false });
    expect(sms).toHaveLength(0);
    expect(r.body.signUrl).toContain('/t/firstgear/sign/');
  });

  it('a minor cannot sign for themselves; only a linked guardian can sign for them', async () => {
    const fifteen = new Date(Date.now() - 17 * 365.25 * 86_400_000).toISOString().slice(0, 10);
    const l = await newLearner({
      dateOfBirth: fifteen,
      guardian: {
        fullName: 'Parent One',
        phone: uniquePhone(),
        relationship: 'father',
        isPayer: true,
        isPrimaryContact: true,
      },
    });
    const code = unique('KID_')
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '');
    const youth = await expectStatus(
      request(app)
        .post(`${base()}/courses`)
        .set(bearer(owner))
        .send({
          code,
          name: 'Youth Scooter',
          vehicleType: 'scooter',
          pricingModel: 'package',
          pricePaise: 100_000,
          extraLessonPricePaise: 10_000,
          lessonDurationMinutes: 30,
          minAgeYears: 16,
          components: [{ type: 'practical_lesson', quantity: 4, durationMinutes: 30 }],
        }),
      201,
    );
    const e = (
      await expectStatus(post(staff, '', { learnerId: l.id, courseId: youth.body.id }), 201)
    ).body;
    expect((await post(staff, `/${e.id}/agreement`, { signer: { relation: 'self' } })).status).toBe(
      422,
    );
    const guardianId = (
      await expectStatus(request(app).get(`${base()}/learners/${l.id}`).set(bearer(staff)), 200)
    ).body.guardians[0].guardianId;
    const stranger = await newLearner({
      guardian: {
        fullName: 'Other Parent',
        phone: uniquePhone(),
        relationship: 'mother',
        isPayer: true,
        isPrimaryContact: true,
      },
    });
    const strangerGuardian = (
      await expectStatus(
        request(app).get(`${base()}/learners/${stranger.id}`).set(bearer(staff)),
        200,
      )
    ).body.guardians[0].guardianId;
    expect(
      (
        await post(staff, `/${e.id}/agreement`, {
          signer: { relation: 'guardian', guardianId: strangerGuardian },
        })
      ).status,
    ).toBe(422);
    const ok = await sendAgreement(e.id, { relation: 'guardian', guardianId });
    const page = (await expectStatus(request(app).get(publicLink('firstgear', ok.token)), 200))
      .body;
    expect(page.signer).toMatchObject({ relation: 'guardian', name: 'Parent One' });
  });

  it('signing from the link needs the one-time code; a wrong code is refused, the right one signs', async () => {
    const l = await newLearner();
    const e = await draft(l.id);
    const a = await sendAgreement(e.id);
    const wrong = await signByLink('firstgear', a.token, { code: '000000' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe('OTP_INVALID');
    const done = await expectStatus(signByLink('firstgear', a.token), 200);
    expect(done.body.status).toBe('signed');

    const enrollment = (await expectStatus(get(staff, e.id), 200)).body;
    expect(enrollment.agreement).toMatchObject({
      status: 'signed',
      signerName: 'Signer Name',
      signerRelation: 'self',
      otpVerified: true,
    });
    // the text is no longer served: the signed PDF is the record
    const after = (await expectStatus(request(app).get(publicLink('firstgear', a.token)), 200))
      .body;
    expect(after).toMatchObject({ status: 'signed', sections: [] });
    // and nobody can sign it twice
    expect(
      (
        await request(app)
          .post(publicLink('firstgear', a.token, '/otp'))
          .send({})
      ).status,
    ).toBe(409);
    const again = await request(app)
      .post(publicLink('firstgear', a.token, '/sign'))
      .send({
        signerName: 'Signer Name',
        signatureImage: SIGNATURE,
        accepted: true,
        contentHash: after.contentHash,
        code: '123456',
      });
    expect(again.status).toBe(409);
  });

  it('refuses a signature for text that changed, a missing tick, and a made-up link', async () => {
    const l = await newLearner();
    const e = await draft(l.id);
    const a = await sendAgreement(e.id);
    await expectStatus(
      request(app)
        .post(publicLink('firstgear', a.token, '/otp'))
        .send({}),
      200,
    );
    const sign = (over: Record<string, unknown>) =>
      request(app)
        .post(publicLink('firstgear', a.token, '/sign'))
        .send({
          signerName: 'X Y',
          signatureImage: SIGNATURE,
          accepted: true,
          contentHash: 'a'.repeat(64),
          code: '123456',
          ...over,
        });
    expect((await sign({})).status).toBe(409); // not the text they were shown
    expect((await sign({ accepted: false })).status).toBe(400);
    expect((await sign({ signatureImage: 'data:image/jpeg;base64,AAAA' })).status).toBe(400);
    const fake = 'x'.repeat(43);
    expect((await request(app).get(publicLink('firstgear', fake))).status).toBe(404);
    expect(
      (
        await request(app)
          .post(publicLink('firstgear', fake, '/otp'))
          .send({})
      ).status,
    ).toBe(404);
  });

  it('an unreadable signature image is refused, not stored', async () => {
    const l = await newLearner();
    const a = await sendAgreement((await draft(l.id)).id);
    const notPng =
      'data:image/png;base64,' + Buffer.from('this is not an image at all').toString('base64');
    const res = await signByLink('firstgear', a.token, { signatureImage: notPng });
    expect([400, 415]).toContain(res.status);
  });

  it('keeps a signed PDF on the learner record, and staff can download it', async () => {
    const s = await signedDraft();
    const docs = (
      await expectStatus(
        request(app).get(`${base()}/learners/${s.learner.id}/documents`).set(bearer(staff)),
        200,
      )
    ).body;
    const list = Array.isArray(docs) ? docs : docs.documents;
    expect(list).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'signed_enrollment_form',
          status: 'verified',
          mimeType: 'application/pdf',
        }),
      ]),
    );

    const link = (
      await expectStatus(
        request(app)
          .get(url(`/${s.enrollment.id}/agreement/pdf`))
          .set(bearer(staff)),
        200,
      )
    ).body;
    const file = await expectStatus(
      request(app).get(new URL(link.url).pathname + new URL(link.url).search),
      200,
    );
    expect(file.headers['content-type']).toMatch(/application\/pdf/);
    expect(Buffer.from(file.body).subarray(0, 5).toString()).toBe('%PDF-');
    expect(Buffer.from(file.body).length).toBeGreaterThan(1500);
  });

  it('the learner signs in their own app; only the person it is addressed to can', async () => {
    const phone = uniquePhone();
    const l = await newLearner({
      phone,
      guardian: {
        fullName: 'P Parent',
        phone: uniquePhone(),
        relationship: 'father',
        isPayer: true,
        isPrimaryContact: true,
      },
    });
    await expectStatus(
      request(app).post(`${base()}/learners/${l.id}/invite`).set(bearer(staff)),
      200,
    );
    const learnerToken = await phoneToken(app, phone, 'firstgear');
    const e = await draft(l.id);
    await sendAgreement(e.id);

    const shown = await expectStatus(
      request(app)
        .get(url(`/${e.id}/agreement`))
        .set(bearer(learnerToken)),
      200,
    );
    expect(shown.body.sections.length).toBeGreaterThan(3);
    const body = {
      signerName: 'Enrol Learner',
      signatureImage: SIGNATURE,
      accepted: true,
      contentHash: shown.body.contentHash,
    };
    // the learner can see it but a staff-only action is closed to them
    expect((await post(learnerToken, `/${e.id}/activate`)).status).toBe(403);
    expect((await post(learnerToken, `/${e.id}/agreement/sign-in-person`, body)).status).toBe(403);
    expect((await post(sunil, `/${e.id}/agreement/sign`, body)).status).toBe(404); // not their child
    const signed = await expectStatus(post(learnerToken, `/${e.id}/agreement/sign`, body), 200);
    expect(signed.body.status).toBe('signed');
    expect((await expectStatus(get(staff, e.id), 200)).body.agreement).toMatchObject({
      status: 'signed',
      otpVerified: true,
    });
  });

  it('at the desk, staff record a signature in person; it is marked as not phone-verified', async () => {
    const l = await newLearner();
    const e = await draft(l.id);
    await sendAgreement(e.id);
    const shown = (
      await expectStatus(
        request(app)
          .get(url(`/${e.id}/agreement`))
          .set(bearer(staff)),
        200,
      )
    ).body;
    const res = await expectStatus(
      post(staff, `/${e.id}/agreement/sign-in-person`, {
        signerName: 'Enrol Learner',
        signatureImage: SIGNATURE,
        accepted: true,
        contentHash: shown.contentHash,
      }),
      200,
    );
    expect(res.body.status).toBe('signed');
    expect((await expectStatus(get(staff, e.id), 200)).body.agreement).toMatchObject({
      status: 'signed',
      otpVerified: false,
    });
  });

  it('is not available for a cancelled enrollment, and a signed one cannot be re-sent', async () => {
    const s = await signedDraft();
    expect(
      (await post(staff, `/${s.enrollment.id}/agreement`, { signer: { relation: 'self' } })).status,
    ).toBe(409);
    const l = await newLearner();
    const e = await draft(l.id);
    await sendAgreement(e.id);
    await expectStatus(post(staff, `/${e.id}/cancel`, { reason: 'Moved city' }), 200);
    expect((await post(staff, `/${e.id}/agreement`, { signer: { relation: 'self' } })).status).toBe(
      422,
    );
  });
});

describe('activation', () => {
  it('shows what is missing before activation, and refuses until the form is signed', async () => {
    const l = await newLearner();
    const e = await draft(l.id);
    const r = (
      await expectStatus(
        request(app)
          .get(url(`/${e.id}/readiness`))
          .set(bearer(staff)),
        200,
      )
    ).body;
    expect(r.ready).toBe(false);
    expect(r.checks.find((c: { key: string }) => c.key === 'agreement')).toMatchObject({
      ok: false,
      blocking: true,
    });
    expect(r.checks.find((c: { key: string }) => c.key === 'documents')).toMatchObject({
      ok: false,
      blocking: false,
    }); // does not block
    const res = await post(staff, `/${e.id}/activate`);
    expect(res.status).toBe(422);
    expect(res.body.error.message).toMatch(/form signed/i);
    expect(res.body.error.details.checks).toBeInstanceOf(Array);
  });

  it('activates: learner becomes active, dates are set, the first instalment falls due, listeners are told', async () => {
    const s = await signedDraft('CAR_LEARNER');
    events.length = 0;
    const res = await expectStatus(post(staff, `/${s.enrollment.id}/activate`), 200);
    expect(res.body).toMatchObject({ status: 'active' });
    expect(res.body.enrolledAt).toBeTruthy();
    expect(res.body.startsOn).toBe(schoolDay());
    if (course.CAR_LEARNER!.validityDays)
      expect(res.body.validUntil).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(res.body.installments[0]).toMatchObject({ status: 'due' });
    expect(res.body.installments[1]).toMatchObject({ status: 'upcoming' });
    const learner = (
      await expectStatus(
        request(app).get(`${base()}/learners/${s.learner.id}`).set(bearer(staff)),
        200,
      )
    ).body;
    expect(learner.status).toBe('active');
    expect(events).toEqual([
      {
        type: 'activated',
        enrollmentId: s.enrollment.id,
        learnerId: s.learner.id,
        courseId: course.CAR_LEARNER!.id,
      },
    ]);

    events.length = 0;
    await expectStatus(post(staff, `/${s.enrollment.id}/activate`), 200); // safe to repeat
    expect(events).toHaveLength(0);
  });

  it('converts the enquiry the learner came from', async () => {
    const enq = (
      await expectStatus(
        request(app).post(`${base()}/enquiries`).set(bearer(staff)).send({
          fullName: 'From Enquiry',
          phone: uniquePhone(),
          source: 'walk_in',
          dateOfBirth: '1995-01-01',
        }),
        201,
      )
    ).body;
    const learnerId = (
      await expectStatus(
        request(app).post(`${base()}/enquiries/${enq.id}/learner`).set(bearer(staff)),
        201,
      )
    ).body.learnerId;
    const e = await draft(learnerId);
    const a = await sendAgreement(e.id);
    await expectStatus(signByLink('firstgear', a.token), 200);
    await expectStatus(post(staff, `/${e.id}/activate`), 200);
    const after = (
      await expectStatus(request(app).get(`${base()}/enquiries/${enq.id}`).set(bearer(staff)), 200)
    ).body;
    expect(after).toMatchObject({ status: 'converted', learnerId });
  });

  it('an owner or manager can activate without a signed form, with a reason; office staff cannot', async () => {
    const l = await newLearner();
    const e = await draft(l.id);
    expect(
      (
        await post(staff, `/${e.id}/activate`, {
          skipAgreement: true,
          skipReason: 'Signed on paper',
        })
      ).status,
    ).toBe(403);
    expect((await post(manager, `/${e.id}/activate`, { skipAgreement: true })).status).toBe(422); // needs a reason
    const ok = await expectStatus(
      post(manager, `/${e.id}/activate`, { skipAgreement: true, skipReason: 'Signed on paper' }),
      200,
    );
    expect(ok.body.status).toBe('active');
    const admin = await connectAs('platform');
    const audit = await admin.query(
      `SELECT changes FROM audit_logs WHERE entity_type = 'enrollment' AND entity_id = $1 AND action = 'status_change'`,
      [e.id],
    );
    expect(JSON.stringify(audit.rows)).toContain('Signed on paper');
  });

  it("stops at the school's plan limit", async () => {
    const admin = await connectAs('platform');
    const code = unique('PL_')
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '');
    const c = await expectStatus(
      request(app)
        .post(`${base('roadstar')}/courses`)
        .set(bearer(rsOwner))
        .send({
          code,
          name: 'Plan Course',
          vehicleType: 'car',
          pricingModel: 'package',
          pricePaise: 100_000,
          extraLessonPricePaise: 10_000,
          lessonDurationMinutes: 30,
          components: [{ type: 'practical_lesson', quantity: 2, durationMinutes: 30 }],
        }),
      201,
    );
    const learner = (
      await expectStatus(
        request(app)
          .post(`${base('roadstar')}/learners`)
          .set(bearer(rsOwner))
          .send({ fullName: 'Limit Learner', phone: uniquePhone(), dateOfBirth: '1990-01-01' }),
        201,
      )
    ).body;
    const e = (
      await expectStatus(
        request(app)
          .post(url('', 'roadstar'))
          .set(bearer(rsOwner))
          .send({ learnerId: learner.id, courseId: c.body.id }),
        201,
      )
    ).body;
    const active = (
      await admin.query(
        `SELECT count(*)::int AS n FROM learners WHERE tenant_id = $1 AND status = 'active' AND deleted_at IS NULL`,
        [ids.roadstar],
      )
    ).rows[0].n;
    try {
      await admin.query(`UPDATE tenants SET plan_overrides = $2::jsonb WHERE id = $1`, [
        ids.roadstar,
        JSON.stringify({ max_active_learners: active }),
      ]);
      const res = await request(app)
        .post(url(`/${e.id}/activate`, 'roadstar'))
        .set(bearer(rsOwner))
        .send({ skipAgreement: true, skipReason: 'plan test' });
      expect(res.status).toBe(422);
      expect(res.body.error.message).toMatch(/plan/i);
      expect(
        res.body.error.details.checks.find((x: { key: string }) => x.key === 'plan_limit'),
      ).toMatchObject({ ok: false, blocking: true });
    } finally {
      await admin.query(`UPDATE tenants SET plan_overrides = '{}' WHERE id = $1`, [ids.roadstar]);
    }
    const readiness = (
      await expectStatus(
        request(app)
          .get(url(`/${e.id}/readiness`, 'roadstar'))
          .set(bearer(rsOwner)),
        200,
      )
    ).body;
    expect(readiness.checks.find((x: { key: string }) => x.key === 'plan_limit')).toMatchObject({
      ok: true,
    }); // fine again once the limit is lifted
  });
});

describe('hold, resume, cancel, complete', () => {
  it('walks the allowed moves and refuses the others', async () => {
    const s = await signedDraft();
    const id = s.enrollment.id;
    expect((await post(staff, `/${id}/hold`, { reason: 'Travelling' })).status).toBe(422); // a draft cannot be held
    await expectStatus(post(manager, `/${id}/activate`), 200);
    expect((await post(staff, `/${id}/hold`, {})).status).toBe(400); // reason needed
    events.length = 0;
    await expectStatus(post(staff, `/${id}/hold`, { reason: 'Travelling' }), 200);
    expect((await expectStatus(get(staff, id), 200)).body.status).toBe('on_hold');
    expect((await post(staff, `/${id}/complete`)).status).toBe(422);
    await expectStatus(post(staff, `/${id}/resume`), 200);
    const done = await expectStatus(post(staff, `/${id}/complete`), 200);
    expect(done.body).toMatchObject({ status: 'completed' });
    expect(done.body.completedAt).toBeTruthy();
    expect(events.map((e) => e.type)).toEqual(['held', 'resumed', 'completed']);
    expect((await post(staff, `/${id}/cancel`, { reason: 'Too late' })).status).toBe(422);
    expect(
      (
        await request(app)
          .patch(url(`/${id}`))
          .set(bearer(staff))
          .send({ primaryInstructorId: instructorId })
      ).status,
    ).toBe(422);
  });

  it('cancelling waives unpaid instalments, kills a pending link, and says why', async () => {
    const l = await newLearner();
    const e = await draft(l.id);
    const a = await sendAgreement(e.id);
    events.length = 0;
    const res = await expectStatus(
      post(staff, `/${e.id}/cancel`, { reason: 'Moved to another city' }),
      200,
    );
    expect(res.body).toMatchObject({
      status: 'cancelled',
      cancellationReason: 'Moved to another city',
    });
    expect(res.body.cancelledAt).toBeTruthy();
    expect(res.body.installments.every((i: { status: string }) => i.status === 'waived')).toBe(
      true,
    );
    expect(res.body.agreement.status).toBe('voided');
    expect((await request(app).get(publicLink('firstgear', a.token))).status).toBe(404);
    expect(events.map((x) => x.type)).toEqual(['cancelled']);
    expect((await post(staff, `/${e.id}/cancel`, {})).status).toBe(400);
  });
});

describe('the course countdown', () => {
  it('lists every lesson type with what is used, booked and left', async () => {
    const s = await signedDraft('CAR_LEARNER');
    const u = (
      await expectStatus(
        request(app)
          .get(url(`/${s.enrollment.id}/usage`))
          .set(bearer(staff)),
        200,
      )
    ).body;
    const practical = u.items.find(
      (i: { component: string }) => i.component === 'practical_lesson',
    );
    expect(practical).toEqual({
      component: 'practical_lesson',
      total: 20,
      consumed: 0,
      booked: 0,
      remaining: 20,
    });
    expect(
      u.items.find((i: { component: string }) => i.component === 'simulator_session'),
    ).toMatchObject({ total: 4, remaining: 4 });
  });
});

describe('listing', () => {
  it('pages through enrollments, filters by learner and status', async () => {
    const l = await newLearner();
    const first = await draft(l.id, 'TWO_WHEELER');
    await expectStatus(post(staff, `/${first.id}/cancel`, { reason: 'First try' }), 200);
    await draft(l.id, 'CAR_LEARNER');
    const mine = (
      await expectStatus(
        request(app).get(url('')).query({ learnerId: l.id }).set(bearer(staff)),
        200,
      )
    ).body;
    expect(mine.data.map((e: { course: { code: string } }) => e.course.code)).toEqual([
      'CAR_LEARNER',
      'TWO_WHEELER',
    ]); // newest first
    const cancelled = (
      await expectStatus(
        request(app)
          .get(url(''))
          .query({ learnerId: l.id, status: 'cancelled' })
          .set(bearer(staff)),
        200,
      )
    ).body;
    expect(cancelled.data).toHaveLength(1);
    const page1 = (
      await expectStatus(
        request(app).get(url('')).query({ learnerId: l.id, limit: 1 }).set(bearer(staff)),
        200,
      )
    ).body;
    expect(page1.data).toHaveLength(1);
    expect(page1.nextCursor).toBeTruthy();
    const page2 = (
      await expectStatus(
        request(app)
          .get(url(''))
          .query({ learnerId: l.id, limit: 1, cursor: page1.nextCursor })
          .set(bearer(staff)),
        200,
      )
    ).body;
    expect(page2.data[0].id).not.toBe(page1.data[0].id);
    expect(
      (await request(app).get(url('')).query({ cursor: 'garbage' }).set(bearer(staff))).status,
    ).toBe(400);
  });
});

describe('who may do what', () => {
  it('learners and parents see their own; instructors can read; nobody else gets in; strangers get nothing', async () => {
    const phone = uniquePhone();
    const l = await newLearner({ phone });
    await expectStatus(
      request(app).post(`${base()}/learners/${l.id}/invite`).set(bearer(staff)),
      200,
    );
    const learnerToken = await phoneToken(app, phone, 'firstgear');
    const mine = await draft(l.id);
    const someoneElses = await draft((await newLearner()).id);

    expect((await expectStatus(get(learnerToken, mine.id), 200)).body.id).toBe(mine.id);
    expect((await get(learnerToken, someoneElses.id)).status).toBe(404);
    const list = (await expectStatus(request(app).get(url('')).set(bearer(learnerToken)), 200))
      .body;
    expect(list.data.map((e: { id: string }) => e.id)).toEqual([mine.id]);

    // staff-only actions
    expect(
      (await post(learnerToken, '', { learnerId: l.id, courseId: course.CAR_LEARNER!.id })).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(url(`/${mine.id}`))
          .set(bearer(learnerToken))
          .send({ startsOn: '2030-01-01' })
      ).status,
    ).toBe(403);
    expect((await post(learnerToken, `/${mine.id}/cancel`, { reason: 'I want out' })).status).toBe(
      403,
    );
    expect(
      (
        await request(app)
          .get(url(`/${mine.id}/readiness`))
          .set(bearer(learnerToken))
      ).status,
    ).toBe(403);

    // a parent sees only their linked child
    expect((await get(sunil, mine.id)).status).toBe(404);
    const aaravs = (
      await expectStatus(
        request(app).get(url('')).query({ learnerId: aaravId }).set(bearer(sunil)),
        200,
      )
    ).body;
    expect(aaravs.data.every((e: { learner: { id: string } }) => e.learner.id === aaravId)).toBe(
      true,
    );

    // an instructor can read, not write
    expect((await expectStatus(get(instructor, mine.id), 200)).body.id).toBe(mine.id);
    expect((await post(instructor, `/${mine.id}/cancel`, { reason: 'No way' })).status).toBe(403);
    expect(
      (await post(instructor, '', { learnerId: l.id, courseId: course.CAR_LEARNER!.id })).status,
    ).toBe(403);

    expect((await request(app).get(url(''))).status).toBe(401);
    expect((await request(app).get(publicLink('firstgear', 'z'.repeat(43), '/sign'))).status).toBe(
      404,
    );
  });
});

describe('history', () => {
  it('enrollment steps appear on the learner timeline', async () => {
    const s = await signedDraft();
    await expectStatus(post(staff, `/${s.enrollment.id}/activate`), 200);
    const tl = (
      await expectStatus(
        request(app).get(`${base()}/learners/${s.learner.id}/timeline`).set(bearer(staff)),
        200,
      )
    ).body;
    const events_ = (Array.isArray(tl) ? tl : tl.events).map((e: { type: string }) => e.type);
    expect(events_).toEqual(
      expect.arrayContaining(['enrollment_created', 'agreement_signed', 'enrollment_activated']),
    );
  });

  it('writes an audit trail for the create and the signing', async () => {
    const s = await signedDraft();
    const admin = await connectAs('platform');
    const agreementId = (
      await admin.query(`SELECT id FROM enrollment_agreements WHERE enrollment_id = $1`, [
        s.enrollment.id,
      ])
    ).rows[0].id;
    const rows = (
      await admin.query(
        `SELECT entity_type, action FROM audit_logs WHERE tenant_id = $1 AND entity_id = ANY($2::uuid[])`,
        [ids.firstgear, [s.enrollment.id, agreementId]],
      )
    ).rows;
    expect(rows).toEqual(
      expect.arrayContaining([
        { entity_type: 'enrollment', action: 'create' },
        { entity_type: 'enrollment_agreement', action: 'create' },
        { entity_type: 'enrollment_agreement', action: 'status_change' },
      ]),
    );
  });
});

describe('isolation between schools', () => {
  it("another school cannot read, change, activate, cancel or sign a school's enrollment", async () => {
    const s = await signedDraft();
    const id = s.enrollment.id;
    expect((await get(rsOwner, id).set('Host', 'x')).status).toBeLessThan(500); // not a member of firstgear
    const viaRoadstar = (path: string) =>
      request(app).get(url(path, 'roadstar')).set(bearer(rsOwner));
    expect((await viaRoadstar(`/${id}`)).status).toBe(404);
    expect((await viaRoadstar(`/${id}/usage`)).status).toBe(404);
    expect((await viaRoadstar(`/${id}/agreement`)).status).toBe(404);
    expect(
      (
        await request(app)
          .patch(url(`/${id}`, 'roadstar'))
          .set(bearer(rsOwner))
          .send({ startsOn: '2030-01-01' })
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(url(`/${id}/activate`, 'roadstar'))
          .set(bearer(rsOwner))
          .send({})
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(url(`/${id}/cancel`, 'roadstar'))
          .set(bearer(rsOwner))
          .send({ reason: 'sabotage' })
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(url(`/${id}/agreement`, 'roadstar'))
          .set(bearer(rsOwner))
          .send({ signer: { relation: 'self' } })
      ).status,
    ).toBe(404);
    const rsList = (
      await expectStatus(request(app).get(url('', 'roadstar')).set(bearer(rsOwner)), 200)
    ).body;
    expect(rsList.data.map((e: { id: string }) => e.id)).not.toContain(id);
    // cannot enrol one school's learner in another school's course
    expect(
      (
        await request(app)
          .post(url('', 'roadstar'))
          .set(bearer(rsOwner))
          .send({ learnerId: s.learner.id, courseId: course.TWO_WHEELER!.id })
      ).status,
    ).toBe(404);
    // and a school's token is useless on the other school's routes
    expect((await get(staff, id).set('Accept', 'application/json')).status).toBe(200);
    expect(
      (
        await request(app)
          .get(url(`/${id}`, 'roadstar'))
          .set(bearer(staff))
      ).status,
    ).toBe(404);
  });

  it("a signing link only works under its own school's address", async () => {
    const l = await newLearner();
    const a = await sendAgreement((await draft(l.id)).id);
    expect((await request(app).get(publicLink('roadstar', a.token))).status).toBe(404);
    expect(
      (
        await request(app)
          .post(publicLink('roadstar', a.token, '/otp'))
          .send({})
      ).status,
    ).toBe(404);
    expect((await signByLink('firstgear', a.token)).status).toBe(200);
  });
});
