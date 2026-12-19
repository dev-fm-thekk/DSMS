import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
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
let staff: string;
let rsOwner: string;
let instructor: string;
let aarav: string; // learner login
let sunil: string; // Aarav's father, guardian login
let aaravId: string;

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
  owner = await staffToken(app, DEV_USERS.owner.email, 'firstgear');
  staff = await staffToken(app, DEV_USERS.staff.email, 'firstgear');
  rsOwner = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
  instructor = await phoneToken(app, '+919900000101', 'firstgear');
  aarav = await phoneToken(app, DEV_USERS.learner.phone, 'firstgear');
  sunil = await phoneToken(app, DEV_USERS.guardian.phone, 'firstgear');
  const admin = await connectAs('platform');
  aaravId = (
    await admin.query(`SELECT id FROM learners WHERE tenant_id = $1 AND phone = $2`, [
      ids.firstgear,
      DEV_USERS.learner.phone,
    ])
  ).rows[0].id;
});
afterAll(async () => {
  await closeAll();
  await closeDb();
});

const url = (slug: string, tail = '') => `${API}/t/${slug}/learners${tail}`;
const make = (token: string, body: object, slug = 'firstgear') =>
  request(app).post(url(slug)).set(bearer(token)).send(body);
const newLearner = (over: Record<string, unknown> = {}) => ({
  fullName: 'Sneha Kulkarni',
  phone: uniquePhone(),
  ...over,
});
const created = async (token = staff, over: Record<string, unknown> = {}, slug = 'firstgear') =>
  (await expectStatus(make(token, newLearner(over), slug), 201)).body;

describe('adding a learner', () => {
  it('needs just a name and phone; starts as a prospect with a code and no login', async () => {
    const l = await created();
    expect(l).toMatchObject({
      status: 'prospect',
      hasLogin: false,
      ageYears: null,
      preferredLanguage: 'en',
      preferredInstructorGender: 'any',
      addresses: [],
      guardians: [],
      possibleDuplicates: [],
    });
    expect(l.code).toMatch(/^L-\d{6}$/);
    expect(l.dataConsentAt).toBeNull();
  });

  it("takes an address and a guardian in the same request; the school's city and state fill the gaps", async () => {
    const l = await created(staff, {
      dateOfBirth: '2004-03-15',
      gender: 'female',
      dataConsent: true,
      address: { line1: '12 Baner Road', pincode: '411045' },
      guardian: {
        fullName: 'Sunita Kulkarni',
        phone: uniquePhone(),
        relationship: 'mother',
        isPayer: true,
        isPrimaryContact: true,
      },
    });
    expect(l.dataConsentAt).toBeTruthy();
    expect(l.ageYears).toBeGreaterThanOrEqual(21);
    expect(l.addresses).toEqual([
      expect.objectContaining({
        line1: '12 Baner Road',
        city: 'Pune',
        state: 'Maharashtra',
        isDefaultPickup: true,
      }),
    ]);
    expect(l.guardians).toEqual([
      expect.objectContaining({
        fullName: 'Sunita Kulkarni',
        relationship: 'mother',
        isPayer: true,
        isPrimaryContact: true,
        hasLogin: false,
      }),
    ]);
  });

  it('validates input', async () => {
    const bad = async (over: Record<string, unknown>) =>
      (await make(staff, newLearner(over))).status;
    expect(await bad({ phone: '999' })).toBe(400);
    expect(await bad({ fullName: 'A' })).toBe(400);
    expect(await bad({ dateOfBirth: '2999-01-01' })).toBe(400);
    expect(await bad({ address: { line1: '12 Road', pincode: '12345' } })).toBe(400);
    expect(
      await bad({ guardian: { fullName: 'P', phone: uniquePhone(), relationship: 'cousin' } }),
    ).toBe(400);
  });

  it("shares a parent's phone between siblings and only hints about it", async () => {
    const phone = uniquePhone();
    const first = await created(staff, { fullName: 'Elder Sibling', phone });
    const second = await created(staff, { fullName: 'Younger Sibling', phone });
    expect(second.possibleDuplicates).toEqual([expect.objectContaining({ id: first.id })]);
  });
});

describe('finding a learner quickly', () => {
  it('by name, even with a typo; by phone digits; by code', async () => {
    const find = async (q: string, token = staff) =>
      (await expectStatus(request(app).get(url('firstgear')).query({ q }).set(bearer(token)), 200))
        .body.data as { id: string }[];
    expect((await find('Aarav Patil')).map((x) => x.id)).toContain(aaravId);
    expect((await find('Aarav Patl')).map((x) => x.id)).toContain(aaravId); // typo
    expect((await find('aarav'))[0]!.id).toBe(aaravId); // best match first
    expect((await find('99000 00201')).map((x) => x.id)).toContain(aaravId);
    expect((await find('0201')).map((x) => x.id)).toContain(aaravId);
    const code = (
      await expectStatus(
        request(app)
          .get(url('firstgear', `/${aaravId}`))
          .set(bearer(staff)),
        200,
      )
    ).body.code as string;
    expect((await find(code))[0]!.id).toBe(aaravId);
  });

  it('treats % and _ in the search text literally', async () => {
    const res = await expectStatus(
      request(app).get(url('firstgear')).query({ q: '%' }).set(bearer(staff)),
      200,
    );
    expect(res.body.data).toHaveLength(0);
  });

  it('pages through the whole list without repeats, newest first, and filters by status', async () => {
    const tag = unique('Lp');
    for (let i = 0; i < 5; i++) await created(staff, { fullName: `${tag} Learner ${i}` });
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const res = await expectStatus(
        request(app)
          .get(url('firstgear'))
          .query({ limit: 3, status: 'prospect', ...(cursor ? { cursor } : {}) })
          .set(bearer(staff)),
        200,
      );
      seen.push(...res.body.data.map((x: { id: string }) => x.id));
      cursor = res.body.nextCursor ?? undefined;
    } while (cursor);
    expect(new Set(seen).size).toBe(seen.length);
    const all = await (
      await connectAs('platform')
    ).query(
      `SELECT count(*)::int n FROM learners WHERE tenant_id = $1 AND status = 'prospect' AND deleted_at IS NULL`,
      [ids.firstgear],
    );
    expect(seen.length).toBe(all.rows[0].n);
    expect(
      (await request(app).get(url('firstgear')).query({ cursor: '!!!' }).set(bearer(staff))).status,
    ).toBe(400);
  });
});

describe('editing and status', () => {
  it('edits only what is sent, records consent once, and cannot reset by omission', async () => {
    const l = await created(staff, { notes: 'keep', preferredInstructorGender: 'female' });
    const res = await expectStatus(
      request(app)
        .patch(url('firstgear', `/${l.id}`))
        .set(bearer(staff))
        .send({ fullName: 'Sneha K', email: 'SNEHA@Example.COM', dataConsent: true }),
      200,
    );
    expect(res.body).toMatchObject({
      fullName: 'Sneha K',
      email: 'sneha@example.com',
      notes: 'keep',
      preferredInstructorGender: 'female',
    });
    const at = res.body.dataConsentAt;
    expect(at).toBeTruthy();
    const again = await expectStatus(
      request(app)
        .patch(url('firstgear', `/${l.id}`))
        .set(bearer(staff))
        .send({ dataConsent: true }),
      200,
    );
    expect(again.body.dataConsentAt).toBe(at); // not overwritten
    expect(
      (
        await request(app)
          .patch(url('firstgear', `/${l.id}`))
          .set(bearer(staff))
          .send({ dataConsent: false })
      ).status,
    ).toBe(400);
  });

  it('follows the status rules', async () => {
    const l = await created();
    const setStatus = (status: string) =>
      request(app)
        .post(url('firstgear', `/${l.id}/status`))
        .set(bearer(staff))
        .send({ status });
    expect((await setStatus('completed')).status).toBe(422); // a prospect cannot complete
    expect((await expectStatus(setStatus('active'), 200)).body.status).toBe('active');
    expect((await expectStatus(setStatus('active'), 200)).body.status).toBe('active'); // repeat is fine
    expect((await expectStatus(setStatus('completed'), 200)).body.status).toBe('completed');
    expect((await expectStatus(setStatus('active'), 200)).body.status).toBe('active'); // comes back for another course
    expect((await setStatus('prospect')).status).toBe(400);
  });

  it("activating beyond the plan's active-learner limit is refused", async () => {
    const platform = await connectAs('platform');
    const a = await created(rsOwner, {}, 'roadstar');
    const b = await created(rsOwner, {}, 'roadstar');
    const activate = (id: string) =>
      request(app)
        .post(url('roadstar', `/${id}/status`))
        .set(bearer(rsOwner))
        .send({ status: 'active' });
    try {
      await platform.query(
        `UPDATE tenants SET plan_overrides = '{"max_active_learners": 1}' WHERE id = $1`,
        [ids.roadstar],
      );
      await expectStatus(activate(a.id), 200);
      const blocked = await activate(b.id);
      expect(blocked.status).toBe(403);
      expect(blocked.body.error).toMatchObject({
        code: 'PLAN_LIMIT_REACHED',
        details: { resource: 'active_learners', limit: 1, current: 1 },
      });
    } finally {
      await platform.query(`UPDATE tenants SET plan_overrides = '{}' WHERE id = $1`, [
        ids.roadstar,
      ]);
    }
    await expectStatus(activate(b.id), 200); // back within the plan's own limit (100)
  });

  it('deletes a learner with no history; refuses when there is history', async () => {
    const empty = await created();
    await request(app)
      .delete(url('firstgear', `/${empty.id}`))
      .set(bearer(staff))
      .expect(204);
    await request(app)
      .get(url('firstgear', `/${empty.id}`))
      .set(bearer(staff))
      .expect(404);

    const withHistory = await created();
    const platform = await connectAs('platform');
    await platform.query(
      `INSERT INTO invoices (tenant_id, learner_id, status, invoice_number, issue_date, issued_at, bill_to_name, place_of_supply_state)
       VALUES ($1, $2, 'issued', $3, '2026-05-10', now(), 'X', '27')`,
      [ids.firstgear, withHistory.id, `FG/2026-27/INV/${unique('T')}`],
    );
    const res = await request(app)
      .delete(url('firstgear', `/${withHistory.id}`))
      .set(bearer(staff));
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/inactive/);
  });
});

describe('addresses and guardians', () => {
  it('keeps exactly one default pickup address', async () => {
    const l = await created(staff, { address: { line1: 'First Address', pincode: '411001' } });
    const second = await expectStatus(
      request(app)
        .post(url('firstgear', `/${l.id}/addresses`))
        .set(bearer(staff))
        .send({ line1: 'Office Address', label: 'work', pincode: '411014', isDefaultPickup: true }),
      201,
    );
    expect(second.body).toMatchObject({ label: 'work', isDefaultPickup: true });
    let got = (
      await expectStatus(
        request(app)
          .get(url('firstgear', `/${l.id}`))
          .set(bearer(staff)),
        200,
      )
    ).body;
    expect(
      got.addresses.filter((a: { isDefaultPickup: boolean }) => a.isDefaultPickup),
    ).toHaveLength(1);
    expect(got.addresses[0].line1).toBe('Office Address'); // default first

    const first = got.addresses.find((a: { line1: string }) => a.line1 === 'First Address');
    const upd = await expectStatus(
      request(app)
        .patch(url('firstgear', `/${l.id}/addresses/${first.id}`))
        .set(bearer(staff))
        .send({ isDefaultPickup: true, landmark: 'Near the temple', latitude: 18.55 }),
      200,
    );
    expect(upd.body).toMatchObject({
      isDefaultPickup: true,
      landmark: 'Near the temple',
      latitude: 18.55,
    });
    got = (
      await request(app)
        .get(url('firstgear', `/${l.id}`))
        .set(bearer(staff))
    ).body;
    expect(
      got.addresses.filter((a: { isDefaultPickup: boolean }) => a.isDefaultPickup),
    ).toHaveLength(1);

    await request(app)
      .delete(url('firstgear', `/${l.id}/addresses/${second.body.id}`))
      .set(bearer(staff))
      .expect(204);
    await request(app)
      .delete(url('firstgear', `/${l.id}/addresses/${second.body.id}`))
      .set(bearer(staff))
      .expect(404);
  });

  it('links one parent to several children, with one primary contact at a time', async () => {
    const parent = {
      fullName: 'Parent Joshi',
      phone: uniquePhone(),
      relationship: 'father',
      isPayer: true,
      isPrimaryContact: true,
    };
    const a = await created();
    const b = await created();
    const ga = (
      await expectStatus(
        request(app)
          .post(url('firstgear', `/${a.id}/guardians`))
          .set(bearer(staff))
          .send(parent),
        201,
      )
    ).body.guardians[0];
    const gb = (
      await expectStatus(
        request(app)
          .post(url('firstgear', `/${b.id}/guardians`))
          .set(bearer(staff))
          .send(parent),
        201,
      )
    ).body.guardians[0];
    expect(gb.guardianId).toBe(ga.guardianId); // same person, not a duplicate

    expect(
      (
        await request(app)
          .post(url('firstgear', `/${a.id}/guardians`))
          .set(bearer(staff))
          .send(parent)
      ).status,
    ).toBe(409);

    await expectStatus(
      request(app)
        .post(url('firstgear', `/${a.id}/guardians`))
        .set(bearer(staff))
        .send({
          fullName: 'Mother Joshi',
          phone: uniquePhone(),
          relationship: 'mother',
          isPrimaryContact: true,
        }),
      201,
    );
    const after = (
      await request(app)
        .get(url('firstgear', `/${a.id}`))
        .set(bearer(staff))
    ).body;
    expect(
      after.guardians.filter((g: { isPrimaryContact: boolean }) => g.isPrimaryContact),
    ).toHaveLength(1);
    expect(
      after.guardians.find((g: { isPrimaryContact: boolean }) => g.isPrimaryContact).fullName,
    ).toBe('Mother Joshi');

    const upd = await expectStatus(
      request(app)
        .patch(url('firstgear', `/${a.id}/guardians/${ga.guardianId}`))
        .set(bearer(staff))
        .send({ canViewProgress: false, relationship: 'legal_guardian' }),
      200,
    );
    expect(
      upd.body.guardians.find((g: { guardianId: string }) => g.guardianId === ga.guardianId),
    ).toMatchObject({ canViewProgress: false, relationship: 'legal_guardian' });
    await request(app)
      .delete(url('firstgear', `/${a.id}/guardians/${ga.guardianId}`))
      .set(bearer(staff))
      .expect(204);
    const bStill = (
      await request(app)
        .get(url('firstgear', `/${b.id}`))
        .set(bearer(staff))
    ).body;
    expect(bStill.guardians).toHaveLength(1); // the other child keeps the parent
  });
});

describe('logins for learners and parents', () => {
  it('invites a learner, who can then sign in with their phone and see only themselves', async () => {
    const phone = uniquePhone();
    const l = await created(staff, { fullName: 'Invited Learner', phone });
    const inv = await expectStatus(
      request(app)
        .post(url('firstgear', `/${l.id}/invite`))
        .set(bearer(staff)),
      200,
    );
    expect(inv.body).toMatchObject({ phone, outcome: 'created' });
    const again = await expectStatus(
      request(app)
        .post(url('firstgear', `/${l.id}/invite`))
        .set(bearer(staff)),
      200,
    );
    expect(again.body).toMatchObject({ userId: inv.body.userId, outcome: 'existing' }); // idempotent

    const token = await phoneToken(app, phone, 'firstgear');
    const me = await expectStatus(
      request(app).get(`${API}/t/firstgear/me/learners`).set(bearer(token)),
      200,
    );
    expect(me.body.learners.map((x: { id: string }) => x.id)).toEqual([l.id]);
    expect(
      (
        await request(app)
          .get(url('firstgear', `/${l.id}`))
          .set(bearer(token))
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .get(url('firstgear', `/${aaravId}`))
          .set(bearer(token))
      ).status,
    ).toBe(404); // someone else
    const list = await expectStatus(request(app).get(url('firstgear')).set(bearer(token)), 200);
    expect(list.body.data.map((x: { id: string }) => x.id)).toEqual([l.id]);
    expect(
      (
        await request(app)
          .patch(url('firstgear', `/${l.id}`))
          .set(bearer(token))
          .send({ fullName: 'Hack' })
      ).status,
    ).toBe(403);
  });

  it("a sibling who shares the parent's phone cannot also get that login", async () => {
    const phone = uniquePhone();
    const a = await created(staff, { phone });
    const b = await created(staff, { phone });
    await expectStatus(
      request(app)
        .post(url('firstgear', `/${a.id}/invite`))
        .set(bearer(staff)),
      200,
    );
    const res = await request(app)
      .post(url('firstgear', `/${b.id}/invite`))
      .set(bearer(staff));
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/sibling/);
  });

  it('a guardian sees the children they are linked to, and only those', async () => {
    const mine = await expectStatus(
      request(app).get(`${API}/t/firstgear/me/learners`).set(bearer(sunil)),
      200,
    );
    expect(mine.body.learners.map((x: { id: string }) => x.id)).toEqual([aaravId]);
    expect(mine.body.learners[0].guardians[0]).toMatchObject({
      fullName: DEV_USERS.guardian.fullName,
      relationship: 'father',
      isPayer: true,
    });
    await expectStatus(
      request(app)
        .get(url('firstgear', `/${aaravId}`))
        .set(bearer(sunil)),
      200,
    );
    const other = await created();
    expect(
      (
        await request(app)
          .get(url('firstgear', `/${other.id}`))
          .set(bearer(sunil))
      ).status,
    ).toBe(404);
    expect(
      (
        await expectStatus(request(app).get(url('firstgear')).set(bearer(sunil)), 200)
      ).body.data.map((x: { id: string }) => x.id),
    ).toEqual([aaravId]);
    expect(
      (await request(app).post(url('firstgear')).set(bearer(sunil)).send(newLearner())).status,
    ).toBe(403);
  });

  it('a parent invited through a learner can sign in and see that child; switching off progress access hides them', async () => {
    const gphone = uniquePhone();
    const child = await created(staff, { fullName: 'Child Of Guardian' });
    const g = (
      await expectStatus(
        request(app)
          .post(url('firstgear', `/${child.id}/guardians`))
          .set(bearer(staff))
          .send({ fullName: 'New Parent', phone: gphone, relationship: 'mother', isPayer: true }),
        201,
      )
    ).body.guardians[0];
    const inv = await expectStatus(
      request(app)
        .post(url('firstgear', `/${child.id}/guardians/${g.guardianId}/invite`))
        .set(bearer(staff)),
      200,
    );
    expect(inv.body.outcome).toBe('created');

    const token = await phoneToken(app, gphone, 'firstgear');
    expect(
      (
        await expectStatus(
          request(app)
            .get(url('firstgear', `/${child.id}`))
            .set(bearer(token)),
          200,
        )
      ).body.fullName,
    ).toBe('Child Of Guardian');

    await expectStatus(
      request(app)
        .patch(url('firstgear', `/${child.id}/guardians/${g.guardianId}`))
        .set(bearer(staff))
        .send({ canViewProgress: false }),
      200,
    );
    expect(
      (
        await request(app)
          .get(url('firstgear', `/${child.id}`))
          .set(bearer(token))
      ).status,
    ).toBe(404);
    // the parent app follows the same rule as the list and detail views
    const mineNow = await expectStatus(
      request(app).get(`${API}/t/firstgear/me/learners`).set(bearer(token)),
      200,
    );
    expect(mineNow.body.learners).toHaveLength(0);
  });

  it('instructors see only the learners they teach, and cannot change any', async () => {
    // Aarav has no lesson with this instructor, so the instructor cannot find or open him
    const res = await expectStatus(
      request(app).get(url('firstgear')).query({ q: 'Aarav' }).set(bearer(instructor)),
      200,
    );
    expect(res.body.data.map((x: { id: string }) => x.id)).not.toContain(aaravId);
    await expectStatus(
      request(app)
        .get(url('firstgear', `/${aaravId}`))
        .set(bearer(instructor)),
      404,
    );
    expect(
      (await request(app).post(url('firstgear')).set(bearer(instructor)).send(newLearner())).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(url('firstgear', `/${aaravId}/invite`))
          .set(bearer(instructor))
      ).status,
    ).toBe(403);
  });
});

describe('timeline', () => {
  it('shows what happened, newest first, with who did it', async () => {
    const l = await created(staff, { fullName: 'Timeline Person' });
    await expectStatus(
      request(app)
        .patch(url('firstgear', `/${l.id}`))
        .set(bearer(staff))
        .send({ notes: 'called twice' }),
      200,
    );
    await expectStatus(
      request(app)
        .post(url('firstgear', `/${l.id}/addresses`))
        .set(bearer(staff))
        .send({ line1: '9 Aundh Road', pincode: '411007' }),
      201,
    );
    await expectStatus(
      request(app)
        .post(url('firstgear', `/${l.id}/status`))
        .set(bearer(owner))
        .send({ status: 'active' }),
      200,
    );

    const tl = await expectStatus(
      request(app)
        .get(url('firstgear', `/${l.id}/timeline`))
        .set(bearer(staff)),
      200,
    );
    const events = tl.body.events as {
      title: string;
      detail: string | null;
      actor: { fullName: string } | null;
      at: string;
    }[];
    expect(events.map((e) => e.title)).toEqual([
      'Status changed',
      'Address added',
      'Details updated',
      'Learner added',
    ]);
    expect(events[0]).toMatchObject({
      detail: 'prospect → active',
      actor: { fullName: DEV_USERS.owner.fullName },
    });
    expect(events[1]!.detail).toContain('9 Aundh Road');
    expect(events[3]!.actor!.fullName).toBe(DEV_USERS.staff.fullName);
    expect([...events].sort((a, b) => (a.at < b.at ? 1 : -1))).toEqual(events);
  });

  it("a learner can read their own timeline but not someone else's", async () => {
    await expectStatus(
      request(app)
        .get(url('firstgear', `/${aaravId}/timeline`))
        .set(bearer(aarav)),
      200,
    );
    const other = await created();
    expect(
      (
        await request(app)
          .get(url('firstgear', `/${other.id}/timeline`))
          .set(bearer(aarav))
      ).status,
    ).toBe(404);
  });
});

describe('isolation between schools', () => {
  it("another school's learner cannot be seen, found, changed, deleted, invited or linked", async () => {
    const calls: [string, () => request.Test][] = [
      ['GET', () => request(app).get(url('roadstar', `/${aaravId}`))],
      [
        'PATCH',
        () =>
          request(app)
            .patch(url('roadstar', `/${aaravId}`))
            .send({ fullName: 'hacked' }),
      ],
      ['DELETE', () => request(app).delete(url('roadstar', `/${aaravId}`))],
      [
        'status',
        () =>
          request(app)
            .post(url('roadstar', `/${aaravId}/status`))
            .send({ status: 'inactive' }),
      ],
      ['invite', () => request(app).post(url('roadstar', `/${aaravId}/invite`))],
      ['timeline', () => request(app).get(url('roadstar', `/${aaravId}/timeline`))],
      [
        'add address',
        () =>
          request(app)
            .post(url('roadstar', `/${aaravId}/addresses`))
            .send({ line1: 'Some Road', pincode: '411001' }),
      ],
      [
        'add guardian',
        () =>
          request(app)
            .post(url('roadstar', `/${aaravId}/guardians`))
            .send({ fullName: 'Evil', phone: uniquePhone(), relationship: 'father' }),
      ],
    ];
    for (const [label, make] of calls) {
      const res = await make().set(bearer(rsOwner));
      expect(res.status, label).toBe(404);
      expect(res.body.error.code, label).toBe('NOT_FOUND');
    }
    const search = await expectStatus(
      request(app).get(url('roadstar')).query({ q: 'Aarav' }).set(bearer(rsOwner)),
      200,
    );
    expect(search.body.data).toHaveLength(0);
    const byPhone = await expectStatus(
      request(app).get(url('roadstar')).query({ q: DEV_USERS.learner.phone }).set(bearer(rsOwner)),
      200,
    );
    expect(byPhone.body.data).toHaveLength(0);
    const intact = await expectStatus(
      request(app)
        .get(url('firstgear', `/${aaravId}`))
        .set(bearer(staff)),
      200,
    );
    expect(intact.body.fullName).toBe('Aarav Patil');
  });

  it('the same phone can be a learner in two schools without either seeing the other', async () => {
    const phone = uniquePhone();
    const a = await created(staff, { fullName: 'Shared Phone', phone });
    const b = await created(rsOwner, { fullName: 'Shared Phone', phone }, 'roadstar');
    expect(b.possibleDuplicates).toEqual([]); // the other school's record is invisible
    expect(a.id).not.toBe(b.id);
  });

  it("a school's token cannot be used on another school's learners", async () => {
    await request(app).get(url('firstgear')).set(bearer(rsOwner)).expect(404);
    await request(app).get(`${API}/t/firstgear/me/learners`).set(bearer(rsOwner)).expect(404);
  });
});
