import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb, withTenant } from '@/db/client';
import { invalidateTenantCache } from '@/core/tenancy/tenant-directory';
import { markConverted, markTrialCompleted, markTrialScheduled } from '@/modules/enquiries';
import { DEV_USERS } from '@/db/seed/dev-credentials';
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
let owner: string;
let staff: string; // office_staff (Priya)
let rsOwner: string;
let instructor: string;
let learner: string;
let carCourseId: string;

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
  owner = await staffToken(app, DEV_USERS.owner.email, 'firstgear');
  staff = await staffToken(app, DEV_USERS.staff.email, 'firstgear');
  rsOwner = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
  instructor = await phoneToken(app, '+919900000101', 'firstgear');
  learner = await phoneToken(app, DEV_USERS.learner.phone, 'firstgear');
  const courses = await expectStatus(
    request(app).get(`${API}/t/firstgear/courses`).set(bearer(owner)),
    200,
  );
  carCourseId = courses.body.courses.find((c: { code: string }) => c.code === 'CAR_LEARNER').id;
});
afterAll(async () => {
  await closeAll();
  await closeDb();
});

const url = (slug: string, tail = '') => `${API}/t/${slug}/enquiries${tail}`;
const post = (token: string, body: object, slug = 'firstgear') =>
  request(app).post(url(slug)).set(bearer(token)).send(body);
const quick = (over: Record<string, unknown> = {}) => ({
  fullName: 'Kiran Joshi',
  phone: uniquePhone(),
  source: 'phone_call',
  ...over,
});
const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

describe('logging an enquiry', () => {
  it('quick capture needs only name, phone and source; the person who took the call owns it', async () => {
    const res = await expectStatus(post(staff, quick()), 201);
    expect(res.body).toMatchObject({
      status: 'new',
      source: 'phone_call',
      assignedTo: { fullName: DEV_USERS.staff.fullName },
      isOverdue: false,
      preferredInstructorGender: 'any',
      pickupRequired: false,
    });
    expect(res.body.code).toMatch(/^ENQ-\d{6}$/);
    expect(res.headers.location).toMatch(/enquiries\/[0-9a-f-]{36}$/);
    expect(res.body.possibleDuplicates).toEqual([]);
  });

  it('captures the full picture: course, licence status, preferences, pickup, who is asking', async () => {
    const body = quick({
      interestedCourseId: carCourseId,
      vehicleTypeInterest: 'car',
      hasLearnerLicence: false,
      preferredTime: 'early_morning',
      preferredInstructorGender: 'female',
      pickupRequired: true,
      pickupAddressText: 'Flat 4, Shivaji Nagar, Pune 411005',
      pickupLatitude: 18.5314,
      pickupLongitude: 73.8446,
      enquirerName: 'Mahesh Joshi',
      enquirerRelationship: 'father',
      nextFollowUpAt: hoursFromNow(24),
      notes: 'Nervous beginner, wants a trial first',
    });
    const res = await expectStatus(post(owner, body), 201);
    expect(res.body).toMatchObject({
      interestedCourse: { code: 'CAR_LEARNER', name: 'Car Learner' },
      hasLearnerLicence: false,
      preferredTime: 'early_morning',
      preferredInstructorGender: 'female',
      pickupLatitude: 18.5314,
      enquirerRelationship: 'father',
    });
  });

  it('validates what it is given', async () => {
    const bad = async (over: Record<string, unknown>) => (await post(staff, quick(over))).status;
    expect(await bad({ phone: '12345' })).toBe(400);
    expect(await bad({ source: 'carrier_pigeon' })).toBe(400);
    expect(await bad({ pickupRequired: true })).toBe(400); // where should we pick them up?
    expect(await bad({ enquirerName: 'Someone' })).toBe(400); // needs the relationship too
    expect(await bad({ dateOfBirth: '2999-01-01' })).toBe(400);
    expect(await bad({ interestedCourseId: '00000000-0000-4000-8000-000000000000' })).toBe(400);
    const instructorUser = (
      await (
        await connectAs('platform')
      ).query(`SELECT id FROM users WHERE phone = '+919900000101'`)
    ).rows[0].id;
    expect(await bad({ assignedTo: instructorUser })).toBe(400); // only staff can own enquiries
  });

  it('warns about the same phone already in the system, but never blocks', async () => {
    const phone = uniquePhone();
    const first = await expectStatus(post(staff, quick({ phone, fullName: 'First Call' })), 201);
    const second = await expectStatus(post(staff, quick({ phone, fullName: 'Second Call' })), 201);
    expect(second.body.possibleDuplicates).toEqual([
      expect.objectContaining({ kind: 'enquiry', id: first.body.id }),
    ]);
    // a learner with this number (Aarav's father's phone is shared by siblings, so this is only a hint)
    const asLearner = await expectStatus(
      post(staff, quick({ phone: DEV_USERS.learner.phone })),
      201,
    );
    expect(
      asLearner.body.possibleDuplicates.some((d: { kind: string }) => d.kind === 'learner'),
    ).toBe(true);
  });
});

describe('working the pipeline', () => {
  it('a call moves a new lead to contacted; asking to chase later makes it follow-up; the date can be cleared', async () => {
    const e = await expectStatus(post(staff, quick()), 201);
    const log = (b: object) =>
      request(app)
        .post(url('firstgear', `/${e.body.id}/activities`))
        .set(bearer(staff))
        .send(b);

    const called = await expectStatus(log({ type: 'call', notes: 'Asked about fees' }), 201);
    expect(called.body.status).toBe('contacted');
    expect(called.body.activities[0]).toMatchObject({
      type: 'call',
      notes: 'Asked about fees',
      fromStatus: 'new',
      toStatus: 'contacted',
      performedBy: { fullName: DEV_USERS.staff.fullName },
    });

    const chase = hoursFromNow(48);
    const scheduled = await expectStatus(
      log({ type: 'note', notes: 'Call back Friday', nextFollowUpAt: chase }),
      201,
    );
    expect(scheduled.body).toMatchObject({ status: 'follow_up', nextFollowUpAt: chase });

    const cleared = await expectStatus(
      log({ type: 'note', notes: 'Not needed now', nextFollowUpAt: null }),
      201,
    );
    expect(cleared.body.nextFollowUpAt).toBeNull();
    expect(cleared.body.activities).toHaveLength(3);
    expect((await log({ type: 'note' })).status).toBe(400); // a note needs text
  });

  it('overdue and due-today follow-ups are listed and counted', async () => {
    const overdue = await expectStatus(
      post(staff, quick({ fullName: 'Overdue Olive', nextFollowUpAt: hoursFromNow(-30) })),
      201,
    );
    expect(overdue.body.isOverdue).toBe(true);
    const todays = await expectStatus(
      post(
        staff,
        quick({
          fullName: 'Today Tara',
          nextFollowUpAt: new Date(Date.now() + 60_000).toISOString(),
        }),
      ),
      201,
    );

    const ids = async (q: object) =>
      (
        await expectStatus(request(app).get(url('firstgear')).query(q).set(bearer(staff)), 200)
      ).body.data.map((e: { id: string }) => e.id);
    expect(await ids({ followUp: 'overdue' })).toContain(overdue.body.id);
    expect(await ids({ followUp: 'today' })).toContain(todays.body.id);
    expect(await ids({ followUp: 'overdue' })).not.toContain(todays.body.id); // due in a minute, not yet overdue

    const s = await expectStatus(
      request(app).get(url('firstgear', '/summary')).set(bearer(staff)),
      200,
    );
    expect(s.body.overdueFollowUps).toBeGreaterThanOrEqual(1);
    expect(s.body.dueToday).toBeGreaterThanOrEqual(1);
    expect(s.body.open).toBeGreaterThan(0);
    expect(Object.keys(s.body.byStatus)).toHaveLength(7);
    expect(s.body.last30Days.created).toBeGreaterThan(0);
  });

  it('lost needs a reason, takes it off the board, and can be reopened once', async () => {
    const e = await expectStatus(post(staff, quick({ nextFollowUpAt: hoursFromNow(5) })), 201);
    const path = (t: string) => url('firstgear', `/${e.body.id}${t}`);
    expect((await request(app).post(path('/lost')).set(bearer(staff)).send({})).status).toBe(400);
    const lost = await expectStatus(
      request(app)
        .post(path('/lost'))
        .set(bearer(staff))
        .send({ reason: 'price', notes: 'Found cheaper' }),
      200,
    );
    expect(lost.body).toMatchObject({
      status: 'lost',
      lostReason: 'price',
      lostNotes: 'Found cheaper',
      nextFollowUpAt: null,
    });

    const closed = await expectStatus(
      request(app).get(url('firstgear')).query({ open: 'false' }).set(bearer(staff)),
      200,
    );
    expect(closed.body.data.map((x: { id: string }) => x.id)).toContain(e.body.id);
    expect(
      (await request(app).post(path('/lost')).set(bearer(staff)).send({ reason: 'timing' })).status,
    ).toBe(422); // already lost
    expect(
      (
        await request(app)
          .post(path('/activities'))
          .set(bearer(staff))
          .send({ type: 'call', status: 'contacted' })
      ).status,
    ).toBe(422);

    const back = await expectStatus(
      request(app)
        .post(path('/reopen'))
        .set(bearer(staff))
        .send({ notes: 'Called back', nextFollowUpAt: hoursFromNow(24) }),
      200,
    );
    expect(back.body).toMatchObject({ status: 'follow_up', lostReason: null });
    expect((await request(app).post(path('/reopen')).set(bearer(staff)).send({})).status).toBe(422); // only lost ones
  });

  it('trial and conversion moves from other modules follow the same rules', async () => {
    const e = await expectStatus(post(staff, quick()), 201);
    const actor = {
      tenantId: ids.firstgear,
      userId: (
        await connectAs('platform').then((c) =>
          c.query(`SELECT id FROM users WHERE email = $1`, [DEV_USERS.staff.email]),
        )
      ).rows[0].id,
      roles: ['office_staff' as const],
      scope: 'any' as const,
    };
    const run = <T>(fn: (tx: Parameters<Parameters<typeof withTenant>[1]>[0]) => Promise<T>) =>
      withTenant(ids.firstgear, fn);

    await expect(run((tx) => markTrialCompleted(tx, actor, e.body.id))).rejects.toMatchObject({
      code: 'BUSINESS_RULE',
    }); // new → trial_completed is not allowed
    await run((tx) => markTrialScheduled(tx, actor, e.body.id));
    await run((tx) => markTrialScheduled(tx, actor, e.body.id)); // idempotent
    await run((tx) => markTrialCompleted(tx, actor, e.body.id));
    const learnerId = (
      await expectStatus(
        request(app)
          .post(url('firstgear', `/${e.body.id}/learner`))
          .set(bearer(staff)),
        201,
      )
    ).body.learnerId;
    await run((tx) => markConverted(tx, actor, e.body.id, learnerId));

    const done = await expectStatus(
      request(app)
        .get(url('firstgear', `/${e.body.id}`))
        .set(bearer(staff)),
      200,
    );
    expect(done.body).toMatchObject({ status: 'converted', learnerId });
    expect(done.body.convertedAt).toBeTruthy();
    expect(done.body.activities.map((a: { toStatus: string }) => a.toStatus)).toEqual(
      expect.arrayContaining(['trial_scheduled', 'trial_completed', 'converted']),
    );
    expect(
      (
        await request(app)
          .post(url('firstgear', `/${e.body.id}/lost`))
          .set(bearer(staff))
          .send({ reason: 'price' })
      ).status,
    ).toBe(422); // converted is final
  });
});

describe('listing and searching', () => {
  it('filters by status, source, owner and text, and pages through everything exactly once', async () => {
    const tag = unique('Pg');
    const made: string[] = [];
    for (let i = 0; i < 5; i++)
      made.push(
        (
          await expectStatus(
            post(staff, quick({ fullName: `${tag} Person ${i}`, source: 'walk_in' })),
            201,
          )
        ).body.id,
      );
    await expectStatus(
      post(
        owner,
        quick({ fullName: `${tag} Owned By Owner`, source: 'referral', assignedTo: null }),
      ),
      201,
    );

    const seen: string[] = [];
    let cursor: string | undefined;
    let pages = 0;
    do {
      const res = await expectStatus(
        request(app)
          .get(url('firstgear'))
          .query({ q: tag, limit: 2, ...(cursor ? { cursor } : {}) })
          .set(bearer(staff)),
        200,
      );
      seen.push(...res.body.data.map((e: { id: string }) => e.id));
      cursor = res.body.nextCursor ?? undefined;
      pages++;
    } while (cursor);
    expect(seen).toHaveLength(6);
    expect(new Set(seen).size).toBe(6); // no repeats, nothing skipped
    expect(pages).toBe(3);
    for (const id of made) expect(seen).toContain(id);

    const bySource = await expectStatus(
      request(app).get(url('firstgear')).query({ q: tag, source: 'referral' }).set(bearer(staff)),
      200,
    );
    expect(bySource.body.data).toHaveLength(1);
    const mine = await expectStatus(
      request(app).get(url('firstgear')).query({ q: tag, assignedTo: 'me' }).set(bearer(staff)),
      200,
    );
    expect(mine.body.data).toHaveLength(5);
    const byPhone = await expectStatus(
      request(app)
        .get(url('firstgear'))
        .query({ q: bySource.body.data[0].phone.slice(-8) })
        .set(bearer(staff)),
      200,
    );
    expect(byPhone.body.data.map((e: { id: string }) => e.id)).toContain(bySource.body.data[0].id);
    expect(
      (await request(app).get(url('firstgear')).query({ cursor: 'garbage' }).set(bearer(staff)))
        .status,
    ).toBe(400);
  });

  it('editing changes only what is sent', async () => {
    const e = await expectStatus(
      post(staff, quick({ notes: 'keep me', preferredInstructorGender: 'female' })),
      201,
    );
    const res = await expectStatus(
      request(app)
        .patch(url('firstgear', `/${e.body.id}`))
        .set(bearer(staff))
        .send({ fullName: 'Renamed Person', altPhone: '98200 12345' }),
      200,
    );
    expect(res.body).toMatchObject({
      fullName: 'Renamed Person',
      altPhone: '+919820012345',
      notes: 'keep me',
      preferredInstructorGender: 'female',
      status: 'new',
    });
    expect(
      (
        await request(app)
          .patch(url('firstgear', `/${e.body.id}`))
          .set(bearer(staff))
          .send({ status: 'converted' })
      ).status,
    ).toBe(400); // status is not editable here
  });
});

describe('from enquiry to learner (a father enquires for his son)', () => {
  it('creates the prospect learner, the father as payer and primary contact, and the pickup address, without retyping', async () => {
    const phone = uniquePhone();
    const e = await expectStatus(
      post(staff, {
        fullName: 'Rohit Patil',
        phone,
        source: 'walk_in',
        interestedCourseId: carCourseId,
        dateOfBirth: new Date(Date.now() - 18.2 * 365.25 * 86_400_000).toISOString().slice(0, 10),
        enquirerName: 'Mahesh Patil',
        enquirerRelationship: 'father',
        pickupRequired: true,
        pickupAddressText: 'Flat 4, Shivaji Nagar, Pune 411005',
        preferredInstructorGender: 'male',
      }),
      201,
    );
    const first = await expectStatus(
      request(app)
        .post(url('firstgear', `/${e.body.id}/learner`))
        .set(bearer(staff)),
      201,
    );
    expect(first.body.created).toBe(true);
    const again = await expectStatus(
      request(app)
        .post(url('firstgear', `/${e.body.id}/learner`))
        .set(bearer(staff)),
      200,
    );
    expect(again.body).toEqual({ learnerId: first.body.learnerId, created: false });

    const l = await expectStatus(
      request(app).get(`${API}/t/firstgear/learners/${first.body.learnerId}`).set(bearer(staff)),
      200,
    );
    expect(l.body).toMatchObject({
      fullName: 'Rohit Patil',
      phone,
      status: 'prospect',
      sourceEnquiryId: e.body.id,
      preferredInstructorGender: 'male',
    });
    expect(l.body.ageYears).toBe(18);
    expect(l.body.guardians).toEqual([
      expect.objectContaining({
        fullName: 'Mahesh Patil',
        relationship: 'father',
        isPayer: true,
        isPrimaryContact: true,
      }),
    ]);
    expect(l.body.addresses).toEqual([
      expect.objectContaining({
        pincode: '411005',
        isDefaultPickup: true,
        city: 'Pune',
        state: 'Maharashtra',
      }),
    ]);

    const enq = await expectStatus(
      request(app)
        .get(url('firstgear', `/${e.body.id}`))
        .set(bearer(staff)),
      200,
    );
    expect(enq.body.learnerId).toBe(first.body.learnerId);

    const tl = await expectStatus(
      request(app)
        .get(`${API}/t/firstgear/learners/${first.body.learnerId}/timeline`)
        .set(bearer(staff)),
      200,
    );
    const titles = tl.body.events.map((x: { title: string }) => x.title);
    expect(titles).toContain('Learner created from enquiry');
    expect(titles).toContain('Enquiry received (walk in)');
  });

  it('a lost enquiry has to be reopened first', async () => {
    const e = await expectStatus(post(staff, quick()), 201);
    await expectStatus(
      request(app)
        .post(url('firstgear', `/${e.body.id}/lost`))
        .set(bearer(staff))
        .send({ reason: 'timing' }),
      200,
    );
    expect(
      (
        await request(app)
          .post(url('firstgear', `/${e.body.id}/learner`))
          .set(bearer(staff))
      ).status,
    ).toBe(422);
  });
});

describe("a school's public enquiry form", () => {
  it('shows the school and its active courses with prices, without signing in', async () => {
    const res = await expectStatus(request(app).get(`${API}/public/schools/firstgear`), 200);
    expect(res.body).toMatchObject({ slug: 'firstgear', name: 'FirstGear Driving School' });
    expect(res.body.courses.map((c: { code: string }) => c.code)).toEqual(
      expect.arrayContaining(['TWO_WHEELER', 'CAR_LEARNER']),
    );
    expect(
      res.body.courses.find((c: { code: string }) => c.code === 'TWO_WHEELER').pricePaise,
    ).toBe(350_000);
    expect((await request(app).get(`${API}/public/schools/no-such-school`)).status).toBe(404);
  });

  it('lands in the right school as an unassigned website enquiry', async () => {
    const phone = uniquePhone();
    const res = await expectStatus(
      request(app).post(`${API}/public/schools/firstgear/enquiries`).send({
        fullName: 'Web Visitor',
        phone,
        interestedCourseId: carCourseId,
        message: 'Weekend slots?',
      }),
      201,
    );
    expect(res.body.reference).toMatch(/^ENQ-\d{6}$/);
    expect(res.body.message).toMatch(/FirstGear/);
    const list = await expectStatus(
      request(app)
        .get(url('firstgear'))
        .query({ q: phone.slice(-8) })
        .set(bearer(staff)),
      200,
    );
    expect(list.body.data[0]).toMatchObject({
      source: 'website',
      status: 'new',
      assignedTo: null,
      notes: 'Weekend slots?',
      interestedCourse: { code: 'CAR_LEARNER' },
    });
    // and NOT in the other school
    const other = await expectStatus(
      request(app)
        .get(url('roadstar'))
        .query({ q: phone.slice(-8) })
        .set(bearer(rsOwner)),
      200,
    );
    expect(other.body.data).toHaveLength(0);
  });

  it("rejects bots, bad input, another school's course and unknown schools", async () => {
    const send = (slug: string, body: object) =>
      request(app).post(`${API}/public/schools/${slug}/enquiries`).send(body);
    expect(
      (await send('firstgear', { fullName: 'Bot', phone: uniquePhone(), website: 'http://spam' }))
        .status,
    ).toBe(400);
    expect((await send('firstgear', { fullName: 'X', phone: '123' })).status).toBe(400);
    expect(
      (
        await send('firstgear', {
          fullName: 'Visitor',
          phone: uniquePhone(),
          interestedCourseId: '00000000-0000-4000-8000-000000000000',
        })
      ).status,
    ).toBe(400);
    expect((await send('nope-nope', { fullName: 'Visitor', phone: uniquePhone() })).status).toBe(
      404,
    );
    const rsCourse = (await request(app).get(`${API}/t/roadstar/courses`).set(bearer(rsOwner))).body
      .courses[0].id;
    expect(
      (
        await send('firstgear', {
          fullName: 'Visitor',
          phone: uniquePhone(),
          interestedCourseId: rsCourse,
        })
      ).status,
    ).toBe(400);
  });

  it('a suspended school stops taking enquiries', async () => {
    const platform = await connectAs('platform');
    try {
      await platform.query(
        `UPDATE tenants SET status = 'suspended', suspended_at = now() WHERE id = $1`,
        [ids.roadstar],
      );
      invalidateTenantCache();
      expect(
        (
          await request(app)
            .post(`${API}/public/schools/roadstar/enquiries`)
            .send({ fullName: 'Visitor', phone: uniquePhone() })
        ).status,
      ).toBe(404);
      expect((await request(app).get(`${API}/public/schools/roadstar`)).status).toBe(404);
    } finally {
      await platform.query(
        `UPDATE tenants SET status = 'trialing', suspended_at = NULL WHERE id = $1`,
        [ids.roadstar],
      );
      invalidateTenantCache();
    }
  });
});

describe('who may work enquiries', () => {
  it('office staff, manager and owner can; instructors, learners and guardians cannot', async () => {
    const manager = await staffToken(app, DEV_USERS.manager.email, 'firstgear');
    const guardian = await phoneToken(app, DEV_USERS.guardian.phone, 'firstgear');
    for (const t of [staff, manager, owner])
      await expectStatus(request(app).get(url('firstgear')).set(bearer(t)), 200);
    for (const t of [instructor, learner, guardian]) {
      await request(app).get(url('firstgear')).set(bearer(t)).expect(403);
      await request(app).post(url('firstgear')).set(bearer(t)).send(quick()).expect(403);
    }
  });
});

describe('isolation between schools', () => {
  it("another school's enquiries cannot be read, changed, logged against, lost, reopened or converted", async () => {
    const e = await expectStatus(post(staff, quick({ fullName: 'FirstGear Only' })), 201);
    const id = e.body.id as string;
    const calls: [string, () => request.Test][] = [
      ['GET', () => request(app).get(url('roadstar', `/${id}`))],
      [
        'PATCH',
        () =>
          request(app)
            .patch(url('roadstar', `/${id}`))
            .send({ fullName: 'hacked' }),
      ],
      [
        'activity',
        () =>
          request(app)
            .post(url('roadstar', `/${id}/activities`))
            .send({ type: 'call' }),
      ],
      [
        'lost',
        () =>
          request(app)
            .post(url('roadstar', `/${id}/lost`))
            .send({ reason: 'price' }),
      ],
      [
        'reopen',
        () =>
          request(app)
            .post(url('roadstar', `/${id}/reopen`))
            .send({}),
      ],
      ['learner', () => request(app).post(url('roadstar', `/${id}/learner`))],
    ];
    for (const [label, make] of calls) {
      const res = await make().set(bearer(rsOwner));
      expect(res.status, label).toBe(404);
      expect(res.body.error.code, label).toBe('NOT_FOUND');
    }
    const roadstarList = await expectStatus(
      request(app).get(url('roadstar')).query({ q: 'FirstGear Only' }).set(bearer(rsOwner)),
      200,
    );
    expect(roadstarList.body.data).toHaveLength(0);
    const still = await expectStatus(
      request(app)
        .get(url('firstgear', `/${id}`))
        .set(bearer(staff)),
      200,
    );
    expect(still.body.fullName).toBe('FirstGear Only');
  });

  it("each school's pipeline numbers count only its own enquiries", async () => {
    const before = (await request(app).get(url('roadstar', '/summary')).set(bearer(rsOwner))).body
      .open as number;
    await expectStatus(post(staff, quick()), 201); // FirstGear
    const after = (await request(app).get(url('roadstar', '/summary')).set(bearer(rsOwner))).body
      .open as number;
    expect(after).toBe(before);
  });

  it("a school's token is useless on the other school's enquiry URLs", async () => {
    await request(app).get(url('firstgear')).set(bearer(rsOwner)).expect(404);
    await request(app).post(url('firstgear')).set(bearer(rsOwner)).send(quick()).expect(404);
  });
});
