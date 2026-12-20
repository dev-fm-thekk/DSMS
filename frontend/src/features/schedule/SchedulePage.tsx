import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { businessDate } from '@dsms/shared';
import { Async } from '@/components/Async';
import { Button, Card, EmptyState, PageHeader, StatusBadge } from '@/components/ui';
import { TextField } from '@/components/forms';
import { formatDate, formatTime, humanize } from '@/lib/format';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import type { Lesson } from '@/features/home/InstructorHome';
import { BookLessonDialog } from './BookLessonDialog';
import { LessonDialog } from './LessonDialog';

interface ClassItem {
  id: string;
  classType: string;
  startsAt: string;
  endsAt: string;
  instructorName?: string;
  title?: string | null;
}
interface Leave {
  id: string;
  instructor_id: string;
  instructor_name: string | null;
  leave_type: string;
}
interface Day {
  date: string;
  lessons: Lesson[];
  leaves: Leave[];
  classes: ClassItem[];
}

const shift = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export function SchedulePage() {
  const { timezone, can } = useTenant();
  const [date, setDate] = useState(() => businessDate(new Date(), timezone));
  const [booking, setBooking] = useState(false);
  const [open, setOpen] = useState<Lesson | null>(null);
  const q = useSchoolQuery<Day>(['schedule-day', date], '/scheduling/day', { date });

  return (
    <>
      <PageHeader
        title="Schedule"
        subtitle={formatDate(`${date}T12:00:00Z`, timezone)}
        actions={
          can('lesson:book') && (
            <Button onClick={() => setBooking(true)}>
              <Plus className="size-4" aria-hidden /> Book a lesson
            </Button>
          )
        }
      />
      <div className="mb-4 flex items-end gap-2">
        <Button
          variant="secondary"
          aria-label="Previous day"
          onClick={() => setDate(shift(date, -1))}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <TextField label="Day" type="date" value={date} onChange={(v) => v && setDate(v)} />
        <Button variant="secondary" aria-label="Next day" onClick={() => setDate(shift(date, 1))}>
          <ChevronRight className="size-4" />
        </Button>
        <Button variant="ghost" onClick={() => setDate(businessDate(new Date(), timezone))}>
          Today
        </Button>
      </div>
      <Async query={q}>
        {(d) => {
          const byInstructor = new Map<string, Lesson[]>();
          for (const l of [...d.lessons].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
            if (l.status === 'cancelled') continue;
            byInstructor.set(l.instructorName, [...(byInstructor.get(l.instructorName) ?? []), l]);
          }
          const cancelled = d.lessons.filter((l) => l.status === 'cancelled').length;
          if (byInstructor.size === 0 && d.classes.length === 0)
            return (
              <EmptyState title="Nothing scheduled" hint="Book a lesson, or pick another day." />
            );
          return (
            <div className="space-y-4">
              {d.classes.length > 0 && (
                <Card>
                  <h2 className="mb-2 font-medium">Classes</h2>
                  <ul className="space-y-1 text-sm">
                    {d.classes.map((c) => (
                      <li key={c.id}>
                        {formatTime(c.startsAt, timezone)} to {formatTime(c.endsAt, timezone)} ·{' '}
                        {humanize(c.classType)}
                        {c.title ? ` · ${c.title}` : ''}
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {[...byInstructor].map(([name, lessons]) => (
                  <Card key={name}>
                    <h2 className="mb-2 font-medium">{name}</h2>
                    <ul className="space-y-2">
                      {lessons.map((l) => (
                        <li key={l.id}>
                          <button
                            onClick={() => setOpen(l)}
                            className="group flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 border-l-[3px] border-l-brand bg-white p-2.5 text-left transition-[background-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:bg-slate-50 hover:shadow-sm active:translate-y-0"
                          >
                            <span>
                              <span className="block text-sm font-medium">
                                {formatTime(l.startsAt, timezone)} · {l.learnerName}
                              </span>
                              <span className="block text-xs text-slate-500">
                                {humanize(l.lessonType)} · {l.vehicleName}
                              </span>
                            </span>
                            <StatusBadge status={l.status} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </Card>
                ))}
              </div>
              {d.leaves.length > 0 && (
                <p className="text-sm text-slate-500">
                  On leave: {d.leaves.map((l) => l.instructor_name ?? 'An instructor').join(', ')}
                </p>
              )}
              {cancelled > 0 && (
                <p className="text-sm text-slate-500">
                  {cancelled} cancelled lesson{cancelled > 1 ? 's' : ''} not shown.
                </p>
              )}
            </div>
          );
        }}
      </Async>
      {booking && <BookLessonDialog date={date} onClose={() => setBooking(false)} />}
      {open && <LessonDialog lesson={open} onClose={() => setOpen(null)} />}
    </>
  );
}
