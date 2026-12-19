import { CheckCircle2, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Async } from '@/components/Async';
import { Button, Card, EmptyState, PageHeader, StatusBadge } from '@/components/ui';
import { formatDateTime, humanize } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

interface Option {
  id: string;
  option_text: string;
  is_correct?: boolean;
}
interface Question {
  position: number;
  questionId: string;
  category: string;
  questionText: string;
  explanation?: string;
  selectedOptionId: string | null;
  isCorrect?: boolean | null;
  options: Option[];
}
interface Attempt {
  id: string;
  mode: string;
  category: string | null;
  question_count: number;
  pass_mark: number;
  status: string;
  started_at: string;
  expires_at: string;
  submitted_at: string | null;
  score: number | null;
  passed: boolean | null;
  questions?: Question[];
}

const CATEGORIES = [
  'road_signs',
  'traffic_rules',
  'road_safety',
  'vehicle_basics',
  'first_aid_emergency',
];

/** Practice for the learner licence test: a full mock test or a category at a time. */
export function PracticePage() {
  const { can } = useTenant();
  const [openId, setOpenId] = useState<string | null>(null);
  const history = useSchoolQuery<{ data: Attempt[] }>(['attempts'], '/practice-attempts', {
    limit: 10,
  });
  const start = useSchoolAction<Attempt>({ refresh: [['attempts']] });
  const take = can('practice_test:take');
  if (openId) return <Taking id={openId} onDone={() => setOpenId(null)} />;
  return (
    <>
      <PageHeader title="Practice tests" subtitle="Get ready for the learner licence test" />
      {take && (
        <Card className="mb-4 space-y-3">
          <Button
            className="w-full"
            loading={start.isPending}
            onClick={() =>
              start.mutate(
                { path: '/practice-attempts', body: { mode: 'mock_ll_test', language: 'en' } },
                { onSuccess: (a) => setOpenId(a.id) },
              )
            }
          >
            Take a full mock test
          </Button>
          <p className="text-center text-xs text-slate-500">or practise one topic</p>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <Button
                key={c}
                size="sm"
                variant="secondary"
                onClick={() =>
                  start.mutate(
                    {
                      path: '/practice-attempts',
                      body: {
                        mode: 'category_practice',
                        category: c,
                        language: 'en',
                        questionCount: 10,
                      },
                    },
                    { onSuccess: (a) => setOpenId(a.id) },
                  )
                }
              >
                {humanize(c)}
              </Button>
            ))}
          </div>
        </Card>
      )}
      <h2 className="mb-2 font-medium">Your earlier attempts</h2>
      <Async query={history}>
        {({ data }) =>
          data.length === 0 ? (
            <EmptyState title="No attempts yet" />
          ) : (
            <ul className="space-y-2">
              {data.map((a) => (
                <li key={a.id}>
                  <button className="w-full text-left" onClick={() => setOpenId(a.id)}>
                    <Card className="flex items-center justify-between gap-2 p-3">
                      <span>
                        <span className="block font-medium">
                          {a.mode === 'mock_ll_test'
                            ? 'Mock test'
                            : humanize(a.category ?? 'Practice')}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {formatDateTime(a.started_at.replace(' ', 'T'))}
                        </span>
                      </span>
                      {a.status === 'submitted' ? (
                        <span className="text-right">
                          <span className="block font-semibold">
                            {a.score}/{a.question_count}
                          </span>
                          <StatusBadge status={a.passed ? 'passed' : 'failed'} />
                        </span>
                      ) : (
                        <StatusBadge status={a.status} />
                      )}
                    </Card>
                  </button>
                </li>
              ))}
            </ul>
          )
        }
      </Async>
    </>
  );
}

function Taking({ id, onDone }: { id: string; onDone: () => void }) {
  const q = useSchoolQuery<Attempt>(['attempt', id], `/practice-attempts/${id}`);
  const [i, setI] = useState(0);
  const answer = useSchoolAction({ refresh: [['attempt', id]] });
  const submit = useSchoolAction({ refresh: [['attempt', id], ['attempts'], ['readiness']] });
  return (
    <Async query={q}>
      {(a) => {
        const qs = a.questions ?? [];
        if (a.status === 'submitted') return <Result a={a} qs={qs} onDone={onDone} />;
        const cur = qs[i];
        if (!cur) return <EmptyState title="No questions" />;
        const answered = qs.filter((x) => x.selectedOptionId).length;
        return (
          <div className="space-y-3">
            <p className="text-sm text-slate-500">
              Question {i + 1} of {qs.length} · {answered} answered
            </p>
            <Card>
              <p className="mb-3 font-medium">{cur.questionText}</p>
              <ul className="space-y-2">
                {cur.options.map((o) => (
                  <li key={o.id}>
                    <button
                      aria-pressed={cur.selectedOptionId === o.id}
                      disabled={answer.isPending}
                      onClick={() =>
                        answer.mutate({
                          method: 'put',
                          path: `/practice-attempts/${id}/answers/${cur.questionId}`,
                          body: { selectedOptionId: o.id },
                        })
                      }
                      className={`min-h-12 w-full rounded-lg border p-3 text-left ${cur.selectedOptionId === o.id ? 'border-brand bg-brand/10 font-medium' : 'border-slate-300'}`}
                    >
                      {o.option_text}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
            <div className="flex justify-between gap-2">
              <Button variant="secondary" disabled={i === 0} onClick={() => setI(i - 1)}>
                Back
              </Button>
              {i < qs.length - 1 ? (
                <Button onClick={() => setI(i + 1)}>Next</Button>
              ) : (
                <Button
                  loading={submit.isPending}
                  onClick={() =>
                    submit.mutate({ path: `/practice-attempts/${id}/submit`, body: {} })
                  }
                >
                  Finish and see my score
                </Button>
              )}
            </div>
            {i < qs.length - 1 && answered === qs.length && (
              <Button
                className="w-full"
                loading={submit.isPending}
                onClick={() => submit.mutate({ path: `/practice-attempts/${id}/submit`, body: {} })}
              >
                Finish and see my score
              </Button>
            )}
          </div>
        );
      }}
    </Async>
  );
}

function Result({ a, qs, onDone }: { a: Attempt; qs: Question[]; onDone: () => void }) {
  return (
    <div className="space-y-3">
      <Card className="text-center">
        <p className="text-3xl font-semibold">
          {a.score} / {a.question_count}
        </p>
        <p className={a.passed ? 'font-medium text-emerald-600' : 'font-medium text-red-600'}>
          {a.passed ? 'Passed' : `Not yet: you need ${a.pass_mark} to pass`}
        </p>
      </Card>
      <ul className="space-y-2">
        {qs.map((x) => (
          <li key={x.questionId}>
            <Card className="p-3 text-sm">
              <p className="flex items-start gap-2 font-medium">
                {x.isCorrect ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
                ) : (
                  <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" aria-hidden />
                )}
                {x.questionText}
              </p>
              {!x.isCorrect && (
                <p className="mt-1 text-slate-600">
                  Answer: {x.options.find((o) => o.is_correct)?.option_text}
                </p>
              )}
              {!x.isCorrect && x.explanation && (
                <p className="mt-1 text-xs text-slate-500">{x.explanation}</p>
              )}
            </Card>
          </li>
        ))}
      </ul>
      <Button className="w-full" onClick={onDone}>
        Back to practice
      </Button>
    </div>
  );
}
