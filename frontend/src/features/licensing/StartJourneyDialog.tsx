import { useState } from 'react';
import { SelectField, TextField } from '@/components/forms';
import { Button, Modal } from '@/components/ui';
import { useSchoolAction } from '@/lib/hooks';
import { useSchoolQuery } from '@/features/tenant/TenantContext';

interface Hit {
  id: string;
  code: string | null;
  fullName: string;
  phone: string;
}
interface EnrollmentHit {
  id: string;
  code: string;
  course: { name: string };
}

/** What each licence class is, in words an office person uses. */
const CLASSES = [
  ['lmv', 'Car (light motor vehicle)'],
  ['mcwg', 'Motorcycle with gear'],
  ['mcwog', 'Scooter (without gear)'],
] as const;

/** Start someone's licence file: find the learner, pick the licence, and the board gets a card at "Documents pending". */
export function StartJourneyDialog({
  onClose,
  onStarted,
}: {
  onClose: () => void;
  onStarted: (journeyId: string) => void;
}) {
  const [text, setText] = useState('');
  const [learner, setLearner] = useState<Hit | null>(null);
  const [licenceClass, setLicenceClass] = useState('lmv');
  const [enrollmentId, setEnrollmentId] = useState('');
  const search = text.trim();
  // with nothing typed the newest learners are listed, so there is always someone to pick
  const hits = useSchoolQuery<{ data: Hit[] }>(
    ['learners-licence-search', search],
    '/learners',
    { q: search.length >= 2 ? search : undefined, limit: 8 },
    { enabled: !learner && (search.length === 0 || search.length >= 2) },
  );
  const enrollments = useSchoolQuery<{ data: EnrollmentHit[] }>(
    ['enrollments-licence-pick', learner?.id ?? ''],
    '/enrollments',
    { learnerId: learner?.id, status: 'active', limit: 20 },
    { enabled: !!learner },
  );
  const start = useSchoolAction<{ id: string }>({
    success: 'Licence file started',
    refresh: [['licensing-board'], ['licensing-expiring'], ['journey']],
  });
  return (
    <Modal open onClose={onClose} title="Start a licence file">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!learner) return;
          start.mutate(
            {
              path: '/licensing/journeys',
              body: {
                learnerId: learner.id,
                licenceClass,
                enrollmentId: enrollmentId || null,
              },
            },
            { onSuccess: (j) => onStarted(j.id) },
          );
        }}
      >
        {learner ? (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-sm">
            <span>
              <span className="font-medium">{learner.fullName}</span>{' '}
              <span className="text-slate-500">
                {learner.code} · {learner.phone}
              </span>
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setLearner(null);
                setEnrollmentId('');
              }}
            >
              Change
            </Button>
          </div>
        ) : (
          <div>
            <TextField
              label="Learner"
              placeholder="Search name, phone or code"
              value={text}
              onChange={setText}
              autoFocus
            />
            {search.length === 1 && (
              <p className="mt-2 text-xs text-slate-500">Type one more letter or digit.</p>
            )}
            {(search.length === 0 || search.length >= 2) && hits.data && (
              <ul className="mt-2 max-h-52 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                {hits.data.data.length === 0 && (
                  <li className="p-3 text-sm text-slate-500">Nobody found.</li>
                )}
                {hits.data.data.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      className="block min-h-11 w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
                      onClick={() => setLearner(h)}
                    >
                      <span className="font-medium">{h.fullName}</span>{' '}
                      <span className="text-slate-500">
                        {h.code} · {h.phone}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <SelectField label="Which licence?" value={licenceClass} onChange={setLicenceClass}>
          {CLASSES.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </SelectField>
        {learner && (enrollments.data?.data.length ?? 0) > 0 && (
          <SelectField
            label="Linked course (optional)"
            value={enrollmentId}
            onChange={setEnrollmentId}
          >
            <option value="">Not linked</option>
            {enrollments.data!.data.map((x) => (
              <option key={x.id} value={x.id}>
                {x.course.name} ({x.code})
              </option>
            ))}
          </SelectField>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!learner} loading={start.isPending}>
            Start
          </Button>
        </div>
      </form>
    </Modal>
  );
}
