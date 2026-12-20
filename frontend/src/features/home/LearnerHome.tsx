import { clsx } from 'clsx';
import { CalendarClock, GraduationCap, IdCard, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Async } from '@/components/Async';
import { Badge, Card, EmptyState, MoneyText, PageHeader, StatusBadge } from '@/components/ui';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { formatDateTime, humanize } from '@/lib/format';
import type { Lesson } from './InstructorHome';

interface MyLearner {
  id: string;
  code: string;
  fullName: string;
  status: string;
}

/** The learner's and the parent's home. A parent with several children picks one at the top. */
export function LearnerHome() {
  const { experience } = useTenant();
  const mine = useSchoolQuery<{ learners: MyLearner[] }>(['me', 'learners'], '/me/learners');
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <Async query={mine}>
      {({ learners }) => {
        if (learners.length === 0)
          return (
            <EmptyState
              title="No learner is linked to your login"
              hint={
                experience === 'guardian'
                  ? 'Ask the school to link you to your child.'
                  : 'Ask the school to link your phone number to your profile.'
              }
            />
          );
        const learner = learners.find((l) => l.id === picked) ?? learners[0]!;
        return (
          <>
            <PageHeader
              title={
                experience === 'guardian'
                  ? learner.fullName
                  : `Hello, ${learner.fullName.split(' ')[0]}`
              }
              subtitle={`${learner.code} · ${humanize(learner.status)}`}
            />
            {learners.length > 1 && (
              <div
                role="group"
                aria-label="Child"
                className="-mt-2 mb-4 flex gap-2 overflow-x-auto"
              >
                {learners.map((l) => (
                  <button
                    key={l.id}
                    aria-pressed={l.id === learner.id}
                    onClick={() => setPicked(l.id)}
                    className={clsx(
                      'min-h-10 shrink-0 rounded-full border px-4 text-sm transition-colors duration-150',
                      l.id === learner.id
                        ? 'border-brand bg-brand text-white'
                        : 'border-slate-300 bg-white',
                    )}
                  >
                    {l.fullName}
                  </button>
                ))}
              </div>
            )}
            <div className="space-y-3">
              <NextLesson learnerId={learner.id} />
              <CourseCountdown learnerId={learner.id} />
              <Money learnerId={learner.id} />
              <LicenceStatus learnerId={learner.id} />
            </div>
          </>
        );
      }}
    </Async>
  );
}

function NextLesson({ learnerId }: { learnerId: string }) {
  const { timezone } = useTenant();
  // fixed for the life of the card: a filter that changed on every render would ask the server again and again
  const [now] = useState(() => new Date().toISOString());
  const q = useSchoolQuery<{ data: Lesson[] }>(['lessons', 'next', learnerId], '/lessons', {
    learnerId,
    status: 'scheduled',
    from: now,
    limit: 10,
  });
  return (
    <Card>
      <h2 className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-500">
        <CalendarClock className="size-4 text-slate-400" aria-hidden />
        Next lesson
      </h2>
      <Async query={q}>
        {(r) => {
          const next = [...r.data].sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0];
          if (!next) return <p className="text-sm text-slate-600">No lesson booked yet.</p>;
          return (
            <>
              <p className="text-lg font-semibold">{formatDateTime(next.startsAt, timezone)}</p>
              <p className="text-sm text-slate-600">
                {humanize(next.lessonType)} with {next.instructorName} · {next.vehicleName}
                {next.pickupRequired ? ' · pick-up' : ''}
              </p>
            </>
          );
        }}
      </Async>
    </Card>
  );
}

interface EnrollmentRow {
  id: string;
  code: string;
  status: string;
  course: { name: string };
}
interface Usage {
  items: {
    component: string;
    total: number | null;
    consumed: number;
    booked: number;
    remaining: number | null;
  }[];
}

function CourseCountdown({ learnerId }: { learnerId: string }) {
  const list = useSchoolQuery<{ data: EnrollmentRow[] }>(
    ['enrollments', learnerId],
    '/enrollments',
    { learnerId, status: 'active', limit: 5 },
  );
  const first = list.data?.data[0];
  const usage = useSchoolQuery<Usage>(
    ['enrollments', 'usage', first?.id],
    `/enrollments/${first?.id}/usage`,
    undefined,
    { enabled: !!first },
  );
  return (
    <Card>
      <h2 className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-500">
        <GraduationCap className="size-4 text-slate-400" aria-hidden />
        My course
      </h2>
      <Async query={list}>
        {(r) => {
          const e = r.data[0];
          if (!e) return <p className="text-sm text-slate-600">No active course.</p>;
          const lessons = usage.data?.items.find((i) => i.component === 'practical_lesson');
          return (
            <>
              <p className="font-medium">{e.course.name}</p>
              {lessons && lessons.total !== null && (
                <>
                  <p className="mt-1 text-sm text-slate-600">
                    {lessons.consumed} of {lessons.total} lessons taken
                    {lessons.booked ? `, ${lessons.booked} booked` : ''}
                  </p>
                  <div
                    className="mt-2 h-2 rounded-full bg-slate-100"
                    role="progressbar"
                    aria-valuenow={lessons.consumed}
                    aria-valuemin={0}
                    aria-valuemax={lessons.total}
                  >
                    <div
                      className="anim-grow h-2 rounded-full bg-brand"
                      style={{
                        width: `${Math.min(100, Math.round((100 * lessons.consumed) / Math.max(1, lessons.total)))}%`,
                      }}
                    />
                  </div>
                </>
              )}
            </>
          );
        }}
      </Async>
    </Card>
  );
}

interface BillingSummary {
  balancePaise: number;
  dueNowPaise: number;
  paidPaise: number;
}

function Money({ learnerId }: { learnerId: string }) {
  const q = useSchoolQuery<BillingSummary>(
    ['billing', learnerId],
    `/billing/learners/${learnerId}/summary`,
  );
  return (
    <Card>
      <h2 className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-500">
        <Wallet className="size-4 text-slate-400" aria-hidden />
        Fees
      </h2>
      <Async query={q}>
        {(s) =>
          s.balancePaise === 0 ? (
            <p className="text-sm text-slate-600">
              Nothing to pay. <Badge tone="good">All clear</Badge>
            </p>
          ) : (
            <>
              <p className="text-2xl font-semibold">
                <MoneyText
                  paise={s.dueNowPaise}
                  className={s.dueNowPaise > 0 ? 'text-red-600' : undefined}
                />{' '}
                <span className="text-sm font-normal text-slate-500">due now</span>
              </p>
              <p className="text-sm text-slate-600">
                <MoneyText paise={s.balancePaise} /> still to pay in all,{' '}
                <MoneyText paise={s.paidPaise} /> paid so far
              </p>
            </>
          )
        }
      </Async>
    </Card>
  );
}

interface Journey {
  id: string;
  stage: string;
  licenceClass: string;
  nextTestAt: string | null;
}

function LicenceStatus({ learnerId }: { learnerId: string }) {
  const { timezone } = useTenant();
  const q = useSchoolQuery<{ data: Journey[] }>(['licensing', learnerId], '/licensing/journeys', {
    learnerId,
  });
  return (
    <Card>
      <h2 className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-500">
        <IdCard className="size-4 text-slate-400" aria-hidden />
        Licence
      </h2>
      <Async query={q}>
        {(r) => {
          const j = r.data[0];
          if (!j)
            return (
              <p className="text-sm text-slate-600">
                The school will start your licence journey when you join.
              </p>
            );
          return (
            <>
              <p className="flex items-center gap-2">
                <StatusBadge status={j.stage} />
              </p>
              {j.nextTestAt && (
                <p className="mt-1 text-sm text-slate-600">
                  Test on {formatDateTime(j.nextTestAt, timezone)}
                </p>
              )}
            </>
          );
        }}
      </Async>
    </Card>
  );
}
