import { useState } from 'react';
import { Async } from '@/components/Async';
import { TextareaField } from '@/components/forms';
import { Button, Modal } from '@/components/ui';
import { humanize } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { useSchoolQuery } from '@/features/tenant/TenantContext';
import { LEVELS, LEVEL_LABEL, LEVEL_TONE, type LearnerProgress } from './skills';

/** After a lesson: how it went, and a tap on each skill that was worked on. */
export function LessonReportDialog({
  lessonId,
  learnerId,
  learnerName,
  onClose,
}: {
  lessonId: string;
  learnerId: string;
  learnerName: string;
  onClose: () => void;
}) {
  const prog = useSchoolQuery<LearnerProgress>(
    ['progress', learnerId],
    `/learners/${learnerId}/progress`,
  );
  const [rating, setRating] = useState(4);
  const [summary, setSummary] = useState('');
  const [focus, setFocus] = useState('');
  const [recommends, setRecommends] = useState(false);
  const [levels, setLevels] = useState<Record<string, string>>({});
  const [id] = useState(() => crypto.randomUUID());
  const save = useSchoolAction({
    success: 'Report saved',
    refresh: [
      ['progress', learnerId],
      ['reports', learnerId],
      ['readiness', learnerId],
      ['lessons'],
    ],
  });

  return (
    <Modal open onClose={onClose} title={`How did ${learnerName} do?`} wide>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(
            {
              path: `/lessons/${lessonId}/report`,
              body: {
                clientGeneratedId: id,
                overallRating: rating,
                summary: summary.trim() || undefined,
                focusNextLesson: focus.trim() || undefined,
                recommendsTestReadiness: recommends,
                skills: Object.entries(levels).map(([skillId, level]) => ({ skillId, level })),
              },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <div>
          <p className="mb-1 text-sm font-medium">Overall</p>
          <div className="flex gap-1" role="radiogroup" aria-label="Overall rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                onClick={() => setRating(n)}
                className={`size-11 rounded-lg border text-lg ${rating >= n ? 'border-amber-400 bg-amber-50 text-amber-500' : 'border-slate-300 text-slate-300'}`}
              >
                ★
              </button>
            ))}
          </div>
        </div>
        <Async query={prog}>
          {({ skills }) => (
            <div>
              <p className="mb-1 text-sm font-medium">
                Skills worked on today{' '}
                <span className="font-normal text-slate-500">
                  (tap to set a level; skip the rest)
                </span>
              </p>
              <ul className="max-h-64 space-y-2 overflow-y-auto">
                {skills.map((s) => {
                  const level = levels[s.skill_id] ?? s.level;
                  return (
                    <li key={s.skill_id} className="rounded-lg border border-slate-200 p-2">
                      <p className="mb-1 text-sm">
                        {s.name}{' '}
                        <span className="text-xs text-slate-500">· {humanize(s.category)}</span>
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {LEVELS.filter((l) => l !== 'not_started').map((l) => (
                          <button
                            key={l}
                            type="button"
                            aria-pressed={levels[s.skill_id] === l}
                            onClick={() =>
                              setLevels((v) =>
                                v[s.skill_id] === l
                                  ? Object.fromEntries(
                                      Object.entries(v).filter(([k]) => k !== s.skill_id),
                                    )
                                  : { ...v, [s.skill_id]: l },
                              )
                            }
                            className={`min-h-9 rounded-full px-3 text-xs ${levels[s.skill_id] === l ? LEVEL_TONE[l] + ' ring-2 ring-brand' : level === l ? LEVEL_TONE[l] : 'bg-slate-50 text-slate-600'}`}
                          >
                            {LEVEL_LABEL[l]}
                          </button>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Async>
        <TextareaField
          label="Summary (the learner can read this)"
          value={summary}
          onChange={setSummary}
        />
        <TextareaField label="Focus for the next lesson" value={focus} onChange={setFocus} />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4"
            checked={recommends}
            onChange={(e) => setRecommends(e.target.checked)}
          />{' '}
          I think they are ready for the driving test
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Not now
          </Button>
          <Button type="submit" loading={save.isPending}>
            Save report
          </Button>
        </div>
      </form>
    </Modal>
  );
}
