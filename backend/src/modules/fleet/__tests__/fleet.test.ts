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
let ownerUserId: string;
let roadstarAuth: { Authorization: string };
let instructorAuth: { Authorization: string };

beforeAll(async () => {
  app = createApp();
  ids = await tenantIds();
  const owner = await staffBearer(app, DEV_USERS.owner.email, 'firstgear');
  ownerAuth = owner.auth;
  ownerUserId = owner.userId;
  roadstarAuth = (await staffBearer(app, DEV_USERS.roadstarOwner.email, 'roadstar')).auth;
  instructorAuth = (await otpBearer(app, FIRSTGEAR_INSTRUCTORS[0].phone, 'firstgear')).auth;
});

afterAll(async () => {
  await closeAll();
  await closeDb();
});

describe('fleet module', () => {
  it('enforces vehicle plan limit on starter plan (Roadstar already has 5 cars)', async () => {
    const res = await request(app).post(`${API}/t/roadstar/vehicles`).set(roadstarAuth).send({
      displayName: 'Car 6 Over Limit',
      vehicleType: 'car',
      registrationNumber: 'MH12ZZ9999',
      fuelType: 'petrol',
      transmission: 'manual',
      isDualControl: true,
    });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PLAN_LIMIT_REACHED');
  });

  it('supports vehicle CRUD, documents, services, fuel logs and tenant isolation', async () => {
    const reg = `MH12${Math.floor(100000 + Math.random() * 899999)}`.slice(0, 10);
    const created = await request(app)
      .post(`${API}/t/firstgear/vehicles`)
      .set(ownerAuth)
      .send({
        displayName: `Test Car ${Date.now()}`.slice(0, 28),
        vehicleType: 'car',
        registrationNumber: reg,
        make: 'Maruti',
        model: 'Swift',
        fuelType: 'petrol',
        transmission: 'manual',
        isDualControl: true,
        odometerKm: 12000,
      })
      .expect(201);
    const vehicleId = created.body.id as string;
    try {
      // Cross-tenant cannot read it
      await request(app)
        .get(`${API}/t/roadstar/vehicles/${vehicleId}`)
        .set(roadstarAuth)
        .expect(404);

      // Document
      await request(app)
        .post(`${API}/t/firstgear/vehicles/${vehicleId}/documents`)
        .set(ownerAuth)
        .send({
          documentType: 'insurance',
          documentNumber: 'INS-1234',
          issuedOn: '2026-01-01',
          expiresOn: '2027-01-01',
          costPaise: 1200000,
        })
        .expect(201);

      // Service
      const svc = await request(app)
        .post(`${API}/t/firstgear/vehicles/${vehicleId}/services`)
        .set(ownerAuth)
        .send({
          serviceType: 'periodic_service',
          status: 'scheduled',
          odometerKm: 12500,
          costPaise: 350000,
        })
        .expect(201);
      await request(app)
        .patch(`${API}/t/firstgear/vehicles/${vehicleId}/services/${svc.body.id}`)
        .set(ownerAuth)
        .send({ status: 'completed', nextDueOn: '2027-06-01', nextDueOdometerKm: 22500 })
        .expect(200);

      // Fuel log by instructor bumps odometer
      await request(app)
        .post(`${API}/t/firstgear/vehicles/${vehicleId}/fuel-logs`)
        .set(instructorAuth)
        .send({
          quantity: 20,
          unit: 'litre',
          costPaise: 210000,
          odometerKm: 12650,
          paymentMethod: 'cash',
        })
        .expect(201);

      const refreshed = await request(app)
        .get(`${API}/t/firstgear/vehicles/${vehicleId}`)
        .set(ownerAuth)
        .expect(200);
      expect(refreshed.body.odometerKm).toBe(12650);

      // Delete (soft retire)
      await request(app)
        .delete(`${API}/t/firstgear/vehicles/${vehicleId}`)
        .set(ownerAuth)
        .expect(204);
    } finally {
      // Remove the test vehicle so DB-level tests (e.g. isolation.test.ts) still see the seeded 20 vehicles
      const p = await connectAs('platform');
      await p.query(`DELETE FROM fuel_logs WHERE vehicle_id = $1`, [vehicleId]);
      await p.query(`DELETE FROM vehicle_service_records WHERE vehicle_id = $1`, [vehicleId]);
      await p.query(`DELETE FROM vehicle_documents WHERE vehicle_id = $1`, [vehicleId]);
      await p.query(`DELETE FROM vehicles WHERE id = $1`, [vehicleId]);
    }
  });

  it('one-tap breakdown marks vehicle out_of_service, opens disruption, notifies contacts and resolves', async () => {
    const p = await connectAs('platform');
    const fg = await pick(p, ids.firstgear);
    const vehicleId = fg.cars[1]!;
    const learnerId = await newLearner(p, ids.firstgear, 'Breakdown Learner');

    const start = new Date(Date.now() + 2 * 3600_000).toISOString();
    const end = new Date(Date.now() + 2.75 * 3600_000).toISOString();
    const lessonId = await bookTrial(p, {
      tenantId: ids.firstgear,
      learnerId,
      instructorId: fg.instructors[1]!,
      vehicleId,
      start,
      end,
    });

    const br = await request(app)
      .post(`${API}/t/firstgear/vehicles/${vehicleId}/breakdown`)
      .set(instructorAuth)
      .send({ severity: 'critical', description: 'Clutch cable snapped', locationText: 'FC Road' })
      .expect(201);

    expect(br.body.disruptionId).toBeTruthy();
    expect(br.body.affectedLessonCount).toBeGreaterThanOrEqual(1);

    // Vehicle is out_of_service
    const veh = await request(app)
      .get(`${API}/t/firstgear/vehicles/${vehicleId}`)
      .set(ownerAuth)
      .expect(200);
    expect(veh.body.status).toBe('out_of_service');

    // Apply disruption suggestions
    await request(app)
      .post(`${API}/t/firstgear/disruptions/${br.body.disruptionId}/apply`)
      .set(ownerAuth)
      .send({ applySuggestions: true })
      .expect(200);

    // Resolve incident -> vehicle restored to active
    await request(app)
      .patch(`${API}/t/firstgear/incidents/${br.body.incident.id}`)
      .set(ownerAuth)
      .send({ status: 'resolved', resolutionNotes: 'Clutch cable replaced' })
      .expect(200);

    const vehBack = await request(app)
      .get(`${API}/t/firstgear/vehicles/${vehicleId}`)
      .set(ownerAuth)
      .expect(200);
    expect(vehBack.body.status).toBe('active');

    await request(app)
      .post(`${API}/t/firstgear/lessons/${lessonId}/cancel`)
      .set(ownerAuth)
      .send({ reason: 'vehicle_unavailable' });
  });

  it('an affected lesson can be cancelled with a typed reason: the reason is kept as a note', async () => {
    const p = await connectAs('platform');
    const fg = await pick(p, ids.firstgear);
    const vehicleId = fg.cars[0]!;
    const learnerId = await newLearner(p, ids.firstgear, 'Cancel Reason Learner');
    const lessonId = await bookTrial(p, {
      tenantId: ids.firstgear,
      learnerId,
      instructorId: fg.instructors[0]!,
      vehicleId,
      start: new Date(Date.now() + 5 * 3600_000).toISOString(),
      end: new Date(Date.now() + 5.75 * 3600_000).toISOString(),
    });
    const br = await request(app)
      .post(`${API}/t/firstgear/vehicles/${vehicleId}/breakdown`)
      .set(instructorAuth)
      .send({ severity: 'critical', description: 'Gearbox failure' })
      .expect(201);

    await request(app)
      .post(`${API}/t/firstgear/disruptions/${br.body.disruptionId}/apply`)
      .set(ownerAuth)
      .send({ actions: [{ lessonId, resolution: 'cancelled', reason: 'Car is being repaired' }] })
      .expect(200);

    const lesson = await request(app)
      .get(`${API}/t/firstgear/lessons/${lessonId}`)
      .set(ownerAuth)
      .expect(200);
    expect(lesson.body.status).toBe('cancelled');
    expect(lesson.body.cancellationReason).toBe('vehicle_unavailable');
    expect(lesson.body.cancellationNote).toContain('Car is being repaired');

    await request(app)
      .patch(`${API}/t/firstgear/incidents/${br.body.incident.id}`)
      .set(ownerAuth)
      .send({ status: 'resolved', resolutionNotes: 'Gearbox replaced' })
      .expect(200);
  });

  it('traces traffic fines to active lessons, usage logs, or returns undetermined with nearest lessons', async () => {
    const p = await connectAs('platform');
    const fg = await pick(p, ids.firstgear);
    const vehicleId = fg.cars[2]!;
    const learnerId = await newLearner(p, ids.firstgear, 'Fine Trace Learner');

    // 1. Lesson match
    const lessonStart = '2026-10-05T03:00:00.000Z';
    const lessonEnd = '2026-10-05T03:45:00.000Z';
    const lessonId = await bookTrial(p, {
      tenantId: ids.firstgear,
      learnerId,
      instructorId: fg.instructors[2]!,
      vehicleId,
      start: lessonStart,
      end: lessonEnd,
    });

    const fine1 = await request(app)
      .post(`${API}/t/firstgear/fines`)
      .set(ownerAuth)
      .send({
        vehicleId,
        challanNumber: `CHL-L-${Date.now()}`,
        offenceType: 'over_speeding',
        offenceAt: '2026-10-05T03:20:00.000Z',
        amountPaise: 100000,
      })
      .expect(201);

    const trace1 = await request(app)
      .post(`${API}/t/firstgear/fines/${fine1.body.id}/trace`)
      .set(ownerAuth)
      .expect(200);
    expect(trace1.body.matchType).toBe('lesson');
    expect(trace1.body.matched.lessonId).toBe(lessonId);
    expect(trace1.body.matched.instructorId).toBe(fg.instructors[2]);

    // 2. Usage log match
    await request(app)
      .post(`${API}/t/firstgear/vehicles/${vehicleId}/usage-logs`)
      .set(ownerAuth)
      .send({
        driverUserId: ownerUserId,
        purpose: 'service_trip',
        startedAt: '2026-10-06T05:00:00.000Z',
        endedAt: '2026-10-06T06:00:00.000Z',
      })
      .expect(201);

    const fine2 = await request(app)
      .post(`${API}/t/firstgear/fines`)
      .set(ownerAuth)
      .send({
        vehicleId,
        challanNumber: `CHL-U-${Date.now()}`,
        offenceType: 'no_parking',
        offenceAt: '2026-10-06T05:30:00.000Z',
        amountPaise: 50000,
      })
      .expect(201);

    const trace2 = await request(app)
      .post(`${API}/t/firstgear/fines/${fine2.body.id}/trace`)
      .set(ownerAuth)
      .expect(200);
    expect(trace2.body.matchType).toBe('usage_log');
    expect(trace2.body.matched.driverUserId).toBe(ownerUserId);

    // 3. Undetermined
    const fine3 = await request(app)
      .post(`${API}/t/firstgear/fines`)
      .set(ownerAuth)
      .send({
        vehicleId,
        challanNumber: `CHL-X-${Date.now()}`,
        offenceType: 'lane_violation',
        offenceAt: '2026-10-05T12:00:00.000Z',
        amountPaise: 50000,
      })
      .expect(201);

    const trace3 = await request(app)
      .post(`${API}/t/firstgear/fines/${fine3.body.id}/trace`)
      .set(ownerAuth)
      .expect(200);
    expect(trace3.body.matchType).toBe('undetermined');
    expect(trace3.body.nearestLessons.before).toBeTruthy();
  });
});
