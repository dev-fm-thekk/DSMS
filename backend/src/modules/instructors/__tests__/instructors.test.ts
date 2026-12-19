import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { DEV_USERS, FIRSTGEAR_INSTRUCTORS } from '@/db/seed/dev-credentials';
import { closeAll, connectAs, tenantIds } from '../../../../test/helpers/db';
import { API, otpBearer, staffBearer } from '../../../../test/helpers/api';
import { bookTrial, newLearner, pick } from '../../../../test/helpers/fixtures';

let app: Express;
let ids: { firstgear: string; roadstar: string };
let ownerAuth: { Authorization: string };
let roadstarAuth: { Authorization: string };
let instructorAuth: { Authorization: string };
let firstInstructorId: string;

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
  ownerAuth = (await staffBearer(app, DEV_USERS.owner.email, 'firstgear')).auth;
  roadstarAuth = (await staffBearer(app, DEV_USERS.roadstarOwner.email, 'roadstar')).auth;
  instructorAuth = (await otpBearer(app, FIRSTGEAR_INSTRUCTORS[0].phone, 'firstgear')).auth;
  const p = await connectAs('platform');
  const fg = await pick(p, ids.firstgear);
  firstInstructorId = fg.instructors[0]!;
});

afterAll(async () => {
  await closeAll();
  await closeDb();
});

describe('instructors module', () => {
  it('lists and filters instructors by vehicleType and gender; isolates tenants', async () => {
    const all = await request(app).get(`${API}/t/firstgear/instructors`).set(ownerAuth).expect(200);
    expect(all.body.data.length).toBe(10);

    const femaleScooter = await request(app)
      .get(`${API}/t/firstgear/instructors?vehicleType=scooter&gender=female`)
      .set(ownerAuth)
      .expect(200);
    expect(femaleScooter.body.data.length).toBeGreaterThanOrEqual(1);
    expect(
      femaleScooter.body.data.every(
        (i: { gender: string; vehicleTypes: string[] }) =>
          i.gender === 'female' && i.vehicleTypes.includes('scooter'),
      ),
    ).toBe(true);

    // Roadstar cannot read FirstGear instructor
    await request(app)
      .get(`${API}/t/roadstar/instructors/${firstInstructorId}`)
      .set(roadstarAuth)
      .expect(404);
  });

  it('instructor with own scope sees only their own profile', async () => {
    const list = await request(app)
      .get(`${API}/t/firstgear/instructors`)
      .set(instructorAuth)
      .expect(200);
    expect(list.body.data.length).toBe(1);
    expect(list.body.data[0].id).toBe(firstInstructorId);
  });

  it('lists shift templates and updates an instructor roster', async () => {
    const shifts = await request(app)
      .get(`${API}/t/firstgear/shift-templates`)
      .set(ownerAuth)
      .expect(200);
    expect(shifts.body.data.length).toBeGreaterThanOrEqual(1);
    const shiftId = shifts.body.data[0].id as string;

    const updated = await request(app)
      .put(`${API}/t/firstgear/instructors/${firstInstructorId}/roster`)
      .set(ownerAuth)
      .send({
        assignments: [1, 2, 3, 4, 5, 6].map((weekday) => ({
          shiftTemplateId: shiftId,
          weekday,
          effectiveFrom: '2026-01-01',
        })),
      })
      .expect(200);
    expect(updated.body.data.length).toBe(6);
  });

  it('leave request + approval without conflicts creates a DB-level reservation', async () => {
    const startsAt = '2027-03-10T01:00:00.000Z';
    const endsAt = '2027-03-10T06:00:00.000Z';

    const created = await request(app)
      .post(`${API}/t/firstgear/leaves`)
      .set(instructorAuth)
      .send({ leaveType: 'casual', startsAt, endsAt, reason: 'Family event' })
      .expect(201);
    expect(created.body.status).toBe('pending');

    const approved = await request(app)
      .post(`${API}/t/firstgear/leaves/${created.body.id}/approve`)
      .set(ownerAuth)
      .send({})
      .expect(200);
    expect(approved.body.leave.status).toBe('approved');
    expect(approved.body.reservationCreated).toBe(true);
    expect(approved.body.disruptionId).toBeNull();

    // Booking a lesson during the approved leave must be rejected by DB exclusion constraint (409 SLOT_CONFLICT)
    const p = await connectAs('platform');
    const fg = await pick(p, ids.firstgear);
    const learnerId = await newLearner(p, ids.firstgear, 'Leave Conflict Learner');
    const conflict = await request(app).post(`${API}/t/firstgear/lessons`).set(ownerAuth).send({
      lessonType: 'trial',
      learnerId,
      instructorId: firstInstructorId,
      vehicleId: fg.cars[0]!,
      startsAt: '2027-03-10T02:00:00.000Z',
      endsAt: '2027-03-10T02:45:00.000Z',
    });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('SLOT_CONFLICT');

    // Clean up leave by cancelling it
    await request(app)
      .post(`${API}/t/firstgear/leaves/${created.body.id}/cancel`)
      .set(ownerAuth)
      .expect(200);
  });

  it('approving leave with overlapping lessons opens a disruption with replacement suggestion', async () => {
    const p = await connectAs('platform');
    const fg = await pick(p, ids.firstgear);
    const learnerId = await newLearner(p, ids.firstgear, 'Disrupted Leave Learner');
    const start = '2027-04-12T03:00:00.000Z';
    const end = '2027-04-12T03:45:00.000Z';
    const lessonId = await bookTrial(p, {
      tenantId: ids.firstgear,
      learnerId,
      instructorId: firstInstructorId,
      vehicleId: fg.cars[0]!,
      start,
      end,
    });

    const leave = await request(app)
      .post(`${API}/t/firstgear/leaves`)
      .set(ownerAuth)
      .send({
        instructorId: firstInstructorId,
        leaveType: 'sick',
        startsAt: '2027-04-12T01:00:00.000Z',
        endsAt: '2027-04-12T08:00:00.000Z',
      })
      .expect(201);

    const approved = await request(app)
      .post(`${API}/t/firstgear/leaves/${leave.body.id}/approve`)
      .set(ownerAuth)
      .send({})
      .expect(200);
    expect(approved.body.disruptionId).toBeTruthy();
    expect(approved.body.impactedLessonCount).toBe(1);
    expect(approved.body.reservationCreated).toBe(false);

    // Clean up disruption + leave + lesson
    await request(app)
      .post(`${API}/t/firstgear/disruptions/${approved.body.disruptionId}/apply`)
      .set(ownerAuth)
      .send({ applySuggestions: true })
      .expect(200);
    await request(app)
      .post(`${API}/t/firstgear/leaves/${leave.body.id}/cancel`)
      .set(ownerAuth)
      .expect(200);
    await request(app)
      .post(`${API}/t/firstgear/lessons/${lessonId}/cancel`)
      .set(ownerAuth)
      .send({ reason: 'instructor_unavailable' });
  });
});
