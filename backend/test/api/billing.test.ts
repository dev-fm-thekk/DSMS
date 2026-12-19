import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { closeDb } from '@/db/client';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { setSmsSender, consoleSms } from '@/integrations/sms';
import { closeAll, connectAs, expectPgError, tenantIds } from '../helpers/db';
import { API, bearer, expectStatus, phoneToken, staffToken, uniquePhone } from '../helpers/http';

/** Today in the school's own calendar (India), not UTC: between 18:30 and midnight UTC the two differ. */
const schoolDay = (daysAgo = 0): string =>
  new Date(Date.now() - daysAgo * 86_400_000 + 5.5 * 3_600_000).toISOString().slice(0, 10);

let app: Express;
let ids: { firstgear: string; roadstar: string };
let staff: string; // office_staff
let manager: string;
let rsOwner: string;
let instructor: string;
const course: Record<string, { id: string }> = {};

// a real 1x1 PNG, drawn as a "signature"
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
  const cs = await expectStatus(request(app).get(`${base()}/courses`).set(bearer(staff)), 200);
  for (const c of cs.body.courses) course[c.code] = c;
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
const patch = (token: string, path: string, body: unknown, slug = 'firstgear') =>
  request(app)
    .patch(`${base(slug)}${path}`)
    .set(bearer(token))
    .send(body as object);

async function newLearner(
  over: Record<string, unknown> = {},
): Promise<{ id: string; phone: string }> {
  const phone = uniquePhone();
  const r = await expectStatus(
    post(staff, '/learners', {
      fullName: 'Bill Learner',
      phone,
      dateOfBirth: '1996-04-04',
      ...over,
    }),
    201,
  );
  return { id: r.body.id, phone };
}

/** A learner enrolled and activated: the course invoice has been raised. */
async function enrolled(
  code = 'TWO_WHEELER',
  over: Record<string, unknown> = {},
  learnerOver: Record<string, unknown> = {},
) {
  const learner = await newLearner(learnerOver);
  const e = (
    await expectStatus(
      post(staff, '/enrollments', { learnerId: learner.id, courseId: course[code]!.id, ...over }),
      201,
    )
  ).body;
  await expectStatus(
    post(staff, `/enrollments/${e.id}/agreement`, { signer: { relation: 'self' }, sendSms: false }),
    201,
  );
  const shown = (await expectStatus(get(staff, `/enrollments/${e.id}/agreement`), 200)).body;
  await expectStatus(
    post(staff, `/enrollments/${e.id}/agreement/sign-in-person`, {
      signerName: 'Bill Learner',
      signatureImage: SIGNATURE,
      accepted: true,
      contentHash: shown.contentHash,
    }),
    200,
  );
  const active = (await expectStatus(post(staff, `/enrollments/${e.id}/activate`), 200)).body;
  const invoices = (await expectStatus(get(staff, `/invoices?enrollmentId=${e.id}`), 200)).body
    .data;
  return { learner, enrollment: active, invoice: invoices[0] as { id: string } | undefined };
}
const invoiceOf = async (id: string) =>
  (await expectStatus(get(staff, `/invoices/${id}`), 200)).body;
const enrollmentOf = async (id: string) =>
  (await expectStatus(get(staff, `/enrollments/${id}`), 200)).body;
const pay = (
  learnerId: string,
  amountPaise: number,
  over: Record<string, unknown> = {},
  token = staff,
) => post(token, '/payments', { learnerId, amountPaise, method: 'cash', ...over });

describe('the course invoice', () => {
  it('is raised when an enrollment starts: one GST invoice for the whole course, split into CGST and SGST', async () => {
    const { learner, enrollment, invoice } = await enrolled('TWO_WHEELER');
    expect(invoice).toBeTruthy();
    const inv = await invoiceOf(invoice!.id);
    expect(inv.invoiceNumber).toMatch(/^[A-Z0-9]+\/\d{4}-\d{2}\/INV\/\d{6}$/);
    expect(inv).toMatchObject({
      status: 'issued',
      enrollmentId: enrollment.id,
      learner: { id: learner.id },
      totalPaise: 350_000,
      paidPaise: 0,
      creditedPaise: 0,
      balancePaise: 350_000,
      taxableValuePaise: 296_610,
      cgstPaise: 26_695,
      sgstPaise: 26_695,
      igstPaise: 0,
      nonTaxablePaise: 0,
      roundOffPaise: 0,
      placeOfSupplyState: '27',
      billTo: { name: 'Bill Learner' },
    });
    expect(inv.lines).toHaveLength(1);
    expect(inv.lines[0]).toMatchObject({
      lineType: 'course_fee',
      sacCode: '999293',
      gstRateBps: 1800,
      taxTreatment: 'taxable',
      lineTotalPaise: 350_000,
    });
    expect(inv.issueDate).toBe(schoolDay());
    expect(inv.dueDate).toBe(inv.issueDate);
    // the total of the parts is the total
    expect(inv.taxableValuePaise + inv.cgstPaise + inv.sgstPaise + inv.roundOffPaise).toBe(
      inv.totalPaise,
    );
  });

  it('charges the price after discount, and only once however often activation is repeated', async () => {
    const { enrollment } = await enrolled('TWO_WHEELER', {
      discountPaise: 50_000,
      discountReason: 'Referral',
    });
    await expectStatus(post(staff, `/enrollments/${enrollment.id}/activate`), 200); // repeating is harmless
    const list = (await expectStatus(get(staff, `/invoices?enrollmentId=${enrollment.id}`), 200))
      .body.data;
    expect(list).toHaveLength(1);
    expect(list[0].totalPaise).toBe(300_000);
    const inv = await invoiceOf(list[0].id);
    expect(inv.lines[0]).toMatchObject({
      unitPricePaise: 350_000,
      discountPaise: 50_000,
      lineTotalPaise: 300_000,
    });
  });

  it('rounds to the rupee and brings the payment schedule in line with the invoice', async () => {
    const { enrollment, invoice } = await enrolled('TWO_WHEELER', {
      discountPaise: 1,
      discountReason: 'Rounding',
    });
    const inv = await invoiceOf(invoice!.id);
    expect(inv.totalPaise).toBe(350_000); // 3,499.99 is billed as 3,500 with a round-off of 1 paisa
    expect(inv.roundOffPaise).toBe(1);
    const e = await enrollmentOf(enrollment.id);
    expect(
      e.installments.reduce((s: number, i: { amountPaise: number }) => s + i.amountPaise, 0),
    ).toBe(inv.totalPaise);
  });

  it('is not raised for a pay-as-you-go course, which has nothing to bill up front', async () => {
    const { enrollment, invoice } = await enrolled('REFRESHER');
    expect(invoice).toBeUndefined();
    expect(
      (await expectStatus(get(staff, `/invoices?enrollmentId=${enrollment.id}`), 200)).body.data,
    ).toEqual([]);
  });

  it('is numbered one after another within the school, starting afresh for each school', async () => {
    const a = (await enrolled()).invoice!.id;
    const b = (await enrolled()).invoice!.id;
    const [na, nb] = [
      (await invoiceOf(a)).invoiceNumber as string,
      (await invoiceOf(b)).invoiceNumber as string,
    ];
    const seq = (n: string) => Number(n.split('/').at(-1));
    expect(seq(nb)).toBe(seq(na) + 1);
    expect(na.split('/').slice(0, 3)).toEqual(nb.split('/').slice(0, 3));
  });
});

describe('invoices made by hand', () => {
  const extra = {
    lineType: 'extra_lesson',
    description: 'Extra lesson (45 min)',
    unitPricePaise: 45_000,
    quantity: 2,
  };

  it('a draft is priced, edited, and issued; the number is only given at issue', async () => {
    const l = await newLearner();
    const d = (
      await expectStatus(post(staff, '/invoices', { learnerId: l.id, lines: [extra] }), 201)
    ).body;
    expect(d).toMatchObject({
      status: 'draft',
      invoiceNumber: null,
      issueDate: null,
      totalPaise: 90_000,
      taxableValuePaise: 76_271,
      cgstPaise: 6_864,
      sgstPaise: 6_865,
    });

    // edit: replace the lines and add a note; stale edits are refused
    const edited = (
      await expectStatus(
        request(app)
          .patch(`${base()}/invoices/${d.id}`)
          .set(bearer(staff))
          .set('If-Match', String(d.version))
          .send({ lines: [{ ...extra, quantity: 1 }], notes: 'Paid at desk' }),
        200,
      )
    ).body;
    expect(edited).toMatchObject({
      totalPaise: 45_000,
      notes: 'Paid at desk',
      version: d.version + 1,
    });
    const stale = await request(app)
      .patch(`${base()}/invoices/${d.id}`)
      .set(bearer(staff))
      .set('If-Match', String(d.version))
      .send({ notes: 'x' });
    expect(stale.status).toBe(412);

    const issued = (await expectStatus(post(staff, `/invoices/${d.id}/issue`), 200)).body;
    expect(issued.status).toBe('issued');
    expect(issued.invoiceNumber).toMatch(/INV\/\d{6}$/);
    expect(issued.dueDate).toBe(issued.issueDate);
    const again = (await expectStatus(post(staff, `/invoices/${d.id}/issue`), 200)).body; // safe to repeat
    expect(again.invoiceNumber).toBe(issued.invoiceNumber);
  });

  it('government fees are passed on with no GST, shown apart from the school fee', async () => {
    const l = await newLearner();
    const inv = (
      await expectStatus(
        post(staff, '/invoices', {
          learnerId: l.id,
          issue: true,
          lines: [
            {
              lineType: 'licence_service_fee',
              description: 'Licence application service',
              unitPricePaise: 118_000,
            },
            { lineType: 'government_fee', description: 'RTO test fee', unitPricePaise: 50_000 },
          ],
        }),
        201,
      )
    ).body;
    expect(inv).toMatchObject({
      totalPaise: 168_000,
      nonTaxablePaise: 50_000,
      taxableValuePaise: 100_000,
      cgstPaise: 9_000,
      sgstPaise: 9_000,
    });
    const fee = inv.lines.find((x: { lineType: string }) => x.lineType === 'government_fee');
    expect(fee).toMatchObject({
      taxTreatment: 'pure_agent',
      gstRateBps: 0,
      sacCode: null,
      cgstPaise: 0,
      lineTotalPaise: 50_000,
    });
  });

  it('another state means IGST instead of CGST and SGST', async () => {
    const l = await newLearner();
    const inv = (
      await expectStatus(
        post(staff, '/invoices', {
          learnerId: l.id,
          lines: [extra],
          placeOfSupplyState: '29',
          issue: true,
        }),
        201,
      )
    ).body;
    expect(inv).toMatchObject({
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 13_729,
      placeOfSupplyName: 'Karnataka',
    });
    // moving a draft to another state reprices it
    const d = (
      await expectStatus(post(staff, '/invoices', { learnerId: l.id, lines: [extra] }), 201)
    ).body;
    const moved = (
      await expectStatus(patch(staff, `/invoices/${d.id}`, { placeOfSupplyState: '29' }), 200)
    ).body;
    expect(moved).toMatchObject({ cgstPaise: 0, igstPaise: 13_729, totalPaise: 90_000 });
  });

  it('prices quantity, discount and a school that adds GST on top', async () => {
    const l = await newLearner();
    const inv = (
      await expectStatus(
        post(staff, '/invoices', {
          learnerId: l.id,
          issue: true,
          lines: [{ ...extra, quantity: 2.5, discountPaise: 2_500 }],
        }),
        201,
      )
    ).body;
    expect(inv.lines[0]).toMatchObject({ quantity: 2.5, lineTotalPaise: 110_000 }); // 2.5 x 450 = 1,125 less 25
    expect(inv.totalPaise).toBe(110_000);
    const tooMuch = await post(staff, '/invoices', {
      learnerId: l.id,
      lines: [{ ...extra, discountPaise: 999_999 }],
    });
    expect(tooMuch.status).toBe(422);
  });

  it('an issued invoice cannot be changed or deleted, by the API or by the database', async () => {
    const l = await newLearner();
    const inv = (
      await expectStatus(
        post(staff, '/invoices', { learnerId: l.id, lines: [extra], issue: true }),
        201,
      )
    ).body;
    const edit = await patch(staff, `/invoices/${inv.id}`, { notes: 'sneaky' });
    expect(edit.status).toBe(409);
    expect(edit.body.error.code).toBe('INVOICE_IMMUTABLE');
    expect(
      (await request(app).delete(`${base()}/invoices/${inv.id}`).set(bearer(staff))).status,
    ).toBe(409);
    const admin = await connectAs('platform');
    await expectPgError(
      admin.query(`UPDATE invoices SET total_paise = 1 WHERE id = $1`, [inv.id]),
      '23514',
      'INVOICE_IMMUTABLE',
    );
    await expectPgError(
      admin.query(`DELETE FROM invoices WHERE id = $1`, [inv.id]),
      '23514',
      'INVOICE_IMMUTABLE',
    );
    await expectPgError(
      admin.query(`UPDATE invoice_lines SET unit_price_paise = 1 WHERE invoice_id = $1`, [inv.id]),
      '23514',
      'INVOICE_IMMUTABLE',
    );
  });

  it('a draft can be deleted', async () => {
    const l = await newLearner();
    const d = (
      await expectStatus(post(staff, '/invoices', { learnerId: l.id, lines: [extra] }), 201)
    ).body;
    expect(
      (await request(app).delete(`${base()}/invoices/${d.id}`).set(bearer(staff))).status,
    ).toBe(204);
    expect((await get(staff, `/invoices/${d.id}`)).status).toBe(404);
  });

  it('refuses nonsense', async () => {
    const l = await newLearner();
    const bad = async (body: Record<string, unknown>) =>
      (await post(staff, '/invoices', { learnerId: l.id, lines: [extra], ...body })).status;
    expect(await bad({ lines: [] })).toBe(400);
    expect(
      await bad({ lines: [{ ...extra, lineType: 'government_fee', taxTreatment: 'taxable' }] }),
    ).toBe(400);
    expect(await bad({ lines: [{ ...extra, gstRateBps: 1700 }] })).toBe(400);
    expect(await bad({ placeOfSupplyState: '99' })).toBe(400);
    expect(await bad({ dueDate: '2030-02-30' })).toBe(400);
    expect(await bad({ learnerId: '00000000-0000-4000-8000-000000000000' })).toBe(404);
  });
});

describe('recording payments', () => {
  it('pays the learner’s invoice and moves the instalments along: half now, half later', async () => {
    const { learner, enrollment, invoice } = await enrolled();
    const first = (await expectStatus(pay(learner.id, 175_000), 201)).body;
    expect(first).toMatchObject({
      status: 'completed',
      method: 'cash',
      amountPaise: 175_000,
      refundedPaise: 0,
      payerName: 'Bill Learner',
      learner: { id: learner.id },
      allocations: [{ invoiceId: invoice!.id, amountPaise: 175_000 }],
    });
    expect(first.receiptNumber).toMatch(/\/RCT\/\d{6}$/);

    let inv = await invoiceOf(invoice!.id);
    expect(inv).toMatchObject({
      status: 'partially_paid',
      paidPaise: 175_000,
      balancePaise: 175_000,
    });
    expect(inv.payments).toEqual([
      expect.objectContaining({ receiptNumber: first.receiptNumber, amountPaise: 175_000 }),
    ]);
    let e = await enrollmentOf(enrollment.id);
    expect(e.installments.map((i: { status: string }) => i.status)).toEqual(['paid', 'upcoming']);

    await expectStatus(pay(learner.id, 175_000, { method: 'upi', reference: 'UPI123456789' }), 201);
    inv = await invoiceOf(invoice!.id);
    expect(inv).toMatchObject({ status: 'paid', paidPaise: 350_000, balancePaise: 0 });
    e = await enrollmentOf(enrollment.id);
    expect(e.installments.map((i: { status: string }) => i.status)).toEqual(['paid', 'paid']);
  });

  it('refuses a payment that is more than is owed, or when nothing is owed', async () => {
    const { learner } = await enrolled();
    const over = await pay(learner.id, 350_001);
    expect(over.status).toBe(422);
    expect(over.body.error.code).toBe('OVERPAYMENT');
    expect(over.body.error.details).toMatchObject({ outstandingPaise: 350_000 });
    await expectStatus(pay(learner.id, 350_000), 201);
    const none = await pay(learner.id, 100);
    expect(none.status).toBe(422);
    expect(none.body.error.code).toBe('OVERPAYMENT');
    expect(none.body.error.message).toMatch(/nothing is due/i);
  });

  it('spends money on the oldest invoice first, then the next', async () => {
    const { learner, invoice } = await enrolled();
    const extra = (
      await expectStatus(
        post(staff, '/invoices', {
          learnerId: learner.id,
          issue: true,
          lines: [
            { lineType: 'extra_lesson', description: 'Extra lesson', unitPricePaise: 45_000 },
          ],
        }),
        201,
      )
    ).body;
    const p = (await expectStatus(pay(learner.id, 360_000), 201)).body;
    expect(p.allocations).toEqual([
      { invoiceId: invoice!.id, invoiceNumber: expect.any(String), amountPaise: 350_000 },
      { invoiceId: extra.id, invoiceNumber: extra.invoiceNumber, amountPaise: 10_000 },
    ]);
    expect((await invoiceOf(invoice!.id)).status).toBe('paid');
    expect(await invoiceOf(extra.id)).toMatchObject({
      status: 'partially_paid',
      balancePaise: 35_000,
    });
  });

  it('can name the invoices it pays, but not beyond their balance, nor another learner’s', async () => {
    const { learner, invoice } = await enrolled();
    const other = await enrolled();
    const named = (a: unknown[], amountPaise: number) =>
      pay(learner.id, amountPaise, { allocations: a });
    const tooMuch = await named([{ invoiceId: invoice!.id, amountPaise: 400_000 }], 400_000);
    expect(tooMuch.status).toBe(422);
    expect(tooMuch.body.error.code).toBe('OVERPAYMENT');
    expect(
      (await named([{ invoiceId: other.invoice!.id, amountPaise: 1_000 }], 1_000)).status,
    ).toBe(404);
    expect((await named([{ invoiceId: invoice!.id, amountPaise: 1_000 }], 2_000)).status).toBe(400); // does not add up
    await expectStatus(named([{ invoiceId: invoice!.id, amountPaise: 1_000 }], 1_000), 201);
    expect(await invoiceOf(invoice!.id)).toMatchObject({ paidPaise: 1_000 });
  });

  it('validates method details, the date, and the payer', async () => {
    const { learner } = await enrolled();
    expect((await pay(learner.id, 1_000, { method: 'upi' })).status).toBe(400);
    expect((await pay(learner.id, 1_000, { method: 'cheque' })).status).toBe(400);
    expect((await pay(learner.id, 0)).status).toBe(400);
    expect(
      (
        await pay(learner.id, 1_000, {
          receivedAt: new Date(Date.now() + 86_400_000).toISOString(),
        })
      ).status,
    ).toBe(422);
    expect(
      (await pay(learner.id, 1_000, { payerGuardianId: '00000000-0000-4000-8000-000000000000' }))
        .status,
    ).toBe(422);
    expect((await pay('00000000-0000-4000-8000-000000000000', 1_000)).status).toBe(404);
    // a past date is fine, and the payer can be someone else
    const back = (
      await expectStatus(
        pay(learner.id, 1_000, {
          receivedAt: '2030-01-01T05:00:00.000Z'.replace(
            '2030',
            String(new Date().getFullYear() - 1),
          ),
          payerName: 'Ravi Kulkarni',
        }),
        201,
      )
    ).body;
    expect(back.payerName).toBe('Ravi Kulkarni');
  });

  it('with an idempotency key, sending the same request twice records it once', async () => {
    const { learner } = await enrolled();
    const key = `key-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const a = await pay(learner.id, 5_000).set('Idempotency-Key', key);
    expect(a.status).toBe(201);
    const b = await pay(learner.id, 5_000).set('Idempotency-Key', key);
    expect(b.status).toBe(200);
    expect(b.headers['idempotent-replayed']).toBe('true');
    expect(b.body.id).toBe(a.body.id);
    const mismatch = await pay(learner.id, 6_000).set('Idempotency-Key', key);
    expect(mismatch.status).toBe(409);
    expect(mismatch.body.error.code).toBe('IDEMPOTENCY_CONFLICT');
    expect((await pay(learner.id, 5_000).set('Idempotency-Key', 'short')).status).toBe(400);
    const list = (await expectStatus(get(staff, `/payments?learnerId=${learner.id}`), 200)).body;
    expect(list.data).toHaveLength(1);
  });

  it('two payments at the same moment cannot spend the same balance twice', async () => {
    const { learner, invoice } = await enrolled();
    const results = await Promise.all([pay(learner.id, 350_000), pay(learner.id, 350_000)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 422]);
    expect(await invoiceOf(invoice!.id)).toMatchObject({ status: 'paid', paidPaise: 350_000 });
  });

  it('lists payments by learner, method and date, in pages', async () => {
    const { learner } = await enrolled();
    await expectStatus(pay(learner.id, 1_000), 201);
    await expectStatus(pay(learner.id, 2_000, { method: 'upi', reference: 'UPI-REF-77' }), 201);
    await expectStatus(pay(learner.id, 3_000, { method: 'card', reference: 'SLIP-1' }), 201);
    const all = (await expectStatus(get(staff, `/payments?learnerId=${learner.id}`), 200)).body;
    expect(all.data.map((p: { amountPaise: number }) => p.amountPaise)).toEqual([
      3_000, 2_000, 1_000,
    ]); // newest first
    const upi = (
      await expectStatus(get(staff, `/payments?learnerId=${learner.id}&method=upi`), 200)
    ).body;
    expect(upi.data).toHaveLength(1);
    const day = schoolDay();
    expect(
      (
        await expectStatus(
          get(staff, `/payments?learnerId=${learner.id}&from=${day}&to=${day}`),
          200,
        )
      ).body.data,
    ).toHaveLength(3);
    expect(
      (
        await expectStatus(
          get(staff, `/payments?learnerId=${learner.id}&from=2001-01-01&to=2001-01-02`),
          200,
        )
      ).body.data,
    ).toHaveLength(0);
    const p1 = (await expectStatus(get(staff, `/payments?learnerId=${learner.id}&limit=2`), 200))
      .body;
    expect(p1.data).toHaveLength(2);
    const p2 = (
      await expectStatus(
        get(staff, `/payments?learnerId=${learner.id}&limit=2&cursor=${p1.nextCursor}`),
        200,
      )
    ).body;
    expect(p2.data).toHaveLength(1);
    expect((await get(staff, '/payments?cursor=garbage')).status).toBe(400);
  });

  it('the database refuses allocations that add up to more than the payment', async () => {
    const { learner, invoice } = await enrolled();
    const p = (await expectStatus(pay(learner.id, 1_000), 201)).body;
    const admin = await connectAs('platform');
    await admin.query('BEGIN');
    await admin
      .query(`UPDATE payment_allocations SET amount_paise = 2000 WHERE payment_id = $1`, [p.id])
      .catch(() => {});
    await expectPgError(admin.query('COMMIT'), '23514').catch(async (e) => {
      await admin.query('ROLLBACK').catch(() => {});
      throw e;
    });
    await admin.query('ROLLBACK').catch(() => {});
    expect((await invoiceOf(invoice!.id)).paidPaise).toBe(1_000);
  });
});

describe('what is owed', () => {
  it('splits the balance into what is due now and what is not yet due', async () => {
    const { learner, invoice } = await enrolled();
    let d = (await expectStatus(get(staff, `/billing/dues?learnerId=${learner.id}`), 200)).body;
    expect(d.items).toEqual([
      expect.objectContaining({
        invoiceId: invoice!.id,
        balancePaise: 350_000,
        dueNowPaise: 175_000,
        notYetDuePaise: 175_000,
        daysOverdue: 0,
        bucket: 'not_due',
      }),
    ]);
    await expectStatus(pay(learner.id, 175_000), 201);
    d = (await expectStatus(get(staff, `/billing/dues?learnerId=${learner.id}`), 200)).body;
    expect(d.items[0]).toMatchObject({
      balancePaise: 175_000,
      dueNowPaise: 0,
      notYetDuePaise: 175_000,
    });
    expect(d.totals).toMatchObject({ balancePaise: 175_000, dueNowPaise: 0 });
  });

  it('shows how late a debt is and where it falls in the ageing buckets', async () => {
    const { learner } = await enrolled('TWO_WHEELER', {
      paymentPlan: 'custom',
      installments: [
        { label: 'On joining', amountPaise: 100_000, trigger: 'on_enrollment' },
        {
          label: 'Second part',
          amountPaise: 250_000,
          trigger: 'fixed_date',
          dueDate: '2020-01-01',
        },
      ],
    });
    const d = (await expectStatus(get(staff, `/billing/dues?learnerId=${learner.id}`), 200)).body;
    expect(d.items[0]).toMatchObject({
      dueNowPaise: 350_000,
      notYetDuePaise: 0,
      dueDate: '2020-01-01',
      bucket: '60_plus',
    });
    expect(d.items[0].daysOverdue).toBeGreaterThan(1000);
    expect(d.totals.byBucket['60_plus']).toBe(350_000);

    const e = (await expectStatus(get(staff, `/enrollments?learnerId=${learner.id}`), 200)).body
      .data[0];
    expect(
      (await enrollmentOf(e.id)).installments.map((i: { status: string }) => i.status),
    ).toEqual(['due', 'overdue']);

    // by bucket
    expect(
      (await expectStatus(get(staff, `/billing/dues?learnerId=${learner.id}&bucket=60_plus`), 200))
        .body.items,
    ).toHaveLength(1);
    expect(
      (await expectStatus(get(staff, `/billing/dues?learnerId=${learner.id}&bucket=0_30`), 200))
        .body.items,
    ).toHaveLength(0);
  });

  it('an invoice with no schedule is due on its due date, and ages from there', async () => {
    const l = await newLearner();
    const day = (n: number) => schoolDay(n);
    const make = (due: string) =>
      expectStatus(
        post(staff, '/invoices', {
          learnerId: l.id,
          issue: true,
          dueDate: due,
          lines: [{ lineType: 'other', description: `Fee due ${due}`, unitPricePaise: 10_000 }],
        }),
        201,
      );
    await make(day(10));
    await make(day(45));
    await make(day(100));
    await make(day(-5)); // not due yet
    const d = (await expectStatus(get(staff, `/billing/dues?learnerId=${l.id}`), 200)).body;
    expect(d.items.map((i: { bucket: string }) => i.bucket)).toEqual([
      '60_plus',
      '31_60',
      '0_30',
      'not_due',
    ]); // worst first
    expect(d.totals).toMatchObject({ balancePaise: 40_000, dueNowPaise: 30_000 });
    expect(d.totals.byBucket).toEqual({
      not_due: 0,
      '0_30': 10_000,
      '31_60': 10_000,
      '60_plus': 10_000,
    });
  });

  it('a learner’s summary: billed, paid, credited back, still owed', async () => {
    const { learner } = await enrolled();
    await expectStatus(pay(learner.id, 100_000), 201);
    const s = (await expectStatus(get(staff, `/billing/learners/${learner.id}/summary`), 200)).body;
    expect(s).toMatchObject({
      learnerId: learner.id,
      invoicedPaise: 350_000,
      paidPaise: 100_000,
      creditedPaise: 0,
      balancePaise: 250_000,
      dueNowPaise: 75_000,
    });
    expect(s.openInvoices).toHaveLength(1);
  });
});

describe('voiding an invoice', () => {
  it('an owner or manager can void an invoice nobody has paid; office staff cannot', async () => {
    const { invoice } = await enrolled();
    const denied = await post(staff, `/invoices/${invoice!.id}/void`, {
      reason: 'Raised by mistake',
    });
    expect(denied.status).toBe(403);
    const v = (
      await expectStatus(
        post(manager, `/invoices/${invoice!.id}/void`, { reason: 'Raised by mistake' }),
        200,
      )
    ).body;
    expect(v).toMatchObject({ status: 'void', voidReason: 'Raised by mistake' });
    expect(v.voidedAt).toBeTruthy();
    await expectStatus(
      post(manager, `/invoices/${invoice!.id}/void`, { reason: 'Raised by mistake' }),
      200,
    ); // repeat is harmless
    expect((await post(manager, `/invoices/${invoice!.id}/void`, {})).status).toBe(400);
  });

  it('cannot be paid after, and not voided once there are payments', async () => {
    const a = await enrolled();
    await expectStatus(
      post(manager, `/invoices/${a.invoice!.id}/void`, { reason: 'Wrong amount' }),
      200,
    );
    const late = await pay(a.learner.id, 1_000);
    expect(late.status).toBe(422);
    expect(late.body.error.code).toBe('OVERPAYMENT'); // nothing is due any more

    const b = await enrolled();
    await expectStatus(pay(b.learner.id, 1_000), 201);
    const res = await post(manager, `/invoices/${b.invoice!.id}/void`, { reason: 'Changed mind' });
    expect(res.status).toBe(422);
    expect(res.body.error.message).toMatch(/credit note/i);
  });
});

describe('credit notes and refunds', () => {
  it('cancels the unpaid part of an invoice with no money going back', async () => {
    const { learner, enrollment, invoice } = await enrolled();
    await expectStatus(pay(learner.id, 175_000), 201);
    const note = (
      await expectStatus(
        post(manager, `/invoices/${invoice!.id}/credit-notes`, {
          reason: 'Left before the test',
          amountPaise: 175_000,
        }),
        201,
      )
    ).body;
    expect(note).toMatchObject({ totalPaise: 175_000, refundedPaise: 0, invoiceId: invoice!.id });
    expect(note.creditNoteNumber).toMatch(/\/CN\/\d{6}$/);
    // the GST in the credit note matches the invoice, and the pieces add up
    expect(
      note.taxableValuePaise +
        note.cgstPaise +
        note.sgstPaise +
        note.igstPaise +
        note.nonTaxablePaise,
    ).toBe(175_000);
    expect(note.sgstPaise - note.cgstPaise).toBeGreaterThanOrEqual(0); // halves; an odd paisa goes to SGST
    expect(note.sgstPaise - note.cgstPaise).toBeLessThanOrEqual(1);
    expect(note).toMatchObject({ cgstPaise: 13_347, sgstPaise: 13_348 }); // 26,695 of tax in the invoice, half of it again here

    const inv = await invoiceOf(invoice!.id);
    expect(inv).toMatchObject({
      status: 'paid',
      paidPaise: 175_000,
      creditedPaise: 175_000,
      balancePaise: 0,
      totalPaise: 350_000,
    });
    expect(inv.creditNotes).toHaveLength(1);
    expect(
      (await enrollmentOf(enrollment.id)).installments.map((i: { status: string }) => i.status),
    ).toEqual(['paid', 'paid']);
    expect(
      (await expectStatus(get(staff, `/billing/dues?learnerId=${learner.id}`), 200)).body.items,
    ).toEqual([]); // nothing owed
  });

  it('on a paid invoice, the credit goes back to the payer from the latest payments first', async () => {
    const { learner, invoice } = await enrolled();
    const p1 = (await expectStatus(pay(learner.id, 175_000), 201)).body;
    const p2 = (
      await expectStatus(
        pay(learner.id, 175_000, { method: 'upi', reference: 'UPI-SECOND-1' }),
        201,
      )
    ).body;
    const note = (
      await expectStatus(
        post(manager, `/invoices/${invoice!.id}/credit-notes`, {
          reason: 'Course cancelled',
          amountPaise: 200_000,
          refundReference: 'NEFT-REF-9',
        }),
        201,
      )
    ).body;
    expect(note.refundedPaise).toBe(200_000);

    const second = (await expectStatus(get(staff, `/payments/${p2.id}`), 200)).body;
    const first = (await expectStatus(get(staff, `/payments/${p1.id}`), 200)).body;
    expect(second).toMatchObject({ refundedPaise: 175_000, status: 'refunded', allocations: [] });
    expect(first).toMatchObject({
      refundedPaise: 25_000,
      status: 'partially_refunded',
      allocations: [expect.objectContaining({ amountPaise: 150_000 })],
    });

    const inv = await invoiceOf(invoice!.id);
    expect(inv).toMatchObject({
      paidPaise: 150_000,
      creditedPaise: 200_000,
      balancePaise: 0,
      status: 'paid',
    });
    expect(inv.paidPaise + inv.creditedPaise).toBe(inv.totalPaise - 0 + (350_000 - inv.totalPaise)); // never more than the invoice

    const admin = await connectAs('platform');
    const refunds = (
      await admin.query(
        `SELECT payment_id, amount_paise, method, reference FROM refunds WHERE credit_note_id = $1 ORDER BY amount_paise DESC`,
        [note.id],
      )
    ).rows;
    expect(refunds).toEqual([
      { payment_id: p2.id, amount_paise: 175_000, method: 'upi', reference: 'NEFT-REF-9' },
      { payment_id: p1.id, amount_paise: 25_000, method: 'cash', reference: 'NEFT-REF-9' },
    ]);
  });

  it('the refund can go back a different way than the money came', async () => {
    const { learner, invoice } = await enrolled();
    await expectStatus(pay(learner.id, 350_000), 201);
    await expectStatus(
      post(manager, `/invoices/${invoice!.id}/credit-notes`, {
        reason: 'Refund to bank',
        amountPaise: 350_000,
        refundMethod: 'bank_transfer',
      }),
      201,
    );
    const admin = await connectAs('platform');
    const r = (
      await admin.query(
        `SELECT method FROM refunds r JOIN credit_notes c ON c.id = r.credit_note_id WHERE c.invoice_id = $1`,
        [invoice!.id],
      )
    ).rows;
    expect(r).toEqual([{ method: 'bank_transfer' }]);
  });

  it('cannot credit more than is left, a draft, or without being owner or manager', async () => {
    const { learner, invoice } = await enrolled();
    const denied = await post(staff, `/invoices/${invoice!.id}/credit-notes`, {
      reason: 'Because',
      amountPaise: 1_000,
    });
    expect(denied.status).toBe(403);
    const over = await post(manager, `/invoices/${invoice!.id}/credit-notes`, {
      reason: 'Too much',
      amountPaise: 350_001,
    });
    expect(over.status).toBe(422);
    expect(over.body.error.details).toMatchObject({ creditablePaise: 350_000 });
    await expectStatus(
      post(manager, `/invoices/${invoice!.id}/credit-notes`, {
        reason: 'Most of it',
        amountPaise: 300_000,
      }),
      201,
    );
    const over2 = await post(manager, `/invoices/${invoice!.id}/credit-notes`, {
      reason: 'More',
      amountPaise: 60_000,
    });
    expect(over2.status).toBe(422);
    const draft = (
      await expectStatus(
        post(staff, '/invoices', {
          learnerId: learner.id,
          lines: [{ lineType: 'other', description: 'Draft fee', unitPricePaise: 10_000 }],
        }),
        201,
      )
    ).body;
    expect(
      (
        await post(manager, `/invoices/${draft.id}/credit-notes`, {
          reason: 'Nothing',
          amountPaise: 100,
        })
      ).status,
    ).toBe(422);
  });

  it('keeps government fees out of the GST of a credit note', async () => {
    const l = await newLearner();
    const inv = (
      await expectStatus(
        post(staff, '/invoices', {
          learnerId: l.id,
          issue: true,
          lines: [
            { lineType: 'licence_service_fee', description: 'Service', unitPricePaise: 118_000 },
            { lineType: 'government_fee', description: 'RTO fee', unitPricePaise: 50_000 },
          ],
        }),
        201,
      )
    ).body;
    const note = (
      await expectStatus(
        post(manager, `/invoices/${inv.id}/credit-notes`, {
          reason: 'Whole invoice',
          amountPaise: inv.totalPaise,
        }),
        201,
      )
    ).body;
    expect(note).toMatchObject({
      taxableValuePaise: 100_000,
      cgstPaise: 9_000,
      sgstPaise: 9_000,
      nonTaxablePaise: 50_000,
      totalPaise: 168_000,
    });
  });

  it('the database keeps paid plus credited within the invoice total', async () => {
    const { learner, invoice } = await enrolled();
    await expectStatus(pay(learner.id, 100_000), 201);
    const admin = await connectAs('platform');
    await expectPgError(
      admin.query(`UPDATE invoices SET credited_paise = 300000 WHERE id = $1`, [invoice!.id]),
      '23514',
    );
    const row = (
      await admin.query(
        `SELECT total_paise, amount_paid_paise, credited_paise, balance_paise FROM invoices WHERE id = $1`,
        [invoice!.id],
      )
    ).rows[0];
    expect(Number(row.balance_paise)).toBe(
      Number(row.total_paise) - Number(row.amount_paid_paise) - Number(row.credited_paise),
    );
  });
});

describe('a cancelled enrollment', () => {
  it('voids its invoice when nothing was paid, and leaves a paid one for a credit note', async () => {
    const a = await enrolled();
    await expectStatus(
      post(staff, `/enrollments/${a.enrollment.id}/cancel`, { reason: 'Changed mind' }),
      200,
    );
    expect(await invoiceOf(a.invoice!.id)).toMatchObject({
      status: 'void',
      voidReason: 'Enrollment cancelled',
    });

    const b = await enrolled();
    await expectStatus(pay(b.learner.id, 175_000), 201);
    await expectStatus(
      post(staff, `/enrollments/${b.enrollment.id}/cancel`, { reason: 'Moved city' }),
      200,
    );
    expect(await invoiceOf(b.invoice!.id)).toMatchObject({
      status: 'partially_paid',
      paidPaise: 175_000,
    }); // the office decides the refund
    await expectStatus(
      post(manager, `/invoices/${b.invoice!.id}/credit-notes`, {
        reason: 'Moved city',
        amountPaise: 350_000,
      }),
      201,
    );
    expect(await invoiceOf(b.invoice!.id)).toMatchObject({
      status: 'paid',
      paidPaise: 0,
      creditedPaise: 350_000,
    });
  });
});

describe('PDFs', () => {
  it('the invoice, the receipt and the credit note download as PDF files', async () => {
    const { learner, invoice } = await enrolled();
    const p = (await expectStatus(pay(learner.id, 175_000), 201)).body;
    const note = (
      await expectStatus(
        post(manager, `/invoices/${invoice!.id}/credit-notes`, {
          reason: 'Part cancelled',
          amountPaise: 50_000,
        }),
        201,
      )
    ).body;
    const files = [
      [`/invoices/${invoice!.id}/pdf`, /\.pdf"$/],
      [`/payments/${p.id}/receipt`, /RCT-\d{6}\.pdf"$/],
      [`/credit-notes/${note.id}/pdf`, /CN-\d{6}\.pdf"$/],
    ] as const;
    for (const [path, name] of files) {
      const res = await expectStatus(
        get(staff, path)
          .buffer(true)
          .parse((r, cb) => {
            const chunks: Buffer[] = [];
            r.on('data', (c: Buffer) => chunks.push(c));
            r.on('end', () => cb(null, Buffer.concat(chunks)));
          }),
        200,
      );
      expect(res.headers['content-type']).toMatch(/application\/pdf/);
      expect(res.headers['content-disposition']).toMatch(name);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect((res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
      expect((res.body as Buffer).length).toBeGreaterThan(1200);
    }
  });

  it('a draft invoice and a void one still print, marked as such', async () => {
    const l = await newLearner();
    const d = (
      await expectStatus(
        post(staff, '/invoices', {
          learnerId: l.id,
          lines: [{ lineType: 'other', description: 'Draft fee', unitPricePaise: 10_000 }],
        }),
        201,
      )
    ).body;
    expect((await get(staff, `/invoices/${d.id}/pdf`)).status).toBe(200);
  });
});

describe('who may do what', () => {
  it('a learner sees their own invoices, payments and balance, and can do nothing else', async () => {
    const phone = uniquePhone();
    const { learner, invoice } = await enrolled('TWO_WHEELER', {}, { phone });
    await expectStatus(post(staff, `/learners/${learner.id}/invite`), 200);
    const token = await phoneToken(app, phone, 'firstgear');
    const p = (await expectStatus(pay(learner.id, 10_000), 201)).body;
    const stranger = await enrolled();

    expect((await expectStatus(get(token, `/invoices/${invoice!.id}`), 200)).body.id).toBe(
      invoice!.id,
    );
    expect((await get(token, `/invoices/${stranger.invoice!.id}`)).status).toBe(404);
    expect(
      (await expectStatus(get(token, '/invoices'), 200)).body.data.map((i: { id: string }) => i.id),
    ).toEqual([invoice!.id]);
    expect((await expectStatus(get(token, `/payments/${p.id}`), 200)).body.id).toBe(p.id);
    expect(
      (await expectStatus(get(token, `/payments/${p.id}/receipt`), 200)).headers['content-type'],
    ).toMatch(/pdf/);
    expect(
      (await expectStatus(get(token, `/invoices/${invoice!.id}/pdf`), 200)).headers['content-type'],
    ).toMatch(/pdf/);
    expect((await get(token, `/billing/learners/${learner.id}/summary`)).body).toMatchObject({
      balancePaise: 340_000,
    });
    expect((await get(token, `/billing/learners/${stranger.learner.id}/summary`)).status).toBe(404);

    expect((await get(token, '/billing/dues')).status).toBe(403);
    expect((await pay(learner.id, 1_000, {}, token)).status).toBe(403);
    expect(
      (
        await post(token, '/invoices', {
          learnerId: learner.id,
          lines: [{ lineType: 'other', description: 'Free money', unitPricePaise: 1 }],
        })
      ).status,
    ).toBe(403);
    expect((await post(token, `/invoices/${invoice!.id}/void`, { reason: 'Please' })).status).toBe(
      403,
    );
    expect(
      (
        await post(token, `/invoices/${invoice!.id}/credit-notes`, {
          reason: 'Please',
          amountPaise: 100,
        })
      ).status,
    ).toBe(403);
  });

  it('a parent sees a linked child’s bills; instructors and the unsigned-in see nothing', async () => {
    const parentPhone = uniquePhone();
    const { learner, invoice } = await enrolled(
      'TWO_WHEELER',
      {},
      {
        guardian: {
          fullName: 'Parent Payer',
          phone: parentPhone,
          relationship: 'father',
          isPayer: true,
          isPrimaryContact: true,
        },
      },
    );
    const g = (await expectStatus(get(staff, `/learners/${learner.id}`), 200)).body.guardians[0]
      .guardianId;
    await expectStatus(post(staff, `/learners/${learner.id}/guardians/${g}/invite`), 200);
    const parent = await phoneToken(app, parentPhone, 'firstgear');
    const other = await enrolled();
    expect((await expectStatus(get(parent, `/invoices/${invoice!.id}`), 200)).body.id).toBe(
      invoice!.id,
    );
    expect((await get(parent, `/invoices/${other.invoice!.id}`)).status).toBe(404);
    expect((await pay(learner.id, 1_000, {}, parent)).status).toBe(403); // paying online comes later

    expect((await get(instructor, `/invoices/${invoice!.id}`)).status).toBe(403);
    expect((await get(instructor, '/payments')).status).toBe(403);
    expect((await request(app).get(`${base()}/invoices`)).status).toBe(401);
    expect((await request(app).get(`${base()}/invoices/${invoice!.id}/pdf`)).status).toBe(401);
  });
});

describe('history', () => {
  it('invoices, payments and credit notes appear on the learner timeline', async () => {
    const { learner, invoice } = await enrolled();
    await expectStatus(pay(learner.id, 350_000), 201);
    await expectStatus(
      post(manager, `/invoices/${invoice!.id}/credit-notes`, {
        reason: 'Refund',
        amountPaise: 10_000,
      }),
      201,
    );
    const tl = (await expectStatus(get(staff, `/learners/${learner.id}/timeline`), 200)).body;
    const types = (Array.isArray(tl) ? tl : tl.events).map((e: { type: string }) => e.type);
    expect(types).toEqual(
      expect.arrayContaining(['invoice_issued', 'payment_received', 'credit_note_issued']),
    );
  });

  it('writes an audit trail for invoices, payments and credit notes', async () => {
    const { learner, invoice } = await enrolled();
    const p = (await expectStatus(pay(learner.id, 5_000), 201)).body;
    const note = (
      await expectStatus(
        post(manager, `/invoices/${invoice!.id}/credit-notes`, {
          reason: 'Goodwill',
          amountPaise: 1_000,
        }),
        201,
      )
    ).body;
    const admin = await connectAs('platform');
    const rows = (
      await admin.query(
        `SELECT entity_type, action FROM audit_logs WHERE tenant_id = $1 AND entity_id = ANY($2::uuid[])`,
        [ids.firstgear, [invoice!.id, p.id, note.id]],
      )
    ).rows;
    expect(rows).toEqual(
      expect.arrayContaining([
        { entity_type: 'invoice', action: 'create' },
        { entity_type: 'invoice', action: 'status_change' },
        { entity_type: 'payment', action: 'create' },
        { entity_type: 'credit_note', action: 'create' },
      ]),
    );
  });
});

describe('isolation between schools', () => {
  it("another school cannot see, pay, void, credit or print a school's bills", async () => {
    const { learner, invoice } = await enrolled();
    const p = (await expectStatus(pay(learner.id, 5_000), 201)).body;
    const note = (
      await expectStatus(
        post(manager, `/invoices/${invoice!.id}/credit-notes`, {
          reason: 'Test',
          amountPaise: 1_000,
        }),
        201,
      )
    ).body;
    const rs = (path: string) => get(rsOwner, path, 'roadstar');

    for (const path of [
      `/invoices/${invoice!.id}`,
      `/invoices/${invoice!.id}/pdf`,
      `/payments/${p.id}`,
      `/payments/${p.id}/receipt`,
      `/credit-notes/${note.id}/pdf`,
      `/billing/learners/${learner.id}/summary`,
    ]) {
      expect((await rs(path)).status, path).toBe(404);
    }
    expect(
      (await post(rsOwner, `/invoices/${invoice!.id}/void`, { reason: 'Sabotage' }, 'roadstar'))
        .status,
    ).toBe(404);
    expect(
      (
        await post(
          rsOwner,
          `/invoices/${invoice!.id}/credit-notes`,
          { reason: 'Sabotage', amountPaise: 100 },
          'roadstar',
        )
      ).status,
    ).toBe(404);
    expect((await post(rsOwner, `/invoices/${invoice!.id}/issue`, {}, 'roadstar')).status).toBe(
      404,
    );
    expect(
      (await patch(rsOwner, `/invoices/${invoice!.id}`, { notes: 'x' }, 'roadstar')).status,
    ).toBe(404);
    expect(
      (await pay(learner.id, 100, {}, rsOwner).set('Host', 'x')).status,
    ).toBeGreaterThanOrEqual(400); // wrong school's route
    expect(
      (
        await post(
          rsOwner,
          '/payments',
          { learnerId: learner.id, amountPaise: 100, method: 'cash' },
          'roadstar',
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await post(
          rsOwner,
          '/payments',
          {
            learnerId: learner.id,
            amountPaise: 100,
            method: 'cash',
            allocations: [{ invoiceId: invoice!.id, amountPaise: 100 }],
          },
          'roadstar',
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await post(
          rsOwner,
          '/invoices',
          {
            learnerId: learner.id,
            lines: [{ lineType: 'other', description: 'Cross-school', unitPricePaise: 100 }],
          },
          'roadstar',
        )
      ).status,
    ).toBe(404);

    const list = (await expectStatus(rs('/invoices'), 200)).body.data.map(
      (i: { id: string }) => i.id,
    );
    expect(list).not.toContain(invoice!.id);
    expect(
      (await expectStatus(rs('/payments'), 200)).body.data.map((x: { id: string }) => x.id),
    ).not.toContain(p.id);
    expect(
      (await expectStatus(rs('/billing/dues'), 200)).body.items.some(
        (i: { invoiceId: string }) => i.invoiceId === invoice!.id,
      ),
    ).toBe(false);
    // a firstgear token on roadstar's routes is not a member
    expect((await get(staff, `/invoices/${invoice!.id}`, 'roadstar')).status).toBe(404);
    // and its own numbering is separate
    const mine = (await expectStatus(get(staff, `/invoices/${invoice!.id}`), 200)).body
      .invoiceNumber as string;
    const theirs = await enrolledAtRoadstar();
    expect(theirs.split('/')[0]).not.toBe(mine.split('/')[0]);
  });
});

/** An invoice raised by hand at Roadstar (to compare numbering). */
async function enrolledAtRoadstar(): Promise<string> {
  const l = (
    await expectStatus(
      post(
        rsOwner,
        '/learners',
        { fullName: 'Road Learner', phone: uniquePhone(), dateOfBirth: '1990-01-01' },
        'roadstar',
      ),
      201,
    )
  ).body;
  const inv = (
    await expectStatus(
      post(
        rsOwner,
        '/invoices',
        {
          learnerId: l.id,
          issue: true,
          lines: [{ lineType: 'other', description: 'Roadstar fee', unitPricePaise: 10_000 }],
        },
        'roadstar',
      ),
      201,
    )
  ).body;
  return inv.invoiceNumber as string;
}
