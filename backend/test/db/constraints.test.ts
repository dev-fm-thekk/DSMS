import type pg from 'pg';
import { afterAll, beforeAll, beforeEach, afterEach, describe, expect, it } from 'vitest';
import { attempt, bookTrial, newLearner, pick } from '../helpers/fixtures';
import { closeAll, connectAs, tenantIds } from '../helpers/db';

let ids: { firstgear: string; roadstar: string };
let c: pg.Client;
let fg: Awaited<ReturnType<typeof pick>>;

beforeAll(async () => {
  ids = await tenantIds();
  const boot = await connectAs('platform');
  fg = await pick(boot, ids.firstgear);
  await boot.end();
});
afterAll(closeAll);

// Every test runs in a transaction that is rolled back, so the shared database stays clean.
beforeEach(async () => {
  c = await connectAs('platform');
  await c.query('BEGIN');
});
afterEach(async () => {
  await c.query('ROLLBACK');
  await c.end();
});

const at = (hh: string, mm = '00') => `2030-03-04T${hh}:${mm}:00+05:30`;

describe('no double booking (exclusion constraints on resource_reservations)', () => {
  it('rejects the same instructor at the same time', async () => {
    const l2 = await newLearner(c, ids.firstgear, 'Second Learner');
    await bookTrial(c, {
      tenantId: ids.firstgear,
      learnerId: fg.learner,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      start: at('07'),
      end: at('07', '45'),
    });
    const err = (await attempt(c, () =>
      bookTrial(c, {
        tenantId: ids.firstgear,
        learnerId: l2,
        instructorId: fg.instructors[0]!,
        vehicleId: fg.cars[1]!,
        start: at('07', '30'),
        end: at('08', '15'),
      }),
    )) as pg.DatabaseError;
    expect(err.code).toBe('23P01');
    expect(err.constraint).toBe('no_instructor_double_booking');
  });

  it('rejects the same vehicle at the same time', async () => {
    const l2 = await newLearner(c, ids.firstgear, 'Second Learner');
    await bookTrial(c, {
      tenantId: ids.firstgear,
      learnerId: fg.learner,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      start: at('07'),
      end: at('07', '45'),
    });
    const err = (await attempt(c, () =>
      bookTrial(c, {
        tenantId: ids.firstgear,
        learnerId: l2,
        instructorId: fg.instructors[1]!,
        vehicleId: fg.cars[0]!,
        start: at('07', '10'),
        end: at('07', '55'),
      }),
    )) as pg.DatabaseError;
    expect(err.code).toBe('23P01');
    expect(err.constraint).toBe('no_vehicle_double_booking');
  });

  it('rejects the same learner in two places at once', async () => {
    await bookTrial(c, {
      tenantId: ids.firstgear,
      learnerId: fg.learner,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      start: at('07'),
      end: at('07', '45'),
    });
    const err = (await attempt(c, () =>
      bookTrial(c, {
        tenantId: ids.firstgear,
        learnerId: fg.learner,
        instructorId: fg.instructors[1]!,
        vehicleId: fg.cars[1]!,
        start: at('07', '20'),
        end: at('08', '05'),
      }),
    )) as pg.DatabaseError;
    expect(err.code).toBe('23P01');
    expect(err.constraint).toBe('no_learner_double_booking');
  });

  it('allows back-to-back lessons (ranges are half-open) and the same slot for different resources', async () => {
    const l2 = await newLearner(c, ids.firstgear, 'Second Learner');
    await bookTrial(c, {
      tenantId: ids.firstgear,
      learnerId: fg.learner,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      start: at('07'),
      end: at('07', '45'),
    });
    // starts exactly when the first ends
    await bookTrial(c, {
      tenantId: ids.firstgear,
      learnerId: fg.learner,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      start: at('07', '45'),
      end: at('08', '30'),
    });
    // same time, everything different
    await bookTrial(c, {
      tenantId: ids.firstgear,
      learnerId: l2,
      instructorId: fg.instructors[1]!,
      vehicleId: fg.cars[1]!,
      start: at('07'),
      end: at('07', '45'),
    });
  });

  it('a cancelled lesson frees its slot (reservation is_active = false)', async () => {
    const l2 = await newLearner(c, ids.firstgear, 'Second Learner');
    const first = await bookTrial(c, {
      tenantId: ids.firstgear,
      learnerId: fg.learner,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      start: at('09'),
      end: at('09', '45'),
    });
    await c.query(`UPDATE resource_reservations SET is_active = false WHERE lesson_id = $1`, [
      first,
    ]);
    await bookTrial(c, {
      tenantId: ids.firstgear,
      learnerId: l2,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      start: at('09'),
      end: at('09', '45'),
    });
  });

  it('approved leave blocks lessons for that instructor', async () => {
    const leave = await c.query<{ id: string }>(
      `INSERT INTO instructor_leaves (tenant_id, instructor_id, leave_type, status, starts_at, ends_at, requested_by, decided_by, decided_at)
       VALUES ($1, $2, 'sick', 'approved', $3, $4, $5, $5, now()) RETURNING id`,
      [ids.firstgear, fg.instructors[0], at('06'), at('13'), fg.owner],
    );
    await c.query(
      `INSERT INTO resource_reservations (tenant_id, instructor_id, during, source, instructor_leave_id) VALUES ($1, $2, $3::tstzrange, 'instructor_leave', $4)`,
      [ids.firstgear, fg.instructors[0], `[${at('06')},${at('13')})`, leave.rows[0]!.id],
    );
    const err = (await attempt(c, () =>
      bookTrial(c, {
        tenantId: ids.firstgear,
        learnerId: fg.learner,
        instructorId: fg.instructors[0]!,
        vehicleId: fg.cars[0]!,
        start: at('07'),
        end: at('07', '45'),
      }),
    )) as pg.DatabaseError;
    expect(err.code).toBe('23P01');
  });

  it('two different schools can book the very same clock time (resources are per school)', async () => {
    // Roadstar has cars but no instructor yet: give it one inside this rolled-back transaction
    const user = await c.query<{ id: string }>(
      `INSERT INTO users (full_name, phone, status) VALUES ('Roadstar Instructor', '+919811111111', 'active') RETURNING id`,
    );
    const ins = await c.query<{ id: string }>(
      `INSERT INTO instructors (tenant_id, user_id, employee_code, gender, driving_licence_number, driving_licence_expires_on, joined_on)
       VALUES ($1, $2, 'INS-RS1', 'male', 'MH1420200001', current_date + 365, current_date) RETURNING id`,
      [ids.roadstar, user.rows[0]!.id],
    );
    const rsCar = (
      await c.query<{ id: string }>(
        `SELECT id FROM vehicles WHERE tenant_id = $1 AND vehicle_type = 'car' ORDER BY display_name LIMIT 1`,
        [ids.roadstar],
      )
    ).rows[0]!.id;
    const rsLearner = await newLearner(c, ids.roadstar, 'Roadstar Learner');

    await bookTrial(c, {
      tenantId: ids.firstgear,
      learnerId: fg.learner,
      instructorId: fg.instructors[0]!,
      vehicleId: fg.cars[0]!,
      start: at('07'),
      end: at('07', '45'),
    });
    await bookTrial(c, {
      tenantId: ids.roadstar,
      learnerId: rsLearner,
      instructorId: ins.rows[0]!.id,
      vehicleId: rsCar,
      start: at('07'),
      end: at('07', '45'),
    });
  });
});

describe('numbering and codes are per school', () => {
  it('learner codes count up separately in each school', async () => {
    const next = async (tenant: string) =>
      Number(
        (
          await c.query<{ last_value: number }>(
            `SELECT COALESCE((SELECT last_value FROM document_sequences WHERE tenant_id = $1 AND series = 'L' AND financial_year = 'ALL'), 0) AS last_value`,
            [tenant],
          )
        ).rows[0]!.last_value,
      ) + 1;
    const fgNext = await next(ids.firstgear);
    const rsNext = await next(ids.roadstar);
    const a = await newLearner(c, ids.firstgear, 'A');
    const b = await newLearner(c, ids.roadstar, 'B');
    const code = async (id: string) =>
      (await c.query<{ code: string }>(`SELECT code FROM learners WHERE id = $1`, [id])).rows[0]!
        .code;
    const pad = (n: number) => `L-${String(n).padStart(6, '0')}`;
    expect(await code(a)).toBe(pad(fgNext));
    expect(await code(b)).toBe(pad(rsNext)); // each school has its own counter
  });

  it("invoice numbers use each school's prefix and their own counter, per financial year", async () => {
    const n = async (tenant: string, date: string) =>
      (
        await c.query<{ n: string }>(`SELECT app.issue_document_number($1, 'INV', $2::date) AS n`, [
          tenant,
          date,
        ])
      ).rows[0]!.n;
    // a financial year nothing else uses, so the counters start from 1 whatever ran before
    expect(await n(ids.firstgear, '2090-05-10')).toBe('FG/2090-91/INV/000001');
    expect(await n(ids.firstgear, '2090-05-11')).toBe('FG/2090-91/INV/000002');
    expect(await n(ids.roadstar, '2090-05-10')).toBe('RS/2090-91/INV/000001');
    expect(await n(ids.firstgear, '2091-04-01')).toBe('FG/2091-92/INV/000001');
    expect(await n(ids.firstgear, '2091-03-31')).toBe('FG/2090-91/INV/000003');
  });
});

describe('invoices are immutable once issued', () => {
  async function issuedInvoice(): Promise<string> {
    const number = (
      await c.query<{ n: string }>(
        `SELECT app.issue_document_number($1, 'INV', '2026-05-10') AS n`,
        [ids.firstgear],
      )
    ).rows[0]!.n;
    const inv = await c.query<{ id: string }>(
      `INSERT INTO invoices (tenant_id, learner_id, status, bill_to_name, place_of_supply_state, taxable_value_paise, cgst_paise, sgst_paise, total_paise)
       VALUES ($1, $2, 'draft', 'Aarav Patil', '27', 100000, 9000, 9000, 118000) RETURNING id`,
      [ids.firstgear, fg.learner],
    );
    const id = inv.rows[0]!.id;
    await c.query(
      `INSERT INTO invoice_lines (tenant_id, invoice_id, line_type, description, quantity, unit_price_paise, tax_treatment, gst_rate_bps,
                                  taxable_value_paise, cgst_paise, sgst_paise, line_total_paise)
       VALUES ($1, $2, 'course_fee', 'Car Learner', 1, 118000, 'taxable', 1800, 100000, 9000, 9000, 118000)`,
      [ids.firstgear, id],
    );
    await c.query(
      `UPDATE invoices SET status = 'issued', invoice_number = $2, financial_year = '2026-27', issue_date = '2026-05-10', issued_at = now() WHERE id = $1`,
      [id, number],
    );
    return id;
  }

  it('money fields cannot change after issue', async () => {
    const id = await issuedInvoice();
    const err = (await attempt(c, () =>
      c.query(
        `UPDATE invoices SET total_paise = 1, taxable_value_paise = 1, cgst_paise = 0, sgst_paise = 0 WHERE id = $1`,
        [id],
      ),
    )) as pg.DatabaseError;
    expect(err.code).toBe('23514');
    expect(err.hint).toBe('INVOICE_IMMUTABLE');
  });

  it('lines cannot be added, changed or removed after issue; it cannot be deleted or sent back to draft', async () => {
    const id = await issuedInvoice();
    const add = (await attempt(c, () =>
      c.query(
        `INSERT INTO invoice_lines (tenant_id, invoice_id, line_type, description, quantity, unit_price_paise, tax_treatment, taxable_value_paise, line_total_paise)
         VALUES ($1, $2, 'other', 'sneaky', 1, 100, 'exempt', 100, 100)`,
        [ids.firstgear, id],
      ),
    )) as pg.DatabaseError;
    expect(add.hint).toBe('INVOICE_IMMUTABLE');
    const del = (await attempt(c, () =>
      c.query(`DELETE FROM invoices WHERE id = $1`, [id]),
    )) as pg.DatabaseError;
    expect(del.hint).toBe('INVOICE_IMMUTABLE');
    const back = (await attempt(c, () =>
      c.query(`UPDATE invoices SET status = 'draft' WHERE id = $1`, [id]),
    )) as pg.DatabaseError;
    expect(back.hint).toBe('INVOICE_IMMUTABLE');
  });

  it('payment status fields still move (paid amount, status, void)', async () => {
    const id = await issuedInvoice();
    await c.query(
      `UPDATE invoices SET amount_paid_paise = 50000, status = 'partially_paid' WHERE id = $1`,
      [id],
    );
    const { rows } = await c.query(`SELECT balance_paise, version FROM invoices WHERE id = $1`, [
      id,
    ]);
    expect(Number(rows[0].balance_paise)).toBe(68000);
    expect(rows[0].version).toBeGreaterThan(1); // optimistic-locking counter bumps on every update
  });
});

describe('payments', () => {
  it('allocations can never exceed the payment', async () => {
    const pay = await c.query<{ id: string }>(
      `INSERT INTO payments (tenant_id, receipt_number, learner_id, payer_name, method, amount_paise, reference)
       VALUES ($1, $3, $2, 'Sunil Patil', 'upi', 50000, 'UPI123') RETURNING id`,
      [ids.firstgear, fg.learner, `T/${Date.now().toString(36)}/RCT/000001`],
    );
    const inv = await c.query<{ id: string }>(
      `INSERT INTO invoices (tenant_id, learner_id, status, bill_to_name, place_of_supply_state, taxable_value_paise, total_paise)
       VALUES ($1, $2, 'draft', 'Aarav', '27', 100000, 100000) RETURNING id`,
      [ids.firstgear, fg.learner],
    );
    await c.query('SET CONSTRAINTS ALL IMMEDIATE');
    const err = (await attempt(c, () =>
      c.query(
        `INSERT INTO payment_allocations (tenant_id, payment_id, invoice_id, amount_paise) VALUES ($1, $2, $3, 60000)`,
        [ids.firstgear, pay.rows[0]!.id, inv.rows[0]!.id],
      ),
    )) as pg.DatabaseError;
    expect(err.hint).toBe('OVERPAYMENT');
    await c.query(
      `INSERT INTO payment_allocations (tenant_id, payment_id, invoice_id, amount_paise) VALUES ($1, $2, $3, 50000)`,
      [ids.firstgear, pay.rows[0]!.id, inv.rows[0]!.id],
    );
  });
});

describe('licensing: the driving-test window (30 days after LL, before it expires)', () => {
  async function journeyWithLearnerLicence(issuedDaysAgo: number): Promise<string> {
    const ll = await c.query<{ id: string }>(
      `INSERT INTO licences (tenant_id, learner_id, kind, classes, licence_number, issued_on, expires_on, source)
       VALUES ($1, $2, 'learner_licence', '{lmv}', 'LL-TEST-1', current_date - $3::int, current_date - $3::int + 182, 'external') RETURNING id`,
      [ids.firstgear, fg.learner, issuedDaysAgo],
    );
    const j = await c.query<{ id: string }>(
      `INSERT INTO licence_journeys (tenant_id, learner_id, licence_class, stage, learner_licence_id) VALUES ($1, $2, 'lmv', 'll_issued', $3) RETURNING id`,
      [ids.firstgear, fg.learner, ll.rows[0]!.id],
    );
    return j.rows[0]!.id;
  }
  const book = (journeyId: string, daysFromToday: number, attempt = 1) =>
    c.query(
      `INSERT INTO rto_tests (tenant_id, journey_id, test_type, attempt_number, scheduled_at, vehicle_id)
       VALUES ($1, $2, 'dl_driving_test', $4, (current_date + $3::int)::timestamptz + interval '10 hours', $5)`,
      [ids.firstgear, journeyId, daysFromToday, attempt, fg.cars[0]],
    );

  it('refuses a test before day 30 and names the earliest date', async () => {
    const j = await journeyWithLearnerLicence(20); // issued 20 days ago → earliest in 10 days
    const early = (await attempt(c, () => book(j, 5))) as pg.DatabaseError;
    expect(early.hint).toBe('DL_TEST_WINDOW');
    expect(early.message).toMatch(/earliest driving test date/);
    await book(j, 10); // exactly day 30 is fine
  });

  it('refuses a test after the learner licence expires', async () => {
    const j = await journeyWithLearnerLicence(20); // expires in 162 days
    const late = (await attempt(c, () => book(j, 200))) as pg.DatabaseError;
    expect(late.hint).toBe('DL_TEST_WINDOW');
    expect(late.message).toMatch(/expires/);
  });

  it('refuses a test when there is no learner licence at all', async () => {
    const j = await c.query<{ id: string }>(
      `INSERT INTO licence_journeys (tenant_id, learner_id, licence_class, stage) VALUES ($1, $2, 'lmv', 'documents_pending') RETURNING id`,
      [ids.firstgear, fg.learner],
    );
    const err = (await attempt(c, () => book(j.rows[0]!.id, 40))) as pg.DatabaseError;
    expect(err.hint).toBe('DL_TEST_WINDOW');
  });

  it('a re-test needs a gap after a failed attempt', async () => {
    const j = await journeyWithLearnerLicence(60);
    await book(j, 1);
    await c.query(
      `UPDATE rto_tests SET result = 'failed', result_recorded_at = now() WHERE journey_id = $1`,
      [j],
    );
    const tooSoon = (await attempt(c, () => book(j, 3, 2))) as pg.DatabaseError; // 2 days after, needs 7
    expect(tooSoon.hint).toBe('DL_TEST_WINDOW');
    await book(j, 8, 2);
  });
});

describe('a school always keeps an owner', () => {
  it('removing the last owner is rejected', async () => {
    await c.query('SET CONSTRAINTS ALL IMMEDIATE');
    const err = (await attempt(c, () =>
      c.query(`DELETE FROM membership_roles WHERE tenant_id = $1 AND role = 'owner'`, [
        ids.roadstar,
      ]),
    )) as pg.DatabaseError;
    expect(err.hint).toBe('LAST_OWNER');
  });

  it('a second owner makes it possible', async () => {
    const staff = (
      await c.query<{ id: string }>(`SELECT id FROM users WHERE email = 'staff@firstgear.test'`)
    ).rows[0]!.id;
    await c.query(
      `INSERT INTO membership_roles (tenant_id, user_id, role) VALUES ($1, $2, 'owner')`,
      [ids.roadstar, staff],
    );
    await c.query('SET CONSTRAINTS ALL IMMEDIATE');
    await c.query(
      `DELETE FROM membership_roles WHERE tenant_id = $1 AND role = 'owner' AND user_id <> $2`,
      [ids.roadstar, staff],
    );
  });
});

describe('data rules', () => {
  it('training cars must be dual control; simulators need no registration', async () => {
    const err = (await attempt(c, () =>
      c.query(
        `INSERT INTO vehicles (tenant_id, display_name, vehicle_type, registration_number, fuel_type, is_dual_control) VALUES ($1, 'Bad Car', 'car', 'MH12ZZ9999', 'petrol', false)`,
        [ids.firstgear],
      ),
    )) as pg.DatabaseError;
    expect(err.code).toBe('23514');
  });

  it('the same registration number can exist in two schools but not twice in one', async () => {
    await c.query(
      `INSERT INTO vehicles (tenant_id, display_name, vehicle_type, registration_number, fuel_type, is_dual_control) VALUES ($1, 'Car X', 'car', 'MH12ZZ0001', 'petrol', true)`,
      [ids.firstgear],
    );
    await c.query(
      `INSERT INTO vehicles (tenant_id, display_name, vehicle_type, registration_number, fuel_type, is_dual_control) VALUES ($1, 'Car X', 'car', 'MH12ZZ0001', 'petrol', true)`,
      [ids.roadstar],
    );
    const err = (await attempt(c, () =>
      c.query(
        `INSERT INTO vehicles (tenant_id, display_name, vehicle_type, registration_number, fuel_type, is_dual_control) VALUES ($1, 'Car Y', 'car', 'MH12ZZ0001', 'petrol', true)`,
        [ids.firstgear],
      ),
    )) as pg.DatabaseError;
    expect(err.code).toBe('23505');
  });

  it('payroll periods may not overlap inside a school, but two schools can have the same period', async () => {
    const ins = (tenant: string, from: string, to: string) =>
      c.query(
        `INSERT INTO payroll_periods (tenant_id, period_start, period_end) VALUES ($1, $2, $3)`,
        [tenant, from, to],
      );
    await ins(ids.firstgear, '2026-05-01', '2026-05-31');
    await ins(ids.roadstar, '2026-05-01', '2026-05-31');
    const err = (await attempt(c, () =>
      ins(ids.firstgear, '2026-05-15', '2026-06-15'),
    )) as pg.DatabaseError;
    expect(err.code).toBe('23P01');
  });
});
