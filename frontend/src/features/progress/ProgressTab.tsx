import { Async } from '@/components/Async';
import { Card, EmptyState } from '@/components/ui';
import { formatDate, humanize } from '@/lib/format';
import { useSchoolQuery } from '@/features/tenant/TenantContext';
import { LEVEL_LABEL, LEVEL_TONE, type LearnerProgress } from './skills';

interface Readiness {
  attempts_considered: number;
  avg_pct: number;
  ll_ready: boolean;
  core_total: number;
  core_competent: number;
  core_skills_ready: boolean;
  instructor_recommends: boolean;
  dl_ready: boolean;
}
interface Report {
  id: string;
  lesson_starts_at: string;
  submitted_at: string;
  summary: string | null;
  overall_rating: number;
  focus_next_lesson: string | null;
  instructor_name: string | null;
  skills: { skill_name: string; level: string }[];
}

/** Skills by category, how ready the learner is for each test, and what the instructor wrote after each lesson. */
export function ProgressTab({
  learnerId,
  showReports = true,
}: {
  learnerId: string;
  showReports?: boolean;
}) {
  const prog = useSchoolQuery<LearnerProgress>(
    ['progress', learnerId],
    `/learners/${learnerId}/progress`,
  );
  const ready = useSchoolQuery<Readiness>(
    ['readiness', learnerId],
    `/learners/${learnerId}/readiness`,
  );
  const reports = useSchoolQuery<{ data: Report[] }>(
    ['reports', learnerId],
    `/learners/${learnerId}/reports`,
    { limit: 5 },
    { enabled: showReports },
  );
  return (
    <div className="space-y-4">
      {ready.data && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <p className="text-sm font-medium">Learner licence test</p>
            <p
              className={`text-lg font-semibold ${ready.data.ll_ready ? 'text-emerald-600' : 'text-slate-700'}`}
            >
              {ready.data.ll_ready ? 'Ready' : 'Not ready yet'}
            </p>
            <p className="text-xs text-slate-500">
              {ready.data.attempts_considered} practice tests, average{' '}
              {Math.round(ready.data.avg_pct)}%
            </p>
          </Card>
          <Card>
            <p className="text-sm font-medium">Driving test</p>
            <p
              className={`text-lg font-semibold ${ready.data.dl_ready ? 'text-emerald-600' : 'text-slate-700'}`}
            >
              {ready.data.dl_ready ? 'Ready' : 'Not ready yet'}
            </p>
            <p className="text-xs text-slate-500">
              {ready.data.core_competent} of {ready.data.core_total} key skills competent
              {ready.data.instructor_recommends ? ' · instructor recommends' : ''}
            </p>
          </Card>
        </div>
      )}
      <Async query={prog}>
        {({ skills }) => {
          if (skills.length === 0)
            return (
              <EmptyState
                title="No skills tracked yet"
                hint="They appear once the learner is enrolled in a driving course."
              />
            );
          const groups = [...new Set(skills.map((s) => s.category))];
          return (
            <div className="grid gap-3 md:grid-cols-2">
              {groups.map((g) => (
                <Card key={g}>
                  <h2 className="mb-2 font-medium">{humanize(g)}</h2>
                  <ul className="space-y-1.5">
                    {skills
                      .filter((s) => s.category === g)
                      .map((s) => (
                        <li
                          key={s.skill_id}
                          className="flex items-center justify-between gap-2 text-sm"
                        >
                          <span>
                            {s.name}
                            {s.is_core_for_test && (
                              <span title="Needed for the test" className="ml-1 text-amber-600">
                                ★
                              </span>
                            )}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${LEVEL_TONE[s.level]}`}
                          >
                            {LEVEL_LABEL[s.level]}
                          </span>
                        </li>
                      ))}
                  </ul>
                </Card>
              ))}
            </div>
          );
        }}
      </Async>
      {showReports && reports.data && reports.data.data.length > 0 && (
        <Card>
          <h2 className="mb-2 font-medium">Instructor's notes</h2>
          <ul className="space-y-3">
            {reports.data.data.map((r) => (
              <li key={r.id} className="text-sm">
                <p className="font-medium">
                  {formatDate(r.lesson_starts_at)} · {'★'.repeat(r.overall_rating)}
                  {r.instructor_name ? ` · ${r.instructor_name}` : ''}
                </p>
                {r.summary && <p className="text-slate-700">{r.summary}</p>}
                {r.skills.length > 0 && (
                  <p className="text-xs text-slate-500">
                    {r.skills
                      .map((s) => `${s.skill_name}: ${LEVEL_LABEL[s.level] ?? s.level}`)
                      .join(' · ')}
                  </p>
                )}
                {r.focus_next_lesson && (
                  <p className="text-xs text-slate-500">Next time: {r.focus_next_lesson}</p>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
