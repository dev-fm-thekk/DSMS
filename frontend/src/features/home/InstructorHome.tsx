import { Car, MapPin } from 'lucide-react';
import { businessDate, dayRange } from '@dsms/shared';
import { Async } from '@/components/Async';
import { Badge, Card, EmptyState, PageHeader, StatusBadge } from '@/components/ui';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { formatDate, formatTime, humanize } from '@/lib/format';

export interface Lesson {
  id: string;
  lessonType: string;
  status: string;
  learnerId: string;
  learnerName: string;
  instructorName: string;
  vehicleName: string;
  startsAt: string;
  endsAt: string;
  pickupRequired: boolean;
  billingStatus: string;
}

/** The instructor's day: every lesson with time, learner, car and whether to pick them up. */
export function InstructorHome() {
  const { timezone } = useTenant();
  const day = businessDate(new Date(), timezone);
  const { start, end } = dayRange(day, timezone);
  const q = useSchoolQuery<{ data: Lesson[] }>(['lessons', 'today', day], '/lessons', { from: start.toISOString(), to: end.toISOString(), limit: 50 });
  return (
    <>
      <PageHeader title="Today" subtitle={formatDate(start, timezone)} />
      <Async query={q}>
        {(r) => {
          const lessons = [...r.data].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
          if (lessons.length === 0) return <EmptyState title="No lessons today" hint="Enjoy the break. New bookings appear here." />;
          return (
            <ul className="space-y-3">
              {lessons.map((l) => (
                <li key={l.id}>
                  <Card className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-lg font-semibold tabular-nums">
                        {formatTime(l.startsAt, timezone)} <span className="text-sm font-normal text-slate-500">to {formatTime(l.endsAt, timezone)}</span>
                      </p>
                      <StatusBadge status={l.status} />
                    </div>
                    <p className="font-medium">{l.learnerName}</p>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1"><Car className="size-4" aria-hidden />{l.vehicleName}</span>
                      <Badge tone="info">{humanize(l.lessonType)}</Badge>
                      {l.pickupRequired && <span className="inline-flex items-center gap-1 text-amber-700"><MapPin className="size-4" aria-hidden />Pick-up</span>}
                    </p>
                  </Card>
                </li>
              ))}
            </ul>
          );
        }}
      </Async>
    </>
  );
}
