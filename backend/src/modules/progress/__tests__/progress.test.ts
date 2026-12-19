import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { DEV_USERS, FIRSTGEAR_INSTRUCTORS } from '@/db/seed/dev-credentials';
import { closeAll, connectAs, tenantIds } from '../../../../test/helpers/db';
import { API, otpBearer, staffBearer } from '../../../../test/helpers/api';
import { bookTrial, pick } from '../../../../test/helpers/fixtures';

let app: Express;
let ids: { firstgear: string; roadstar: string };
let ownerAuth: { Authorization: string };
let roadstarAuth: { Authorization: string };
let learnerAuth: { Authorization: string };
let instructorAuth: { Authorization: string };
let otherInstructorAuth: { Authorization: string };

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
  ownerAuth = (await staffBearer(app, DEV_USERS.owner.email, 'firstgear')).auth;
  roadstarAuth = (await staffBearer(app, DEV_USERS.roadstarOwner.email, 'roadstar')).auth;
  learnerAuth = (await otpBearer(app, DEV_USERS.learner.phone, 'firstgear')).auth;
  instructorAuth = (await otpBearer(app, FIRSTGEAR_INSTRUCTORS[0].phone, 'firstgear')).auth;
  otherInstructorAuth = (await otpBearer(app, FIRSTGEAR_INSTRUCTORS[1].phone, 'firstgear')).auth;
});

afterAll(async () => {
  await closeAll();
  await closeDb();
});

describe('progress module', () => {
  it('lists shared library skills and allows school-specific skill creation', async () => {
    const res = await request(app)
      .get(`${API}/t/firstgear/skills?vehicleType=car`)
      .set(ownerAuth)
      .expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);

    const code = `school_skill_${Date.now()}`.slice(0, 35);
    const created = await request(app)
      .post(`${API}/t/firstgear/skills`)
      .set(ownerAuth)
      .send({
        code,
        name: 'School Custom Skill',
        category: 'manoeuvres',
        vehicleType: 'car',
        isCoreForTest: false,
      })
      .expect(201);
    expect(created.body.code).toBe(code);
  });

  it('submits idempotent lesson report, updates skill matrix, enforces ownership and tenant isolation', async () => {
    const p = await connectAs('platform');
    const fg = await pick(p, ids.firstgear);
    const start = '2026-11-01T02:00:00.000Z';
    const end = '2026-11-01T02:45:00.000Z';
    const lessonId = await bookTrial(p, {
      tenantId: ids.firstgear,
      learnerId: fg.learner,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      start,
      end,
    });

    const skillsRes = await request(app)
      .get(`${API}/t/firstgear/skills?vehicleType=car`)
      .set(ownerAuth)
      .expect(200);
    const skillId = skillsRes.body.data[0].id as string;
    const clientGeneratedId = randomUUID();

    // Another instructor cannot submit a report for instructor 0's lesson
    await request(app)
      .post(`${API}/t/firstgear/lessons/${lessonId}/report`)
      .set(otherInstructorAuth)
      .send({
        clientGeneratedId: randomUUID(),
        overallRating: 3,
        skills: [{ skillId, level: 'introduced' }],
      })
      .expect(403);

    // Assigned instructor submits report
    const created = await request(app)
      .post(`${API}/t/firstgear/lessons/${lessonId}/report`)
      .set(instructorAuth)
      .send({
        clientGeneratedId,
        summary: 'Great clutch control today',
        overallRating: 4,
        learnerConfidence: 4,
        recommendsTestReadiness: true,
        visibleToLearner: true,
        skills: [{ skillId, level: 'competent', notes: 'Smooth starts' }],
      })
      .expect(201);
    expect(created.body.skills.length).toBe(1);

    // Offline replay with same clientGeneratedId returns 200 idempotently
    const replayed = await request(app)
      .post(`${API}/t/firstgear/lessons/${lessonId}/report`)
      .set(instructorAuth)
      .send({
        clientGeneratedId,
        summary: 'Great clutch control today',
        overallRating: 4,
        skills: [{ skillId, level: 'competent' }],
      })
      .expect(200);
    expect(replayed.body.id).toBe(created.body.id);
    expect(replayed.body.replayed).toBe(true);

    // Learner sees their own progress matrix & reports
    const progress = await request(app)
      .get(`${API}/t/firstgear/learners/${fg.learner}/progress`)
      .set(learnerAuth)
      .expect(200);
    const skillEntry = progress.body.skills.find(
      (s: { skill_id: string }) => s.skill_id === skillId,
    );
    expect(skillEntry.level).toBe('competent');

    const reports = await request(app)
      .get(`${API}/t/firstgear/learners/${fg.learner}/reports`)
      .set(learnerAuth)
      .expect(200);
    expect(reports.body.data.some((r: { id: string }) => r.id === created.body.id)).toBe(true);

    // Cross-tenant cannot read learner progress
    await request(app)
      .get(`${API}/t/roadstar/learners/${fg.learner}/progress`)
      .set(roadstarAuth)
      .expect(404);
  });
});
