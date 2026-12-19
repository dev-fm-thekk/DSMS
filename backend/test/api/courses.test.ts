import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { closeAll, connectAs } from '../helpers/db';
import { API, bearer, expectStatus, phoneToken, staffToken, unique } from '../helpers/http';

let app: Express;
let fgOwner: string;
let rsOwner: string;
let fgStaff: string; // office_staff
let learner: string;

beforeAll(async () => {
  app = createApp();
  fgOwner = await staffToken(app, DEV_USERS.owner.email, 'firstgear');
  rsOwner = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
  fgStaff = await staffToken(app, DEV_USERS.staff.email, 'firstgear');
  learner = await phoneToken(app, DEV_USERS.learner.phone, 'firstgear');
});
afterAll(async () => {
  await closeAll();
  await closeDb();
});

const url = (slug: string, tail = '') => `${API}/t/${slug}/courses${tail}`;
const course = (over: Record<string, unknown> = {}) => ({
  code: unique('C_')
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, ''),
  name: 'Geared Bike',
  vehicleType: 'scooter',
  pricingModel: 'package',
  pricePaise: 500_000,
  extraLessonPricePaise: 40_000,
  lessonDurationMinutes: 30,
  components: [{ type: 'practical_lesson', quantity: 12, durationMinutes: 30 }],
  ...over,
});

describe('reading courses', () => {
  it('the starter courses, with prices and the GST split shown', async () => {
    const res = await expectStatus(request(app).get(url('firstgear')).set(bearer(fgOwner)), 200);
    const byCode = Object.fromEntries(res.body.courses.map((c: { code: string }) => [c.code, c]));
    expect(Object.keys(byCode)).toEqual(['TWO_WHEELER', 'CAR_LEARNER', 'CAR_LICENCE', 'REFRESHER']);
    expect(byCode.TWO_WHEELER.pricePaise).toBe(350_000);
    expect(byCode.CAR_LICENCE.pricePaise).toBe(1_050_000);
    expect(byCode.REFRESHER).toMatchObject({
      pricingModel: 'per_session',
      pricePaise: 70_000,
      extraLessonPricePaise: null,
    });

    const carLearner = byCode.CAR_LEARNER;
    expect(carLearner.components).toEqual(
      expect.arrayContaining([
        { type: 'practical_lesson', quantity: 20, durationMinutes: 45 },
        { type: 'simulator_session', quantity: 4, durationMinutes: 30 },
        { type: 'home_pickup', quantity: null, durationMinutes: null },
      ]),
    );
    // ₹7,500 including 18% GST
    expect(carLearner.priceBreakdown).toEqual({
      gstRateBps: 1800,
      pricesIncludeGst: true,
      totalPaise: 750_000,
      taxableValuePaise: 635_593,
      cgstPaise: 57_203,
      sgstPaise: 57_204,
    });
  });

  it('learners see active courses but cannot list inactive ones', async () => {
    const res = await expectStatus(request(app).get(url('firstgear')).set(bearer(learner)), 200);
    expect(res.body.courses).toHaveLength(4);
    await request(app)
      .get(url('firstgear'))
      .query({ includeInactive: 'true' })
      .set(bearer(learner))
      .expect(403);
  });
});

describe('managing courses', () => {
  it('creates a course with components and an opening price history entry', async () => {
    const body = course();
    const created = await expectStatus(
      request(app).post(url('firstgear')).set(bearer(fgOwner)).send(body),
      201,
    );
    expect(created.headers.location).toMatch(/courses\/[0-9a-f-]{36}$/);
    expect(created.body).toMatchObject({
      code: body.code,
      isActive: true,
      minAgeYears: 18,
      pricePaise: 500_000,
      components: [{ type: 'practical_lesson', quantity: 12 }],
    });
    const hist = await expectStatus(
      request(app)
        .get(url('firstgear', `/${created.body.id}/price-history`))
        .set(bearer(fgOwner)),
      200,
    );
    expect(hist.body.history).toHaveLength(1);
    expect(hist.body.history[0]).toMatchObject({
      pricePaise: 500_000,
      pricesIncludeGst: true,
      changeReason: 'Course created',
    });
  });

  it('refuses duplicate codes inside a school but allows the same code in another', async () => {
    const body = course();
    await expectStatus(request(app).post(url('firstgear')).set(bearer(fgOwner)).send(body), 201);
    const dup = await request(app).post(url('firstgear')).set(bearer(fgOwner)).send(body);
    expect(dup.status).toBe(409);
    expect(dup.body.error.message).toMatch(/already exists/);
    await expectStatus(request(app).post(url('roadstar')).set(bearer(rsOwner)).send(body), 201);
  });

  it('validates the shape of a course', async () => {
    const post = (b: unknown) =>
      request(app)
        .post(url('firstgear'))
        .set(bearer(fgOwner))
        .send(b as object);
    const noExtra = await post(course({ extraLessonPricePaise: null }));
    expect(noExtra.status).toBe(400);
    expect(JSON.stringify(noExtra.body.error.details)).toMatch(/extra lesson/);
    expect((await post(course({ lessonDurationMinutes: 50 }))).status).toBe(400);
    expect((await post(course({ pricePaise: -1 }))).status).toBe(400);
    expect((await post(course({ vehicleType: 'simulator' }))).status).toBe(400);
    expect((await post(course({ code: 'bad code!' }))).status).toBe(400);
    expect(
      (
        await post(
          course({
            components: [{ type: 'practical_lesson', quantity: null, durationMinutes: null }],
          }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await post(
          course({
            components: [
              { type: 'home_pickup', quantity: null, durationMinutes: null },
              { type: 'home_pickup', quantity: null, durationMinutes: null },
            ],
          }),
        )
      ).status,
    ).toBe(400);
    await expectStatus(
      post(course({ pricingModel: 'per_session', extraLessonPricePaise: null, components: [] })),
      201,
    );
  });

  it('a price change is recorded with its reason; other edits do not touch the history', async () => {
    const c = await expectStatus(
      request(app).post(url('firstgear')).set(bearer(fgOwner)).send(course()),
      201,
    );
    const id = c.body.id as string;
    const priced = await expectStatus(
      request(app)
        .patch(url('firstgear', `/${id}`))
        .set(bearer(fgOwner))
        .send({ pricePaise: 550_000, priceChangeReason: 'Fuel costs up' }),
      200,
    );
    expect(priced.body.pricePaise).toBe(550_000);
    expect(priced.body.priceBreakdown.totalPaise).toBe(550_000);
    await expectStatus(
      request(app)
        .patch(url('firstgear', `/${id}`))
        .set(bearer(fgOwner))
        .send({ name: 'Geared Bike (new)' }),
      200,
    );

    const hist = await expectStatus(
      request(app)
        .get(url('firstgear', `/${id}/price-history`))
        .set(bearer(fgOwner)),
      200,
    );
    expect(hist.body.history).toHaveLength(2);
    expect(hist.body.history[0]).toMatchObject({
      pricePaise: 550_000,
      changeReason: 'Fuel costs up',
    }); // newest first
    expect(hist.body.history[1].pricePaise).toBe(500_000);
  });

  it('an update only changes the fields that were sent (no silent resets)', async () => {
    const c = await expectStatus(
      request(app)
        .post(url('firstgear'))
        .set(bearer(fgOwner))
        .send(course({ isActive: false, sortOrder: 7, minAgeYears: 20 })),
      201,
    );
    const id = c.body.id as string;
    const res = await expectStatus(
      request(app)
        .patch(url('firstgear', `/${id}`))
        .set(bearer(fgOwner))
        .send({ name: 'Renamed' }),
      200,
    );
    expect(res.body).toMatchObject({
      name: 'Renamed',
      isActive: false,
      sortOrder: 7,
      minAgeYears: 20,
    });
    expect(res.body.components).toHaveLength(1);
  });

  it('replaces components when they are sent', async () => {
    const c = await expectStatus(
      request(app).post(url('firstgear')).set(bearer(fgOwner)).send(course()),
      201,
    );
    const res = await expectStatus(
      request(app)
        .patch(url('firstgear', `/${c.body.id}`))
        .set(bearer(fgOwner))
        .send({
          components: [
            { type: 'theory_class', quantity: 3, durationMinutes: 60 },
            { type: 'home_pickup', quantity: null, durationMinutes: null },
          ],
        }),
      200,
    );
    expect(res.body.components).toEqual([
      { type: 'theory_class', quantity: 3, durationMinutes: 60 },
      { type: 'home_pickup', quantity: null, durationMinutes: null },
    ]);
  });

  it('switching a course to a package requires an extra-lesson price', async () => {
    const c = await expectStatus(
      request(app)
        .post(url('firstgear'))
        .set(bearer(fgOwner))
        .send(course({ pricingModel: 'per_session', extraLessonPricePaise: null, components: [] })),
      201,
    );
    const bad = await request(app)
      .patch(url('firstgear', `/${c.body.id}`))
      .set(bearer(fgOwner))
      .send({ pricingModel: 'package' });
    expect(bad.status).toBe(400);
    await expectStatus(
      request(app)
        .patch(url('firstgear', `/${c.body.id}`))
        .set(bearer(fgOwner))
        .send({ pricingModel: 'package', extraLessonPricePaise: 45_000 }),
      200,
    );
  });

  it('archiving hides a course from learners, keeps it for managers, and can be undone', async () => {
    const c = await expectStatus(
      request(app).post(url('firstgear')).set(bearer(fgOwner)).send(course()),
      201,
    );
    const id = c.body.id as string;
    await request(app)
      .delete(url('firstgear', `/${id}`))
      .set(bearer(fgOwner))
      .expect(204);

    const live = await expectStatus(request(app).get(url('firstgear')).set(bearer(fgOwner)), 200);
    expect(live.body.courses.map((x: { id: string }) => x.id)).not.toContain(id);
    const all = await expectStatus(
      request(app).get(url('firstgear')).query({ includeInactive: 'true' }).set(bearer(fgOwner)),
      200,
    );
    expect(all.body.courses.find((x: { id: string }) => x.id === id).archivedAt).toBeTruthy();
    await request(app)
      .get(url('firstgear', `/${id}`))
      .set(bearer(learner))
      .expect(404);
    await request(app)
      .patch(url('firstgear', `/${id}`))
      .set(bearer(fgOwner))
      .send({ name: 'Edited' })
      .expect(409);

    const back = await expectStatus(
      request(app)
        .post(url('firstgear', `/${id}/restore`))
        .set(bearer(fgOwner)),
      200,
    );
    expect(back.body).toMatchObject({ archivedAt: null, isActive: false }); // restored, but not live until switched on
    // its code stays reserved while archived
    const again = await request(app)
      .post(url('firstgear'))
      .set(bearer(fgOwner))
      .send(course({ code: c.body.code }));
    expect(again.status).toBe(409);
  });

  it('every change is audited', async () => {
    const c = await expectStatus(
      request(app).post(url('firstgear')).set(bearer(fgOwner)).send(course()),
      201,
    );
    await expectStatus(
      request(app)
        .patch(url('firstgear', `/${c.body.id}`))
        .set(bearer(fgOwner))
        .send({ pricePaise: 600_000 }),
      200,
    );
    const admin = await connectAs('platform');
    const { rows } = await admin.query(
      `SELECT action, changes FROM audit_logs WHERE entity_type = 'course' AND entity_id = $1 ORDER BY id`,
      [c.body.id],
    );
    expect(rows.map((r) => r.action)).toEqual(['create', 'update']);
    expect(rows[1].changes.pricePaise).toEqual([500_000, 600_000]);
  });
});

describe('who may do what', () => {
  it('office staff can read courses but not change them; learners cannot manage either', async () => {
    await expectStatus(request(app).get(url('firstgear')).set(bearer(fgStaff)), 200);
    await request(app).post(url('firstgear')).set(bearer(fgStaff)).send(course()).expect(403);
    await request(app).post(url('firstgear')).set(bearer(learner)).send(course()).expect(403);
    const any = (await request(app).get(url('firstgear')).set(bearer(fgOwner))).body.courses[0]
      .id as string;
    await request(app)
      .patch(url('firstgear', `/${any}`))
      .set(bearer(fgStaff))
      .send({ name: 'x' })
      .expect(403);
    await request(app)
      .delete(url('firstgear', `/${any}`))
      .set(bearer(learner))
      .expect(403);
    await request(app)
      .get(url('firstgear', `/${any}/price-history`))
      .set(bearer(fgStaff))
      .expect(403);
  });
});

describe('isolation between schools', () => {
  it('a school only ever sees its own courses', async () => {
    const fg = await expectStatus(
      request(app).get(url('firstgear')).query({ includeInactive: 'true' }).set(bearer(fgOwner)),
      200,
    );
    const rs = await expectStatus(
      request(app).get(url('roadstar')).query({ includeInactive: 'true' }).set(bearer(rsOwner)),
      200,
    );
    const fgIds = new Set(fg.body.courses.map((c: { id: string }) => c.id));
    for (const c of rs.body.courses) expect(fgIds.has(c.id)).toBe(false);
    expect(rs.body.courses.map((c: { code: string }) => c.code)).toEqual(
      expect.arrayContaining(['TWO_WHEELER', 'CAR_LEARNER']),
    );
  });

  it("another school's course id behaves exactly like a missing one", async () => {
    const fgCourse = (await request(app).get(url('firstgear')).set(bearer(fgOwner))).body.courses[0]
      .id as string;
    const missing = '00000000-0000-4000-8000-000000000000';
    const calls: [string, () => request.Test][] = [
      ['GET', () => request(app).get(url('roadstar', `/${fgCourse}`))],
      [
        'PATCH',
        () =>
          request(app)
            .patch(url('roadstar', `/${fgCourse}`))
            .send({ name: 'hacked' }),
      ],
      ['DELETE', () => request(app).delete(url('roadstar', `/${fgCourse}`))],
      ['restore', () => request(app).post(url('roadstar', `/${fgCourse}/restore`))],
      ['price-history', () => request(app).get(url('roadstar', `/${fgCourse}/price-history`))],
    ];
    for (const [label, make] of calls) {
      const res = await make().set(bearer(rsOwner));
      expect(res.status, label).toBe(404);
      expect(res.body.error.code, label).toBe('NOT_FOUND');
    }
    const miss = await request(app)
      .get(url('roadstar', `/${missing}`))
      .set(bearer(rsOwner));
    expect(miss.status).toBe(404);
    // and FirstGear's course is untouched
    const still = await expectStatus(
      request(app)
        .get(url('firstgear', `/${fgCourse}`))
        .set(bearer(fgOwner)),
      200,
    );
    expect(still.body.name).not.toBe('hacked');
  });

  it("a school's token cannot be used on another school's courses URL", async () => {
    await request(app).get(url('firstgear')).set(bearer(rsOwner)).expect(404);
    await request(app).post(url('firstgear')).set(bearer(rsOwner)).send(course()).expect(404);
  });
});
