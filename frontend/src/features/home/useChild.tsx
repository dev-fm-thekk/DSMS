import { clsx } from 'clsx';
import { useSearchParams } from 'react-router';
import { EmptyState } from '@/components/ui';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

export interface MyLearner {
  id: string;
  code: string;
  fullName: string;
  status: string;
}

/**
 * The learner a learner/parent screen is about. A learner has one; a parent with several children picks one (kept in the
 * address as ?child=, so the choice survives a reload). Returns what to render when there is no one yet.
 */
export function useChild() {
  const { experience } = useTenant();
  const [params, setParams] = useSearchParams();
  const mine = useSchoolQuery<{ learners: MyLearner[] }>(['me', 'learners'], '/me/learners');
  const learners = mine.data?.learners ?? [];
  const child = learners.find((l) => l.id === params.get('child')) ?? learners[0] ?? null;
  const picker =
    learners.length > 1 ? (
      <div role="group" aria-label="Child" className="mb-4 flex gap-2 overflow-x-auto">
        {learners.map((l) => (
          <button
            key={l.id}
            aria-pressed={l.id === child?.id}
            onClick={() => setParams({ child: l.id }, { replace: true })}
            className={clsx(
              'min-h-10 shrink-0 rounded-full border px-4 text-sm',
              l.id === child?.id ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white',
            )}
          >
            {l.fullName.split(' ')[0]}
          </button>
        ))}
      </div>
    ) : null;
  const empty = mine.isPending ? null : child ? null : (
    <EmptyState
      title="No learner is linked to your login"
      hint={
        experience === 'guardian'
          ? 'Ask the school to link you to your child.'
          : 'Ask the school to link your phone number to your profile.'
      }
    />
  );
  return { child, picker, empty, loading: mine.isPending, error: mine.isError ? mine.error : null };
}
