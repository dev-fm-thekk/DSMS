import type { EnumValue, VehicleType } from '@dsms/shared';
import type { Tx } from '@/db/client';
import { one, rows, sql } from '@/db/sql';

export const listSkills = (
  tx: Tx,
  args: { vehicleType?: VehicleType; category?: string; includeInactive?: boolean },
) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT id, tenant_id, code, name, category, vehicle_type, is_core_for_test, sort_order, description, is_active
        FROM skills
        WHERE 1=1
          ${args.includeInactive ? sql`` : sql`AND is_active`}
          ${args.vehicleType ? sql`AND vehicle_type = ${args.vehicleType}::vehicle_type` : sql``}
          ${args.category ? sql`AND category = ${args.category}::skill_category` : sql``}
        ORDER BY vehicle_type ASC, sort_order ASC, code ASC`,
  );

export const insertSkill = (
  tx: Tx,
  v: {
    tenantId: string;
    code: string;
    name: string;
    category: string;
    vehicleType: string;
    isCoreForTest: boolean;
    sortOrder: number;
    description?: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`INSERT INTO skills (tenant_id, code, name, category, vehicle_type, is_core_for_test, sort_order, description)
        VALUES (${v.tenantId}, ${v.code}, ${v.name}, ${v.category}::skill_category, ${v.vehicleType}::vehicle_type,
                ${v.isCoreForTest}, ${v.sortOrder}, ${v.description ?? null})
        RETURNING id, tenant_id, code, name, category, vehicle_type, is_core_for_test, sort_order, description, is_active`,
  );

export const findLessonForReport = (tx: Tx, lessonId: string) =>
  one<{
    id: string;
    learner_id: string;
    learner_user_id: string | null;
    instructor_id: string;
    instructor_user_id: string;
    status: string;
  }>(
    tx,
    sql`SELECT l.id, l.learner_id, le.user_id AS learner_user_id,
               l.instructor_id, i.user_id AS instructor_user_id, l.status
        FROM lessons l
        JOIN learners le ON le.id = l.learner_id AND le.tenant_id = l.tenant_id
        JOIN instructors i ON i.id = l.instructor_id AND i.tenant_id = l.tenant_id
        WHERE l.id = ${lessonId}`,
  );

export const findReportByClientId = (tx: Tx, clientGeneratedId: string) =>
  one<Record<string, unknown>>(
    tx,
    sql`SELECT id, lesson_id, instructor_id, client_generated_id, summary, overall_rating,
               learner_confidence, focus_next_lesson, recommends_test_readiness, visible_to_learner, submitted_at
        FROM lesson_reports WHERE client_generated_id = ${clientGeneratedId}`,
  );

export const findReportByLessonId = (tx: Tx, lessonId: string) =>
  one<Record<string, unknown>>(
    tx,
    sql`SELECT id, lesson_id, instructor_id, client_generated_id, summary, overall_rating,
               learner_confidence, focus_next_lesson, recommends_test_readiness, visible_to_learner, submitted_at
        FROM lesson_reports WHERE lesson_id = ${lessonId}`,
  );

export const insertLessonReport = (
  tx: Tx,
  v: {
    tenantId: string;
    lessonId: string;
    instructorId: string;
    clientGeneratedId: string;
    summary?: string;
    overallRating: number;
    learnerConfidence?: number;
    focusNextLesson?: string;
    recommendsTestReadiness: boolean;
    visibleToLearner: boolean;
    actorId: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`INSERT INTO lesson_reports (
          tenant_id, lesson_id, instructor_id, client_generated_id, summary, overall_rating,
          learner_confidence, focus_next_lesson, recommends_test_readiness, visible_to_learner,
          created_by, updated_by
        )
        VALUES (
          ${v.tenantId}, ${v.lessonId}, ${v.instructorId}, ${v.clientGeneratedId},
          ${v.summary ?? null}, ${v.overallRating}, ${v.learnerConfidence ?? null},
          ${v.focusNextLesson ?? null}, ${v.recommendsTestReadiness}, ${v.visibleToLearner},
          ${v.actorId}, ${v.actorId}
        )
        RETURNING id, lesson_id, instructor_id, client_generated_id, summary, overall_rating,
                  learner_confidence, focus_next_lesson, recommends_test_readiness, visible_to_learner, submitted_at`,
  );

export const upsertSkillAssessment = (
  tx: Tx,
  v: {
    tenantId: string;
    reportId: string;
    skillId: string;
    level: EnumValue<'skill_level'>;
    notes?: string;
  },
) =>
  tx.execute(
    sql`INSERT INTO lesson_skill_assessments (tenant_id, lesson_report_id, skill_id, level, notes)
        VALUES (${v.tenantId}, ${v.reportId}, ${v.skillId}, ${v.level}::skill_level, ${v.notes ?? null})
        ON CONFLICT (lesson_report_id, skill_id) DO UPDATE
          SET level = EXCLUDED.level, notes = EXCLUDED.notes`,
  );

export const listReportAssessments = (tx: Tx, reportId: string) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT a.skill_id, s.code AS skill_code, s.name AS skill_name, s.category, a.level, a.notes
        FROM lesson_skill_assessments a
        JOIN skills s ON s.id = a.skill_id
        WHERE a.lesson_report_id = ${reportId}
        ORDER BY s.sort_order ASC, s.code ASC`,
  );

export const getLearnerSkillMatrix = (tx: Tx, learnerId: string) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT s.id AS skill_id, s.code, s.name, s.category, s.vehicle_type, s.is_core_for_test,
               COALESCE(p.level, 'not_started'::skill_level) AS level,
               p.assessed_at,
               u.full_name AS assessed_by_name
        FROM skills s
        LEFT JOIN v_learner_skill_progress p ON p.skill_id = s.id AND p.learner_id = ${learnerId}
        LEFT JOIN instructors i ON i.id = p.instructor_id AND i.tenant_id = p.tenant_id
        LEFT JOIN users u ON u.id = i.user_id
        WHERE s.is_active
        ORDER BY s.vehicle_type ASC, s.sort_order ASC, s.code ASC`,
  );

export const getLearnerReadiness = (tx: Tx, learnerId: string) =>
  one<Record<string, unknown>>(
    tx,
    sql`SELECT learner_id, attempts_considered, avg_pct::float8 AS avg_pct, ll_ready,
               core_total, core_competent, core_skills_ready, instructor_recommends, dl_ready
        FROM v_readiness WHERE learner_id = ${learnerId}`,
  );

export const listLearnerReports = (
  tx: Tx,
  args: { learnerId: string; onlyVisible: boolean; limit: number; offset: number },
) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT r.id, r.lesson_id, r.instructor_id, u.full_name AS instructor_name,
               l.starts_at AS lesson_starts_at, r.summary, r.overall_rating, r.learner_confidence,
               r.focus_next_lesson, r.recommends_test_readiness, r.visible_to_learner, r.submitted_at
        FROM lesson_reports r
        JOIN lessons l ON l.id = r.lesson_id AND l.tenant_id = r.tenant_id
        JOIN instructors i ON i.id = r.instructor_id AND i.tenant_id = r.tenant_id
        JOIN users u ON u.id = i.user_id
        WHERE l.learner_id = ${args.learnerId}
          ${args.onlyVisible ? sql`AND r.visible_to_learner` : sql``}
        ORDER BY r.submitted_at DESC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const learnerExists = async (tx: Tx, learnerId: string): Promise<boolean> => {
  const row = await one(
    tx,
    sql`SELECT 1 AS ok FROM learners WHERE id = ${learnerId} AND deleted_at IS NULL`,
  );
  return Boolean(row);
};
