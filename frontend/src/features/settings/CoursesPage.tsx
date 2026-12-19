import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Async } from '@/components/Async';
import { SelectField, TextField, TextareaField } from '@/components/forms';
import { Badge, Button, Card, Modal, MoneyText, PageHeader } from '@/components/ui';
import { humanize, toPaise } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

interface Component {
  type: string;
  quantity: number | null;
  durationMinutes: number | null;
}
interface Course {
  id: string;
  code: string;
  name: string;
  description: string | null;
  vehicleType: string;
  pricingModel: string;
  pricePaise: number;
  extraLessonPricePaise: number | null;
  lessonDurationMinutes: number;
  isActive: boolean;
  archivedAt: string | null;
  components: Component[];
  priceBreakdown: {
    taxableValuePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    pricesIncludeGst: boolean;
  };
}

export function CoursesPage() {
  const { can } = useTenant();
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Course | 'new' | null>(null);
  const q = useSchoolQuery<{ courses: Course[] }>(['courses', showArchived], '/courses', {
    includeInactive: showArchived,
  });
  const act = useSchoolAction({ refresh: [['courses'], ['courses-pick']] });
  const manage = can('course:manage');

  return (
    <>
      <PageHeader
        title="Courses and prices"
        subtitle="Changing a price affects new enrollments only. Learners already enrolled keep the price they signed."
        actions={
          manage && (
            <Button onClick={() => setEditing('new')}>
              <Plus className="size-4" aria-hidden /> Add course
            </Button>
          )
        }
      />
      <label className="mb-3 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4"
          checked={showArchived}
          onChange={(e) => setShowArchived(e.target.checked)}
        />{' '}
        Show archived courses
      </label>
      <Async query={q}>
        {({ courses }) => (
          <div className="grid gap-3 md:grid-cols-2">
            {courses.map((c) => (
              <Card key={c.id} className={c.archivedAt ? 'opacity-60' : ''}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-medium">{c.name}</h2>
                    <p className="text-xs text-slate-500">
                      {c.code} · {humanize(c.vehicleType)} · {humanize(c.pricingModel)}
                    </p>
                  </div>
                  {c.archivedAt ? (
                    <Badge tone="neutral">Archived</Badge>
                  ) : (
                    !c.isActive && <Badge tone="warn">Not open for enrollment</Badge>
                  )}
                </div>
                {c.description && <p className="mt-2 text-sm text-slate-600">{c.description}</p>}
                <p className="mt-2 text-lg font-semibold">
                  <MoneyText paise={c.pricePaise} />
                  {c.pricingModel === 'per_session' && (
                    <span className="text-sm font-normal text-slate-500"> per lesson</span>
                  )}
                </p>
                <p className="text-xs text-slate-500">
                  {c.priceBreakdown.pricesIncludeGst ? 'Includes' : 'Plus'} GST: taxable{' '}
                  <MoneyText paise={c.priceBreakdown.taxableValuePaise} />, CGST{' '}
                  <MoneyText paise={c.priceBreakdown.cgstPaise} />, SGST{' '}
                  <MoneyText paise={c.priceBreakdown.sgstPaise} />
                </p>
                {c.components.length > 0 && (
                  <p className="mt-2 text-xs text-slate-600">
                    {c.components
                      .map((k) => `${k.quantity ?? ''} ${humanize(k.type)}`.trim())
                      .join(' · ')}
                  </p>
                )}
                {manage && (
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setEditing(c)}>
                      Edit
                    </Button>
                    {c.archivedAt ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={act.isPending}
                        onClick={() => act.mutate({ path: `/courses/${c.id}/restore` })}
                      >
                        Restore
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        loading={act.isPending}
                        onClick={() => act.mutate({ method: 'del', path: `/courses/${c.id}` })}
                      >
                        Archive
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </Async>
      {editing && (
        <CourseForm course={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function CourseForm({ course, onClose }: { course: Course | null; onClose: () => void }) {
  const practical = course?.components.find((k) => k.type === 'practical_lesson');
  const [f, setF] = useState({
    name: course?.name ?? '',
    code: course?.code ?? '',
    description: course?.description ?? '',
    vehicleType: course?.vehicleType ?? 'car',
    pricingModel: course?.pricingModel ?? 'package',
    price: course ? String(course.pricePaise / 100) : '',
    extra: course?.extraLessonPricePaise != null ? String(course.extraLessonPricePaise / 100) : '',
    duration: String(course?.lessonDurationMinutes ?? 45),
    lessons: String(practical?.quantity ?? 10),
    reason: '',
    isActive: course?.isActive ?? true,
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const act = useSchoolAction<unknown>({
    success: course ? 'Course saved' : 'Course added',
    refresh: [['courses'], ['courses-pick'], ['setup-checklist']],
  });
  const price = toPaise(f.price);
  const priceChanged = course && price !== null && price !== course.pricePaise;

  return (
    <Modal open onClose={onClose} title={course ? `Edit ${course.name}` : 'Add a course'} wide>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (price === null) return;
          const base = {
            name: f.name.trim(),
            description: f.description.trim() || null,
            vehicleType: f.vehicleType,
            pricingModel: f.pricingModel,
            pricePaise: price,
            extraLessonPricePaise: f.pricingModel === 'package' ? (toPaise(f.extra) ?? 0) : null,
            lessonDurationMinutes: Number(f.duration),
            isActive: f.isActive,
          };
          if (course)
            act.mutate(
              {
                method: 'patch',
                path: `/courses/${course.id}`,
                body: {
                  ...base,
                  ...(priceChanged ? { priceChangeReason: f.reason.trim() || undefined } : {}),
                },
              },
              { onSuccess: onClose },
            );
          else
            act.mutate(
              {
                path: '/courses',
                body: {
                  ...base,
                  code: f.code
                    .trim()
                    .toUpperCase()
                    .replaceAll(/[^A-Z0-9_]+/g, '_'),
                  components:
                    f.pricingModel === 'package'
                      ? [
                          {
                            type: 'practical_lesson',
                            quantity: Number(f.lessons),
                            durationMinutes: Number(f.duration),
                          },
                        ]
                      : [],
                },
              },
              { onSuccess: onClose },
            );
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="Name" required value={f.name} onChange={set('name')} />
          {!course && (
            <TextField
              label="Short code"
              required
              value={f.code}
              onChange={set('code')}
              hint="Capital letters, like CAR_BASIC"
            />
          )}
          <SelectField
            label="Vehicle"
            value={f.vehicleType}
            onChange={set('vehicleType')}
            disabled={!!course}
          >
            <option value="car">Car</option>
            <option value="scooter">Scooter</option>
          </SelectField>
          <SelectField
            label="How it is sold"
            value={f.pricingModel}
            onChange={set('pricingModel')}
            disabled={!!course}
          >
            <option value="package">A package of lessons</option>
            <option value="per_session">Pay per lesson</option>
          </SelectField>
          <TextField
            label={
              f.pricingModel === 'package' ? 'Package price (₹, with GST)' : 'Price per lesson (₹)'
            }
            inputMode="decimal"
            required
            value={f.price}
            onChange={set('price')}
          />
          {f.pricingModel === 'package' && (
            <TextField
              label="Price of an extra lesson (₹)"
              inputMode="decimal"
              required
              value={f.extra}
              onChange={set('extra')}
            />
          )}
          <TextField
            label="Lesson length (minutes)"
            type="number"
            min={15}
            max={180}
            required
            value={f.duration}
            onChange={set('duration')}
          />
          {!course && f.pricingModel === 'package' && (
            <TextField
              label="Number of driving lessons"
              type="number"
              min={1}
              required
              value={f.lessons}
              onChange={set('lessons')}
            />
          )}
        </div>
        <TextareaField label="Description" value={f.description} onChange={set('description')} />
        {priceChanged && (
          <TextField
            label="Why is the price changing?"
            value={f.reason}
            onChange={set('reason')}
            hint="Kept in the price history."
          />
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4"
            checked={f.isActive}
            onChange={(e) => setF((p) => ({ ...p, isActive: e.target.checked }))}
          />{' '}
          Open for new enrollments
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={act.isPending} disabled={price === null}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
