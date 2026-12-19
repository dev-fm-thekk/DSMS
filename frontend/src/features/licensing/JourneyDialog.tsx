import { useState } from 'react';
import { Async } from '@/components/Async';
import { SelectField, TextField } from '@/components/forms';
import { Button, Modal, StatusBadge } from '@/components/ui';
import { formatDate, formatDateTime, humanize } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

interface Test {
  id: string;
  type: string;
  attempt: number;
  scheduledAt: string;
  rtoOffice: string | null;
  result: string;
  remarks: string | null;
}
interface Licence {
  licenceNumber: string;
  issuedOn: string;
  expiresOn: string | null;
  status: string;
}
interface Journey {
  id: string;
  learner: { id: string; fullName: string; code: string };
  stage: string;
  licenceClass: string | null;
  learnerLicence: Licence | null;
  drivingLicence: Licence | null;
  tests: Test[];
  events: { at: string; from: string | null; to: string; note: string | null }[];
}

type Action =
  null | 'documents' | 'apply' | 'bookLl' | 'bookDl' | 'result' | 'llDetails' | 'dlDetails';

/** One learner's licence file: where they are, their tests, and the next thing the office does. */
export function JourneyDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { timezone, can } = useTenant();
  const q = useSchoolQuery<Journey>(['journey', id], `/licensing/journeys/${id}`);
  const [action, setAction] = useState<Action>(null);
  const [when, setWhen] = useState('');
  const [rto, setRto] = useState('');
  const [appNo, setAppNo] = useState('');
  const [result, setResult] = useState('passed');
  const [remarks, setRemarks] = useState('');
  const [licNo, setLicNo] = useState('');
  const [issued, setIssued] = useState('');
  const [expires, setExpires] = useState('');
  const act = useSchoolAction({
    success: 'Saved',
    refresh: [['journey', id], ['licensing-board'], ['licensing-expiring']],
  });
  const write = can('licence:write');
  const done = { onSuccess: () => setAction(null) };
  const iso = (v: string) => new Date(v).toISOString();

  return (
    <Modal open onClose={onClose} title="Licence file" wide>
      <Async query={q}>
        {(j) => {
          const scheduled = j.tests.find((t) => t.result === 'scheduled');
          const next: { label: string; run: () => void }[] = [];
          if (write) {
            if (j.stage === 'documents_pending')
              next.push({
                label: 'Documents are verified',
                run: () =>
                  act.mutate({
                    path: `/licensing/journeys/${id}/stage`,
                    body: { stage: 'documents_verified' },
                  }),
              });
            if (j.stage === 'documents_verified')
              next.push({ label: 'Applied at the RTO', run: () => setAction('apply') });
            if (['ll_applied', 'll_test_failed'].includes(j.stage) && !scheduled)
              next.push({ label: 'Book learner test', run: () => setAction('bookLl') });
            if (['ll_issued', 'dl_test_failed'].includes(j.stage) && !scheduled)
              next.push({ label: 'Book driving test', run: () => setAction('bookDl') });
            if (scheduled)
              next.push({ label: 'Record test result', run: () => setAction('result') });
            if (j.stage === 'dl_test_passed')
              next.push({ label: 'Record driving licence', run: () => setAction('dlDetails') });
          }
          const licenceDetails = {
            licenceNumber: licNo.trim(),
            issuedOn: issued,
            expiresOn: expires || null,
          };
          return (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-semibold">{j.learner.fullName}</p>
                  <p className="text-sm text-slate-600">
                    {j.learner.code}
                    {j.licenceClass ? ` · ${j.licenceClass.toUpperCase()}` : ''}
                  </p>
                </div>
                <StatusBadge status={j.stage} />
              </div>
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Learner licence</p>
                  {j.learnerLicence ? (
                    <p>
                      {j.learnerLicence.licenceNumber}
                      <span className="block text-xs text-slate-500">
                        {formatDate(j.learnerLicence.issuedOn)} to{' '}
                        {j.learnerLicence.expiresOn
                          ? formatDate(j.learnerLicence.expiresOn)
                          : 'no expiry'}
                      </span>
                    </p>
                  ) : (
                    <p className="text-slate-500">Not yet</p>
                  )}
                </div>
                <div>
                  <p className="text-xs text-slate-500">Driving licence</p>
                  {j.drivingLicence ? (
                    <p>{j.drivingLicence.licenceNumber}</p>
                  ) : (
                    <p className="text-slate-500">Not yet</p>
                  )}
                </div>
              </div>
              {j.tests.length > 0 && (
                <div>
                  <p className="mb-1 text-sm font-medium">Tests</p>
                  <ul className="space-y-1 text-sm">
                    {j.tests.map((t) => (
                      <li key={t.id} className="flex justify-between gap-2">
                        <span>
                          {t.type.startsWith('ll') ? 'Learner test' : 'Driving test'} #{t.attempt} ·{' '}
                          {formatDateTime(t.scheduledAt, timezone)}
                        </span>
                        <StatusBadge status={t.result} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {action === null && next.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {next.map((n) => (
                    <Button key={n.label} loading={act.isPending} onClick={n.run}>
                      {n.label}
                    </Button>
                  ))}
                </div>
              )}

              {action === 'apply' && (
                <form
                  className="space-y-3 rounded-lg bg-slate-50 p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act.mutate(
                      {
                        path: `/licensing/journeys/${id}/stage`,
                        body: { stage: 'll_applied', applicationNumber: appNo.trim() || null },
                      },
                      done,
                    );
                  }}
                >
                  <TextField label="RTO application number" value={appNo} onChange={setAppNo} />
                  <div className="flex gap-2">
                    <Button type="submit" loading={act.isPending}>
                      Save
                    </Button>
                    <Button variant="secondary" onClick={() => setAction(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
              {(action === 'bookLl' || action === 'bookDl') && (
                <form
                  className="space-y-3 rounded-lg bg-slate-50 p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act.mutate(
                      {
                        path: `/licensing/journeys/${id}/${action === 'bookLl' ? 'll-tests' : 'dl-tests'}`,
                        body: { scheduledAt: iso(when), rtoOffice: rto.trim() || undefined },
                      },
                      done,
                    );
                  }}
                >
                  <TextField
                    label="Test date and time"
                    type="datetime-local"
                    required
                    value={when}
                    onChange={setWhen}
                  />
                  <TextField label="RTO office" value={rto} onChange={setRto} />
                  {action === 'bookDl' && (
                    <p className="text-xs text-slate-500">
                      The car and instructor are reserved for the test day automatically.
                    </p>
                  )}
                  <div className="flex gap-2">
                    <Button type="submit" loading={act.isPending}>
                      Book
                    </Button>
                    <Button variant="secondary" onClick={() => setAction(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
              {action === 'result' && scheduled && (
                <form
                  className="space-y-3 rounded-lg bg-slate-50 p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const llPass = result === 'passed' && scheduled.type.startsWith('ll');
                    act.mutate(
                      {
                        path: `/licensing/tests/${scheduled.id}/result`,
                        body: {
                          result,
                          remarks: remarks.trim() || null,
                          ...(llPass ? { licence: licenceDetails } : {}),
                        },
                      },
                      done,
                    );
                  }}
                >
                  <SelectField label="Result" value={result} onChange={setResult}>
                    {['passed', 'failed', 'absent', 'cancelled'].map((r) => (
                      <option key={r} value={r}>
                        {humanize(r)}
                      </option>
                    ))}
                  </SelectField>
                  {result === 'passed' && scheduled.type.startsWith('ll') && (
                    <>
                      <TextField
                        label="Learner licence number"
                        required
                        value={licNo}
                        onChange={setLicNo}
                      />
                      <TextField
                        label="Issued on"
                        type="date"
                        required
                        value={issued}
                        onChange={setIssued}
                      />
                    </>
                  )}
                  <TextField label="Remarks" value={remarks} onChange={setRemarks} />
                  <div className="flex gap-2">
                    <Button type="submit" loading={act.isPending}>
                      Save result
                    </Button>
                    <Button variant="secondary" onClick={() => setAction(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
              {action === 'dlDetails' && (
                <form
                  className="space-y-3 rounded-lg bg-slate-50 p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act.mutate(
                      { path: `/licensing/journeys/${id}/driving-licence`, body: licenceDetails },
                      done,
                    );
                  }}
                >
                  <TextField
                    label="Driving licence number"
                    required
                    value={licNo}
                    onChange={setLicNo}
                  />
                  <TextField
                    label="Issued on"
                    type="date"
                    required
                    value={issued}
                    onChange={setIssued}
                  />
                  <TextField
                    label="Valid until"
                    type="date"
                    required
                    value={expires}
                    onChange={setExpires}
                  />
                  <div className="flex gap-2">
                    <Button type="submit" loading={act.isPending}>
                      Save
                    </Button>
                    <Button variant="secondary" onClick={() => setAction(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
              <details className="text-sm">
                <summary className="cursor-pointer text-slate-600">History</summary>
                <ol className="mt-2 space-y-1 border-l border-slate-200 pl-3">
                  {j.events.map((e, i) => (
                    <li key={i}>
                      {humanize(e.to)}
                      {e.note ? <span className="text-slate-500"> · {e.note}</span> : null}
                      <span className="block text-xs text-slate-500">
                        {formatDateTime(e.at, timezone)}
                      </span>
                    </li>
                  ))}
                </ol>
              </details>
            </div>
          );
        }}
      </Async>
    </Modal>
  );
}
