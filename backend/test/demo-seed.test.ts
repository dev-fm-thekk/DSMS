import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { seedDemoStory } from '@/db/seed/demo-story';
import { closeAll } from './helpers/db';
import { API, bearer, expectStatus, staffToken } from './helpers/http';

let app: Express;
let owner: string;
beforeAll(async () => {
  app = createApp();
  owner = await staffToken(app, DEV_USERS.owner.email, 'firstgear');
});
afterAll(async () => {
  await closeAll();
  await closeDb();
});
const get = (path: string) => request(app).get(`${API}/t/firstgear${path}`).set(bearer(owner));

describe('the demo story', () => {
  it('fills FirstGear with a believable month, through the real rules, and is safe to run twice', async () => {
    const logs: string[] = [];
    await seedDemoStory((m) => logs.push(m));
    expect(logs.length).toBeGreaterThanOrEqual(4);

    const dues = (await expectStatus(get('/billing/dues?limit=200'), 200)).body;
    const names = dues.items.map((i: { learner: { fullName: string } }) => i.learner.fullName);
    expect(names).toEqual(expect.arrayContaining(['Neha Joshi', 'Isha Kulkarni']));
    const neha = dues.items.find(
      (i: { learner: { fullName: string } }) => i.learner.fullName === 'Neha Joshi',
    );
    expect(neha.dueNowPaise).toBeGreaterThan(0); // the driving test is booked, so her balance is due
    const board = (await expectStatus(get('/licensing/journeys'), 200)).body;
    expect(board.counts).toMatchObject({
      dl_test_booked: expect.any(Number),
      ll_applied: expect.any(Number),
    });
    const dash = (await expectStatus(get('/dashboard?period=month'), 200)).body;
    expect(dash.revenue.invoicedPaise).toBeGreaterThan(0);
    expect(dash.collections.collectedPaise).toBeGreaterThan(0);

    const again: string[] = [];
    await seedDemoStory((m) => again.push(m));
    expect(again).toEqual(['demo story is already there']);
  });
});
