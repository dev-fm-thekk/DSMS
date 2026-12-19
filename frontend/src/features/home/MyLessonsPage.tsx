import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button, Card, EmptyState, PageHeader, Spinner, StatusBadge } from '@/components/ui';
import { formatDateTime, humanize } from '@/lib/format';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { BookLessonDialog } from '@/features/schedule/BookLessonDialog';
import { LessonDialog } from '@/features/schedule/LessonDialog';
import { useChild } from './useChild';
import type { Lesson } from './InstructorHome';

/** A learner's (or parent's) lessons: what is coming up, what happened, and a way to book. */
export function MyLessonsPage() {
  const { timezone, can } = useTenant();
  const { child, picker, empty, loading } = useChild();
  const [booking, setBooking] = useState(false);
  const [open, setOpen] = useState<Lesson | null>(null);
  const q = useSchoolQuery<{ data: Lesson[] }>(
    ['lessons', 'mine', child?.id],
    '/lessons',
    { learnerId: child?.id, limit: 50 },
    { enabled: !!child },
  );
  if (loading) return <Spinner />;
  if (empty) return empty;
  const now = new Date().toISOString();
  const lessons = q.data?.data ?? [];
  const upcoming = lessons
    .filter((l) => l.endsAt >= now && !['cancelled', 'no_show'].includes(l.status))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = lessons
    .filter((l) => !upcoming.includes(l))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const Row = ({ l }: { l: Lesson }) => (
    <li>
      <button className="w-full text-left" onClick={() => setOpen(l)}>
        <Card className="flex items-center justify-between gap-2 p-3">
          <span>
            <span className="block font-medium">{formatDateTime(l.startsAt, timezone)}</span>
            <span className="block text-xs text-slate-500">
              {humanize(l.lessonType)} · {l.instructorName} · {l.vehicleName}
            </span>
          </span>
          <StatusBadge status={l.status} />
        </Card>
      </button>
    </li>
  );
  return (
    <>
      <PageHeader
        title="Lessons"
        subtitle={child?.fullName}
        actions={
          can('lesson:book') &&
          child && (
            <Button onClick={() => setBooking(true)}>
              <Plus className="size-4" aria-hidden /> Book
            </Button>
          )
        }
      />
      {picker}
      {q.isPending ? (
        <Spinner />
      ) : (
        <div className="space-y-5">
          <section>
            <h2 className="mb-2 font-medium">Coming up</h2>
            {upcoming.length === 0 ? (
              <EmptyState title="Nothing booked" hint="Tap Book to pick a time." />
            ) : (
              <ul className="space-y-2">
                {upcoming.map((l) => (
                  <Row key={l.id} l={l} />
                ))}
              </ul>
            )}
          </section>
          {past.length > 0 && (
            <section>
              <h2 className="mb-2 font-medium">Earlier</h2>
              <ul className="space-y-2">
                {past.map((l) => (
                  <Row key={l.id} l={l} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      {booking && child && (
        <BookLessonDialog
          date={new Date().toISOString().slice(0, 10)}
          learnerId={child.id}
          selfService
          onClose={() => setBooking(false)}
        />
      )}
      {open && <LessonDialog lesson={open} onClose={() => setOpen(null)} />}
    </>
  );
}
