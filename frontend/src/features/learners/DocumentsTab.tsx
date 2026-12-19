import { CheckCircle2, Circle, Eye, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Async } from '@/components/Async';
import { CameraCapture } from '@/components/CameraCapture';
import { SelectField, TextField, TextareaField } from '@/components/forms';
import { Badge, Button, Card, EmptyState, Modal, StatusBadge } from '@/components/ui';
import { useSchoolAction } from '@/lib/hooks';
import { school } from '@/lib/api';
import { formatDate, humanize } from '@/lib/format';
import { openInNewTab } from '@/lib/pdf';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

interface Doc {
  id: string;
  type: string;
  status: string;
  effectiveStatus: string;
  fileName: string;
  numberMasked: string | null;
  expiresOn: string | null;
  uploadedAt: string;
  rejectionReason: string | null;
  uploadedBy: { fullName: string } | null;
}
interface Requirement {
  key: string;
  label: string;
  required: boolean;
  state: string;
  rejectionReason: string | null;
}
interface DocsResponse {
  documents: Doc[];
  requirements: Requirement[];
}

const TYPES: [string, string][] = [
  ['aadhaar_card', 'Aadhaar card'],
  ['pan_card', 'PAN card'],
  ['passport', 'Passport'],
  ['voter_id', 'Voter ID'],
  ['address_proof', 'Address proof'],
  ['passport_photo', 'Passport-size photo'],
  ['signature', 'Signature'],
  ['age_proof', 'Age proof'],
  ['medical_certificate', 'Medical certificate'],
  ['existing_driving_licence', 'Existing driving licence'],
];
const HAS_NUMBER = new Set([
  'aadhaar_card',
  'pan_card',
  'passport',
  'voter_id',
  'existing_driving_licence',
]);

/** What the school holds for this learner: the checklist, every file, and the camera button to add more. */
export function DocumentsTab({ learnerId }: { learnerId: string }) {
  const { slug, can } = useTenant();
  const q = useSchoolQuery<DocsResponse>(
    ['documents', learnerId],
    `/learners/${learnerId}/documents`,
  );
  const [type, setType] = useState('aadhaar_card');
  const [last4, setLast4] = useState('');
  const [rejecting, setRejecting] = useState<Doc | null>(null);
  const [reason, setReason] = useState('');
  const upload = useSchoolAction({
    success: 'Document added: it is waiting for review',
    refresh: [['documents', learnerId]],
  });
  const review = useSchoolAction({ refresh: [['documents', learnerId]] });

  const open = (d: Doc) =>
    openInNewTab(
      async () => (await school(slug).get<{ url: string }>(`/documents/${d.id}/download`)).url,
    );

  return (
    <Async query={q}>
      {({ documents, requirements }) => (
        <div className="space-y-4">
          <Card>
            <h2 className="mb-2 font-medium">What is needed</h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {requirements.map((r) => (
                <li key={r.key} className="flex items-start gap-2 text-sm">
                  {r.state === 'verified' ? (
                    <CheckCircle2 className="mt-0.5 size-4 text-emerald-600" aria-hidden />
                  ) : r.state === 'rejected' || r.state === 'expired' ? (
                    <XCircle className="mt-0.5 size-4 text-red-600" aria-hidden />
                  ) : (
                    <Circle className="mt-0.5 size-4 text-slate-400" aria-hidden />
                  )}
                  <span>
                    {r.label} {!r.required && <span className="text-slate-400">(optional)</span>}
                    <span className="block text-xs text-slate-500">
                      {humanize(r.state)}
                      {r.rejectionReason ? `: ${r.rejectionReason}` : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          {can('document:upload') && (
            <Card>
              <h2 className="mb-2 font-medium">Add a document</h2>
              <div className="grid items-end gap-3 sm:grid-cols-3">
                <SelectField label="Kind" value={type} onChange={setType}>
                  {TYPES.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </SelectField>
                {HAS_NUMBER.has(type) ? (
                  <TextField
                    label="Last 4 of the number"
                    maxLength={4}
                    value={last4}
                    onChange={setLast4}
                    hint="Only the last 4 are kept."
                  />
                ) : (
                  <div />
                )}
                <CameraCapture
                  label="Take a photo or choose a file"
                  busy={upload.isPending}
                  onPicked={(blob) =>
                    upload.mutate(
                      {
                        path: `/learners/${learnerId}/documents`,
                        raw: blob,
                        query: {
                          type,
                          numberLast4:
                            HAS_NUMBER.has(type) && last4.length === 4 ? last4 : undefined,
                        },
                      },
                      { onSuccess: () => setLast4('') },
                    )
                  }
                />
              </div>
            </Card>
          )}

          {documents.length === 0 ? (
            <EmptyState
              title="No documents yet"
              hint="Photograph the learner's ID and address proof once; they are reused for the licence."
            />
          ) : (
            <ul className="space-y-2">
              {documents.map((d) => (
                <li key={d.id}>
                  <Card className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {humanize(d.type)}{' '}
                        {d.numberMasked && (
                          <span className="text-sm font-normal text-slate-500">
                            {d.numberMasked}
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {d.fileName} · added {formatDate(d.uploadedAt)}
                        {d.uploadedBy ? ` by ${d.uploadedBy.fullName}` : ''}
                        {d.expiresOn ? ` · expires ${formatDate(d.expiresOn)}` : ''}
                      </p>
                      {d.rejectionReason && (
                        <p className="text-xs text-red-600">Rejected: {d.rejectionReason}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={d.effectiveStatus} />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void open(d)}
                        aria-label={`View ${humanize(d.type)}`}
                      >
                        <Eye className="size-4" aria-hidden /> View
                      </Button>
                      {can('document:verify') && d.status === 'pending_review' && (
                        <>
                          <Button
                            size="sm"
                            loading={review.isPending}
                            onClick={() =>
                              review.mutate({ path: `/documents/${d.id}/verify`, body: {} })
                            }
                          >
                            Verify
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setRejecting(d);
                              setReason('');
                            }}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          <Modal open={!!rejecting} onClose={() => setRejecting(null)} title="Reject this document">
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (rejecting)
                  review.mutate(
                    { path: `/documents/${rejecting.id}/reject`, body: { reason } },
                    { onSuccess: () => setRejecting(null) },
                  );
              }}
            >
              <TextareaField
                label="Why? The learner will see this."
                required
                minLength={3}
                value={reason}
                onChange={setReason}
              />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setRejecting(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="danger" loading={review.isPending}>
                  Reject
                </Button>
              </div>
            </form>
          </Modal>
          <Badge tone="neutral">Files open in a new tab through a link that lasts 5 minutes.</Badge>
        </div>
      )}
    </Async>
  );
}
