import { CheckCircle2, Circle } from 'lucide-react';
import { Link } from 'react-router';
import type { SetupChecklist as Checklist } from '@dsms/shared';
import { Card } from '@/components/ui';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

const WHERE: Record<string, string> = {
  profile: 'settings',
  courses: 'courses',
  vehicles: 'fleet',
  instructors: 'instructors',
  team: 'settings',
  first_enquiry: 'enquiries',
};

/** "Get started" for a new school: shown until every step is done. */
export function SetupChecklist() {
  const { slug } = useTenant();
  const q = useSchoolQuery<Checklist>(['setup-checklist'], '/setup-checklist');
  if (!q.data || q.data.completed === q.data.total) return null;
  return (
    <Card className="mb-4 border-brand/30 bg-brand/5">
      <h2 className="font-medium">
        Get your school ready ({q.data.completed} of {q.data.total})
      </h2>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {q.data.items.map((i) => (
          <li key={i.key} className="flex items-start gap-2 text-sm">
            {i.done ? (
              <CheckCircle2 className="mt-0.5 size-4 text-emerald-600" aria-hidden />
            ) : (
              <Circle className="mt-0.5 size-4 text-slate-400" aria-hidden />
            )}
            <span>
              {i.done ? (
                i.title
              ) : (
                <Link
                  className="font-medium text-brand underline"
                  to={`/t/${slug}/${WHERE[i.key] ?? ''}`}
                >
                  {i.title}
                </Link>
              )}
              {!i.done && <span className="block text-xs text-slate-500">{i.hint}</span>}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
