import type { CreateQuestionInput, PermissionScope, StartPracticeAttemptInput } from '@dsms/shared';
import { withTenant } from '@/db/client';
import { AppError } from '@/core/errors/app-error';
import { logAudit } from '@/core/audit';
import {
  getSetting,
  isGuardianLinkedToLearner,
  linkedLearnerIds,
  resolveOwnLearnerId,
} from '@/core/tenancy/settings';
import { buildPage, decodeOffsetCursor } from '@/core/http/pagination';
import * as repo from './assessments.repository';

// ── Question bank ────────────────────────────────────────────────────────────
export async function listQuestions(
  tenantId: string,
  userId: string,
  canManage: boolean,
  query: {
    cursor?: string;
    limit: number;
    category?: string;
    language?: string;
    isActive?: boolean;
  },
) {
  const offset = decodeOffsetCursor(query.cursor);
  return withTenant(
    tenantId,
    async (tx) => {
      const qs = await repo.listQuestions(tx, { ...query, offset });
      const page = buildPage(qs, query.limit, offset);
      const qIds = page.data.map((q) => String(q.id));
      const options = await repo.listOptionsForQuestions(tx, qIds, canManage);
      const byQ = new Map<string, Record<string, unknown>[]>();
      for (const o of options) {
        const k = String(o.question_id);
        const arr = byQ.get(k) ?? [];
        arr.push(o);
        byQ.set(k, arr);
      }
      return {
        data: page.data.map((q) => ({ ...q, options: byQ.get(String(q.id)) ?? [] })),
        nextCursor: page.nextCursor,
      };
    },
    { userId },
  );
}

export async function getQuestion(
  tenantId: string,
  userId: string,
  canManage: boolean,
  id: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const q = await repo.findQuestionById(tx, id);
      if (!q) throw new AppError('NOT_FOUND');
      const options = await repo.listQuestionOptions(tx, id, canManage);
      return { ...q, options };
    },
    { userId },
  );
}

export async function createQuestion(
  tenantId: string,
  actorId: string,
  input: CreateQuestionInput,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const q = await repo.insertQuestion(tx, {
        tenantId,
        category: input.category,
        language: input.language,
        questionText: input.questionText,
        imageFileId: input.imageFileId,
        explanation: input.explanation,
        difficulty: input.difficulty,
        actorId,
      });
      const questionId = String(q!.id);
      for (let i = 0; i < input.options.length; i++) {
        const o = input.options[i]!;
        await repo.insertQuestionOption(tx, {
          tenantId,
          questionId,
          optionText: o.optionText,
          isCorrect: o.isCorrect,
          sortOrder: o.sortOrder ?? i,
        });
      }
      await logAudit(tx, {
        tenantId,
        actorUserId: actorId,
        action: 'create',
        entityType: 'question',
        entityId: questionId,
      });
      const options = await repo.listQuestionOptions(tx, questionId, true);
      return { ...q, options };
    },
    { userId: actorId },
  );
}

export async function updateQuestion(
  tenantId: string,
  actorId: string,
  id: string,
  input: {
    category?: string;
    language?: string;
    questionText?: string;
    explanation?: string | null;
    difficulty?: number;
    isActive?: boolean;
    options?: { optionText: string; isCorrect: boolean; sortOrder?: number }[];
  },
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const existing = await repo.findQuestionById(tx, id);
      if (!existing) throw new AppError('NOT_FOUND');
      if (existing.tenant_id === null) {
        throw new AppError('FORBIDDEN', {
          message: 'Platform library questions cannot be modified.',
        });
      }
      const updated = await repo.updateQuestion(tx, tenantId, id, {
        category: input.category,
        language: input.language,
        questionText: input.questionText,
        explanation: input.explanation,
        difficulty: input.difficulty,
        isActive: input.isActive,
        actorId,
      });
      if (input.options) {
        await repo.replaceQuestionOptions(tx, tenantId, id, input.options);
      }
      const options = await repo.listQuestionOptions(tx, id, true);
      return { ...updated, options };
    },
    { userId: actorId },
  );
}

export async function deleteQuestion(tenantId: string, actorId: string, id: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      const existing = await repo.findQuestionById(tx, id);
      if (!existing) throw new AppError('NOT_FOUND');
      if (existing.tenant_id === null) {
        throw new AppError('FORBIDDEN', {
          message: 'Platform library questions cannot be deleted.',
        });
      }
      await repo.deleteQuestion(tx, tenantId, id);
    },
    { userId: actorId },
  );
}

// ── Practice attempts ────────────────────────────────────────────────────────
export async function listAttempts(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  query: { cursor?: string; limit: number; learnerId?: string; mode?: string; status?: string },
) {
  const offset = decodeOffsetCursor(query.cursor);
  const rows = await withTenant(
    tenantId,
    async (tx) => {
      let learnerId = query.learnerId;
      let learnerIds: string[] | undefined;
      if (scope === 'own') {
        const ownId = await resolveOwnLearnerId(tx, userId);
        if (!ownId) return [];
        learnerId = ownId;
      } else if (scope === 'linked') {
        learnerIds = await linkedLearnerIds(tx, userId);
        if (learnerIds.length === 0) return [];
      }
      return repo.listAttempts(tx, {
        learnerId,
        learnerIds,
        mode: query.mode,
        status: query.status,
        limit: query.limit,
        offset,
      });
    },
    { userId },
  );
  return buildPage(rows, query.limit, offset);
}

export async function startPracticeAttempt(
  tenantId: string,
  userId: string,
  input: StartPracticeAttemptInput,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const ownLearnerId = await resolveOwnLearnerId(tx, userId);
      const learnerId = ownLearnerId ?? input.learnerId;
      if (!learnerId) {
        throw new AppError('FORBIDDEN', { message: 'No learner profile linked to this account.' });
      }
      if (input.learnerId && ownLearnerId && input.learnerId !== ownLearnerId) {
        throw new AppError('FORBIDDEN');
      }

      const mockCfg = await getSetting(tx, 'assessments.mock_test');
      const requestedCount =
        input.mode === 'mock_ll_test' ? mockCfg.questions : (input.questionCount ?? 10);
      const picked = await repo.pickRandomQuestions(tx, {
        category: input.mode === 'category_practice' ? input.category : undefined,
        language: input.language,
        count: requestedCount,
      });
      if (picked.length === 0) {
        throw new AppError('BUSINESS_RULE', {
          message: 'No active questions found for this selection.',
        });
      }

      const passMark =
        input.mode === 'mock_ll_test'
          ? Math.min(mockCfg.pass_mark, picked.length)
          : Math.max(1, Math.ceil(picked.length * 0.6));
      const expiresAt = new Date(
        Date.now() + (input.mode === 'mock_ll_test' ? mockCfg.minutes : 30) * 60_000,
      ).toISOString();

      const attempt = await repo.insertPracticeAttempt(tx, {
        tenantId,
        learnerId,
        mode: input.mode,
        category: input.category ?? null,
        questionCount: picked.length,
        passMark,
        expiresAt,
      });
      const attemptId = String(attempt!.id);

      for (let i = 0; i < picked.length; i++) {
        await repo.insertAttemptAnswerSlot(tx, {
          tenantId,
          attemptId,
          questionId: picked[i]!.id,
          position: i + 1,
        });
      }

      const options = await repo.listOptionsForQuestions(
        tx,
        picked.map((p) => p.id),
        false,
      );
      const byQ = new Map<string, Record<string, unknown>[]>();
      for (const o of options) {
        const k = String(o.question_id);
        const arr = byQ.get(k) ?? [];
        arr.push(o);
        byQ.set(k, arr);
      }

      return {
        ...attempt,
        questions: picked.map((q, i) => ({
          position: i + 1,
          questionId: q.id,
          category: q.category,
          questionText: q.question_text,
          imageFileId: q.image_file_id,
          selectedOptionId: null,
          options: byQ.get(q.id) ?? [],
        })),
      };
    },
    { userId },
  );
}

export async function getAttempt(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  id: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const attempt = await repo.findAttemptById(tx, id, false);
      if (!attempt) throw new AppError('NOT_FOUND');
      if (scope === 'own') {
        const ownId = await resolveOwnLearnerId(tx, userId);
        if (!ownId || attempt.learner_id !== ownId) throw new AppError('NOT_FOUND');
      } else if (scope === 'linked') {
        if (!(await isGuardianLinkedToLearner(tx, userId, attempt.learner_id))) {
          throw new AppError('NOT_FOUND');
        }
      }
      const revealCorrect = attempt.status === 'submitted';
      const qs = await repo.listAttemptQuestions(tx, id);
      const options = await repo.listOptionsForQuestions(
        tx,
        qs.map((q) => q.question_id),
        revealCorrect,
      );
      const byQ = new Map<string, Record<string, unknown>[]>();
      for (const o of options) {
        const k = String(o.question_id);
        const arr = byQ.get(k) ?? [];
        arr.push(o);
        byQ.set(k, arr);
      }
      return {
        ...attempt,
        questions: qs.map((q) => ({
          position: q.position,
          questionId: q.question_id,
          category: q.category,
          questionText: q.question_text,
          imageFileId: q.image_file_id,
          explanation: revealCorrect ? q.explanation : undefined,
          selectedOptionId: q.selected_option_id,
          isCorrect: revealCorrect ? q.is_correct : undefined,
          options: byQ.get(q.question_id) ?? [],
        })),
      };
    },
    { userId },
  );
}

export async function saveAnswer(
  tenantId: string,
  userId: string,
  attemptId: string,
  questionId: string,
  selectedOptionId: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      const attempt = await repo.findAttemptById(tx, attemptId, true);
      if (!attempt) throw new AppError('NOT_FOUND');
      const ownId = await resolveOwnLearnerId(tx, userId);
      if (!ownId || attempt.learner_id !== ownId) throw new AppError('FORBIDDEN');
      if (attempt.status !== 'in_progress') {
        throw new AppError('BUSINESS_RULE', {
          message: 'This practice attempt is already closed.',
        });
      }
      if (new Date(attempt.expires_at) < new Date()) {
        throw new AppError('BUSINESS_RULE', { message: 'This practice attempt has expired.' });
      }
      const option = await repo.findOptionForQuestion(tx, questionId, selectedOptionId);
      if (!option) {
        throw new AppError('VALIDATION_ERROR', {
          message: 'Option does not belong to this question.',
        });
      }
      const saved = await repo.saveAttemptAnswer(
        tx,
        attemptId,
        questionId,
        selectedOptionId,
        option.is_correct,
      );
      if (!saved)
        throw new AppError('NOT_FOUND', { message: 'Question is not part of this attempt.' });
      return saved;
    },
    { userId },
  );
}

export async function submitAttempt(tenantId: string, userId: string, attemptId: string) {
  return withTenant(
    tenantId,
    async (tx) => {
      const attempt = await repo.findAttemptById(tx, attemptId, true);
      if (!attempt) throw new AppError('NOT_FOUND');
      const ownId = await resolveOwnLearnerId(tx, userId);
      if (!ownId || attempt.learner_id !== ownId) throw new AppError('FORBIDDEN');
      if (attempt.status === 'submitted') {
        return getAttemptWithReviewInTx(tx, attempt);
      }
      const score = await repo.computeAttemptScore(tx, attemptId);
      const passed = attempt.pass_mark !== null ? score >= Number(attempt.pass_mark) : null;
      const updated = await repo.submitAttempt(tx, attemptId, score, passed);
      return getAttemptWithReviewInTx(tx, updated as unknown as typeof attempt);
    },
    { userId },
  );
}

async function getAttemptWithReviewInTx(
  tx: Parameters<Parameters<typeof withTenant>[1]>[0],
  attempt: Record<string, unknown>,
) {
  const qs = await repo.listAttemptQuestions(tx, String(attempt.id));
  const options = await repo.listOptionsForQuestions(
    tx,
    qs.map((q) => q.question_id),
    true,
  );
  const byQ = new Map<string, Record<string, unknown>[]>();
  for (const o of options) {
    const k = String(o.question_id);
    const arr = byQ.get(k) ?? [];
    arr.push(o);
    byQ.set(k, arr);
  }
  return {
    ...attempt,
    questions: qs.map((q) => ({
      position: q.position,
      questionId: q.question_id,
      category: q.category,
      questionText: q.question_text,
      explanation: q.explanation,
      selectedOptionId: q.selected_option_id,
      isCorrect: q.is_correct,
      options: byQ.get(q.question_id) ?? [],
    })),
  };
}

// ── Readiness ────────────────────────────────────────────────────────────────
export async function getLearnerReadiness(
  tenantId: string,
  userId: string,
  scope: PermissionScope,
  learnerId: string,
) {
  return withTenant(
    tenantId,
    async (tx) => {
      if (scope === 'own') {
        const ownId = await resolveOwnLearnerId(tx, userId);
        if (!ownId || ownId !== learnerId) throw new AppError('NOT_FOUND');
      } else if (scope === 'linked') {
        if (!(await isGuardianLinkedToLearner(tx, userId, learnerId))) {
          throw new AppError('NOT_FOUND');
        }
      }
      const row = await repo.findLearnerReadiness(tx, learnerId);
      if (!row) throw new AppError('NOT_FOUND');
      return row;
    },
    { userId },
  );
}

export async function listReadinessBoard(
  tenantId: string,
  userId: string,
  query: { cursor?: string; limit: number; llReady?: boolean; dlReady?: boolean },
) {
  const offset = decodeOffsetCursor(query.cursor);
  const rows = await withTenant(
    tenantId,
    (tx) => repo.listReadinessBoard(tx, { ...query, offset }),
    { userId },
  );
  return buildPage(rows, query.limit, offset);
}
