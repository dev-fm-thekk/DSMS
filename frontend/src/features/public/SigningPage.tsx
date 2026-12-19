import { useMutation, useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useParams } from 'react-router';
import type { AgreementView } from '@dsms/shared';
import { SignaturePad, type SignaturePadHandle } from '@/components/SignaturePad';
import { TextField } from '@/components/forms';
import { Button, Card, ErrorState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { errorText } from '@/lib/query';

/** The page a learner (or parent) opens from the text message: read the form, get a code on the phone, sign. */
export function SigningPage() {
  const { slug = '', token = '' } = useParams();
  const base = `/public/schools/${slug}/agreements/${token}`;
  const view = useQuery({
    queryKey: ['signing', slug, token],
    queryFn: () => api.get<AgreementView>(base),
    retry: false,
  });
  const pad = useRef<SignaturePadHandle>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codeSent, setCodeSent] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const otp = useMutation({
    mutationFn: () => api.post<{ phoneHint: string }>(`${base}/otp`, {}),
    onSuccess: (r) => {
      setCodeSent(r.phoneHint);
      setError(null);
    },
    onError: (e) => setError(errorText(e)),
  });
  const sign = useMutation({
    mutationFn: (body: object) => api.post(`${base}/sign`, body),
    onSuccess: () => setDone(true),
    onError: (e) => setError(errorText(e)),
  });

  if (view.isPending) return <Spinner />;
  if (view.isError)
    return (
      <div className="p-6">
        <ErrorState message="This link is not valid any more. Ask the school for a new one." />
      </div>
    );
  const v = view.data;
  if (done || v.status === 'signed')
    return (
      <main className="mx-auto max-w-lg p-6">
        <Card>
          <p className="text-lg font-semibold">Thank you, the form is signed.</p>
          <p className="mt-1 text-sm text-slate-600">
            {v.school.name} has your signed copy. You can close this page.
          </p>
        </Card>
      </main>
    );

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <h1 className="mt-4 text-xl font-semibold">{v.school.name}</h1>
      <Card>
        <p className="font-medium">{v.title}</p>
        <p className="mb-3 text-sm text-slate-600">
          For {v.learnerName}. To be signed by {v.signer.name}.
        </p>
        <div className="max-h-80 space-y-3 overflow-y-auto rounded-lg bg-slate-50 p-3 text-sm">
          {v.sections.map((s) => (
            <div key={s.heading}>
              <p className="font-medium">{s.heading}</p>
              <p className="whitespace-pre-line text-slate-700">{s.body}</p>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const png = pad.current?.toPng();
            if (!png) return setError('Please sign in the box.');
            setError(null);
            sign.mutate({
              signerName: name.trim(),
              signatureImage: png,
              accepted: true,
              contentHash: v.contentHash,
              code,
            });
          }}
        >
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1 size-4"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />{' '}
            I have read and accept these terms.
          </label>
          <TextField
            label="Your full name"
            required
            value={name}
            onChange={setName}
            placeholder={v.signer.name}
          />
          <SignaturePad handle={pad} />
          <div className="flex items-end gap-2">
            <TextField
              label={codeSent ? `Code sent to ${codeSent}` : `Code (we text ${v.signer.phoneHint})`}
              inputMode="numeric"
              maxLength={6}
              required
              value={code}
              onChange={setCode}
              className="flex-1"
            />
            <Button variant="secondary" loading={otp.isPending} onClick={() => otp.mutate()}>
              {codeSent ? 'Send again' : 'Send code'}
            </Button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button
            type="submit"
            className="w-full"
            disabled={!accepted || code.length !== 6}
            loading={sign.isPending}
          >
            Sign the form
          </Button>
        </form>
      </Card>
    </main>
  );
}
