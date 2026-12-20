import { ArrowLeft, FileText } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { AgreementView, Enrollment, Readiness } from '@dsms/shared';
import { Async } from '@/components/Async';
import { SignaturePad, type SignaturePadHandle } from '@/components/SignaturePad';
import { SelectField, TextField, TextareaField } from '@/components/forms';
import {
  Button,
  Card,
  ConfirmDialog,
  Modal,
  MoneyText,
  PageHeader,
  StatusBadge,
} from '@/components/ui';
import { formatDate, humanize } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { openFileLink } from '@/lib/pdf';
import { toast } from '@/lib/toast';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { PlanDialog } from './PlanDialog';

interface Usage {
  items: {
    component: string;
    total: number | null;
    consumed: number;
    booked: number;
    remaining: number | null;
  }[];
}
interface GuardianLite {
  guardianId: string;
  fullName: string;
  relationship: string;
}

export function EnrollmentDetailPage() {
  const { id = '' } = useParams();
  const { slug, can, me } = useTenant();
  const q = useSchoolQuery<Enrollment>(['enrollment', id], `/enrollments/${id}`);
  const refresh = [
    ['enrollment', id],
    ['enrollment-readiness', id],
    ['enrollments'],
    ['invoices'],
    ['dues'],
  ] as const;
  const act = useSchoolAction({ refresh });
  const [dialog, setDialog] = useState<'cancel' | 'skip' | 'sign' | 'plan' | null>(null);
  const [reason, setReason] = useState('');
  const manager = me.roles.includes('owner') || me.roles.includes('manager');

  return (
    <Async query={q}>
      {(e) => {
        const draft = e.status === 'draft';
        const write = can('enrollment:write');
        return (
          <>
            <Link
              to={`/t/${slug}/enrollments`}
              className="mb-2 inline-flex items-center gap-1 text-sm text-slate-600 hover:underline"
            >
              <ArrowLeft className="size-4" aria-hidden /> Enrollments
            </Link>
            <PageHeader
              title={`${e.code} · ${e.course.name}`}
              subtitle={
                <Link className="underline" to={`/t/${slug}/learners/${e.learner.id}`}>
                  {e.learner.fullName}
                </Link>
              }
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={e.status} />
                  {write && e.status === 'active' && (
                    <Button
                      variant="secondary"
                      loading={act.isPending}
                      onClick={() => act.mutate({ path: `/enrollments/${id}/hold`, body: {} })}
                    >
                      Hold
                    </Button>
                  )}
                  {write && e.status === 'on_hold' && (
                    <Button
                      loading={act.isPending}
                      onClick={() => act.mutate({ path: `/enrollments/${id}/resume`, body: {} })}
                    >
                      Resume
                    </Button>
                  )}
                  {write && e.status === 'active' && (
                    <Button
                      variant="secondary"
                      loading={act.isPending}
                      onClick={() =>
                        act.mutate(
                          { path: `/enrollments/${id}/complete`, body: {} },
                          { onSuccess: () => toast.ok('Course completed') },
                        )
                      }
                    >
                      Complete
                    </Button>
                  )}
                  {write && (draft || e.status === 'active' || e.status === 'on_hold') && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setReason('');
                        setDialog('cancel');
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              }
            />
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-2">
                <Card>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h2 className="font-medium">Price and payments</h2>
                    {draft && write && e.agreement?.status !== 'signed' && (
                      <Button size="sm" variant="secondary" onClick={() => setDialog('plan')}>
                        Change plan
                      </Button>
                    )}
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                    <div>
                      <dt className="text-xs text-slate-500">List price</dt>
                      <dd>
                        <MoneyText paise={e.listPricePaise} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Discount</dt>
                      <dd>
                        <MoneyText paise={e.discountPaise} />
                        {e.discountReason && (
                          <span className="block text-xs text-slate-500">{e.discountReason}</span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">To pay</dt>
                      <dd className="font-semibold">
                        <MoneyText paise={e.netPricePaise} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Plan</dt>
                      <dd>{humanize(e.paymentPlan)}</dd>
                    </div>
                  </dl>
                  <table className="mt-3 w-full text-sm">
                    <tbody className="divide-y divide-slate-100">
                      {e.installments.map((i) => (
                        <tr key={i.sequenceNo}>
                          <td className="py-1.5">
                            {i.label}
                            <span className="block text-xs text-slate-500">
                              {i.dueDate ? `Due ${formatDate(i.dueDate)}` : humanize(i.trigger)}
                            </span>
                          </td>
                          <td className="py-1.5">
                            <StatusBadge status={i.status} />
                          </td>
                          <td className="py-1.5 text-right">
                            <MoneyText paise={i.amountPaise} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
                <Card>
                  <h2 className="mb-2 font-medium">What is included</h2>
                  <ul className="grid gap-1 text-sm sm:grid-cols-2">
                    {e.entitlements.map((en, i) => (
                      <li key={i}>
                        {en.quantityTotal ?? 'Unlimited'} × {humanize(en.type)}
                        {en.durationMinutes ? ` (${en.durationMinutes} min)` : ''}
                      </li>
                    ))}
                  </ul>
                  {!draft && <UsageBlock id={id} />}
                </Card>
              </div>
              <div className="space-y-4">
                {draft && write && (
                  <ReadinessCard
                    id={id}
                    onActivate={(skip) =>
                      skip
                        ? setDialog('skip')
                        : act.mutate(
                            { path: `/enrollments/${id}/activate`, body: {} },
                            {
                              onSuccess: () =>
                                toast.ok('Enrollment started. The first invoice is ready.'),
                            },
                          )
                    }
                    busy={act.isPending}
                    manager={manager}
                  />
                )}
                <AgreementCard e={e} canWrite={write} onSignNow={() => setDialog('sign')} />
              </div>
            </div>
            <ConfirmDialog
              open={dialog === 'skip'}
              title="Start without the signed form?"
              message="Only do this when it was signed on paper. Say why; it is recorded."
              confirmLabel="Start anyway"
              busy={act.isPending}
              onCancel={() => setDialog(null)}
              onConfirm={() => {
                if (reason.trim().length < 3) return toast.fail('Say why first.');
                act.mutate(
                  {
                    path: `/enrollments/${id}/activate`,
                    body: { skipAgreement: true, skipReason: reason },
                  },
                  { onSuccess: () => setDialog(null) },
                );
              }}
            />
            {dialog === 'skip' && (
              <div className="fixed inset-x-0 bottom-4 z-[70] mx-auto w-[min(28rem,92vw)] rounded-lg bg-white p-3 shadow-lg">
                <TextField label="Why?" value={reason} onChange={setReason} />
              </div>
            )}
            <Modal
              open={dialog === 'cancel'}
              onClose={() => setDialog(null)}
              title="Cancel this enrollment"
            >
              <form
                className="space-y-3"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  act.mutate(
                    { path: `/enrollments/${id}/cancel`, body: { reason } },
                    { onSuccess: () => setDialog(null) },
                  );
                }}
              >
                <p className="text-sm text-slate-600">
                  Unpaid instalments are waived and the signed form is voided. Money already paid
                  stays; refund it with a credit note.
                </p>
                <TextareaField
                  label="Reason"
                  required
                  minLength={3}
                  value={reason}
                  onChange={setReason}
                />
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setDialog(null)}>
                    Keep it
                  </Button>
                  <Button type="submit" variant="danger" loading={act.isPending}>
                    Cancel enrollment
                  </Button>
                </div>
              </form>
            </Modal>
            {dialog === 'sign' && <SignAtDesk enrollment={e} onClose={() => setDialog(null)} />}
            {dialog === 'plan' && <PlanDialog enrollment={e} onClose={() => setDialog(null)} />}
          </>
        );
      }}
    </Async>
  );
}

function UsageBlock({ id }: { id: string }) {
  const q = useSchoolQuery<Usage>(['enrollment-usage', id], `/enrollments/${id}/usage`);
  if (!q.data) return null;
  return (
    <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm">
      {q.data.items.map((u) => (
        <li key={u.component} className="flex justify-between">
          <span>{humanize(u.component)}</span>
          <span>
            {u.consumed} used · {u.booked} booked · {u.remaining ?? 'no limit'} left
          </span>
        </li>
      ))}
    </ul>
  );
}

function ReadinessCard({
  id,
  onActivate,
  busy,
  manager,
}: {
  id: string;
  onActivate: (skipAgreement: boolean) => void;
  busy: boolean;
  manager: boolean;
}) {
  const q = useSchoolQuery<Readiness>(['enrollment-readiness', id], `/enrollments/${id}/readiness`);
  return (
    <Card>
      <h2 className="mb-2 font-medium">Ready to start?</h2>
      <Async query={q}>
        {(r) => (
          <>
            <ul className="space-y-1.5 text-sm">
              {r.checks.map((c) => (
                <li key={c.key} className="flex gap-2">
                  <span aria-hidden>{c.ok ? '✅' : c.blocking ? '⛔' : '⚠️'}</span>
                  <span>
                    {c.label}
                    {!c.ok && <span className="block text-xs text-slate-500">{c.hint}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button disabled={!r.ready} loading={busy} onClick={() => onActivate(false)}>
                Start enrollment
              </Button>
              {manager && !r.ready && (
                <Button variant="secondary" onClick={() => onActivate(true)}>
                  Start without signed form
                </Button>
              )}
            </div>
          </>
        )}
      </Async>
    </Card>
  );
}

function AgreementCard({
  e,
  canWrite,
  onSignNow,
}: {
  e: Enrollment;
  canWrite: boolean;
  onSignNow: () => void;
}) {
  const { slug } = useTenant();
  const send = useSchoolAction<{ signUrl: string; smsSent: boolean }>({
    refresh: [
      ['enrollment', e.id],
      ['enrollment-readiness', e.id],
    ],
  });
  const a = e.agreement;
  const open = e.status === 'draft' || e.status === 'active' || e.status === 'on_hold';
  return (
    <Card>
      <h2 className="mb-2 font-medium">Enrollment form</h2>
      {a?.status === 'signed' ? (
        <>
          <p className="text-sm">
            Signed by <strong>{a.signerName}</strong>
            {a.signerRelation === 'guardian' ? ' (guardian)' : ''} on {formatDate(a.signedAt!)}.
          </p>
          <Button
            variant="secondary"
            className="mt-2"
            onClick={() => void openFileLink(slug, `/enrollments/${e.id}/agreement/pdf`)}
          >
            <FileText className="size-4" aria-hidden /> Signed PDF
          </Button>
        </>
      ) : (
        <>
          <p className="mb-2 text-sm text-slate-600">
            {a ? 'Waiting for a signature.' : 'Not sent yet.'}
          </p>
          {canWrite && open && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                loading={send.isPending}
                onClick={() =>
                  send.mutate(
                    {
                      path: `/enrollments/${e.id}/agreement`,
                      body: { signer: { relation: 'self' }, sendSms: true },
                    },
                    {
                      onSuccess: (r) => {
                        toast.ok(
                          r.smsSent
                            ? 'Signing link texted to the learner'
                            : 'Link made (text not sent)',
                        );
                        void navigator.clipboard?.writeText(r.signUrl).catch(() => undefined);
                      },
                    },
                  )
                }
              >
                Text signing link
              </Button>
              <Button onClick={onSignNow}>Sign at the desk</Button>
            </div>
          )}
          {send.data && (
            <p className="mt-2 break-all text-xs text-slate-500">
              Link (copied): {send.data.signUrl}
            </p>
          )}
        </>
      )}
    </Card>
  );
}

/** The person is at the desk: show the form, take the signature on this screen. */
function SignAtDesk({ enrollment, onClose }: { enrollment: Enrollment; onClose: () => void }) {
  const [signer, setSigner] = useState('self');
  const guardians = useSchoolQuery<{ guardians: GuardianLite[] }>(
    ['learner', enrollment.learner.id],
    `/learners/${enrollment.learner.id}`,
  );
  const [view, setView] = useState<AgreementView | null>(null);
  const [name, setName] = useState('');
  const [accepted, setAccepted] = useState(false);
  const pad = useRef<SignaturePadHandle>(null);
  const prepare = useSchoolAction<{ agreement: AgreementView }>();
  const sign = useSchoolAction({ success: 'Signed. The signed PDF is saved.' });
  const g = guardians.data?.guardians ?? [];

  const start = () =>
    prepare.mutate(
      {
        path: `/enrollments/${enrollment.id}/agreement`,
        body: {
          signer:
            signer === 'self' ? { relation: 'self' } : { relation: 'guardian', guardianId: signer },
          sendSms: false,
        },
      },
      {
        onSuccess: (r) => {
          setView(r.agreement);
          setName(r.agreement.signer.name);
        },
      },
    );

  return (
    <Modal open onClose={onClose} title="Sign the enrollment form" wide>
      {!view ? (
        <div className="space-y-3">
          <SelectField label="Who is signing?" value={signer} onChange={setSigner}>
            <option value="self">{enrollment.learner.fullName} (the learner)</option>
            {g.map((x) => (
              <option key={x.guardianId} value={x.guardianId}>
                {x.fullName} ({humanize(x.relationship)})
              </option>
            ))}
          </SelectField>
          <Button loading={prepare.isPending} onClick={start}>
            Show the form
          </Button>
        </div>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(ev) => {
            ev.preventDefault();
            const png = pad.current?.toPng();
            if (!png) return toast.fail('Please sign in the box.');
            sign.mutate(
              {
                path: `/enrollments/${enrollment.id}/agreement/sign-in-person`,
                body: {
                  signerName: name.trim(),
                  signatureImage: png,
                  accepted: true,
                  contentHash: view.contentHash,
                },
              },
              { onSuccess: onClose },
            );
          }}
        >
          <div className="max-h-64 space-y-3 overflow-y-auto rounded-lg bg-slate-50 p-3 text-sm">
            <p className="font-semibold">{view.title}</p>
            {view.sections.map((s) => (
              <div key={s.heading}>
                <p className="font-medium">{s.heading}</p>
                <p className="whitespace-pre-line text-slate-700">{s.body}</p>
              </div>
            ))}
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1 size-4"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />{' '}
            I have read and accept these terms.
          </label>
          <TextField label="Full name of the signer" required value={name} onChange={setName} />
          <SignaturePad handle={pad} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!accepted} loading={sign.isPending}>
              Sign
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
