import { withPlatform, type Tx } from '@/db/client';
import { one, sql } from '@/db/sql';
import { hashPassword } from '@/modules/auth';
import { provisionTenant } from '@/modules/tenants';
import { DEV_PASSWORD, DEV_USERS, FIRSTGEAR_INSTRUCTORS } from './dev-credentials';

type Person = { fullName: string; email?: string | null; phone?: string | null };

async function upsertUser(tx: Tx, p: Person, passwordHash: string | null): Promise<string> {
  const existing = await one<{ id: string }>(
    tx,
    sql`SELECT id FROM users WHERE deleted_at IS NULL AND (phone = ${p.phone ?? null} OR email = ${p.email ?? null})`,
  );
  if (existing) return existing.id;
  const row = await one<{ id: string }>(
    tx,
    sql`INSERT INTO users (full_name, email, phone, password_hash, status, phone_verified_at)
        VALUES (${p.fullName}, ${p.email ?? null}, ${p.phone ?? null}, ${passwordHash}, 'active', ${p.phone ? sql`now()` : null})
        RETURNING id`,
  );
  return row!.id;
}

async function addMember(tx: Tx, tenantId: string, userId: string, role: string): Promise<void> {
  await tx.execute(sql`
    INSERT INTO tenant_memberships (tenant_id, user_id, status, joined_at)
    VALUES (${tenantId}, ${userId}, 'active', now()) ON CONFLICT DO NOTHING`);
  await tx.execute(sql`
    INSERT INTO membership_roles (tenant_id, user_id, role) VALUES (${tenantId}, ${userId}, ${role}::user_role)
    ON CONFLICT DO NOTHING`);
}

const tenantIdOf = (tx: Tx, slug: string) =>
  one<{ id: string }>(tx, sql`SELECT id FROM tenants WHERE slug = ${slug}`);

async function addVehicles(
  tx: Tx,
  tenantId: string,
  spec: { prefix: string; type: 'car' | 'scooter' | 'simulator'; count: number; regPrefix: string },
): Promise<void> {
  const makes =
    spec.type === 'car'
      ? [
          ['Maruti Suzuki', 'Swift', 'petrol', 'manual'],
          ['Hyundai', 'Grand i10 Nios', 'petrol', 'manual'],
          ['Tata', 'Tiago', 'petrol', 'manual'],
          ['Maruti Suzuki', 'Dzire CNG', 'cng', 'manual'],
        ]
      : spec.type === 'scooter'
        ? [['Honda', 'Activa 6G', 'petrol', 'automatic']]
        : [['Driving', 'Simulator', 'none', null]];
  for (let n = 1; n <= spec.count; n++) {
    const [make, model, fuel, transmission] = makes[(n - 1) % makes.length]!;
    const label = spec.type === 'car' ? 'Car' : spec.type === 'scooter' ? 'Scooter' : 'Simulator';
    await tx.execute(sql`
      INSERT INTO vehicles (tenant_id, display_name, vehicle_type, registration_number, make, model, manufacture_year,
                            fuel_type, transmission, is_dual_control, odometer_km)
      VALUES (${tenantId}, ${`${label} ${n}`}, ${spec.type}::vehicle_type,
              ${spec.type === 'simulator' ? null : `${spec.regPrefix}${String(1000 + n)}`}, ${make}, ${model}, ${2021 + (n % 4)},
              ${fuel}::fuel_type, ${transmission}::transmission_type, ${spec.type === 'car'}, ${12000 + n * 1700})
      ON CONFLICT DO NOTHING`);
  }
}

/** FirstGear Driving School: the reference school from the problem statement (plan: scale). */
async function seedFirstGear(passwordHash: string): Promise<string> {
  const U = DEV_USERS;
  const existing = await withPlatform((tx) => tenantIdOf(tx, 'firstgear'));
  if (existing) return existing.id;

  const { tenantId, ownerUserId } = await provisionTenant({
    slug: 'firstgear',
    name: 'FirstGear Driving School',
    planCode: 'scale',
    status: 'active',
    profile: {
      legalName: 'FirstGear Driving School',
      stateCode: '27',
      address: 'Shivajinagar, Pune',
      city: 'Pune',
      pincode: '411005',
      phone: '+912040000000',
      email: 'hello@firstgear.test',
      invoicePrefix: 'FG',
    },
    owner: { fullName: U.owner.fullName, email: U.owner.email, phone: U.owner.phone, passwordHash },
  });

  await withPlatform(async (tx) => {
    const manager = await upsertUser(tx, U.manager, passwordHash);
    const staff = await upsertUser(tx, U.staff, passwordHash);
    await addMember(tx, tenantId, manager, 'manager');
    await addMember(tx, tenantId, staff, 'office_staff');

    await addVehicles(tx, tenantId, { prefix: 'Car', type: 'car', count: 12, regPrefix: 'MH12AB' });
    await addVehicles(tx, tenantId, {
      prefix: 'Scooter',
      type: 'scooter',
      count: 6,
      regPrefix: 'MH12CD',
    });
    await addVehicles(tx, tenantId, {
      prefix: 'Simulator',
      type: 'simulator',
      count: 2,
      regPrefix: '',
    });

    const shifts = await tx.execute<{ id: string; code: string }>(
      sql`SELECT id, code FROM shift_templates WHERE tenant_id = ${tenantId}`,
    );
    const shiftId = (code: string) => shifts.rows.find((s) => s.code === code)!.id;

    let i = 0;
    for (const ins of FIRSTGEAR_INSTRUCTORS) {
      i++;
      const userId = await upsertUser(tx, { fullName: ins.name, phone: ins.phone }, null);
      await addMember(tx, tenantId, userId, 'instructor');
      const row = await one<{ id: string }>(
        tx,
        sql`INSERT INTO instructors (tenant_id, user_id, employee_code, gender, driving_licence_number,
                                     driving_licence_expires_on, employment_type, joined_on)
            VALUES (${tenantId}, ${userId}, ${`INS-${String(i).padStart(2, '0')}`}, ${ins.gender}::gender,
                    ${`MH1220150${String(10000 + i)}`}, (current_date + interval '2 years')::date, 'full_time', (current_date - interval '1 year')::date)
            RETURNING id`,
      );
      for (const t of ins.types) {
        await tx.execute(sql`INSERT INTO instructor_vehicle_qualifications (tenant_id, instructor_id, vehicle_type)
                             VALUES (${tenantId}, ${row!.id}, ${t}::vehicle_type)`);
      }
      await tx.execute(sql`INSERT INTO instructor_pay_rates (tenant_id, instructor_id, hourly_rate_paise, effective_from)
                           VALUES (${tenantId}, ${row!.id}, ${ins.rate}, (current_date - interval '1 year')::date)`);
      // five instructors on mornings, five on evenings, Monday to Saturday
      const shift = shiftId(i % 2 === 0 ? 'MORNING' : 'EVENING');
      for (let weekday = 1; weekday <= 6; weekday++) {
        await tx.execute(sql`INSERT INTO instructor_shift_assignments (tenant_id, instructor_id, shift_template_id, weekday, effective_from)
                             VALUES (${tenantId}, ${row!.id}, ${shift}, ${weekday}, (current_date - interval '90 days')::date)`);
      }
    }

    // A learner and the parent paying for the course (one login each)
    const learnerUser = await upsertUser(tx, U.learner, null);
    const guardianUser = await upsertUser(tx, U.guardian, null);
    await addMember(tx, tenantId, learnerUser, 'learner');
    await addMember(tx, tenantId, guardianUser, 'guardian');
    const learner = await one<{ id: string }>(
      tx,
      sql`INSERT INTO learners (tenant_id, user_id, full_name, date_of_birth, gender, phone, status, data_consent_at)
          VALUES (${tenantId}, ${learnerUser}, ${U.learner.fullName}, (current_date - interval '18 years 2 months')::date, 'male',
                  ${U.learner.phone}, 'active', now())
          RETURNING id`,
    );
    const guardian = await one<{ id: string }>(
      tx,
      sql`INSERT INTO guardians (tenant_id, user_id, full_name, phone) VALUES (${tenantId}, ${guardianUser}, ${U.guardian.fullName}, ${U.guardian.phone})
          RETURNING id`,
    );
    await tx.execute(sql`
      INSERT INTO learner_guardians (tenant_id, learner_id, guardian_id, relationship, is_primary_contact, is_payer)
      VALUES (${tenantId}, ${learner!.id}, ${guardian!.id}, 'father', true, true)`);
  });
  void ownerUserId;
  return tenantId;
}

/** A second, small school on the starter plan: proves isolation and the plan-limit message. */
async function seedRoadstar(passwordHash: string): Promise<string> {
  const U = DEV_USERS;
  const existing = await withPlatform((tx) => tenantIdOf(tx, 'roadstar'));
  if (existing) return existing.id;

  const { tenantId } = await provisionTenant({
    slug: 'roadstar',
    name: 'Roadstar Motor Training',
    planCode: 'starter',
    status: 'trialing',
    profile: {
      legalName: 'Roadstar Motor Training',
      stateCode: '27',
      address: 'Kothrud, Pune',
      city: 'Pune',
      pincode: '411038',
      invoicePrefix: 'RS',
    },
    owner: {
      fullName: U.roadstarOwner.fullName,
      email: U.roadstarOwner.email,
      phone: U.roadstarOwner.phone,
      passwordHash,
    },
  });

  await withPlatform(async (tx) => {
    // Priya (FirstGear office staff) also manages Roadstar: same login, two schools
    const priya = await upsertUser(tx, U.staff, passwordHash);
    await addMember(tx, tenantId, priya, 'manager');
    // starter plan allows 5 vehicles: seed exactly 5 so adding a 6th shows "plan limit reached"
    await addVehicles(tx, tenantId, { prefix: 'Car', type: 'car', count: 5, regPrefix: 'MH14RS' });
  });
  return tenantId;
}

export async function seedDemoTenants(): Promise<{ firstgear: string; roadstar: string }> {
  const passwordHash = await hashPassword(DEV_PASSWORD);
  const firstgear = await seedFirstGear(passwordHash);
  const roadstar = await seedRoadstar(passwordHash);
  return { firstgear, roadstar };
}
