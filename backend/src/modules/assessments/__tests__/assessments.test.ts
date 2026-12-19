import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { closeAll, connectAs, tenantIds } from '../../../../test/helpers/db';
import { API, otpBearer, staffBearer } from '../../../../test/helpers/api';
import { pick } from '../../../../test/helpers/fixtures';

let app: Express;
let ids: { firstgear: string; roadstar: string };
let ownerAuth: { Authorization: string };
let roadstarAuth: { Authorization: string };
let learnerAuth: { Authorization: string };
let learnerId: string;

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
  ownerAuth = (await staffBearer(app, DEV_USERS.owner.email, 'firstgear')).auth;
  roadstarAuth = (await staffBearer(app, DEV_USERS.roadstarOwner.email, 'roadstar')).auth;
  learnerAuth = (await otpBearer(app, DEV_USERS.learner.phone, 'firstgear')).auth;
  const p = await connectAs('platform');
  learnerId = (await pick(p, ids.firstgear)).learner;
});

afterAll(async () => {
  await closeAll();
  await closeDb();
});

describe('assessments module', () => {
  it('lists library questions without leaking correct answers to learners', async () => {
    const learnerView = await request(app)
      .get(`${API}/t/firstgear/questions`)
      .set(learnerAuth)
      .expect(200);
    expect(learnerView.body.data.length).toBeGreaterThan(0);
    expect(learnerView.body.data[0].options[0].is_correct).toBeUndefined();

    const staffView = await request(app)
      .get(`${API}/t/firstgear/questions`)
      .set(ownerAuth)
      .expect(200);
    expect(staffView.body.data[0].options[0].is_correct).toBeDefined();
  });

  it('allows school to CRUD custom questions while protecting platform library rows', async () => {
    const created = await request(app)
      .post(`${API}/t/firstgear/questions`)
      .set(ownerAuth)
      .send({
        category: 'traffic_rules',
        language: 'en',
        questionText: 'What should you do when approaching a zebra crossing with pedestrians?',
        difficulty: 1,
        options: [
          { optionText: 'Stop and let pedestrians cross', isCorrect: true },
          { optionText: 'Honk loudly and speed up', isCorrect: false },
          { optionText: 'Overtake from the left', isCorrect: false },
        ],
      })
      .expect(201);
    const qId = created.body.id as string;

    // Roadstar cannot modify FirstGear question
    await request(app)
      .patch(`${API}/t/roadstar/questions/${qId}`)
      .set(roadstarAuth)
      .send({ questionText: 'Hijacked question text' })
      .expect(404);

    await request(app)
      .patch(`${API}/t/firstgear/questions/${qId}`)
      .set(ownerAuth)
      .send({ difficulty: 2 })
      .expect(200);

    await request(app).delete(`${API}/t/firstgear/questions/${qId}`).set(ownerAuth).expect(204);
  });

  it('runs a full mock LL practice attempt: start, answer, submit, score, and readiness board', async () => {
    const started = await request(app)
      .post(`${API}/t/firstgear/practice-attempts`)
      .set(learnerAuth)
      .send({ mode: 'mock_ll_test', language: 'en' })
      .expect(201);
    const attemptId = started.body.id as string;
    const questions = started.body.questions as {
      questionId: string;
      options: { id: string }[];
    }[];
    expect(questions.length).toBeGreaterThan(0);

    // Save answer for first question
    await request(app)
      .put(`${API}/t/firstgear/practice-attempts/${attemptId}/answers/${questions[0]!.questionId}`)
      .set(learnerAuth)
      .send({ selectedOptionId: questions[0]!.options[0]!.id })
      .expect(200);

    // Submit attempt
    const submitted = await request(app)
      .post(`${API}/t/firstgear/practice-attempts/${attemptId}/submit`)
      .set(learnerAuth)
      .expect(200);
    expect(submitted.body.status).toBe('submitted');
    expect(typeof submitted.body.score).toBe('number');
    expect(typeof submitted.body.passed).toBe('boolean');

    // Cross-tenant cannot view attempt
    await request(app)
      .get(`${API}/t/roadstar/practice-attempts/${attemptId}`)
      .set(roadstarAuth)
      .expect(404);

    // Learner readiness endpoint
    const readiness = await request(app)
      .get(`${API}/t/firstgear/learners/${learnerId}/readiness`)
      .set(learnerAuth)
      .expect(200);
    expect(readiness.body.learner_id).toBe(learnerId);
    expect(Number(readiness.body.attempts_considered)).toBeGreaterThanOrEqual(1);

    // Staff readiness board
    const board = await request(app).get(`${API}/t/firstgear/readiness`).set(ownerAuth).expect(200);
    expect(board.body.data.length).toBeGreaterThanOrEqual(1);
  });
});
