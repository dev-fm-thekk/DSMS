import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { setNowForTests } from '@/core/clock';
import { closeDb } from '@/db/client';
import { DEV_USERS, FIRSTGEAR_INSTRUCTORS } from '@/db/seed/dev-credentials';
import {
  canLearnerMove,
  canMarkNoShowNow,
  canStartLessonNow,
  lessonWhen,
  canTransitionLesson,
  computeCancellationOutcome,
  computePaddedStart,
  rankCandidatePairs,
} from '../scheduling.policies';
import { closeAll, connectAs, tenantIds } from '../../../../test/helpers/db';
import { API, otpBearer, staffBearer } from '../../../../test/helpers/api';
import { newLearner, pick } from '../../../../test/helpers/fixtures';

let app: Express;
let ids: { firstgear: string; roadstar: string };
let ownerAuth: { Authorization: string };
let roadstarAuth: { Authorization: string };
let learnerAuth: { Authorization: string };
let instructorAuth: { Authorization: string };

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
  ownerAuth = (await staffBearer(app, DEV_USERS.owner.email, 'firstgear')).auth;
  roadstarAuth = (await staffBearer(app, DEV_USERS.roadstarOwner.email, 'roadstar')).auth;
  learnerAuth = (await otpBearer(app, DEV_USERS.learner.phone, 'firstgear')).auth;
  instructorAuth = (await otpBearer(app, FIRSTGEAR_INSTRUCTORS[0].phone, 'firstgear')).auth;
});

afterAll(async () => {
  await closeAll();
  await closeDb();
});

describe('scheduling policies (unit)', () => {
  it("writes a lesson time in the school's own timezone", () => {
    // 01:30 UTC is 7:00 am in India; the UTC day is still the 20th for 18:30 UTC onwards
    expect(lessonWhen(new Date('2026-12-22T01:30:00.000Z'), 'Asia/Kolkata')).toBe(
      'Tue 22 Dec, 7:00 am',
    );
    expect(lessonWhen(new Date('2026-12-20T19:00:00.000Z'), 'Asia/Kolkata')).toBe(
      'Mon 21 Dec, 12:30 am',
    );
    expect(lessonWhen(new Date('2026-12-22T10:15:00.000Z'), 'Asia/Kolkata')).toBe(
      'Tue 22 Dec, 3:45 pm',
    );
  });

  it('lets a lesson start from 30 minutes before its time, and no-show only once it has begun', () => {
    const startsAt = new Date('2026-12-21T01:30:00.000Z');
    const at = (iso: string) => ({ startsAt, now: new Date(iso) });
    expect(canStartLessonNow(at('2026-12-20T01:30:00.000Z'))).toBe(false); // a day before
    expect(canStartLessonNow(at('2026-12-21T00:59:00.000Z'))).toBe(false); // 31 minutes before
    expect(canStartLessonNow(at('2026-12-21T01:00:00.000Z'))).toBe(true); // exactly 30 minutes before
    expect(canStartLessonNow(at('2026-12-21T02:00:00.000Z'))).toBe(true); // already under way
    expect(canMarkNoShowNow(at('2026-12-21T01:29:00.000Z'))).toBe(false);
    expect(canMarkNoShowNow(at('2026-12-21T01:30:00.000Z'))).toBe(true);
  });

  it('enforces lesson state machine transitions', () => {
    expect(canTransitionLesson('scheduled', 'in_progress')).toBe(true);
    expect(canTransitionLesson('scheduled', 'cancelled')).toBe(true);
    expect(canTransitionLesson('in_progress', 'completed')).toBe(true);
    expect(canTransitionLesson('completed', 'cancelled')).toBe(false);
    expect(canTransitionLesson('cancelled', 'in_progress')).toBe(false);
  });

  it('applies late cancellation rule strictly for learner/guardian', () => {
    const start = new Date('2026-12-20T10:00:00Z');
    const twoHoursBefore = new Date('2026-12-20T08:00:00Z');
    const fourHoursBefore = new Date('2026-12-20T06:00:00Z');

    expect(
      computeCancellationOutcome({
        actor: 'learner',
        startsAt: start,
        cancelledAt: twoHoursBefore,
        cutoffHours: 3,
      }),
    ).toEqual({ status: 'late_cancelled', consumesCredit: true });

    expect(
      computeCancellationOutcome({
        actor: 'learner',
        startsAt: start,
        cancelledAt: fourHoursBefore,
        cutoffHours: 3,
      }),
    ).toEqual({ status: 'cancelled', consumesCredit: false });

    expect(
      computeCancellationOutcome({
        actor: 'staff',
        startsAt: start,
        cancelledAt: twoHoursBefore,
        cutoffHours: 3,
      }),
    ).toEqual({ status: 'cancelled', consumesCredit: false });

    expect(canLearnerMove({ startsAt: start, now: twoHoursBefore, cutoffHours: 3 })).toBe(false);
    expect(canLearnerMove({ startsAt: start, now: fourHoursBefore, cutoffHours: 3 })).toBe(true);
  });

  it('pads start time for pickup buffer and ranks continuity pairs first', () => {
    const start = new Date('2026-12-20T06:30:00Z');
    expect(computePaddedStart(start, true, 15).toISOString()).toBe('2026-12-20T06:15:00.000Z');
    expect(computePaddedStart(start, false, 15).toISOString()).toBe('2026-12-20T06:30:00.000Z');

    const ranked = rankCandidatePairs(
      [
        {
          instructorId: 'i2',
          instructorName: 'B',
          instructorGender: 'male',
          vehicleId: 'v2',
          vehicleName: 'Car 2',
          transmission: 'manual',
        },
        {
          instructorId: 'i1',
          instructorName: 'A',
          instructorGender: 'female',
          vehicleId: 'v1',
          vehicleName: 'Car 1',
          transmission: 'manual',
        },
      ],
      {
        primaryInstructorId: 'i1',
        primaryVehicleId: 'v2',
        instructorLoad: new Map([
          ['i1', 5],
          ['i2', 0],
        ]),
      },
    );
    expect(ranked[0]!.instructorId).toBe('i1');
  });
});

describe('scheduling API (integration)', () => {
  it('returns available slots and filters by woman instructor preference', async () => {
    const res = await request(app)
      .get(
        `${API}/t/firstgear/scheduling/availability?date=2027-06-15&vehicleType=car&preferredInstructorGender=female`,
      )
      .set(ownerAuth)
      .expect(200);
    expect(res.body.slots.length).toBeGreaterThan(0);
    expect(
      res.body.slots.every(
        (s: { suggestedInstructor: { gender: string } }) =>
          s.suggestedInstructor.gender === 'female',
      ),
    ).toBe(true);
  });

  it('concurrent booking of the same slot produces exactly one 201 and the rest 409 SLOT_CONFLICT', async () => {
    const p = await connectAs('platform');
    const fg = await pick(p, ids.firstgear);
    const l1 = await newLearner(p, ids.firstgear, 'Race Learner 1');
    const l2 = await newLearner(p, ids.firstgear, 'Race Learner 2');
    const l3 = await newLearner(p, ids.firstgear, 'Race Learner 3');

    const startsAt = '2027-07-01T02:00:00.000Z';
    const endsAt = '2027-07-01T02:45:00.000Z';

    const results = await Promise.all(
      [l1, l2, l3].map((learnerId) =>
        request(app).post(`${API}/t/firstgear/lessons`).set(ownerAuth).send({
          lessonType: 'trial',
          learnerId,
          instructorId: fg.instructors[0]!,
          vehicleId: fg.cars[0]!,
          startsAt,
          endsAt,
        }),
      ),
    );

    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409]);
    for (const r of results.filter((x) => x.status === 409)) {
      expect(r.body.error.code).toBe('SLOT_CONFLICT');
    }
  });

  it('supports idempotency key replay, day grid, start/complete, and cross-tenant isolation', async () => {
    const p = await connectAs('platform');
    const fg = await pick(p, ids.firstgear);
    const learnerId = await newLearner(p, ids.firstgear, 'Lifecycle Learner');
    const idemKey = `book-${Date.now()}`;
    const payload = {
      lessonType: 'trial',
      learnerId,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      startsAt: '2027-07-05T03:00:00.000Z',
      endsAt: '2027-07-05T03:45:00.000Z',
    };

    const first = await request(app)
      .post(`${API}/t/firstgear/lessons`)
      .set(ownerAuth)
      .set('Idempotency-Key', idemKey)
      .send(payload)
      .expect(201);

    const replay = await request(app)
      .post(`${API}/t/firstgear/lessons`)
      .set(ownerAuth)
      .set('Idempotency-Key', idemKey)
      .send(payload)
      .expect(201);
    expect(replay.body.id).toBe(first.body.id);

    // Cross-tenant cannot read
    await request(app)
      .get(`${API}/t/roadstar/lessons/${first.body.id}`)
      .set(roadstarAuth)
      .expect(404);

    // Day grid includes it
    const day = await request(app)
      .get(`${API}/t/firstgear/scheduling/day?date=2027-07-05`)
      .set(ownerAuth)
      .expect(200);
    expect(day.body.lessons.some((l: { id: string }) => l.id === first.body.id)).toBe(true);

    // months before its time the lesson cannot be started, and nobody can be marked a no-show
    const tooEarly = await request(app)
      .post(`${API}/t/firstgear/lessons/${first.body.id}/start`)
      .set(instructorAuth)
      .send({ startOdometerKm: 1000 })
      .expect(422);
    expect(tooEarly.body.error.message).toMatch(/not until later/i);
    await request(app)
      .post(`${API}/t/firstgear/lessons/${first.body.id}/no-show`)
      .set(ownerAuth)
      .send({})
      .expect(422);
    // 10 minutes before its time it can be started
    setNowForTests(new Date('2027-07-05T02:50:00.000Z'));

    // Instructor starts and completes lesson
    const started = await request(app)
      .post(`${API}/t/firstgear/lessons/${first.body.id}/start`)
      .set(instructorAuth)
      .send({ startOdometerKm: 1000 })
      .expect(200);
    expect(started.body.status).toBe('in_progress');

    const completed = await request(app)
      .post(`${API}/t/firstgear/lessons/${first.body.id}/complete`)
      .set(instructorAuth)
      .send({ endOdometerKm: 1012 })
      .expect(200);
    expect(completed.body.status).toBe('completed');
    setNowForTests(null);
  });

  it('refuses a time that has already passed, for booking, moving and the free-times list', async () => {
    const p = await connectAs('platform');
    const fg = await pick(p, ids.firstgear);
    const learnerId = await newLearner(p, ids.firstgear, 'Past Time Learner');
    const yesterday = new Date(Date.now() - 86_400_000);
    const at = (d: Date) => ({
      startsAt: d.toISOString(),
      endsAt: new Date(d.getTime() + 45 * 60_000).toISOString(),
    });
    const lesson = (d: Date) => ({
      lessonType: 'trial',
      learnerId,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      ...at(d),
    });

    const refused = await request(app)
      .post(`${API}/t/firstgear/lessons`)
      .set(ownerAuth)
      .send(lesson(yesterday))
      .expect(422);
    expect(refused.body.error.message).toMatch(/already passed/i);

    // yesterday has no free times, even for staff
    const free = await request(app)
      .get(`${API}/t/firstgear/scheduling/availability`)
      .query({
        date: yesterday.toISOString().slice(0, 10),
        learnerId,
        lessonType: 'trial',
        vehicleType: 'car',
        durationMinutes: 45,
      })
      .set(ownerAuth)
      .expect(200);
    expect(free.body.slots).toEqual([]);

    // a lesson that is booked cannot be moved back into the past
    const booked = await request(app)
      .post(`${API}/t/firstgear/lessons`)
      .set(ownerAuth)
      .send(lesson(new Date('2027-08-03T03:00:00.000Z')))
      .expect(201);
    await request(app)
      .post(`${API}/t/firstgear/lessons/${booked.body.id}/move`)
      .set(ownerAuth)
      .send(at(yesterday))
      .expect(422);
  });

  it('gives each person one trial lesson, and none once they have joined', async () => {
    const p = await connectAs('platform');
    const fg = await pick(p, ids.firstgear);
    const learnerId = await newLearner(p, ids.firstgear, 'Trial Once Learner');
    const trial = (startsAt: string, endsAt: string) => ({
      lessonType: 'trial',
      learnerId,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      startsAt,
      endsAt,
    });
    const book = (t: ReturnType<typeof trial>) =>
      request(app).post(`${API}/t/firstgear/lessons`).set(ownerAuth).send(t);

    const first = await book(trial('2027-08-10T03:00:00.000Z', '2027-08-10T03:45:00.000Z')).expect(
      201,
    );
    // a second trial while the first is booked is refused
    const again = await book(trial('2027-08-11T03:00:00.000Z', '2027-08-11T03:45:00.000Z')).expect(
      422,
    );
    expect(again.body.error.message).toMatch(/already booked their trial/i);
    // the lesson list can be filtered to trials (the booking screens use this)
    const trials = await request(app)
      .get(`${API}/t/firstgear/lessons`)
      .query({ learnerId, lessonType: 'trial' })
      .set(ownerAuth)
      .expect(200);
    expect(trials.body.data).toHaveLength(1);
    // cancelling it in good time gives the trial back
    await request(app)
      .post(`${API}/t/firstgear/lessons/${first.body.id}/cancel`)
      .set(ownerAuth)
      .send({ reason: 'learner_request' })
      .expect(200);
    await book(trial('2027-08-11T03:00:00.000Z', '2027-08-11T03:45:00.000Z')).expect(201);

    // once they have joined there is no trial at all
    await p.query(`UPDATE learners SET status = 'active' WHERE id = $1`, [learnerId]);
    const joined = await book(trial('2027-08-12T03:00:00.000Z', '2027-08-12T03:45:00.000Z')).expect(
      422,
    );
    expect(joined.body.error.message).toMatch(/have not joined yet/i);
  });

  it('counts late cancellation for learner and allows staff waiver', async () => {
    const p = await connectAs('platform');
    const fg = await pick(p, ids.firstgear);
    const startsAt = new Date(Date.now() + 1 * 3600_000).toISOString(); // 1h from now (< 3h cutoff)
    const endsAt = new Date(Date.now() + 1.75 * 3600_000).toISOString();

    // trials are for people who have not joined: make the seeded learner a prospect with no trial yet, just to book
    await p.query(`DELETE FROM lessons WHERE learner_id = $1 AND lesson_type = 'trial'`, [
      fg.learner,
    ]);
    await p.query(`UPDATE learners SET status = 'prospect' WHERE id = $1`, [fg.learner]);
    const booked = await request(app)
      .post(`${API}/t/firstgear/lessons`)
      .set(ownerAuth)
      .send({
        lessonType: 'trial',
        learnerId: fg.learner,
        instructorId: fg.instructors[2]!,
        vehicleId: fg.cars[2]!,
        startsAt,
        endsAt,
      })
      .expect(201);
    await p.query(`UPDATE learners SET status = 'active' WHERE id = $1`, [fg.learner]);

    const cancelled = await request(app)
      .post(`${API}/t/firstgear/lessons/${booked.body.id}/cancel`)
      .set(learnerAuth)
      .send({ reason: 'learner_request' })
      .expect(200);
    expect(cancelled.body.status).toBe('late_cancelled');
    expect(cancelled.body.cancellationActor).toBe('learner');

    const waived = await request(app)
      .post(`${API}/t/firstgear/lessons/${booked.body.id}/waive`)
      .set(ownerAuth)
      .send({ reason: 'Medical emergency' })
      .expect(200);
    expect(waived.body.consumptionWaived).toBe(true);
  });

  it('creates group class sessions and records attendance within capacity', async () => {
    const p = await connectAs('platform');
    const fg = await pick(p, ids.firstgear);
    const course = (
      await p.query<{ id: string }>(
        `SELECT id FROM courses WHERE tenant_id = $1 AND code = 'CAR_LEARNER' LIMIT 1`,
        [ids.firstgear],
      )
    ).rows[0]!;
    const learnerId = await newLearner(p, ids.firstgear, 'Class Learner');
    const enrollment = (
      await p.query<{ id: string }>(
        `INSERT INTO enrollments (tenant_id, learner_id, course_id, status, list_price_paise, extra_lesson_price_paise, enrolled_at)
         VALUES ($1, $2, $3, 'active', 750000, 45000, now()) RETURNING id`,
        [ids.firstgear, learnerId, course.id],
      )
    ).rows[0]!;

    const cs = await request(app)
      .post(`${API}/t/firstgear/class-sessions`)
      .set(ownerAuth)
      .send({
        classType: 'road_signs',
        title: 'Road Signs 101',
        instructorId: fg.instructors[0]!,
        startsAt: '2027-08-01T04:00:00.000Z',
        endsAt: '2027-08-01T05:00:00.000Z',
        capacity: 10,
        location: 'Room A',
      })
      .expect(201);

    const att = await request(app)
      .put(`${API}/t/firstgear/class-sessions/${cs.body.id}/attendance`)
      .set(ownerAuth)
      .send({
        entries: [{ learnerId, enrollmentId: enrollment.id, status: 'attended' }],
      })
      .expect(200);
    expect(att.body.data.length).toBe(1);
    expect(att.body.data[0].status).toBe('attended');
  });
});
