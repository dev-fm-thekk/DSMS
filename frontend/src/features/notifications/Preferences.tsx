import { useState } from 'react';
import { Button, Card } from '@/components/ui';
import { humanize } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { useTenant } from '@/features/tenant/TenantContext';

interface Pref {
  type: string;
  channel: string;
  enabled: boolean;
}

/** Messages worth choosing about, grouped by who normally gets them. Anything not listed here stays on. */
const GROUPS: { title: string; staff?: boolean; types: [string, string][] }[] = [
  {
    title: 'Lessons',
    types: [
      ['lesson_booked', 'A lesson is booked'],
      ['lesson_rescheduled', 'A lesson is moved'],
      ['lesson_cancelled', 'A lesson is cancelled'],
      ['lesson_reminder', 'A reminder before a lesson'],
      ['lesson_report_published', "The instructor's notes after a lesson"],
    ],
  },
  {
    title: 'Fees',
    types: [
      ['invoice_issued', 'A bill is issued'],
      ['payment_received', 'A payment is received'],
      ['payment_due', 'A payment is due'],
      ['payment_overdue', 'A payment is overdue'],
    ],
  },
  {
    title: 'Licence',
    types: [
      ['rto_test_reminder', 'A licence test is coming up'],
      ['rto_test_result', 'A test result'],
      ['ll_expiring', 'A learner licence is about to expire'],
    ],
  },
  {
    title: 'For the school',
    staff: true,
    types: [
      ['enquiry_follow_up_due', 'An enquiry needs a call back'],
      ['vehicle_breakdown_reported', 'A car breaks down'],
      ['vehicle_document_expiring', "A car's paper is about to expire"],
      ['vehicle_service_due', 'A car is due for service'],
      ['leave_request_submitted', 'An instructor asks for leave'],
      ['traffic_fine_recorded', 'A traffic fine is recorded'],
    ],
  },
];
const CHANNELS: [string, string][] = [
  ['in_app', 'In the app'],
  ['sms', 'By text'],
];

export function Preferences({ saved }: { saved: Pref[] }) {
  const { experience } = useTenant();
  const staff = experience === 'staff';
  const [off, setOff] = useState<Set<string>>(
    () => new Set(saved.filter((p) => !p.enabled).map((p) => `${p.type}:${p.channel}`)),
  );
  const act = useSchoolAction({ success: 'Saved', refresh: [['notification-preferences']] });
  const groups = GROUPS.filter((g) => !g.staff || staff);
  const toggle = (key: string) =>
    setOff((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const preferences = groups
          .flatMap((g) => g.types)
          .flatMap(([type]) =>
            CHANNELS.map(([channel]) => ({
              type,
              channel,
              enabled: !off.has(`${type}:${channel}`),
            })),
          );
        act.mutate({ method: 'put', path: '/notification-preferences', body: { preferences } });
      }}
    >
      {groups.map((g) => (
        <Card key={g.title}>
          <h2 className="mb-2 font-medium">{g.title}</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr>
                <th className="py-1 font-normal">Tell me when…</th>
                {CHANNELS.map(([c, label]) => (
                  <th key={c} className="w-24 py-1 text-center font-normal">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {g.types.map(([type, label]) => (
                <tr key={type}>
                  <td className="py-2">{label}</td>
                  {CHANNELS.map(([channel]) => (
                    <td key={channel} className="py-2 text-center">
                      <input
                        type="checkbox"
                        className="size-5"
                        aria-label={`${label}: ${humanize(channel)}`}
                        checked={!off.has(`${type}:${channel}`)}
                        onChange={() => toggle(`${type}:${channel}`)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ))}
      <p className="text-xs text-slate-500">
        Anything you untick is not sent to you. Messages that are not listed here are always sent.
      </p>
      <Button type="submit" loading={act.isPending}>
        Save
      </Button>
    </form>
  );
}
