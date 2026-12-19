import type { EnumValue } from '@dsms/shared';
import type { Tx } from '@/db/client';
import { one, rows, sql } from '@/db/sql';

export const listQuestions = (
  tx: Tx,
  args: { category?: string; language?: string; isActive?: boolean; limit: number; offset: number },
) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT q.id, q.tenant_id, q.category, q.language, q.question_text, q.image_file_id,
               q.explanation, q.difficulty, q.is_active, q.created_at
        FROM questions q
        WHERE 1=1
          ${args.isActive !== undefined ? sql`AND q.is_active = ${args.isActive}` : sql`AND q.is_active`}
          ${args.category ? sql`AND q.category = ${args.category}::question_category` : sql``}
          ${args.language ? sql`AND q.language = ${args.language}::preferred_language` : sql``}
        ORDER BY q.category ASC, q.created_at ASC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const findQuestionById = (tx: Tx, id: string) =>
  one<Record<string, unknown>>(
    tx,
    sql`SELECT id, tenant_id, category, language, question_text, image_file_id, explanation, difficulty, is_active, created_at
        FROM questions WHERE id = ${id}`,
  );

export const listQuestionOptions = (tx: Tx, questionId: string, includeCorrect: boolean) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT id, question_id, option_text, sort_order
               ${includeCorrect ? sql`, is_correct` : sql``}
        FROM question_options
        WHERE question_id = ${questionId}
        ORDER BY sort_order ASC, id ASC`,
  );

export const listOptionsForQuestions = (
  tx: Tx,
  questionIds: readonly string[],
  includeCorrect: boolean,
) => {
  if (questionIds.length === 0) return Promise.resolve([]);
  return rows<Record<string, unknown>>(
    tx,
    sql`SELECT id, question_id, option_text, sort_order
               ${includeCorrect ? sql`, is_correct` : sql``}
        FROM question_options
        WHERE question_id IN (${sql.join(
          questionIds.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})
        ORDER BY sort_order ASC, id ASC`,
  );
};

export const insertQuestion = (
  tx: Tx,
  v: {
    tenantId: string;
    category: string;
    language: string;
    questionText: string;
    imageFileId?: string;
    explanation?: string;
    difficulty: number;
    actorId: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`INSERT INTO questions (tenant_id, category, language, question_text, image_file_id, explanation, difficulty, created_by, updated_by)
        VALUES (${v.tenantId}, ${v.category}::question_category, ${v.language}::preferred_language,
                ${v.questionText}, ${v.imageFileId ?? null}, ${v.explanation ?? null},
                ${v.difficulty}, ${v.actorId}, ${v.actorId})
        RETURNING id, tenant_id, category, language, question_text, image_file_id, explanation, difficulty, is_active, created_at`,
  );

export const insertQuestionOption = (
  tx: Tx,
  v: {
    tenantId: string;
    questionId: string;
    optionText: string;
    isCorrect: boolean;
    sortOrder: number;
  },
) =>
  tx.execute(
    sql`INSERT INTO question_options (tenant_id, question_id, option_text, is_correct, sort_order)
        VALUES (${v.tenantId}, ${v.questionId}, ${v.optionText}, ${v.isCorrect}, ${v.sortOrder})`,
  );

export const replaceQuestionOptions = async (
  tx: Tx,
  tenantId: string,
  questionId: string,
  options: { optionText: string; isCorrect: boolean; sortOrder?: number }[],
) => {
  await tx.execute(
    sql`DELETE FROM question_options WHERE question_id = ${questionId} AND tenant_id = ${tenantId}`,
  );
  for (let i = 0; i < options.length; i++) {
    const o = options[i]!;
    await insertQuestionOption(tx, {
      tenantId,
      questionId,
      optionText: o.optionText,
      isCorrect: o.isCorrect,
      sortOrder: o.sortOrder ?? i,
    });
  }
};

export const updateQuestion = (
  tx: Tx,
  tenantId: string,
  id: string,
  v: {
    category?: string;
    language?: string;
    questionText?: string;
    explanation?: string | null;
    difficulty?: number;
    isActive?: boolean;
    actorId: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`UPDATE questions SET
          category = COALESCE(${v.category ?? null}::question_category, category),
          language = COALESCE(${v.language ?? null}::preferred_language, language),
          question_text = COALESCE(${v.questionText ?? null}, question_text),
          explanation = CASE WHEN ${v.explanation !== undefined} THEN ${v.explanation ?? null} ELSE explanation END,
          difficulty = COALESCE(${v.difficulty ?? null}, difficulty),
          is_active = COALESCE(${v.isActive ?? null}, is_active),
          updated_by = ${v.actorId}
        WHERE id = ${id} AND tenant_id = ${tenantId}
        RETURNING id, tenant_id, category, language, question_text, image_file_id, explanation, difficulty, is_active, created_at`,
  );

export const deleteQuestion = (tx: Tx, tenantId: string, id: string) =>
  one<{ id: string }>(
    tx,
    sql`DELETE FROM questions WHERE id = ${id} AND tenant_id = ${tenantId} RETURNING id`,
  );

// ── Practice attempts ────────────────────────────────────────────────────────
export const pickRandomQuestions = (
  tx: Tx,
  args: { category?: string; language: string; count: number },
) =>
  rows<{ id: string; category: string; question_text: string; image_file_id: string | null }>(
    tx,
    sql`SELECT id, category, question_text, image_file_id
        FROM questions
        WHERE is_active
          AND language = ${args.language}::preferred_language
          ${args.category ? sql`AND category = ${args.category}::question_category` : sql``}
        ORDER BY random()
        LIMIT ${args.count}`,
  );

export const insertPracticeAttempt = (
  tx: Tx,
  v: {
    tenantId: string;
    learnerId: string;
    mode: EnumValue<'practice_mode'>;
    category?: string | null;
    questionCount: number;
    passMark: number | null;
    expiresAt: string;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`INSERT INTO practice_attempts (tenant_id, learner_id, mode, category, question_count, pass_mark, expires_at)
        VALUES (
          ${v.tenantId}, ${v.learnerId}, ${v.mode}::practice_mode,
          ${v.category ?? null}::question_category, ${v.questionCount},
          ${v.passMark}, ${v.expiresAt}::timestamptz
        )
        RETURNING id, learner_id, mode, category, question_count, pass_mark, status, started_at, expires_at, submitted_at, score, passed`,
  );

export const insertAttemptAnswerSlot = (
  tx: Tx,
  v: { tenantId: string; attemptId: string; questionId: string; position: number },
) =>
  tx.execute(
    sql`INSERT INTO practice_attempt_answers (tenant_id, attempt_id, question_id, position)
        VALUES (${v.tenantId}, ${v.attemptId}, ${v.questionId}, ${v.position})`,
  );

export const listAttempts = (
  tx: Tx,
  args: {
    learnerId?: string;
    learnerIds?: string[];
    mode?: string;
    status?: string;
    limit: number;
    offset: number;
  },
) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT id, learner_id, mode, category, question_count, pass_mark, status, started_at, expires_at, submitted_at, score, passed
        FROM practice_attempts
        WHERE 1=1
          ${args.learnerId ? sql`AND learner_id = ${args.learnerId}` : sql``}
          ${
            args.learnerIds?.length
              ? sql`AND learner_id IN (${sql.join(
                  args.learnerIds.map((id) => sql`${id}::uuid`),
                  sql`, `,
                )})`
              : sql``
          }
          ${args.mode ? sql`AND mode = ${args.mode}::practice_mode` : sql``}
          ${args.status ? sql`AND status = ${args.status}::practice_attempt_status` : sql``}
        ORDER BY started_at DESC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const findAttemptById = (tx: Tx, id: string, lock = false) =>
  one<{
    id: string;
    learner_id: string;
    mode: string;
    category: string | null;
    question_count: number;
    pass_mark: number | null;
    status: string;
    started_at: string | Date;
    expires_at: string | Date;
    submitted_at: string | Date | null;
    score: number | null;
    passed: boolean | null;
  }>(
    tx,
    sql`SELECT id, learner_id, mode, category, question_count, pass_mark, status, started_at, expires_at, submitted_at, score, passed
        FROM practice_attempts WHERE id = ${id} ${lock ? sql`FOR UPDATE` : sql``}`,
  );

export const listAttemptQuestions = (tx: Tx, attemptId: string) =>
  rows<{
    question_id: string;
    position: number;
    selected_option_id: string | null;
    is_correct: boolean | null;
    answered_at: string | Date | null;
    category: string;
    question_text: string;
    image_file_id: string | null;
    explanation: string | null;
  }>(
    tx,
    sql`SELECT a.question_id, a.position, a.selected_option_id, a.is_correct, a.answered_at,
               q.category, q.question_text, q.image_file_id, q.explanation
        FROM practice_attempt_answers a
        JOIN questions q ON q.id = a.question_id
        WHERE a.attempt_id = ${attemptId}
        ORDER BY a.position ASC`,
  );

export const findOptionForQuestion = (tx: Tx, questionId: string, optionId: string) =>
  one<{ id: string; is_correct: boolean }>(
    tx,
    sql`SELECT id, is_correct FROM question_options WHERE id = ${optionId} AND question_id = ${questionId}`,
  );

export const saveAttemptAnswer = (
  tx: Tx,
  attemptId: string,
  questionId: string,
  selectedOptionId: string,
  isCorrect: boolean,
) =>
  one<Record<string, unknown>>(
    tx,
    sql`UPDATE practice_attempt_answers
        SET selected_option_id = ${selectedOptionId},
            is_correct = ${isCorrect},
            answered_at = now()
        WHERE attempt_id = ${attemptId} AND question_id = ${questionId}
        RETURNING attempt_id, question_id, position, selected_option_id, answered_at`,
  );

export const computeAttemptScore = async (tx: Tx, attemptId: string): Promise<number> => {
  const row = await one<{ score: number }>(
    tx,
    sql`SELECT count(*) FILTER (WHERE is_correct = true)::int AS score
        FROM practice_attempt_answers WHERE attempt_id = ${attemptId}`,
  );
  return Number(row?.score ?? 0);
};

export const submitAttempt = (tx: Tx, attemptId: string, score: number, passed: boolean | null) =>
  one<Record<string, unknown>>(
    tx,
    sql`UPDATE practice_attempts
        SET status = 'submitted'::practice_attempt_status,
            submitted_at = now(),
            score = ${score},
            passed = ${passed}
        WHERE id = ${attemptId}
        RETURNING id, learner_id, mode, category, question_count, pass_mark, status, started_at, expires_at, submitted_at, score, passed`,
  );

// ── Readiness ────────────────────────────────────────────────────────────────
export const findLearnerReadiness = (tx: Tx, learnerId: string) =>
  one<Record<string, unknown>>(
    tx,
    sql`SELECT r.learner_id, le.full_name AS learner_name, r.attempts_considered,
               r.avg_pct::float8 AS avg_pct, r.ll_ready,
               r.core_total, r.core_competent, r.core_skills_ready,
               r.instructor_recommends, r.dl_ready
        FROM v_readiness r
        JOIN learners le ON le.id = r.learner_id AND le.tenant_id = r.tenant_id
        WHERE r.learner_id = ${learnerId}`,
  );

export const listReadinessBoard = (
  tx: Tx,
  args: { llReady?: boolean; dlReady?: boolean; limit: number; offset: number },
) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT r.learner_id, le.full_name AS learner_name, r.attempts_considered,
               r.avg_pct::float8 AS avg_pct, r.ll_ready,
               r.core_total, r.core_competent, r.core_skills_ready,
               r.instructor_recommends, r.dl_ready
        FROM v_readiness r
        JOIN learners le ON le.id = r.learner_id AND le.tenant_id = r.tenant_id
        WHERE 1=1
          ${args.llReady !== undefined ? sql`AND r.ll_ready = ${args.llReady}` : sql``}
          ${args.dlReady !== undefined ? sql`AND r.dl_ready = ${args.dlReady}` : sql``}
        ORDER BY r.dl_ready DESC, r.ll_ready DESC, le.full_name ASC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );
