import { DEFAULT_TRIAL_DAYS, defaultSettingRows, slugSchema } from '@dsms/shared';
import { withPlatform, type Tx } from '@/db/client';
import { one, sql } from '@/db/sql';
import { AppError } from '@/core/errors/app-error';
import { findPgError } from '@/core/errors/db-errors';
import { STARTER_COURSES, STARTER_SHIFTS } from './starter-templates';

export interface ProvisionInput {
  slug: string;
  name: string;
  planCode: string;
  /** trialing (default, with trial end) or active (platform-created / seeded schools) */
  status?: 'trialing' | 'active';
  profile: {
    legalName: string;
    displayName?: string;
    gstin?: string;
    stateCode: string; // GST state code, '27' = Maharashtra
    address: string;
    city?: string;
    pincode?: string;
    phone?: string;
    email?: string;
    timezone?: string;
    invoicePrefix: string;
  };
  owner: {
    /** reuse an existing global identity… */
    userId?: string;
    /** …or create one */
    fullName?: string;
    phone?: string;
    email?: string;
    passwordHash?: string;
  };
  createdByUserId?: string;
  /** copy the starter courses and shifts (default true) */
  starterTemplates?: boolean;
}

export interface ProvisionResult {
  tenantId: string;
  ownerUserId: string;
}

/**
 * Create a school, its profile, its owner, default settings and starter templates in ONE transaction.
 * Shared by self-serve signup, the platform admin's "create school" and the seeds (PLAN.md §3A.6).
 * Runs on the platform role (it creates rows before any tenant context exists).
 */
export async function provisionTenant(input: ProvisionInput): Promise<ProvisionResult> {
  const slug = slugSchema.safeParse(input.slug);
  if (!slug.success)
    throw new AppError('VALIDATION_ERROR', {
      message: slug.error.issues[0]?.message,
      details: { field: 'slug' },
    });

  try {
    return await withPlatform((tx) => provisionInTx(tx, { ...input, slug: slug.data }));
  } catch (err) {
    const pg = findPgError(err);
    if (pg?.code === '23505' && pg.constraint === 'tenants_slug_key')
      throw new AppError('SLUG_TAKEN', { cause: err });
    throw err;
  }
}

export async function provisionInTx(tx: Tx, input: ProvisionInput): Promise<ProvisionResult> {
  const plan = await one<{ id: string }>(
    tx,
    sql`SELECT id FROM plans WHERE code = ${input.planCode}`,
  );
  if (!plan)
    throw new AppError('VALIDATION_ERROR', { message: `Unknown plan "${input.planCode}"` });

  // 1. owner identity (global): reuse or create
  let ownerUserId = input.owner.userId;
  if (!ownerUserId) {
    const o = input.owner;
    if (!o.fullName || (!o.phone && !o.email)) {
      throw new AppError('VALIDATION_ERROR', {
        message: 'The owner needs a name and a phone or email.',
      });
    }
    const existing = await one<{ id: string }>(
      tx,
      sql`SELECT id FROM users WHERE deleted_at IS NULL AND (phone = ${o.phone ?? null} OR email = ${o.email ?? null})`,
    );
    if (existing) {
      ownerUserId = existing.id;
    } else {
      const created = await one<{ id: string }>(
        tx,
        sql`INSERT INTO users (full_name, email, phone, password_hash, status, phone_verified_at)
            VALUES (${o.fullName}, ${o.email ?? null}, ${o.phone ?? null}, ${o.passwordHash ?? null}, 'active',
                    ${o.phone ? sql`now()` : null})
            RETURNING id`,
      );
      ownerUserId = created!.id;
    }
  }

  // 2. the school
  const status = input.status ?? 'trialing';
  const tenant = await one<{ id: string }>(
    tx,
    sql`INSERT INTO tenants (slug, name, status, plan_id, trial_ends_at, created_by_user_id)
        VALUES (${input.slug}, ${input.name}, ${status}::tenant_status, ${plan.id},
                ${status === 'trialing' ? sql`now() + make_interval(days => ${DEFAULT_TRIAL_DAYS})` : null},
                ${input.createdByUserId ?? ownerUserId})
        RETURNING id`,
  );
  const tenantId = tenant!.id;
  const p = input.profile;

  await tx.execute(sql`
    INSERT INTO tenant_profile (tenant_id, legal_name, display_name, gstin, state_code, address, city, pincode,
                                phone, email, timezone, invoice_prefix, updated_by)
    VALUES (${tenantId}, ${p.legalName}, ${p.displayName ?? input.name}, ${p.gstin ?? null}, ${p.stateCode}, ${p.address},
            ${p.city ?? null}, ${p.pincode ?? null}, ${p.phone ?? null}, ${p.email ?? null},
            ${p.timezone ?? 'Asia/Kolkata'}, ${p.invoicePrefix.toUpperCase()}, ${ownerUserId})`);

  // 3. owner membership
  await tx.execute(sql`
    INSERT INTO tenant_memberships (tenant_id, user_id, status, joined_at, created_by)
    VALUES (${tenantId}, ${ownerUserId}, 'active', now(), ${ownerUserId})`);
  await tx.execute(sql`
    INSERT INTO membership_roles (tenant_id, user_id, role, granted_by)
    VALUES (${tenantId}, ${ownerUserId}, 'owner', ${ownerUserId})`);

  // 4. default settings (each school can change its own)
  for (const s of defaultSettingRows()) {
    await tx.execute(sql`
      INSERT INTO settings (tenant_id, key, value, description, updated_by)
      VALUES (${tenantId}, ${s.key}, ${JSON.stringify(s.value)}::jsonb, ${s.description}, ${ownerUserId})`);
  }
  // breakdown alerts go to the owner until they configure more people
  await tx.execute(sql`
    UPDATE settings SET value = ${JSON.stringify([ownerUserId])}::jsonb
    WHERE tenant_id = ${tenantId} AND key = 'routing.vehicle_breakdown_user_ids'`);

  // 5. starter templates
  if (input.starterTemplates ?? true) {
    for (const c of STARTER_COURSES) {
      const row = await one<{ id: string }>(
        tx,
        sql`INSERT INTO courses (tenant_id, code, name, description, vehicle_type, licence_class, pricing_model, price_paise,
                                 extra_lesson_price_paise, lesson_duration_minutes, validity_days, requires_driving_licence,
                                 sort_order, created_by, updated_by)
            VALUES (${tenantId}, ${c.code}, ${c.name}, ${c.description}, ${c.vehicleType}::vehicle_type,
                    ${c.licenceClass}::licence_class, ${c.pricingModel}::course_pricing_model, ${c.pricePaise},
                    ${c.extraLessonPricePaise}, ${c.lessonDurationMinutes}, ${c.validityDays}, ${c.requiresDrivingLicence},
                    ${c.sortOrder}, ${ownerUserId}, ${ownerUserId})
            RETURNING id`,
      );
      for (const comp of c.components) {
        await tx.execute(sql`
          INSERT INTO course_components (tenant_id, course_id, component_type, quantity, duration_minutes)
          VALUES (${tenantId}, ${row!.id}, ${comp.type}::course_component_type, ${comp.quantity}, ${comp.durationMinutes})`);
      }
      await tx.execute(sql`
        INSERT INTO course_price_history (tenant_id, course_id, price_paise, extra_lesson_price_paise, prices_include_gst,
                                          change_reason, changed_by)
        VALUES (${tenantId}, ${row!.id}, ${c.pricePaise}, ${c.extraLessonPricePaise}, true, 'Starter template', ${ownerUserId})`);
    }
    for (const s of STARTER_SHIFTS) {
      await tx.execute(sql`
        INSERT INTO shift_templates (tenant_id, code, name, start_time, end_time)
        VALUES (${tenantId}, ${s.code}, ${s.name}, ${s.start}::time, ${s.end}::time)`);
    }
  }

  await tx.execute(sql`
    INSERT INTO audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, changes)
    VALUES (${tenantId}, ${input.createdByUserId ?? ownerUserId}, 'create', 'tenant', ${tenantId},
            ${JSON.stringify({ slug: input.slug, plan: input.planCode })}::jsonb)`);

  return { tenantId, ownerUserId };
}
