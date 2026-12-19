import { useState } from 'react';
import { Async } from '@/components/Async';
import { SelectField, TextField } from '@/components/forms';
import { Badge, Button, Card, EmptyState, PageHeader, StatusBadge } from '@/components/ui';
import { formatDateTime, humanize } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

interface Disruption {
  id: string;
  disruption_type: string;
  status: string;
  summary: string;
  created_at: string;
  total_impacts: number;
  pending_impacts: number;
}
interface Suggestion {
  vehicleId?: string;
  vehicleName?: string;
  instructorId?: string;
  instructorName?: string;
  resolution: string;
}
interface Impact {
  lesson_id: string;
  resolution: string;
  suggestion: Suggestion | null;
  learner_notified_at: string | null;
  starts_at: string;
  ends_at: string;
  lesson_status: string;
  instructor_id: string;
  vehicle_id: string;
  learner_name: string;
}
interface Detail extends Disruption {
  impacts: Impact[];
}
interface Named {
  id: string;
  name: string;
}

const iso = (pg: string) => pg.replace(' ', 'T');
const RESOLVED_LABEL: Record<string, string> = {
  instructor_reassigned: 'New instructor',
  vehicle_reassigned: 'New car',
  rescheduled: 'Moved to a new time',
  cancelled: 'Cancelled',
};

/** When a car breaks down or an instructor is away: the lessons that are now in trouble, and what to do with each. */
export function DisruptionsPage() {
  const [showAll, setShowAll] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useSchoolQuery<{ data: Disruption[] }>(['disruptions'], '/disruptions', { limit: 50 });
  return (
    <>
      <PageHeader
        title="Disruptions"
        subtitle="Lessons knocked out by a breakdown or an absence, waiting for a new plan"
      />
      <label className="mb-3 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4"
          checked={showAll}
          onChange={(e) => setShowAll(e.target.checked)}
        />{' '}
        Show sorted-out ones too
      </label>
      <Async query={q}>
        {({ data }) => {
          const rows = data.filter((d) => showAll || d.status !== 'resolved');
          if (rows.length === 0)
            return (
              <EmptyState
                title="Nothing to sort out"
                hint="Problems reported on a car or an instructor's leave that affect lessons appear here."
              />
            );
          return (
            <ul className="space-y-3">
              {rows.map((d) => (
                <li key={d.id}>
                  <Card>
                    <button
                      className="flex w-full items-start justify-between gap-3 text-left"
                      onClick={() => setOpenId(openId === d.id ? null : d.id)}
                      aria-expanded={openId === d.id}
                    >
                      <span>
                        <span className="block font-medium">{d.summary}</span>
                        <span className="block text-xs text-slate-500">
                          {humanize(d.disruption_type)} · {formatDateTime(iso(d.created_at))}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <StatusBadge status={d.status} />
                        <span className="mt-1 block text-xs text-slate-500">
                          {d.pending_impacts} of {d.total_impacts} to sort out
                        </span>
                      </span>
                    </button>
                    {openId === d.id && <DisruptionDetail id={d.id} />}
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

function DisruptionDetail({ id }: { id: string }) {
  const { timezone } = useTenant();
  const q = useSchoolQuery<Detail>(['disruption', id], `/disruptions/${id}`);
  const instructors = useSchoolQuery<{ data: (Named & { fullName: string })[] }>(
    ['instructors-pick'],
    '/instructors',
    { limit: 100 },
  );
  const vehicles = useSchoolQuery<{ data: { id: string; displayName: string; status: string }[] }>(
    ['vehicles-pick'],
    '/vehicles',
    { limit: 100 },
  );
  const apply = useSchoolAction({
    success: 'Done. The learners have been told.',
    refresh: [['disruption', id], ['disruptions'], ['schedule-day'], ['lessons']],
  });
  const nameOf = (list: { id: string; label: string }[], x: string) =>
    list.find((i) => i.id === x)?.label ?? '';
  const people = (instructors.data?.data ?? []).map((i) => ({ id: i.id, label: i.fullName }));
  const cars = (vehicles.data?.data ?? []).map((v) => ({ id: v.id, label: v.displayName }));

  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <Async query={q}>
        {(d) => {
          const pending = d.impacts.filter((i) => i.resolution === 'pending');
          const withSuggestion = pending.filter((i) => i.suggestion);
          return (
            <div className="space-y-3">
              {withSuggestion.length > 0 && (
                <div className="flex flex-wrap items-center gap-3 rounded-lg bg-brand/5 p-3">
                  <p className="text-sm">
                    {withSuggestion.length} lesson{withSuggestion.length > 1 ? 's have' : ' has'} a
                    suggested fix.
                  </p>
                  <Button
                    loading={apply.isPending}
                    onClick={() =>
                      apply.mutate({
                        path: `/disruptions/${id}/apply`,
                        body: { applySuggestions: true },
                      })
                    }
                  >
                    Accept all suggestions
                  </Button>
                </div>
              )}
              <ul className="space-y-2">
                {d.impacts.map((i) => (
                  <li key={i.lesson_id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{i.learner_name}</p>
                        <p className="text-sm text-slate-600">
                          {formatDateTime(iso(i.starts_at), timezone)} ·{' '}
                          {nameOf(people, i.instructor_id)} · {nameOf(cars, i.vehicle_id)}
                        </p>
                      </div>
                      {i.resolution !== 'pending' ? (
                        <Badge tone="good">
                          {RESOLVED_LABEL[i.resolution] ?? humanize(i.resolution)}
                        </Badge>
                      ) : (
                        <Badge tone="warn">Needs a plan</Badge>
                      )}
                    </div>
                    {i.resolution === 'pending' && (
                      <ImpactActions
                        impact={i}
                        disruptionId={id}
                        people={people}
                        cars={cars.filter((c) => c.id !== i.vehicle_id)}
                        busy={apply.isPending}
                        run={(action) =>
                          apply.mutate({
                            path: `/disruptions/${id}/apply`,
                            body: { actions: [action] },
                          })
                        }
                      />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          );
        }}
      </Async>
    </div>
  );
}

type Choice = 'suggested' | 'car' | 'instructor' | 'time' | 'cancel';

function ImpactActions({
  impact,
  people,
  cars,
  busy,
  run,
}: {
  impact: Impact;
  disruptionId: string;
  people: { id: string; label: string }[];
  cars: { id: string; label: string }[];
  busy: boolean;
  run: (action: object) => void;
}) {
  const s = impact.suggestion;
  const [choice, setChoice] = useState<Choice>(s ? 'suggested' : 'car');
  const [carId, setCarId] = useState('');
  const [personId, setPersonId] = useState('');
  const [when, setWhen] = useState('');
  const [reason, setReason] = useState('');
  const minutes = Math.round(
    (new Date(iso(impact.ends_at)).getTime() - new Date(iso(impact.starts_at)).getTime()) / 60000,
  );
  const lessonId = impact.lesson_id;

  const submit = () => {
    if (choice === 'suggested' && s) {
      return run({
        lessonId,
        resolution: s.resolution,
        vehicleId: s.vehicleId,
        instructorId: s.instructorId,
      });
    }
    if (choice === 'car')
      return run({ lessonId, resolution: 'vehicle_reassigned', vehicleId: carId });
    if (choice === 'instructor')
      return run({ lessonId, resolution: 'instructor_reassigned', instructorId: personId });
    if (choice === 'time') {
      const start = new Date(when);
      return run({
        lessonId,
        resolution: 'rescheduled',
        startsAt: start.toISOString(),
        endsAt: new Date(start.getTime() + minutes * 60000).toISOString(),
      });
    }
    return run({ lessonId, resolution: 'cancelled', reason: reason.trim() || undefined });
  };
  const ready =
    choice === 'suggested' ||
    choice === 'cancel' ||
    (choice === 'car' && carId) ||
    (choice === 'instructor' && personId) ||
    (choice === 'time' && when);

  return (
    <form
      className="mt-3 grid gap-2 sm:grid-cols-[12rem_1fr_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <SelectField label="What to do" value={choice} onChange={(v) => setChoice(v as Choice)}>
        {s && <option value="suggested">Use the suggestion</option>}
        <option value="car">Use another car</option>
        <option value="instructor">Use another instructor</option>
        <option value="time">Move to another time</option>
        <option value="cancel">Cancel the lesson</option>
      </SelectField>
      <div>
        {choice === 'suggested' && s && (
          <p className="text-sm text-slate-700">
            {s.vehicleName ? `Car: ${s.vehicleName}` : ''}
            {s.instructorName ? ` Instructor: ${s.instructorName}` : ''}
          </p>
        )}
        {choice === 'car' && (
          <SelectField label="Which car" value={carId} onChange={setCarId}>
            <option value="">Choose…</option>
            {cars.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </SelectField>
        )}
        {choice === 'instructor' && (
          <SelectField label="Which instructor" value={personId} onChange={setPersonId}>
            <option value="">Choose…</option>
            {people
              .filter((p) => p.id !== impact.instructor_id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
          </SelectField>
        )}
        {choice === 'time' && (
          <TextField
            label={`New start (${minutes} minute lesson)`}
            type="datetime-local"
            value={when}
            onChange={setWhen}
          />
        )}
        {choice === 'cancel' && (
          <TextField label="Reason (the learner sees this)" value={reason} onChange={setReason} />
        )}
      </div>
      <Button type="submit" loading={busy} disabled={!ready}>
        Do this
      </Button>
    </form>
  );
}
