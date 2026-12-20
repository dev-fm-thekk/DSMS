import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { Avatar, CheckIcon } from '@/components/art';
import { SelectField, TextField, TextareaField } from '@/components/forms';
import { Button, Card, ErrorState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { errorText } from '@/lib/query';

interface PublicSchool {
  slug: string;
  name: string;
  city: string | null;
  phone: string | null;
  brandColour: string | null;
  courses: {
    id: string;
    name: string;
    description: string | null;
    pricePaise: number | null;
    pricingModel: string;
  }[];
}

/** The enquiry form a school links from its website: no sign-in, spam-trapped on the server. */
export function PublicEnquiryPage() {
  const { slug = '' } = useParams();
  const school = useQuery({
    queryKey: ['public-school', slug],
    queryFn: () => api.get<PublicSchool>(`/public/schools/${slug}`),
    retry: false,
  });
  const [f, setF] = useState({
    fullName: '',
    phone: '',
    interestedCourseId: '',
    message: '',
    website: '',
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const [state, setState] = useState<{
    busy: boolean;
    error: string | null;
    reference: string | null;
  }>({ busy: false, error: null, reference: null });

  if (school.isPending) return <Spinner />;
  if (school.isError)
    return (
      <div className="p-6">
        <ErrorState message="We could not find this school." />
      </div>
    );
  const s = school.data;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ busy: true, error: null, reference: null });
    try {
      const r = await api.post<{ reference: string }>(`/public/schools/${slug}/enquiries`, {
        fullName: f.fullName.trim(),
        phone: f.phone.trim(),
        interestedCourseId: f.interestedCourseId || undefined,
        message: f.message.trim() || undefined,
        website: f.website || undefined,
      });
      setState({ busy: false, error: null, reference: r.reference });
    } catch (err) {
      setState({ busy: false, error: errorText(err), reference: null });
    }
  }

  return (
    <main className="anim-fade-up mx-auto max-w-lg p-4">
      <div className="mb-5 mt-6 flex items-center gap-3">
        <Avatar name={s.name} className="size-12 text-lg" />
        <div>
          <h1 className="text-2xl font-semibold">{s.name}</h1>
          <p className="text-slate-600">{[s.city, s.phone].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      {state.reference ? (
        <Card className="anim-pop flex items-start gap-3">
          <CheckIcon className="mt-0.5 size-7 shrink-0 text-emerald-600" />
          <div>
            <p className="font-medium">Thank you! We have your details.</p>
            <p className="mt-1 text-sm text-slate-600">
              The school will call you soon. Your reference is {state.reference}.
            </p>
          </div>
        </Card>
      ) : (
        <Card>
          <form className="space-y-3" onSubmit={(e) => void submit(e)}>
            <TextField
              label="Your name"
              required
              value={f.fullName}
              onChange={set('fullName')}
              autoComplete="name"
            />
            <TextField
              label="Mobile number"
              type="tel"
              required
              value={f.phone}
              onChange={set('phone')}
              autoComplete="tel"
            />
            <SelectField
              label="Which course?"
              value={f.interestedCourseId}
              onChange={set('interestedCourseId')}
            >
              <option value="">Not sure yet</option>
              {s.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.pricePaise ? ` (${money(c.pricePaise)})` : ''}
                </option>
              ))}
            </SelectField>
            <TextareaField
              label="Anything we should know? (optional)"
              value={f.message}
              onChange={set('message')}
            />
            <input
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              className="absolute -left-[9999px]"
              name="website"
              value={f.website}
              onChange={(e) => set('website')(e.target.value)}
            />
            {state.error && (
              <p role="alert" className="text-sm text-red-600">
                {state.error}
              </p>
            )}
            <Button type="submit" loading={state.busy} className="w-full">
              Ask us to call me
            </Button>
          </form>
        </Card>
      )}
    </main>
  );
}
