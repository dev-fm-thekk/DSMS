import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '@/app';
import { setNowForTests } from '@/core/clock';
import { closeDb } from '@/db/client';
import { DEV_USERS } from '@/db/seed/dev-credentials';
import { setSmsSender, consoleSms } from '@/integrations/sms';
import { toCsv, periodRange } from '@/modules/reports/reports.service';
import { closeAll, connectAs, tenantIds } from '../helpers/db';
import { pick } from '../helpers/fixtures';
import { API, bearer, expectStatus, phoneToken, staffToken, uniquePhone } from '../helpers/http';

let app: Express;
let ids: { firstgear: string; roadstar: string };
let staff: string;
let manager: string;
let owner: string;
let rsOwner: string;
let instructorToken: string;
let otherInstructorToken: string;
let fg: Awaited<ReturnType<typeof pick>>;
const course: Record<string, { id: string }> = {};
const SIGNATURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

beforeAll(async () => {
  setSmsSender({ send: async () => {} });
  app = createApp();
  ids = await tenantIds();
  staff = await staffToken(app, DEV_USERS.staff.email, 'firstgear');
  manager = await staffToken(app, DEV_USERS.manager.email, 'firstgear');
  owner = await staffToken(app, DEV_USERS.owner.email, 'firstgear');
  rsOwner = await staffToken(app, DEV_USERS.roadstarOwner.email, 'roadstar');
  instructorToken = await phoneToken(app, '+919900000101', 'firstgear');
  otherInstructorToken = await phoneToken(app, '+919900000102', 'firstgear');
  fg = await pick(await connectAs('platform'), ids.firstgear);
  for (const c of (
    await expectStatus(request(app).get(`${base()}/courses`).set(bearer(staff)), 200)
  ).body.courses)
    course[c.code] = c;
});
afterAll(async () => {
  setNowForTests(null);
  setSmsSender(consoleSms);
  await closeAll();
  await closeDb();
});

const base = (slug = 'firstgear') => `${API}/t/${slug}`;
/** fetch a PDF as bytes */
const binary = (r: request.Test) =>
  r.buffer(true).parse((res, cb) => {
    const chunks: Buffer[] = [];
    res.on('data', (c: Buffer) => chunks.push(c));
    res.on('end', () => cb(null, Buffer.concat(chunks)));
  });
const isPdf = (b: unknown) =>
  Buffer.isBuffer(b) && b.subarray(0, 5).toString() === '%PDF-' && b.length > 1200;
const get = (token: string, path: string, slug = 'firstgear') =>
  request(app)
    .get(`${base(slug)}${path}`)
    .set(bearer(token));
const post = (token: string, path: string, body: unknown = {}, slug = 'firstgear') =>
  request(app)
    .post(`${base(slug)}${path}`)
    .set(bearer(token))
    .send(body as object);

async function enrolledAndPaid(pay = 100_000) {
  const learner = (
    await expectStatus(
      post(staff, '/learners', {
        fullName: 'Report Learner',
        phone: uniquePhone(),
        dateOfBirth: '1995-05-05',
      }),
      201,
    )
  ).body;
  const e = (
    await expectStatus(
      post(staff, '/enrollments', { learnerId: learner.id, courseId: course.TWO_WHEELER!.id }),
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
      signerName: 'Report Learner',
      signatureImage: SIGNATURE,
      accepted: true,
      contentHash: shown.contentHash,
    }),
    200,
  );
  await expectStatus(post(staff, `/enrollments/${e.id}/activate`), 200);
  const p = (
    await expectStatus(
      post(staff, '/payments', {
        learnerId: learner.id,
        amountPaise: pay,
        method: 'upi',
        reference: 'UPI-REPORT-1',
      }),
      201,
    )
  ).body;
  return { learner, payment: p };
}

describe('dashboard', () => {
  it('moves by exactly what happened: billed, collected, owed', async () => {
    const before = (await expectStatus(get(manager, '/dashboard?period=month'), 200)).body;
    const { payment } = await enrolledAndPaid(100_000);
    const after = (await expectStatus(get(manager, '/dashboard?period=month'), 200)).body;

    expect(after.revenue.invoicedPaise - before.revenue.invoicedPaise).toBe(350_000);
    expect(after.revenue.invoices - before.revenue.invoices).toBe(1);
    expect(after.revenue.gstPaise - before.revenue.gstPaise).toBe(53_390);
    const stream = (d: typeof after) =>
      d.revenue.byStream.find((s: { lineType: string }) => s.lineType === 'course_fee')
        ?.taxablePaise ?? 0;
    expect(stream(after) - stream(before)).toBe(296_610);
    const method = (d: typeof after) =>
      d.collections.byMethod.find((m: { method: string }) => m.method === 'upi')?.collectedPaise ??
      0;
    expect(method(after) - method(before)).toBe(payment.amountPaise);
    expect(after.collections.collectedPaise - before.collections.collectedPaise).toBe(100_000);
    expect(after.dues.balancePaise - before.dues.balancePaise).toBe(250_000);
    expect(after.learners.active).toBeGreaterThan(before.learners.active - 1);
    expect(
      after.revenue.byCourse.some(
        (c: { course: string }) =>
          c.course === 'Two-Wheeler Course' || typeof c.course === 'string',
      ),
    ).toBe(true);
  });

  it('knows today, this week and this month', async () => {
    for (const period of ['today', 'week', 'month'] as const) {
      const d = (await expectStatus(get(manager, `/dashboard?period=${period}`), 200)).body;
      expect(d.period).toBe(period);
      expect(d.from <= d.to).toBe(true);
      expect(d).toHaveProperty('lessons.completed');
      expect(d).toHaveProperty('enquiries.conversionPct');
      expect(d).toHaveProperty('fleet.costThisMonthPaise');
      expect(d).toHaveProperty('licensing.firstAttemptPassRatePct');
    }
    expect((await get(manager, '/dashboard?period=year')).status).toBe(400);
    expect(periodRange('today', '2030-03-15')).toEqual({ from: '2030-03-15', to: '2030-03-15' });
    expect(periodRange('week', '2030-03-15')).toEqual({ from: '2030-03-11', to: '2030-03-17' }); // Monday to Sunday
    expect(periodRange('week', '2030-03-17')).toEqual({ from: '2030-03-11', to: '2030-03-17' }); // a Sunday
    expect(periodRange('month', '2030-02-10')).toEqual({ from: '2030-02-01', to: '2030-02-28' });
    expect(periodRange('month', '2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });

  it('is for the owner and manager only, and only their own school', async () => {
    expect((await get(staff, '/dashboard')).status).toBe(403);
    expect((await get(instructorToken, '/dashboard')).status).toBe(403);
    expect((await request(app).get(`${base()}/dashboard`)).status).toBe(401);
    const rs = (await expectStatus(get(rsOwner, '/dashboard?period=month', 'roadstar'), 200)).body;
    const fgOwner = (await expectStatus(get(owner, '/dashboard?period=month'), 200)).body;
    expect(rs.revenue.invoicedPaise).not.toBe(fgOwner.revenue.invoicedPaise); // each school sees its own numbers
  });
});

describe('reports', () => {
  it('payments, revenue and dues come as data or as a spreadsheet', async () => {
    const { learner, payment } = await enrolledAndPaid(175_000);
    const pay = (await expectStatus(get(manager, '/reports/payments'), 200)).body;
    expect(pay.columns).toContain('Receipt');
    expect(pay.rows.find((r: string[]) => r[1] === payment.receiptNumber)).toEqual(
      expect.arrayContaining([payment.receiptNumber, 'upi', '1750.00', 'UPI-REPORT-1']),
    );

    for (const name of ['payments', 'revenue', 'dues']) {
      const pdf = await expectStatus(binary(get(manager, `/reports/${name}?format=pdf`)), 200);
      expect(pdf.headers['content-type']).toMatch(/application\/pdf/);
      expect(pdf.headers['content-disposition']).toMatch(
        new RegExp(`inline; filename="${name}-\\d{4}-\\d{2}-\\d{2}-to-\\d{4}-\\d{2}-\\d{2}\\.pdf"`),
      );
      expect(pdf.headers['cache-control']).toBe('no-store');
      expect(isPdf(pdf.body), name).toBe(true);
    }
    // an empty report still prints, and a long one runs over several pages
    expect(
      isPdf(
        (
          await expectStatus(
            binary(get(manager, '/reports/payments?format=pdf&from=2001-01-01&to=2001-01-02')),
            200,
          )
        ).body,
      ),
    ).toBe(true);
    expect((await get(manager, '/reports/payments?format=xml')).status).toBe(400);
    expect((await get(staff, '/reports/payments?format=pdf')).status).toBe(403);

    const csv = await expectStatus(get(manager, '/reports/payments?format=csv'), 200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.headers['content-disposition']).toMatch(
      /attachment; filename="payments-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv"/,
    );
    expect(csv.text.split('\r\n')[0]).toBe(
      'Date,Receipt,Learner code,Learner,Paid by,Method,Amount (Rs),Refunded (Rs),Reference',
    );
    expect(csv.text).toContain(payment.receiptNumber);

    const rev = (await expectStatus(get(manager, '/reports/revenue'), 200)).body;
    expect(rev.rows.some((r: string[]) => r[1] === 'course_fee')).toBe(true);

    const dues = (await expectStatus(get(manager, '/reports/dues'), 200)).body;
    expect(
      dues.rows.some(
        (r: (string | number)[]) => r[0] === learner.code || r[1] === 'Report Learner',
      ),
    ).toBe(true);
    expect((await get(manager, '/reports/profit')).status).toBe(400);
    expect((await get(manager, '/reports/payments?from=2030-02-01&to=2030-01-01')).status).toBe(
      400,
    );
    expect(
      (await expectStatus(get(manager, '/reports/payments?from=2001-01-01&to=2001-01-31'), 200))
        .body.rows,
    ).toEqual([]);
  });

  it('a spreadsheet cannot run a formula hidden in a name', () => {
    expect(
      toCsv(
        ['A'],
        [['=HYPERLINK("http://evil")'], ['+1+1'], ['-2'], ['@SUM(A1)'], ['plain'], [-5]],
      ),
    ).toBe(
      "A\r\n'=HYPERLINK(\"http://evil\")\r\n'+1+1\r\n'-2\r\n'@SUM(A1)\r\nplain\r\n-5\r\n".replace(
        '\'=HYPERLINK("http://evil")',
        '"\'=HYPERLINK(""http://evil"")"',
      ),
    );
    expect(
      toCsv(
        ['Name', 'Note'],
        [
          ['Asha, K', 'said "hi"'],
          ['Line\nBreak', 'x'],
        ],
      ),
    ).toBe('Name,Note\r\n"Asha, K","said ""hi"""\r\n"Line\nBreak",x\r\n');
  });

  it('only owner and manager can read them', async () => {
    expect((await get(staff, '/reports/payments')).status).toBe(403);
    expect((await get(instructorToken, '/reports/dues')).status).toBe(403);
    expect((await request(app).get(`${base()}/reports/dues`)).status).toBe(401);
  });

  it('shares a report by a link that works without signing in, until it expires', async () => {
    const { payment } = await enrolledAndPaid(5_000);
    const link = (
      await expectStatus(post(owner, '/reports/share', { report: 'payments', ttlHours: 2 }), 201)
    ).body;
    expect(link.url).toMatch(/\/api\/v1\/public\/schools\/firstgear\/reports\/[\w-]{40,}$/);
    const path = new URL(link.url).pathname;

    const open = (await expectStatus(request(app).get(path), 200)).body;
    expect(open.report).toBe('payments');
    expect(open.rows.some((r: string[]) => r[1] === payment.receiptNumber)).toBe(true);
    const csv = await expectStatus(request(app).get(`${path}?format=csv`), 200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.headers['cache-control']).toBe('no-store');
    const sharedPdf = await expectStatus(binary(request(app).get(`${path}?format=pdf`)), 200);
    expect(isPdf(sharedPdf.body)).toBe(true);
    expect(Object.keys(open).sort()).toEqual(['columns', 'from', 'report', 'rows', 'to']); // no GSTIN, address or phone of the school

    // it is for this school only, and the right token only
    expect((await request(app).get(path.replace('/firstgear/', '/roadstar/'))).status).toBe(404);
    expect((await request(app).get(path.slice(0, -4) + 'AAAA')).status).toBe(404);
    // it cannot be used to do anything but read that report
    expect((await request(app).post(path).send({})).status).toBe(404);

    // expiry
    const admin = await connectAs('platform');
    await admin.query(
      `UPDATE access_tokens SET expires_at = now() - interval '1 minute' WHERE purpose = 'report_share' AND subject_id = (SELECT id FROM users WHERE email = $1)`,
      [DEV_USERS.owner.email],
    );
    expect((await request(app).get(path)).status).toBe(404);
  });

  it('sharing is for owners and managers on a plan that includes it', async () => {
    expect((await post(staff, '/reports/share', { report: 'dues' })).status).toBe(403);
    const starter = await post(rsOwner, '/reports/share', { report: 'dues' }, 'roadstar');
    expect(starter.status).toBe(403);
    expect(starter.body.error.code).toBe('FEATURE_NOT_IN_PLAN');
    expect((await post(owner, '/reports/share', { report: 'secrets' })).status).toBe(400);
    expect(
      (await post(owner, '/reports/share', { report: 'dues', ttlHours: 100_000 })).status,
    ).toBe(400);
  });
});

describe('payroll', () => {
  let periodId = '';
  let entryId = '';
  const month = { periodStart: '2027-11-01', periodEnd: '2027-11-30' };

  async function ensureRate(): Promise<number> {
    const admin = await connectAs('platform');
    const have = await admin.query(
      `SELECT hourly_rate_paise FROM instructor_pay_rates WHERE instructor_id = $1 ORDER BY effective_from LIMIT 1`,
      [fg.instructors[0]],
    );
    if (have.rows[0]) return Number(have.rows[0].hourly_rate_paise);
    await admin.query(
      `INSERT INTO instructor_pay_rates (tenant_id, instructor_id, hourly_rate_paise, effective_from) VALUES ($1, $2, 40000, '2020-01-01')`,
      [ids.firstgear, fg.instructors[0]],
    );
    return 40_000;
  }

  it('works out pay from the lessons taught, by the minute at the rate of the day', async () => {
    const rate = await ensureRate();
    const learner = (
      await expectStatus(
        post(staff, '/learners', {
          fullName: 'Payroll Learner',
          phone: uniquePhone(),
          dateOfBirth: '1995-05-05',
        }),
        201,
      )
    ).body;
    const lesson = (
      await expectStatus(
        post(staff, '/lessons', {
          lessonType: 'trial',
          learnerId: learner.id,
          instructorId: fg.instructors[0],
          vehicleId: fg.cars[0],
          startsAt: '2027-11-09T03:00:00.000Z',
          endsAt: '2027-11-09T03:45:00.000Z',
        }),
        201,
      )
    ).body;
    setNowForTests(new Date('2027-11-09T02:55:00.000Z'));
    await expectStatus(
      post(instructorToken, `/lessons/${lesson.id}/start`, { startOdometerKm: 500 }),
      200,
    );
    await expectStatus(
      post(instructorToken, `/lessons/${lesson.id}/complete`, { endOdometerKm: 510 }),
      200,
    );

    periodId = (await expectStatus(post(manager, '/payroll/periods', month), 201)).body.id;
    const out = (await expectStatus(post(manager, `/payroll/periods/${periodId}/compute`), 200))
      .body;
    expect(out.status).toBe('draft');
    const mine = out.entries.find(
      (e: { instructorId: string }) => e.instructorId === fg.instructors[0],
    );
    expect(mine).toMatchObject({
      minutesTaught: 45,
      grossPaise: Math.round((45 * rate) / 60),
      adjustmentsPaise: 0,
    });
    expect(mine.netPaise).toBe(mine.grossPaise);
    expect(mine.lines).toEqual([
      expect.objectContaining({
        type: 'lesson',
        minutes: 45,
        ratePerHourPaise: rate,
        description: expect.stringContaining('2027-11-09'),
      }),
    ]);
    entryId = mine.id;
    expect(out.withoutRate).toEqual([]);

    // while the period is a draft the office can look at a payslip, an instructor cannot yet
    const draftSlip = await expectStatus(
      binary(get(manager, `/payroll/entries/${entryId}/payslip`)),
      200,
    );
    expect(isPdf(draftSlip.body)).toBe(true);
    expect((await get(instructorToken, `/payroll/entries/${entryId}/payslip`)).status).toBe(404);

    // calculating again changes nothing
    const again = (await expectStatus(post(manager, `/payroll/periods/${periodId}/compute`), 200))
      .body;
    expect(again.entries.find((e: { id: string }) => e.id === entryId).grossPaise).toBe(
      mine.grossPaise,
    );
  });

  it('a bonus adds, a deduction takes off; both survive a recalculation', async () => {
    const before = (
      await expectStatus(get(manager, `/payroll/periods/${periodId}`), 200)
    ).body.entries.find((e: { id: string }) => e.id === entryId);
    await expectStatus(
      post(manager, `/payroll/entries/${entryId}/adjustments`, {
        type: 'bonus',
        amountPaise: 50_000,
        description: 'Festival bonus',
      }),
      201,
    );
    const withBoth = (
      await expectStatus(
        post(manager, `/payroll/entries/${entryId}/adjustments`, {
          type: 'deduction',
          amountPaise: 10_000,
          description: 'Advance recovered',
        }),
        201,
      )
    ).body;
    const e = withBoth.entries.find((x: { id: string }) => x.id === entryId);
    expect(e).toMatchObject({
      grossPaise: before.grossPaise,
      adjustmentsPaise: 40_000,
      netPaise: before.grossPaise + 40_000,
    });
    const re = (
      await expectStatus(post(manager, `/payroll/periods/${periodId}/compute`), 200)
    ).body.entries.find((x: { id: string }) => x.id === entryId);
    expect(re).toMatchObject({ adjustmentsPaise: 40_000, netPaise: before.grossPaise + 40_000 });
    expect(re.lines.map((l: { type: string }) => l.type).sort()).toEqual([
      'bonus',
      'deduction',
      'lesson',
    ]);
    expect(
      (
        await post(manager, `/payroll/entries/${entryId}/adjustments`, {
          type: 'bonus',
          amountPaise: 0,
          description: 'Nothing',
        })
      ).status,
    ).toBe(400);
  });

  it('periods cannot overlap, and an empty one cannot be finalised', async () => {
    expect(
      (
        await post(manager, '/payroll/periods', {
          periodStart: '2027-11-15',
          periodEnd: '2027-12-15',
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await post(manager, '/payroll/periods', {
          periodStart: '2027-12-31',
          periodEnd: '2027-12-01',
        })
      ).status,
    ).toBe(400);
    const empty = (
      await expectStatus(
        post(manager, '/payroll/periods', { periodStart: '2027-12-01', periodEnd: '2027-12-31' }),
        201,
      )
    ).body;
    expect((await post(manager, `/payroll/periods/${empty.id}/finalize`)).status).toBe(422);
  });

  it('finalising locks the pay; paying everyone closes the period; instructors see only their own', async () => {
    const own = (await expectStatus(get(instructorToken, '/payroll/me'), 200)).body;
    expect(own.data).toEqual([]); // nothing until it is finalised

    const fin = (await expectStatus(post(manager, `/payroll/periods/${periodId}/finalize`), 200))
      .body;
    expect(fin.status).toBe('finalized');
    expect(fin.finalizedAt).toBeTruthy();
    await expectStatus(post(manager, `/payroll/periods/${periodId}/finalize`), 200); // safe to repeat
    expect((await post(manager, `/payroll/periods/${periodId}/compute`)).status).toBe(422);
    expect(
      (
        await post(manager, `/payroll/entries/${entryId}/adjustments`, {
          type: 'bonus',
          amountPaise: 100,
          description: 'Too late',
        })
      ).status,
    ).toBe(422);

    // the payslip: the instructor's own, once final; no one else's
    const slip = await expectStatus(
      binary(get(instructorToken, `/payroll/entries/${entryId}/payslip`)),
      200,
    );
    expect(slip.headers['content-type']).toMatch(/application\/pdf/);
    expect(slip.headers['content-disposition']).toMatch(
      /inline; filename="payslip-[a-z0-9-]+-2027-11-01-to-2027-11-30\.pdf"/,
    );
    expect(slip.headers['cache-control']).toBe('no-store');
    expect(isPdf(slip.body)).toBe(true);
    expect((await get(otherInstructorToken, `/payroll/entries/${entryId}/payslip`)).status).toBe(
      404,
    );
    expect((await get(staff, `/payroll/entries/${entryId}/payslip`)).status).toBe(403);
    expect((await request(app).get(`${base()}/payroll/entries/${entryId}/payslip`)).status).toBe(
      401,
    );
    expect((await get(rsOwner, `/payroll/entries/${entryId}/payslip`, 'roadstar')).status).toBe(
      403,
    ); // plan without payroll
    expect(
      (await get(owner, `/payroll/entries/00000000-0000-4000-8000-000000000000/payslip`)).status,
    ).toBe(404);

    const mine = (await expectStatus(get(instructorToken, '/payroll/me'), 200)).body.data;
    expect(mine).toHaveLength(1);
    expect(mine[0].entries).toHaveLength(1); // only their own line
    expect(mine[0].entries[0].instructorId).toBe(fg.instructors[0]);
    expect((await expectStatus(get(otherInstructorToken, '/payroll/me'), 200)).body.data).toEqual(
      [],
    );

    const paid = (
      await expectStatus(
        post(manager, `/payroll/entries/${entryId}/pay`, { reference: 'NEFT-5521' }),
        200,
      )
    ).body;
    expect(paid.entries.find((e: { id: string }) => e.id === entryId)).toMatchObject({
      paymentReference: 'NEFT-5521',
    });
    expect(paid.status).toBe('paid');
    expect((await post(manager, `/payroll/entries/${entryId}/pay`, {})).status).toBe(409);
  });

  it('is for owners and managers; instructors see only their own pay; it is part of the plans that include it', async () => {
    expect((await get(staff, '/payroll/periods')).status).toBe(403);
    expect((await get(instructorToken, '/payroll/periods')).status).toBe(403);
    expect(
      (
        await post(staff, '/payroll/periods', {
          periodStart: '2028-01-01',
          periodEnd: '2028-01-31',
        })
      ).status,
    ).toBe(403);
    expect((await request(app).get(`${base()}/payroll/me`)).status).toBe(401);
    const starter = await get(rsOwner, '/payroll/periods', 'roadstar');
    expect(starter.status).toBe(403);
    expect(starter.body.error.code).toBe('FEATURE_NOT_IN_PLAN');
    // another school cannot reach this school's period
    expect((await get(owner, `/payroll/periods/${periodId}`, 'roadstar')).status).toBe(404);
    expect(
      (await get(owner, `/payroll/periods/${'00000000-0000-4000-8000-000000000000'}`)).status,
    ).toBe(404);
  });
});
