import { AlertTriangle, Clock } from 'lucide-react';
import { Link } from 'react-router';
import type { Usage } from '@dsms/shared';
import { Button } from '@/components/ui';
import { logout } from '@/lib/auth';
import { useSchoolQuery, useTenant } from './TenantContext';

/** Shown to the owner and manager when something about the plan needs attention. */
export function PlanBanner() {
  const { me, can, slug } = useTenant();
  const usage = useSchoolQuery<Usage>(['usage'], '/usage', undefined, {
    enabled: can('settings:manage'),
  });
  const u = usage.data;
  if (!u) return null;
  const messages: { icon: 'clock' | 'warn'; text: string }[] = [];
  if (me.tenant.status === 'trialing' && u.trialDaysLeft !== null) {
    messages.push({
      icon: 'clock',
      text:
        u.trialDaysLeft === 0
          ? 'Your free trial ends today.'
          : `${u.trialDaysLeft} day${u.trialDaysLeft === 1 ? '' : 's'} left in your free trial.`,
    });
  }
  if (me.tenant.status === 'past_due')
    messages.push({
      icon: 'warn',
      text: 'Your plan payment is overdue. Please contact support to avoid interruption.',
    });
  const near = (used: number, max: number | null, what: string) => {
    if (max !== null && used >= max)
      messages.push({
        icon: 'warn',
        text: `You have reached your plan's limit of ${max} ${what}.`,
      });
  };
  near(u.usage.vehicles, u.limits.maxVehicles, 'vehicles');
  near(u.usage.instructors, u.limits.maxInstructors, 'instructors');
  near(u.usage.activeLearners, u.limits.maxActiveLearners, 'active learners');
  if (messages.length === 0) return null;
  return (
    <div className="space-y-1 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
      {messages.map((m) => (
        <p key={m.text} className="flex items-center gap-2">
          {m.icon === 'clock' ? (
            <Clock className="size-4 shrink-0" aria-hidden />
          ) : (
            <AlertTriangle className="size-4 shrink-0" aria-hidden />
          )}
          {m.text}
          {m.icon === 'warn' && (
            <Link to={`/t/${slug}/settings`} className="underline">
              See plan
            </Link>
          )}
        </p>
      ))}
    </div>
  );
}

export function SuspendedNotice({ name, status }: { name: string; status: string }) {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-xl border border-red-200 bg-white p-6 text-center shadow-sm">
      <AlertTriangle className="mx-auto size-9 text-red-500" aria-hidden />
      <h1 className="mt-3 text-lg font-semibold">
        {name} is {status === 'cancelled' ? 'closed' : 'suspended'}
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        Please contact the school or the platform support team. Nothing has been deleted.
      </p>
      <div className="mt-4 flex justify-center gap-2">
        <Link
          to="/schools"
          className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 text-sm"
        >
          Other schools
        </Link>
        <Button variant="secondary" onClick={() => void logout()}>
          Sign out
        </Button>
      </div>
    </div>
  );
}
