import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Async } from '@/components/Async';
import { SelectField, TextField } from '@/components/forms';
import { Button, Card, MoneyText, PageHeader } from '@/components/ui';
import { toPaise } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import {
  InstallmentEditor,
  evenRows,
  toInstallments,
  totalOf,
  type InstallmentRow,
} from './InstallmentEditor';

interface Course {
  id: string;
  name: string;
  pricePaise: number;
  description: string | null;
  pricingModel: string;
  status?: string;
}
interface LearnerHit {
  id: string;
  fullName: string;
  phone: string;
  code: string;
}

/** Pick the learner, the course and how they will pay. Creates a draft that is finished (signed, activated) on the next page. */
export function NewEnrollmentPage() {
  const { slug } = useTenant();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [learnerId, setLearnerId] = useState(params.get('learnerId') ?? '');
  const [courseId, setCourseId] = useState('');
  const [plan, setPlan] = useState('split_50_50');
  const [discount, setDiscount] = useState('');
  const [why, setWhy] = useState('');
  const [startsOn, setStartsOn] = useState('');
  const [rows, setRows] = useState<InstallmentRow[]>([]);
  const learners = useSchoolQuery<{ data: LearnerHit[] }>(['learners-pick'], '/learners', {
    limit: 100,
  });
  const courses = useSchoolQuery<{ courses: Course[] }>(['courses-pick'], '/courses');
  const create = useSchoolAction<{ id: string }>({ success: 'Draft enrollment created' });
  const course = courses.data?.courses.find((c) => c.id === courseId);
  const off = toPaise(discount) ?? 0;
  const perLesson = course?.pricingModel === 'per_session';
  const net = Math.max(0, (course?.pricePaise ?? 0) - off);
  const custom = plan === 'custom' && !perLesson;
  const schedule = custom ? toInstallments(rows) : null;
  const scheduleOk = !custom || (schedule !== null && totalOf(rows) === net);

  return (
    <>
      <PageHeader
        title="New enrollment"
        subtitle="Step 1 of 3: choose the course. Next you collect the signature, then start it."
      />
      <Card className="max-w-xl">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate(
              {
                path: '/enrollments',
                body: {
                  learnerId,
                  courseId,
                  paymentPlan: perLesson ? 'full_upfront' : plan,
                  discountPaise: perLesson ? 0 : off,
                  discountReason: off > 0 && !perLesson ? why : null,
                  ...(custom ? { installments: schedule } : {}),
                  startsOn: startsOn || null,
                },
              },
              { onSuccess: (r) => void navigate(`/t/${slug}/enrollments/${r.id}`) },
            );
          }}
        >
          <Async query={learners}>
            {(l) => (
              <SelectField label="Learner" required value={learnerId} onChange={setLearnerId}>
                <option value="">Choose…</option>
                {l.data.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.fullName} · {x.phone}
                  </option>
                ))}
              </SelectField>
            )}
          </Async>
          <Async query={courses}>
            {(c) => (
              <SelectField label="Course" required value={courseId} onChange={setCourseId}>
                <option value="">Choose…</option>
                {c.courses.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </SelectField>
            )}
          </Async>
          {course && (
            <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              {course.description}{' '}
              <MoneyText paise={course.pricePaise} className="font-semibold text-slate-900" />{' '}
              including GST{perLesson ? ' per lesson' : ''}.
            </p>
          )}
          {perLesson ? (
            <p className="text-sm text-slate-600">
              This course is paid lesson by lesson, so there is no payment plan or discount to set.
            </p>
          ) : (
            <>
              <SelectField
                label="How will they pay?"
                value={plan}
                onChange={(v) => {
                  setPlan(v);
                  if (v === 'custom' && rows.length === 0) setRows(evenRows(net, 2));
                }}
              >
                <option value="split_50_50">Half now, half before the licence test</option>
                <option value="full_upfront">All now</option>
                <option value="custom">My own instalments</option>
              </SelectField>
              <TextField
                label="Discount (₹, optional)"
                inputMode="decimal"
                value={discount}
                onChange={setDiscount}
              />
              {off > 0 && (
                <TextField label="Why the discount?" required value={why} onChange={setWhy} />
              )}
              {custom && course && (
                <InstallmentEditor netPaise={net} rows={rows} onChange={setRows} />
              )}
            </>
          )}
          <TextField
            label="Starts on (optional)"
            type="date"
            value={startsOn}
            onChange={setStartsOn}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => void navigate(-1)}>
              Cancel
            </Button>
            <Button
              type="submit"
              loading={create.isPending}
              disabled={!learnerId || !courseId || !scheduleOk}
            >
              Create draft
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
