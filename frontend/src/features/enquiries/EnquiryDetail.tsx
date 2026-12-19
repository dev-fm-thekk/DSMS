import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { EnquiryDetail, LearnerSummary } from '@dsms/shared';
import { Async } from '@/components/Async';
import { SelectField, TextField, TextareaField } from '@/components/forms';
import { Button, Modal, StatusBadge } from '@/components/ui';
import { formatDate, formatDateTime, humanize } from '@/lib/format';
import { school } from '@/lib/api';
import { useSchoolAction } from '@/lib/hooks';
import { errorText } from '@/lib/query';
import { toast } from '@/lib/toast';
import { businessDate } from '@dsms/shared';
import { BookLessonDialog } from '@/features/schedule/BookLessonDialog';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

const LOST = [
  'price',
  'timing',
  'location',
  'chose_competitor',
  'unreachable',
  'not_interested',
  'underage',
  'other',
];
const ACTIVITIES = ['call', 'whatsapp', 'sms', 'email', 'visit', 'note'];

/** One enquiry: details, history, and the things staff do next (log a contact, mark lost, bring back, make a learner). */
export function EnquiryDetailModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { slug, can, timezone } = useTenant();
  const navigate = useNavigate();
  const q = useSchoolQuery<EnquiryDetail>(['enquiry', id], `/enquiries/${id}`);
  const refresh = [['enquiry', id], ['enquiries'], ['enquiry-summary']] as const;
  const log = useSchoolAction({ success: 'Saved', refresh });
  const lost = useSchoolAction({ success: 'Marked as lost', refresh });
  const reopen = useSchoolAction({ success: 'Brought back', refresh });
  const convert = useSchoolAction<{ learnerId: string }>({ refresh });
  const [trialFor, setTrialFor] = useState<string | null>(null);
  const [same, setSame] = useState<{
    matches: LearnerSummary[];
    after: (learnerId: string) => void;
  } | null>(null);
  const [checking, setChecking] = useState(false);

  /**
   * Make (or attach) the learner. If the school already has someone with this phone number, ask first: it is often
   * the same person enquiring again, though siblings can share a number too.
   */
  const withLearner = async (phone: string, after: (learnerId: string) => void) => {
    setChecking(true);
    try {
      const r = await school(slug).get<{ data: LearnerSummary[] }>('/learners', {
        q: phone,
        limit: 5,
      });
      const matches = r.data.filter((l) => l.phone === phone);
      if (matches.length > 0) setSame({ matches, after });
      else
        convert.mutate(
          { path: `/enquiries/${id}/learner` },
          { onSuccess: (x) => after(x.learnerId) },
        );
    } catch (err) {
      toast.fail(errorText(err));
    } finally {
      setChecking(false);
    }
  };
  const attach = (learnerId: string | undefined, after: (learnerId: string) => void) =>
    convert.mutate(
      { path: `/enquiries/${id}/learner`, body: learnerId ? { learnerId } : {} },
      {
        onSuccess: (x) => {
          setSame(null);
          after(x.learnerId);
        },
      },
    );
  const [type, setType] = useState('call');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('');
  const [next, setNext] = useState('');
  const [reason, setReason] = useState<string | null>(null);
  const write = can('enquiry:write');

  return (
    <Modal open onClose={onClose} title="Enquiry" wide>
      <Async query={q}>
        {(e) => {
          const open = e.status !== 'converted' && e.status !== 'lost';
          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-semibold">{e.fullName}</p>
                  <p className="text-sm text-slate-600">
                    {e.code} ·{' '}
                    <a className="underline" href={`tel:${e.phone}`}>
                      {e.phone}
                    </a>
                    {e.email ? ` · ${e.email}` : ''}
                  </p>
                </div>
                <StatusBadge status={e.status} />
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Found us by</dt>
                  <dd>{humanize(e.source)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Interested in</dt>
                  <dd>{e.interestedCourse?.name ?? 'Not sure'}</dd>
                </div>
                {e.nextFollowUpAt && (
                  <div>
                    <dt className="text-xs text-slate-500">Next follow-up</dt>
                    <dd className={e.isOverdue ? 'text-red-600' : ''}>
                      {formatDate(e.nextFollowUpAt)}
                    </dd>
                  </div>
                )}
                {e.assignedTo && (
                  <div>
                    <dt className="text-xs text-slate-500">Looked after by</dt>
                    <dd>{e.assignedTo.fullName}</dd>
                  </div>
                )}
                {e.pickupRequired && (
                  <div className="col-span-2">
                    <dt className="text-xs text-slate-500">Pickup</dt>
                    <dd>{e.pickupAddressText ?? 'Needed'}</dd>
                  </div>
                )}
                {e.lostReason && (
                  <div className="col-span-2">
                    <dt className="text-xs text-slate-500">Why lost</dt>
                    <dd>
                      {humanize(e.lostReason)}
                      {e.lostNotes ? `: ${e.lostNotes}` : ''}
                    </dd>
                  </div>
                )}
                {e.notes && (
                  <div className="col-span-2">
                    <dt className="text-xs text-slate-500">Notes</dt>
                    <dd>{e.notes}</dd>
                  </div>
                )}
              </dl>

              {write && open && (
                <form
                  className="space-y-2 rounded-lg border border-slate-200 p-3"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    log.mutate(
                      {
                        path: `/enquiries/${id}/activities`,
                        body: {
                          type,
                          notes: notes.trim() || undefined,
                          status: status || undefined,
                          nextFollowUpAt: next
                            ? new Date(`${next}T10:00:00`).toISOString()
                            : undefined,
                        },
                      },
                      {
                        onSuccess: () => {
                          setNotes('');
                          setNext('');
                          setStatus('');
                        },
                      },
                    );
                  }}
                >
                  <p className="text-sm font-medium">Log a contact</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <SelectField label="What happened" value={type} onChange={setType}>
                      {ACTIVITIES.map((a) => (
                        <option key={a} value={a}>
                          {humanize(a)}
                        </option>
                      ))}
                    </SelectField>
                    <SelectField label="Move to" value={status} onChange={setStatus}>
                      <option value="">Leave as it is</option>
                      <option value="contacted">Contacted</option>
                      <option value="follow_up">Follow up</option>
                    </SelectField>
                    <TextField label="Call again on" type="date" value={next} onChange={setNext} />
                  </div>
                  <TextareaField label="Notes" value={notes} onChange={setNotes} />
                  <Button type="submit" loading={log.isPending}>
                    Save
                  </Button>
                </form>
              )}

              {write && (
                <div className="flex flex-wrap gap-2">
                  {open && can('learner:write') && (
                    <Button
                      loading={convert.isPending || checking}
                      onClick={() => {
                        const open = (learnerId: string) => {
                          onClose();
                          void navigate(`/t/${slug}/learners/${learnerId}`);
                        };
                        if (e.learnerId) open(e.learnerId);
                        else void withLearner(e.phone, open);
                      }}
                    >
                      {e.learnerId ? 'Open learner' : 'Make a learner'}
                    </Button>
                  )}
                  {open && can('lesson:book') && can('learner:write') && (
                    <Button
                      variant="secondary"
                      loading={convert.isPending || checking}
                      onClick={() =>
                        // a trial belongs to a person on the school's books, so make the learner first if needed
                        e.learnerId
                          ? setTrialFor(e.learnerId)
                          : void withLearner(e.phone, setTrialFor)
                      }
                    >
                      Book a trial
                    </Button>
                  )}
                  {open && (
                    <Button variant="secondary" onClick={() => setReason('price')}>
                      Mark lost
                    </Button>
                  )}
                  {e.status === 'lost' && (
                    <Button
                      variant="secondary"
                      loading={reopen.isPending}
                      onClick={() => reopen.mutate({ path: `/enquiries/${id}/reopen`, body: {} })}
                    >
                      Bring back
                    </Button>
                  )}
                  {e.learnerId && !open && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        onClose();
                        void navigate(`/t/${slug}/learners/${e.learnerId}`);
                      }}
                    >
                      Open learner
                    </Button>
                  )}
                </div>
              )}
              {reason !== null && (
                <form
                  className="flex flex-wrap items-end gap-2 rounded-lg bg-slate-50 p-3"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    lost.mutate(
                      { path: `/enquiries/${id}/lost`, body: { reason } },
                      { onSuccess: () => setReason(null) },
                    );
                  }}
                >
                  <SelectField label="Why did we lose them?" value={reason} onChange={setReason}>
                    {LOST.map((r) => (
                      <option key={r} value={r}>
                        {humanize(r)}
                      </option>
                    ))}
                  </SelectField>
                  <Button type="submit" variant="danger" loading={lost.isPending}>
                    Mark lost
                  </Button>
                  <Button variant="secondary" onClick={() => setReason(null)}>
                    Cancel
                  </Button>
                </form>
              )}

              <div>
                <p className="mb-2 text-sm font-medium">History</p>
                <ol className="space-y-2 border-l border-slate-200 pl-3">
                  {e.activities.map((a) => (
                    <li key={a.id} className="text-sm">
                      <span className="font-medium">{humanize(a.type)}</span>
                      {a.toStatus && (
                        <span className="text-slate-500"> → {humanize(a.toStatus)}</span>
                      )}
                      {a.notes && <span className="block text-slate-600">{a.notes}</span>}
                      <span className="block text-xs text-slate-500">
                        {formatDateTime(a.performedAt)}
                        {a.performedBy ? ` · ${a.performedBy.fullName}` : ''}
                      </span>
                    </li>
                  ))}
                  {e.activities.length === 0 && (
                    <li className="text-sm text-slate-500">Nothing logged yet.</li>
                  )}
                </ol>
              </div>
            </div>
          );
        }}
      </Async>
      {same && (
        <Modal open onClose={() => setSame(null)} title="This number is already on the books">
          <p className="mb-3 text-sm text-slate-600">
            Is this the same person? If so, use their record so there is only one.
          </p>
          <ul className="space-y-2">
            {same.matches.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
                <span>
                  <span className="font-medium">{m.fullName}</span>{' '}
                  <span className="text-slate-500">
                    {m.code} · {humanize(m.status)}
                  </span>
                </span>
                <Button
                  variant="secondary"
                  loading={convert.isPending}
                  onClick={() => attach(m.id, same.after)}
                >
                  Use this learner
                </Button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
            <Button variant="secondary" onClick={() => setSame(null)}>
              Cancel
            </Button>
            <Button loading={convert.isPending} onClick={() => attach(undefined, same.after)}>
              A different person (for example a sibling)
            </Button>
          </div>
        </Modal>
      )}
      {trialFor && (
        <BookLessonDialog
          date={businessDate(new Date(), timezone)}
          learnerId={trialFor}
          enquiryId={id}
          initialType="trial"
          onClose={() => setTrialFor(null)}
        />
      )}
    </Modal>
  );
}
