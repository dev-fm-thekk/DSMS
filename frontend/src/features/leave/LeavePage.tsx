import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { businessDate, dayRange } from '@dsms/shared';
import { Async } from '@/components/Async';
import { SelectField, TextField, TextareaField } from '@/components/forms';
import { Button, Card, EmptyState, Modal, PageHeader, StatusBadge } from '@/components/ui';
import { formatDate, humanize } from '@/lib/format';
import { useSchoolAction, useSchoolList } from '@/lib/hooks';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

interface Leave {
  id: string;
  instructorId: string;
  instructorName: string;
  leaveType: string;
  status: string;
  startsAt: string;
  endsAt: string;
  reason: string | null;
}
interface Decided {
  disruptionId: string | null;
  impactedLessonCount: number;
}

const TYPES = ['sick', 'casual', 'planned', 'emergency', 'other'];

/**
 * Days an instructor is away. The office marks someone away (it is approved straight away, and the lessons that clash
 * are listed for a new plan); an instructor can ask for time off, and a manager decides.
 */
export function LeavePage() {
  const { slug, can, timezone } = useTenant();
  const [open, setOpen] = useState(false);
  const [affected, setAffected] = useState<{ name: string; count: number } | null>(null);
  const list = useSchoolList<Leave>(['leaves'], '/leaves', { limit: 50 });
  const act = useSchoolAction({ refresh: [['leaves'], ['disruptions'], ['schedule-day']] });
  const decide = can('leave:decide');
  const rows = list.rows;
  const pending = rows.filter((l) => l.status === 'pending');
  const others = rows.filter((l) => l.status !== 'pending');

  const approve = (l: Leave) =>
    act.mutate(
      { path: `/leaves/${l.id}/approve`, body: {} },
      {
        onSuccess: (r) =>
          setAffected({ name: l.instructorName, count: (r as Decided).impactedLessonCount ?? 0 }),
      },
    );

  const Row = ({ l }: { l: Leave }) => (
    <li>
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3">
        <div>
          <p className="font-medium">
            {l.instructorName}{' '}
            <span className="font-normal text-slate-500">· {humanize(l.leaveType)}</span>
          </p>
          <p className="text-sm text-slate-600">
            {formatDate(l.startsAt, timezone)}
            {formatDate(l.startsAt, timezone) !==
              formatDate(new Date(new Date(l.endsAt).getTime() - 1), timezone) &&
              ` to ${formatDate(new Date(new Date(l.endsAt).getTime() - 1), timezone)}`}
            {l.reason ? ` · ${l.reason}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={l.status} />
          {decide && l.status === 'pending' && (
            <>
              <Button size="sm" loading={act.isPending} onClick={() => approve(l)}>
                Approve
              </Button>
              <Button
                size="sm"
                variant="secondary"
                loading={act.isPending}
                onClick={() => act.mutate({ path: `/leaves/${l.id}/reject`, body: {} })}
              >
                Reject
              </Button>
            </>
          )}
          {['pending', 'approved'].includes(l.status) && new Date(l.endsAt) > new Date() && (
            <Button
              size="sm"
              variant="ghost"
              loading={act.isPending}
              onClick={() => act.mutate({ path: `/leaves/${l.id}/cancel` })}
            >
              Cancel
            </Button>
          )}
        </div>
      </Card>
    </li>
  );

  return (
    <>
      <PageHeader
        title="Leave"
        subtitle={
          decide
            ? 'Who is away, and requests waiting for a decision'
            : can('leave:request')
              ? 'Your time off'
              : 'Who is away'
        }
        actions={
          (decide || can('leave:request')) && (
            <Button onClick={() => setOpen(true)}>
              <Plus className="size-4" aria-hidden />{' '}
              {decide ? 'Mark someone away' : 'Ask for leave'}
            </Button>
          )
        }
      />
      {affected && (
        <Card className="mb-4 border-amber-200 bg-amber-50">
          <p className="text-sm">
            {affected.name} is marked away.{' '}
            {affected.count > 0 ? (
              <>
                <strong>
                  {affected.count} lesson{affected.count > 1 ? 's' : ''}
                </strong>{' '}
                {affected.count > 1 ? 'now need' : 'now needs'} a new plan.{' '}
                <Link to={`/t/${slug}/disruptions`} className="font-medium text-brand underline">
                  Sort them out
                </Link>
              </>
            ) : (
              'No lessons were booked for those days.'
            )}
          </p>
        </Card>
      )}
      <Async query={list.query}>
        {() =>
          rows.length === 0 ? (
            <EmptyState
              title="No leave recorded"
              hint={
                decide
                  ? 'Mark someone away and the lessons that clash are listed for a new plan.'
                  : 'Ask for the days you need off.'
              }
            />
          ) : (
            <div className="space-y-5">
              {pending.length > 0 && (
                <section>
                  <h2 className="mb-2 font-medium">Waiting for a decision</h2>
                  <ul className="space-y-2">
                    {pending.map((l) => (
                      <Row key={l.id} l={l} />
                    ))}
                  </ul>
                </section>
              )}
              {others.length > 0 && (
                <section>
                  <h2 className="mb-2 font-medium">
                    {pending.length > 0 ? 'Everything else' : 'All leave'}
                  </h2>
                  <ul className="space-y-2">
                    {others.map((l) => (
                      <Row key={l.id} l={l} />
                    ))}
                  </ul>
                </section>
              )}
              {list.hasMore && (
                <div className="text-center">
                  <Button variant="secondary" loading={list.loadingMore} onClick={list.more}>
                    Load more
                  </Button>
                </div>
              )}
            </div>
          )
        }
      </Async>
      {open && (
        <LeaveForm
          today={businessDate(new Date(), timezone)}
          timezone={timezone}
          decide={decide}
          onClose={() => setOpen(false)}
          onDone={(name, count) => count !== null && setAffected({ name, count })}
          range={dayRange}
        />
      )}
    </>
  );
}

function LeaveForm({
  today,
  timezone,
  decide,
  onClose,
  onDone,
  range,
}: {
  today: string;
  timezone: string;
  decide: boolean;
  onClose: () => void;
  onDone: (name: string, count: number | null) => void;
  range: typeof dayRange;
}) {
  const people = useSchoolQuery<{ data: { id: string; fullName: string; status: string }[] }>(
    ['instructors-pick'],
    '/instructors',
    { limit: 100 },
    { enabled: decide },
  );
  const [who, setWho] = useState('');
  const [type, setType] = useState(decide ? 'sick' : 'casual');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [reason, setReason] = useState('');
  const create = useSchoolAction<Leave>({ refresh: [['leaves'], ['schedule-day']] });
  const approve = useSchoolAction<Decided>({
    refresh: [['leaves'], ['disruptions'], ['schedule-day']],
  });
  const busy = create.isPending || approve.isPending;

  return (
    <Modal open onClose={onClose} title={decide ? 'Mark someone away' : 'Ask for leave'}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const body = {
            ...(decide ? { instructorId: who } : {}),
            leaveType: type,
            startsAt: range(from, timezone).start.toISOString(),
            endsAt: range(to, timezone).end.toISOString(),
            reason: reason.trim() || undefined,
          };
          create.mutate(
            { path: '/leaves', body },
            {
              onSuccess: (leave) => {
                if (!decide) {
                  onDone(leave.instructorName, null);
                  return onClose();
                }
                // the office is recording a fact (someone is sick), so it is approved at once
                approve.mutate(
                  { path: `/leaves/${leave.id}/approve`, body: {} },
                  {
                    onSuccess: (r) => {
                      onDone(leave.instructorName, r.impactedLessonCount ?? 0);
                      onClose();
                    },
                  },
                );
              },
            },
          );
        }}
      >
        {decide && (
          <Async query={people}>
            {(p) => (
              <SelectField label="Who" value={who} onChange={setWho}>
                <option value="">Choose…</option>
                {p.data
                  .filter((i) => i.status === 'active')
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.fullName}
                    </option>
                  ))}
              </SelectField>
            )}
          </Async>
        )}
        <SelectField label="Why" value={type} onChange={setType}>
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {humanize(t)}
            </option>
          ))}
        </SelectField>
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="From"
            type="date"
            min={today}
            required
            value={from}
            onChange={(v) => {
              setFrom(v);
              if (v > to) setTo(v);
            }}
          />
          <TextField
            label="To (including)"
            type="date"
            min={from}
            required
            value={to}
            onChange={setTo}
          />
        </div>
        <TextareaField label="Note (optional)" value={reason} onChange={setReason} />
        {decide && (
          <p className="text-xs text-slate-500">
            It is approved straight away. Lessons that clash are listed so you can move them.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={decide && !who}>
            {decide ? 'Mark away' : 'Send request'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
