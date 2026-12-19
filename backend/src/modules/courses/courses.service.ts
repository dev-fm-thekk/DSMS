import {
  ENUMS,
  addExclusive,
  can,
  splitInclusive,
  type Course,
  type CoursePriceHistoryEntry,
  type CreateCourseInput,
  type UpdateCourseInput,
} from '@dsms/shared';
import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import { audit, diff } from '@/core/audit/audit';
import { AppError, notFound } from '@/core/errors/app-error';
import { getSetting } from '@/modules/settings';
import * as repo from './courses.repository';

interface PricingSettings {
  gstRateBps: number;
  pricesIncludeGst: boolean;
}

async function pricingSettings(tx: Tx, tenantId: string): Promise<PricingSettings> {
  const gstRateBps = await getSetting(tx, tenantId, 'billing.gst_rate_bps');
  const pricesIncludeGst = await getSetting(tx, tenantId, 'billing.prices_include_gst');
  return { gstRateBps, pricesIncludeGst };
}

const COMPONENT_ORDER = ENUMS.course_component_type as readonly string[];

function toCourse(
  row: repo.CourseRow,
  components: repo.ComponentRow[],
  s: PricingSettings,
): Course {
  // What the learner pays and how it splits into taxable value + CGST/SGST (display only; invoices recompute).
  const g = s.pricesIncludeGst
    ? splitInclusive(row.pricePaise, s.gstRateBps, true)
    : addExclusive(row.pricePaise, s.gstRateBps, true);
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    vehicleType: row.vehicleType as Course['vehicleType'],
    licenceClass: row.licenceClass,
    pricingModel: row.pricingModel,
    pricePaise: row.pricePaise,
    extraLessonPricePaise: row.extraLessonPricePaise,
    lessonDurationMinutes: row.lessonDurationMinutes,
    validityDays: row.validityDays,
    minAgeYears: row.minAgeYears,
    requiresDrivingLicence: row.requiresDrivingLicence,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
    components: components
      .filter((c) => c.courseId === row.id)
      .sort(
        (a, b) =>
          COMPONENT_ORDER.indexOf(a.componentType) - COMPONENT_ORDER.indexOf(b.componentType),
      )
      .map((c) => ({
        type: c.componentType,
        quantity: c.quantity,
        durationMinutes: c.durationMinutes,
      })),
    priceBreakdown: {
      gstRateBps: s.gstRateBps,
      pricesIncludeGst: s.pricesIncludeGst,
      totalPaise: g.total,
      taxableValuePaise: g.taxableValue,
      cgstPaise: g.cgst,
      sgstPaise: g.sgst,
    },
    archivedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const canManage = (actor: Actor) => can(actor.roles, 'course:manage');

async function load(tx: Tx, actor: Actor, id: string): Promise<repo.CourseRow> {
  const row = await repo.findById(tx, actor.tenantId, id);
  // learners, guardians and instructors only ever see live, active courses
  if (!row || (!canManage(actor) && (!row.isActive || row.deletedAt)))
    throw notFound('Course not found.');
  return row;
}

export async function list(
  tx: Tx,
  actor: Actor,
  opts: { includeInactive: boolean },
): Promise<Course[]> {
  if (opts.includeInactive && !canManage(actor)) throw new AppError('FORBIDDEN');
  const rows = await repo.list(tx, actor.tenantId, opts);
  const components = await repo.componentsFor(
    tx,
    actor.tenantId,
    rows.map((r) => r.id),
  );
  const settings = await pricingSettings(tx, actor.tenantId);
  return rows.map((r) => toCourse(r, components, settings));
}

/** Active courses for the school's public page (no sign-in). Same shape as the signed-in list. */
export async function listPublic(tx: Tx, tenantId: string): Promise<Course[]> {
  const rows = await repo.list(tx, tenantId, { includeInactive: false });
  const components = await repo.componentsFor(
    tx,
    tenantId,
    rows.map((r) => r.id),
  );
  const settings = await pricingSettings(tx, tenantId);
  return rows.map((r) => toCourse(r, components, settings));
}

export async function get(tx: Tx, actor: Actor, id: string): Promise<Course> {
  const row = await load(tx, actor, id);
  const components = await repo.componentsFor(tx, actor.tenantId, [row.id]);
  const settings = await pricingSettings(tx, actor.tenantId);
  return toCourse(row, components, settings);
}

export async function create(tx: Tx, actor: Actor, input: CreateCourseInput): Promise<Course> {
  const clash = await repo.findByCode(tx, actor.tenantId, input.code);
  if (clash) {
    throw new AppError('CONFLICT', {
      message: clash.deletedAt
        ? `The code ${input.code} belongs to an archived course. Restore it or pick another code.`
        : `A course with the code ${input.code} already exists.`,
    });
  }
  const settings = await pricingSettings(tx, actor.tenantId);
  const row = await repo.insert(tx, {
    tenantId: actor.tenantId,
    code: input.code,
    name: input.name,
    description: input.description,
    vehicleType: input.vehicleType,
    licenceClass: input.licenceClass,
    pricingModel: input.pricingModel,
    pricePaise: input.pricePaise,
    extraLessonPricePaise: input.extraLessonPricePaise,
    lessonDurationMinutes: input.lessonDurationMinutes,
    validityDays: input.validityDays,
    minAgeYears: input.minAgeYears,
    requiresDrivingLicence: input.requiresDrivingLicence,
    isActive: input.isActive,
    sortOrder: input.sortOrder,
    createdBy: actor.userId,
    updatedBy: actor.userId,
  });
  await repo.replaceComponents(tx, actor.tenantId, row.id, input.components);
  await repo.insertPriceHistory(tx, {
    tenantId: actor.tenantId,
    courseId: row.id,
    pricePaise: row.pricePaise,
    extraLessonPricePaise: row.extraLessonPricePaise,
    pricesIncludeGst: settings.pricesIncludeGst,
    changeReason: 'Course created',
    changedBy: actor.userId,
  });
  await audit(tx, {
    action: 'create',
    entityType: 'course',
    entityId: row.id,
    changes: { code: row.code, name: row.name, pricePaise: row.pricePaise },
  });
  return get(tx, actor, row.id);
}

export async function update(
  tx: Tx,
  actor: Actor,
  id: string,
  input: UpdateCourseInput,
): Promise<Course> {
  const current = await load(tx, actor, id);
  if (current.deletedAt)
    throw new AppError('CONFLICT', { message: 'This course is archived. Restore it first.' });

  const { components, priceChangeReason, ...fields } = input;
  const patch: Partial<repo.CourseInsert> = {
    ...fields,
    updatedAt: new Date(),
    updatedBy: actor.userId,
  };

  // the combined result must still make sense (e.g. a package keeps an extra-lesson price)
  const finalModel = fields.pricingModel ?? current.pricingModel;
  const finalExtra =
    fields.extraLessonPricePaise !== undefined
      ? fields.extraLessonPricePaise
      : current.extraLessonPricePaise;
  if (finalModel === 'package' && finalExtra == null) {
    throw new AppError('VALIDATION_ERROR', {
      details: {
        in: 'body',
        issues: [
          {
            path: 'extraLessonPricePaise',
            message: 'A package needs the price of an extra lesson.',
          },
        ],
      },
    });
  }

  const changes = diff(
    current as unknown as Record<string, unknown>,
    fields as Record<string, unknown>,
  );
  const priceChanged = 'pricePaise' in changes || 'extraLessonPricePaise' in changes;

  const updated = await repo.update(tx, actor.tenantId, id, patch);
  if (components) {
    await repo.replaceComponents(tx, actor.tenantId, id, components);
    changes.components = ['(replaced)', components];
  }
  if (priceChanged) {
    // History for audits and disputes. Enrollments keep the price they were signed at: a change only affects new ones.
    const settings = await pricingSettings(tx, actor.tenantId);
    await repo.insertPriceHistory(tx, {
      tenantId: actor.tenantId,
      courseId: id,
      pricePaise: updated!.pricePaise,
      extraLessonPricePaise: updated!.extraLessonPricePaise,
      pricesIncludeGst: settings.pricesIncludeGst,
      changeReason: priceChangeReason ?? null,
      changedBy: actor.userId,
    });
  }
  if (Object.keys(changes).length) {
    await audit(tx, { action: 'update', entityType: 'course', entityId: id, changes });
  }
  return get(tx, actor, id);
}

/** Courses are never hard-deleted (enrollments refer to them): archiving hides them from learners and booking. */
export async function archive(tx: Tx, actor: Actor, id: string): Promise<void> {
  const row = await load(tx, actor, id);
  if (row.deletedAt) return;
  await repo.update(tx, actor.tenantId, id, {
    isActive: false,
    deletedAt: new Date(),
    updatedAt: new Date(),
    updatedBy: actor.userId,
  });
  await audit(tx, {
    action: 'delete',
    entityType: 'course',
    entityId: id,
    changes: { code: row.code },
  });
}

export async function restore(tx: Tx, actor: Actor, id: string): Promise<Course> {
  const row = await load(tx, actor, id);
  if (row.deletedAt) {
    await repo.update(tx, actor.tenantId, id, {
      deletedAt: null,
      updatedAt: new Date(),
      updatedBy: actor.userId,
    });
    await audit(tx, {
      action: 'update',
      entityType: 'course',
      entityId: id,
      changes: { archived: [true, false] },
    });
  }
  return get(tx, actor, id);
}

export async function priceHistory(
  tx: Tx,
  actor: Actor,
  id: string,
): Promise<CoursePriceHistoryEntry[]> {
  await load(tx, actor, id);
  return (await repo.priceHistory(tx, actor.tenantId, id)).map((h) => ({
    pricePaise: h.pricePaise,
    extraLessonPricePaise: h.extraLessonPricePaise,
    pricesIncludeGst: h.pricesIncludeGst,
    effectiveFrom: h.effectiveFrom.toISOString(),
    changeReason: h.changeReason,
    changedBy: h.changedBy,
  }));
}

export interface CourseSnapshot {
  id: string;
  code: string;
  name: string;
  description: string | null;
  vehicleType: 'car' | 'scooter';
  licenceClass: repo.CourseRow['licenceClass'];
  pricingModel: repo.CourseRow['pricingModel'];
  pricePaise: number;
  extraLessonPricePaise: number | null;
  lessonDurationMinutes: number;
  validityDays: number | null;
  minAgeYears: number;
  requiresDrivingLicence: boolean;
  isActive: boolean;
  components: {
    type: repo.ComponentRow['componentType'];
    quantity: number | null;
    durationMinutes: number | null;
  }[];
}

/**
 * For enrollments: the course exactly as it is now (price, extra-lesson price, what it includes). Enrollment copies these
 * values, so later edits to the course never change an existing enrollment. Archived courses are not found.
 */
export async function getCourseSnapshot(
  tx: Tx,
  tenantId: string,
  id: string,
): Promise<CourseSnapshot | null> {
  const row = await repo.findById(tx, tenantId, id);
  if (!row || row.deletedAt) return null;
  const components = await repo.componentsFor(tx, tenantId, [id]);
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    vehicleType: row.vehicleType as 'car' | 'scooter',
    licenceClass: row.licenceClass,
    pricingModel: row.pricingModel,
    pricePaise: row.pricePaise,
    extraLessonPricePaise: row.extraLessonPricePaise,
    lessonDurationMinutes: row.lessonDurationMinutes,
    validityDays: row.validityDays,
    minAgeYears: row.minAgeYears,
    requiresDrivingLicence: row.requiresDrivingLicence,
    isActive: row.isActive,
    components: components.map((c) => ({
      type: c.componentType,
      quantity: c.quantity,
      durationMinutes: c.durationMinutes,
    })),
  };
}
