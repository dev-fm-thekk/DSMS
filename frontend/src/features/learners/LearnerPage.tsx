import { ArrowLeft, CalendarPlus, Pencil, Phone, Plus, Trash2, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { businessDate, type Address, type Learner, type TimelineEvent } from '@dsms/shared';
import { Async } from '@/components/Async';
import { DataTable } from '@/components/DataTable';
import { Tabs } from '@/components/forms';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  MoneyText,
  PageHeader,
  StatusBadge,
} from '@/components/ui';
import { formatDate, formatDateTime, humanize } from '@/lib/format';
import { useSchoolList } from '@/lib/hooks';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { InvoicesList } from '@/features/billing/BillingPage';
import { RecordPayment } from '@/features/billing/RecordPayment';
import { ProgressTab } from '@/features/progress/ProgressTab';
import { BookLessonDialog } from '@/features/schedule/BookLessonDialog';
import { DocumentsTab } from './DocumentsTab';
import { AddressDialog, EditLearnerDialog, GuardianDialog, useInvite } from './LearnerDialogs';

type Tab = 'overview' | 'timeline' | 'enrollments' | 'progress' | 'billing' | 'documents';
interface EnrollmentRow {
  id: string;
  code: string;
  status: string;
  course: { name: string };
  netPricePaise: number;
  enrolledAt: string | null;
  createdAt: string;
}
interface Balance {
  learnerId: string;
  balancePaise: number;
  dueNowPaise: number;
}

/** Everything about one learner on one page. */
export function LearnerPage() {
  const { id = '' } = useParams();
  const { slug, can, timezone } = useTenant();
  const [tab, setTab] = useState<Tab>('overview');
  const [paying, setPaying] = useState(false);
  const [booking, setBooking] = useState(false);
  const [editing, setEditing] = useState(false);
  const q = useSchoolQuery<Learner>(['learner', id], `/learners/${id}`);
  const canMoney = can('invoice:write');
  const bal = useSchoolQuery<Balance | null>(
    ['learner-balance', id],
    `/billing/learners/${id}/summary`,
    undefined,
    { enabled: canMoney },
  );

  return (
    <Async query={q}>
      {(l) => (
        <>
          <Link
            to={`/t/${slug}/learners`}
            className="mb-2 inline-flex items-center gap-1 text-sm text-slate-600 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden /> Learners
          </Link>
          <PageHeader
            title={l.fullName}
            subtitle={`${l.code} · ${l.phone}${l.ageYears != null ? ` · ${l.ageYears} years` : ''}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={l.status} />
                <a
                  href={`tel:${l.phone}`}
                  className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 px-3 text-sm"
                >
                  <Phone className="size-4" aria-hidden /> Call
                </a>
                {can('learner:write') && (
                  <Button variant="secondary" onClick={() => setEditing(true)}>
                    <Pencil className="size-4" aria-hidden /> Edit
                  </Button>
                )}
                {can('lesson:book') && (
                  <Button variant="secondary" onClick={() => setBooking(true)}>
                    <CalendarPlus className="size-4" aria-hidden /> Book a lesson
                  </Button>
                )}
                {can('payment:record') && (
                  <Button onClick={() => setPaying(true)}>
                    <Wallet className="size-4" aria-hidden /> Record payment
                  </Button>
                )}
              </div>
            }
          />
          {canMoney && bal.data && bal.data.balancePaise > 0 && (
            <Card className="mb-4 flex flex-wrap items-center justify-between gap-2 border-amber-200 bg-amber-50">
              <span className="text-sm">
                Owes <MoneyText paise={bal.data.balancePaise} className="font-semibold" />
                {bal.data.dueNowPaise > 0 && (
                  <>
                    {' '}
                    ·{' '}
                    <MoneyText
                      paise={bal.data.dueNowPaise}
                      className="font-semibold text-red-600"
                    />{' '}
                    due now
                  </>
                )}
              </span>
            </Card>
          )}
          <Tabs
            tabs={[
              { id: 'overview', label: 'Overview' },
              { id: 'timeline', label: 'Timeline' },
              { id: 'enrollments', label: 'Enrollments' },
              { id: 'progress', label: 'Progress' },
              ...(canMoney ? [{ id: 'billing' as const, label: 'Billing' }] : []),
              { id: 'documents', label: 'Documents' },
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === 'overview' && <Overview l={l} />}
          {editing && <EditLearnerDialog learner={l} onClose={() => setEditing(false)} />}
          {tab === 'timeline' && <Timeline id={id} />}
          {tab === 'enrollments' && <Enrollments learner={l} />}
          {tab === 'billing' && canMoney && <InvoicesList learnerId={id} />}
          {tab === 'progress' && <ProgressTab learnerId={id} />}
          {tab === 'documents' && <DocumentsTab learnerId={id} />}
          {booking && (
            <BookLessonDialog
              date={businessDate(new Date(), timezone)}
              learnerId={id}
              initialType={l.status === 'prospect' ? 'trial' : 'practical'}
              onClose={() => setBooking(false)}
            />
          )}
          {paying && (
            <RecordPayment
              learnerId={id}
              learnerName={l.fullName}
              suggestedPaise={bal.data?.dueNowPaise || undefined}
              onClose={() => setPaying(false)}
            />
          )}
        </>
      )}
    </Async>
  );
}

const LANGUAGES: Record<string, string> = { en: 'English', hi: 'Hindi', mr: 'Marathi' };

const Item = ({ k, v }: { k: string; v: React.ReactNode }) =>
  v ? (
    <div>
      <dt className="text-xs text-slate-500">{k}</dt>
      <dd className="text-sm">{v}</dd>
    </div>
  ) : null;

function Overview({ l }: { l: Learner }) {
  const { can } = useTenant();
  const write = can('learner:write');
  const invite = useInvite(l.id);
  const [address, setAddress] = useState<Address | 'new' | null>(null);
  const [addingGuardian, setAddingGuardian] = useState(false);
  const small =
    'inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-left text-sm font-medium text-brand underline-offset-4 transition-colors hover:bg-brand/5 hover:underline';
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <h2 className="mb-3 font-medium">Details</h2>
        <dl className="grid grid-cols-2 gap-3">
          <Item
            k="Date of birth"
            v={
              l.dateOfBirth ? (
                formatDate(l.dateOfBirth)
              ) : write ? (
                <span className="text-amber-700">Missing. Add it before enrolling.</span>
              ) : null
            }
          />
          <Item k="Email" v={l.email} />
          <Item k="Other phone" v={l.altPhone} />
          <Item k="Language" v={LANGUAGES[l.preferredLanguage] ?? l.preferredLanguage} />
          <Item k="Transmission" v={l.preferredTransmission && humanize(l.preferredTransmission)} />
          <Item
            k="Instructor preference"
            v={l.preferredInstructorGender !== 'any' && humanize(l.preferredInstructorGender)}
          />
          <Item
            k="Emergency contact"
            v={
              l.emergencyContactName && `${l.emergencyContactName} ${l.emergencyContactPhone ?? ''}`
            }
          />
          <Item
            k="App login"
            v={
              l.hasLogin ? (
                'Yes'
              ) : write ? (
                <button
                  type="button"
                  className={small}
                  disabled={invite.busy}
                  onClick={invite.learner}
                >
                  Not invited. Give a login
                </button>
              ) : (
                'Not invited'
              )
            }
          />
        </dl>
        {l.notes && (
          <p className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-600">{l.notes}</p>
        )}
      </Card>
      <div className="space-y-4">
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-medium">Parents and guardians</h2>
            {write && (
              <button type="button" className={small} onClick={() => setAddingGuardian(true)}>
                <Plus className="size-4" aria-hidden /> Add
              </button>
            )}
          </div>
          {l.guardians.length === 0 ? (
            <p className="text-sm text-slate-500">None added.</p>
          ) : (
            <ul className="space-y-2">
              {l.guardians.map((g) => (
                <li key={g.guardianId} className="flex flex-wrap items-center gap-x-2 text-sm">
                  <span className="font-medium">{g.fullName}</span>
                  <span className="text-slate-500">
                    ({humanize(g.relationship)}) {g.phone}
                  </span>
                  {g.isPrimaryContact && <Badge tone="neutral">Main contact</Badge>}
                  {g.isPayer && <Badge tone="neutral">Pays</Badge>}
                  {write && !g.hasLogin && (
                    <button type="button" className={small} onClick={() => invite.guardian(g)}>
                      Give a login
                    </button>
                  )}
                  {g.hasLogin && <Badge tone="good">Has login</Badge>}
                  {write && (
                    <button
                      type="button"
                      className="inline-flex min-h-9 items-center px-1 text-slate-500 hover:text-red-600"
                      aria-label={`Remove ${g.fullName}`}
                      onClick={() => invite.removeGuardian(g)}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-medium">Addresses</h2>
            {write && (
              <button type="button" className={small} onClick={() => setAddress('new')}>
                <Plus className="size-4" aria-hidden /> Add
              </button>
            )}
          </div>
          {l.addresses.length === 0 ? (
            <p className="text-sm text-slate-500">None added.</p>
          ) : (
            <ul className="space-y-2">
              {l.addresses.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-2 text-sm">
                  <span>
                    <span className="font-medium">{humanize(a.label)}</span>
                    {a.isDefaultPickup && <Badge tone="neutral">Pickup</Badge>}
                    <br />
                    {[a.line1, a.line2, a.locality, a.city, a.pincode].filter(Boolean).join(', ')}
                  </span>
                  {write && (
                    <span className="flex shrink-0">
                      <button type="button" className={small} onClick={() => setAddress(a)}>
                        Change
                      </button>
                      <button
                        type="button"
                        className="inline-flex min-h-9 items-center px-1 text-slate-500 hover:text-red-600"
                        aria-label="Remove address"
                        onClick={() => invite.removeAddress(a)}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      {address && (
        <AddressDialog
          learnerId={l.id}
          address={address === 'new' ? undefined : address}
          onClose={() => setAddress(null)}
        />
      )}
      {addingGuardian && (
        <GuardianDialog learnerId={l.id} onClose={() => setAddingGuardian(false)} />
      )}
    </div>
  );
}

function Timeline({ id }: { id: string }) {
  const q = useSchoolQuery<{ events: TimelineEvent[] }>(
    ['timeline', id],
    `/learners/${id}/timeline`,
  );
  return (
    <Async query={q}>
      {({ events }) =>
        events.length === 0 ? (
          <EmptyState title="Nothing has happened yet" />
        ) : (
          <ol className="space-y-3 border-l border-slate-200 pl-4">
            {events.map((e, i) => (
              <li key={i} className="relative">
                <span
                  className="absolute -left-[1.4rem] top-1.5 size-2.5 rounded-full bg-brand"
                  aria-hidden
                />
                <p className="text-sm font-medium">{e.title}</p>
                {e.detail && <p className="text-sm text-slate-600">{e.detail}</p>}
                <p className="text-xs text-slate-500">
                  {formatDateTime(e.at)}
                  {e.actor ? ` · ${e.actor.fullName}` : ''}
                </p>
              </li>
            ))}
          </ol>
        )
      }
    </Async>
  );
}

function Enrollments({ learner }: { learner: Learner }) {
  const { slug, can } = useTenant();
  const navigate = useNavigate();
  const list = useSchoolList<EnrollmentRow>(['enrollments', learner.id], '/enrollments', {
    learnerId: learner.id,
    limit: 50,
  });
  return (
    <>
      {can('enrollment:write') && (
        <div className="mb-3">
          <Button
            onClick={() => void navigate(`/t/${slug}/enrollments/new?learnerId=${learner.id}`)}
          >
            <Plus className="size-4" aria-hidden /> New enrollment
          </Button>
        </div>
      )}
      <DataTable
        rows={list.rows}
        rowKey={(e) => e.id}
        empty="Not enrolled in a course yet."
        onRowClick={(e) => void navigate(`/t/${slug}/enrollments/${e.id}`)}
        columns={[
          { header: 'Enrollment', cell: (e) => <span className="font-medium">{e.code}</span> },
          { header: 'Course', cell: (e) => e.course.name },
          { header: 'Status', cell: (e) => <StatusBadge status={e.status} /> },
          { header: 'Price', cell: (e) => <MoneyText paise={e.netPricePaise} />, align: 'right' },
          { header: 'Started', cell: (e) => (e.enrolledAt ? formatDate(e.enrolledAt) : '') },
        ]}
      />
    </>
  );
}
