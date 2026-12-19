import type { EnumValue, PermissionScope, VehicleType } from '@dsms/shared';
import { withTenant } from '@/db/client';
import { AppError } from '@/core/errors/app-error';
import { emitOutboxEvent } from '@/core/events';
import { isGuardianLinkedToLearner, resolveOwnLearnerId } from '@/core/tenancy/settings';
import { buildPage, decodeOffsetCursor } from '@/core/http/pagination';
import { createNotification } from '@/modules/notifications';
import * as repo from './progress.repository';

export async function listSkills(
  tenantId: string,
  userId: string,
  query: { vehicleType?: VehicleType; category?: string; includeInactive?: boolean },
) {
  const rows = await withTenant(tenantId, (tx) => repo.listSkills(tx, query), { userId });
  return { data: rows };
}

export async function createSkill(
  tenantId: string,
  actorId: string,
  input: {
    code: string;
    name: string;
    category: string;
    vehicleType: string;
    isCoreForTest: boolean;
    sortOrder: number;
    description?: string;
  },
) {
  return withTenant(tenantId, (tx) => repo.insertSkill(tx, { tenantId, ...input }), {
    userId: actorId,
  });
}

export async function submitLessonReport(
  tenantId: string,
  actorId: string,
  scope: PermissionScope,
  lessonId: string,
  input: {
    clientGeneratedId: string;
    summary?: string;
    overallRating: number;
    learnerConfidence?: number;
    focusNextLesson?: string;
    recommendsTestReadiness: boolean;
    visibleToLearner: boolean;
    skills: { skillId: string; level: EnumValue<'skill_level'>; notes?: string }[];
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const lesson = await repo.findLessonForReport(tx, lessonId);
      if (!lesson) throw new AppError('NOT_FOUND', { message: 'Lesson not found.' });
      if (scope === 'own' && lesson.instructor_user_id !== actorId) {
        throw new AppError('FORBIDDEN', {
          message: 'You can only write reports for your own lessons.',
        });
      }

      // Offline idempotency: same clientGeneratedId returns the existing report
      const existingByClient = await repo.findReportByClientId(tx, input.clientGeneratedId);
      if (existingByClient) {
        const skills = await repo.listReportAssessments(tx, String(existingByClient.id));
        return { status: 200, body: { ...existingByClient, skills, replayed: true } };
      }
      const existingByLesson = await repo.findReportByLessonId(tx, lessonId);
      if (existingByLesson) {
        throw new AppError('CONFLICT', { message: 'A report already exists for this lesson.' });
      }

      const report = await repo.insertLessonReport(tx, {
        tenantId,
        lessonId,
        instructorId: lesson.instructor_id,
        clientGeneratedId: input.clientGeneratedId,
        summary: input.summary,
        overallRating: input.overallRating,
        learnerConfidence: input.learnerConfidence,
        focusNextLesson: input.focusNextLesson,
        recommendsTestReadiness: input.recommendsTestReadiness,
        visibleToLearner: input.visibleToLearner,
        actorId,
      });
      const reportId = String(report!.id);

      for (const s of input.skills) {
        await repo.upsertSkillAssessment(tx, {
          tenantId,
          reportId,
          skillId: s.skillId,
          level: s.level,
          notes: s.notes,
        });
      }

      if (input.visibleToLearner && lesson.learner_user_id) {
        await createNotification(tx, tenantId, {
          userId: lesson.learner_user_id,
          channel: 'in_app',
          type: 'lesson_report_published',
          title: 'Lesson feedback ready',
          body: input.summary ?? 'Your instructor has posted feedback for your lesson.',
          data: { lessonId, reportId, overallRating: input.overallRating },
          dedupeKey: `lesson_report:${reportId}:published`,
        });
      }

      await emitOutboxEvent(tx, {
        tenantId,
        eventType: 'lesson_report.submitted',
        aggregateId: reportId,
        payload: {
          reportId,
          lessonId,
          learnerId: lesson.learner_id,
          overallRating: input.overallRating,
          recommendsTestReadiness: input.recommendsTestReadiness,
        },
      });

      const skills = await repo.listReportAssessments(tx, reportId);
      return { status: 201, body: { ...report, skills, replayed: false } };
    },
    { userId: actorId },
  );
}

async function assertCanReadLearner(
  tx: Parameters<Parameters<typeof withTenant>[1]>[0],
  userId: string,
  scope: PermissionScope,
  learnerId: string,
) {
  if (scope === 'any') return;
  if (scope === 'own') {
    const ownId = await resolveOwnLearnerId(tx, userId);
    if (!ownId || ownId !== learnerId) throw new AppError('NOT_FOUND');
    return;
  }
  if (scope === 'linked') {
    const linked = await isGuardianLinkedToLearner(tx, userId, learnerId);
    if (!linked) throw new AppError('NOT_FOUND');
  }
}

export async function getLearnerProgress(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  learnerId: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      if (!(await repo.learnerExists(tx, learnerId))) throw new AppError('NOT_FOUND');
      await assertCanReadLearner(tx, userId, scope, learnerId);
      const [skills, readiness] = await Promise.all([
        repo.getLearnerSkillMatrix(tx, learnerId),
        repo.getLearnerReadiness(tx, learnerId),
      ]);
      return { learnerId, skills, readiness: readiness ?? null };
    },
    { userId },
  );
}

export async function getLearnerReports(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  learnerId: string,
  query: { cursor?: string; limit: number },
) {
  const offset = decodeOffsetCursor(query.cursor);
  return withTenant(
    tenantId,
    async (tx) => {
      if (!(await repo.learnerExists(tx, learnerId))) throw new AppError('NOT_FOUND');
      await assertCanReadLearner(tx, userId, scope, learnerId);
      const onlyVisible = scope === 'own' || scope === 'linked';
      const reportRows = await repo.listLearnerReports(tx, {
        learnerId,
        onlyVisible,
        limit: query.limit,
        offset,
      });
      const page = buildPage(reportRows, query.limit, offset);
      const data = await Promise.all(
        page.data.map(async (r) => ({
          ...r,
          skills: await repo.listReportAssessments(tx, String(r.id)),
        })),
      );
      return { data, nextCursor: page.nextCursor };
    },
    { userId },
  );
}
