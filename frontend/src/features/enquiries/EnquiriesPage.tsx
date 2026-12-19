import { AlarmClock, Plus } from 'lucide-react';
import { useState } from 'react';
import { clsx } from 'clsx';
import type { Enquiry } from '@dsms/shared';
import { Async } from '@/components/Async';
import { DataTable } from '@/components/DataTable';
import { Select, SelectField, Tabs, TextField } from '@/components/forms';
import { Badge, Button, Card, Modal, PageHeader, Stat, StatusBadge } from '@/components/ui';
import { formatDate, humanize } from '@/lib/format';
import { useSchoolAction, useSchoolList } from '@/lib/hooks';
import { sameNumberNote } from '@/features/learners/sameNumber';
import { toast } from '@/lib/toast';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { EnquiryDetailModal } from './EnquiryDetail';

const COLUMNS = ['new', 'contacted', 'follow_up', 'trial_scheduled', 'trial_completed'] as const;
export const SOURCES = [
  'phone_call',
  'walk_in',
  'whatsapp',
  'website',
  'referral',
  'social_media',
  'existing_learner',
  'other',
];
interface Summary {
  open: number;
  overdueFollowUps: number;
  dueToday: number;
  unassigned: number;
  last30Days: { created: number; converted: number };
}

export function EnquiriesPage() {
  const { can } = useTenant();
  const [view, setView] = useState<'open' | 'closed'>('open');
  const [filter, setFilter] = useState<'' | 'overdue' | 'today' | 'me'>('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const summary = useSchoolQuery<Summary>(['enquiry-summary'], '/enquiries/summary');
  const list = useSchoolList<Enquiry>(['enquiries', view], '/enquiries', {
    open: view === 'open' ? 'true' : 'false',
    followUp: filter === 'overdue' || filter === 'today' ? filter : undefined,
    assignedTo: filter === 'me' ? 'me' : undefined,
    limit: 100,
  });

  return (
    <>
      <PageHeader
        title="Enquiries"
        actions={
          can('enquiry:write') && (
            <Button onClick={() => setAdding(true)}>
              <Plus className="size-4" aria-hidden /> Add enquiry
            </Button>
          )
        }
      />
      <Async query={summary}>
        {(s) => (
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Open" value={s.open} />
            <Stat
              label="Overdue follow-ups"
              value={s.overdueFollowUps}
              tone={s.overdueFollowUps ? 'bad' : undefined}
            />
            <Stat label="Follow up today" value={s.dueToday} />
            <Stat
              label="Last 30 days"
              value={`${s.last30Days.converted} of ${s.last30Days.created}`}
              hint="joined"
            />
          </div>
        )}
      </Async>
      <Tabs
        tabs={[
          { id: 'open', label: 'Pipeline' },
          { id: 'closed', label: 'Joined or lost' },
        ]}
        value={view}
        onChange={setView}
      />
      {view === 'open' && (
        <Select
          aria-label="Show"
          value={filter}
          onChange={(e) => setFilter(e.target.value as typeof filter)}
          className="mb-3 w-52"
        >
          <option value="">Everyone's enquiries</option>
          <option value="me">Mine</option>
          <option value="overdue">Overdue follow-up</option>
          <option value="today">Follow up today</option>
        </Select>
      )}
      <Async query={list.query}>
        {() =>
          view === 'open' ? (
            <div className="grid gap-3 lg:grid-cols-5">
              {COLUMNS.map((c) => {
                const rows = list.rows.filter((e) => e.status === c);
                return (
                  <section key={c} aria-label={humanize(c)} className="rounded-xl bg-slate-100 p-2">
                    <h2 className="mb-2 flex justify-between px-1 text-sm font-medium text-slate-700">
                      {humanize(c)}
                      <span className="text-slate-500">{rows.length}</span>
                    </h2>
                    <ul className="space-y-2">
                      {rows.map((e) => (
                        <li key={e.id}>
                          <button
                            onClick={() => setOpenId(e.id)}
                            className={clsx(
                              'block min-h-11 w-full rounded-lg bg-white p-3 text-left shadow-sm hover:shadow',
                              e.isOverdue && 'ring-1 ring-red-300',
                            )}
                          >
                            <span className="block font-medium">{e.fullName}</span>
                            <span className="block text-xs text-slate-500">
                              {e.phone}
                              {e.interestedCourse ? ` · ${e.interestedCourse.name}` : ''}
                            </span>
                            {e.nextFollowUpAt && (
                              <span
                                className={clsx(
                                  'mt-1 inline-flex items-center gap-1 text-xs',
                                  e.isOverdue ? 'text-red-600' : 'text-slate-500',
                                )}
                              >
                                <AlarmClock className="size-3" aria-hidden />{' '}
                                {formatDate(e.nextFollowUpAt)}
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                      {rows.length === 0 && (
                        <li className="px-1 py-3 text-xs text-slate-400">Empty</li>
                      )}
                    </ul>
                  </section>
                );
              })}
            </div>
          ) : (
            <DataTable
              rows={list.rows}
              rowKey={(e) => e.id}
              empty="Nothing here yet."
              onRowClick={(e) => setOpenId(e.id)}
              columns={[
                { header: 'Name', cell: (e) => <span className="font-medium">{e.fullName}</span> },
                { header: 'Phone', cell: (e) => e.phone },
                { header: 'Result', cell: (e) => <StatusBadge status={e.status} /> },
                { header: 'Why lost', cell: (e) => (e.lostReason ? humanize(e.lostReason) : '') },
                { header: 'Date', cell: (e) => formatDate(e.convertedAt ?? e.updatedAt) },
              ]}
            />
          )
        }
      </Async>
      {list.hasMore && (
        <div className="mt-3 text-center">
          <Button variant="secondary" loading={list.loadingMore} onClick={list.more}>
            Load more
          </Button>
        </div>
      )}
      {openId && <EnquiryDetailModal id={openId} onClose={() => setOpenId(null)} />}
      {adding && (
        <AddEnquiry
          onClose={() => setAdding(false)}
          onCreated={(id) => {
            setAdding(false);
            setOpenId(id);
          }}
        />
      )}
    </>
  );
}

interface Course {
  id: string;
  name: string;
}

function AddEnquiry({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const courses = useSchoolQuery<{ courses: Course[] }>(['courses-pick'], '/courses');
  const [f, setF] = useState({
    fullName: '',
    phone: '',
    source: 'walk_in',
    interestedCourseId: '',
    notes: '',
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const action = useSchoolAction<{
    id: string;
    possibleDuplicates: { fullName: string; code: string }[];
  }>({ success: 'Enquiry added' });
  return (
    <Modal open onClose={onClose} title="Add an enquiry">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          action.mutate(
            {
              path: '/enquiries',
              body: {
                fullName: f.fullName.trim(),
                phone: f.phone.trim(),
                source: f.source,
                interestedCourseId: f.interestedCourseId || null,
                notes: f.notes.trim() || null,
              },
            },
            {
              onSuccess: (r) => {
                const note = sameNumberNote(r.possibleDuplicates);
                if (note) toast.ok(note);
                onCreated(r.id);
              },
            },
          );
        }}
      >
        <TextField label="Name" required value={f.fullName} onChange={set('fullName')} autoFocus />
        <TextField
          label="Mobile number"
          type="tel"
          required
          value={f.phone}
          onChange={set('phone')}
        />
        <SelectField label="How did they find us?" value={f.source} onChange={set('source')}>
          {SOURCES.map((s) => (
            <option key={s} value={s}>
              {humanize(s)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Interested in"
          value={f.interestedCourseId}
          onChange={set('interestedCourseId')}
        >
          <option value="">Not sure yet</option>
          {courses.data?.courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectField>
        <TextField label="Notes" value={f.notes} onChange={set('notes')} />
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={action.isPending}>
            Add enquiry
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export { Badge, Card };
