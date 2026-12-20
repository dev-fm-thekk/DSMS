import { useEffect, useState } from 'react';
import { businessDate } from '@dsms/shared';
import { Async } from '@/components/Async';
import { SelectField, TextField } from '@/components/forms';
import { Button, Modal } from '@/components/ui';
import { formatTime, humanize, money } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

interface LearnerHit {
  id: string;
  fullName: string;
  phone: string;
}
interface EnrollmentHit {
  id: string;
  code: string;
  course: { name: string };
}
interface Slot {
  start: string;
  end: string;
  suggestedInstructor: { id: string; name: string };
  suggestedVehicle: { id: string; displayName: string };
  alternativesCount: number;
}
interface Availability {
  slots: Slot[];
  durationMinutes: number;
}
interface AddressRow {
  id: string;
  label: string;
  line1: string;
  locality: string | null;
  city: string;
  pincode: string;
  isDefaultPickup: boolean;
}

const addressText = (a: AddressRow) =>
  [a.line1, a.locality, a.city, a.pincode].filter(Boolean).join(', ');

/**
 * Book a lesson on one screen: who, which day, which free time. A trial needs no course (the person may not have joined
 * yet): choose car or scooter and how long instead. Home pick-up needs one of the learner's addresses.
 */
export function BookLessonDialog({
  date,
  onClose,
  learnerId: preset,
  selfService,
  enquiryId,
  initialType = 'practical',
}: {
  date: string;
  onClose: () => void;
  learnerId?: string;
  selfService?: boolean;
  /** the enquiry this trial belongs to, so its status moves along when the lesson is booked */
  enquiryId?: string;
  initialType?: 'practical' | 'trial';
}) {
  const { timezone, can } = useTenant();
  const [learnerId, setLearnerId] = useState(preset ?? '');
  const [enrollmentId, setEnrollmentId] = useState('');
  const today = businessDate(new Date(), timezone);
  // opened from a day that has gone (the schedule can show past days): start from today instead
  const [day, setDay] = useState(date < today ? today : date);
  const past = !!day && day < today;
  const [lessonType, setLessonType] = useState<string>(initialType);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [pickup, setPickup] = useState(false);
  const [addressId, setAddressId] = useState('');
  const [vehicleType, setVehicleType] = useState('car');
  const [minutes, setMinutes] = useState('45');
  const [gender, setGender] = useState('any');
  const trial = lessonType === 'trial';

  const learners = useSchoolQuery<{ data: LearnerHit[] }>(
    ['learners-pick'],
    '/learners',
    { limit: 100 },
    { enabled: !preset },
  );
  const enrollments = useSchoolQuery<{ data: EnrollmentHit[] }>(
    ['enrollments-pick', learnerId],
    '/enrollments',
    { learnerId, status: 'active', limit: 20 },
    { enabled: !!learnerId && !trial },
  );
  const learner = useSchoolQuery<{ status: string; addresses: AddressRow[] }>(
    ['learner', learnerId],
    `/learners/${learnerId}`,
    undefined,
    { enabled: !!learnerId },
  );
  const trials = useSchoolQuery<{ data: { status: string }[] }>(
    ['trial-lessons', learnerId],
    '/lessons',
    { learnerId, lessonType: 'trial', limit: 20 },
    { enabled: !!learnerId },
  );
  // a trial is one-time and only for someone who has not joined: say so here, the server enforces it
  const trialUsed = (trials.data?.data ?? []).some((l) => l.status !== 'cancelled');
  const trialKnown = !!learner.data && !!trials.data;
  const trialBlocked = trialKnown && (learner.data!.status !== 'prospect' || trialUsed);
  const trialReason =
    learner.data?.status !== 'prospect'
      ? 'They have joined, so a trial lesson is no longer offered. Book a lesson from their course.'
      : 'They have already had or booked their trial lesson.';
  useEffect(() => {
    // someone picked a learner who cannot have a trial: fall back to a normal lesson
    if (trialBlocked && lessonType === 'trial' && !enquiryId) {
      setLessonType('practical');
      setSlot(null);
    }
  }, [trialBlocked, lessonType, enquiryId]);
  const addresses = learner.data?.addresses ?? [];
  const chosenAddress =
    addressId || (addresses.find((a) => a.isDefaultPickup) ?? addresses[0])?.id || '';

  const ready = (trial ? !!learnerId : !!enrollmentId) && !past && !(trial && trialBlocked);
  const avail = useSchoolQuery<Availability>(
    [
      'availability',
      trial
        ? `trial-${learnerId}-${vehicleType}-${minutes}-${gender}-${pickup}`
        : `${enrollmentId}-${pickup}`,
      day,
      lessonType,
    ],
    '/scheduling/availability',
    trial
      ? {
          date: day,
          lessonType,
          vehicleType,
          durationMinutes: Number(minutes),
          preferredInstructorGender: gender,
          pickup: pickup || undefined,
          selfService: selfService || undefined,
        }
      : {
          date: day,
          enrollmentId,
          lessonType,
          pickup: pickup || undefined,
          selfService: selfService || undefined,
        },
    { enabled: ready },
  );
  const book = useSchoolAction<{ billingStatus: string; unitPricePaise: number | null }>({
    success: 'Lesson booked',
    refresh: [
      ['lessons'],
      ['trial-lessons'],
      ['schedule-day'],
      ['enrollment-usage'],
      ['enquiry'],
      ['enquiries'],
      ['enquiry-summary'],
    ],
  });
  const addressOk = !pickup || !!chosenAddress;

  return (
    <Modal open onClose={onClose} title={trial ? 'Book a trial lesson' : 'Book a lesson'} wide>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {preset ? (
            <div />
          ) : (
            <Async query={learners}>
              {(l) => (
                <SelectField
                  label="Learner"
                  value={learnerId}
                  onChange={(v) => {
                    setLearnerId(v);
                    setEnrollmentId('');
                    setAddressId('');
                    setSlot(null);
                  }}
                >
                  <option value="">Choose…</option>
                  {l.data.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.fullName}
                    </option>
                  ))}
                </SelectField>
              )}
            </Async>
          )}
          <SelectField
            label="Kind of lesson"
            value={lessonType}
            onChange={(v) => {
              setLessonType(v);
              setEnrollmentId('');
              setSlot(null);
            }}
            disabled={!!enquiryId}
          >
            {['practical', 'refresher', 'trial']
              .filter((t) => t !== 'trial' || !trialBlocked || lessonType === 'trial')
              .map((t) => (
                <option key={t} value={t}>
                  {humanize(t)}
                </option>
              ))}
          </SelectField>
          {trial ? (
            <>
              <SelectField
                label="Car or scooter"
                value={vehicleType}
                onChange={(v) => {
                  setVehicleType(v);
                  setSlot(null);
                }}
              >
                <option value="car">Car</option>
                <option value="scooter">Scooter</option>
              </SelectField>
              <SelectField
                label="How long"
                value={minutes}
                onChange={(v) => {
                  setMinutes(v);
                  setSlot(null);
                }}
              >
                {['30', '45', '60'].map((m) => (
                  <option key={m} value={m}>
                    {m} minutes
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Instructor"
                value={gender}
                onChange={(v) => {
                  setGender(v);
                  setSlot(null);
                }}
              >
                <option value="any">Any instructor</option>
                <option value="female">A woman instructor</option>
                <option value="male">A man instructor</option>
              </SelectField>
            </>
          ) : (
            <SelectField
              label="Course"
              value={enrollmentId}
              onChange={(v) => {
                setEnrollmentId(v);
                setSlot(null);
              }}
              disabled={!learnerId}
            >
              <option value="">
                {learnerId
                  ? enrollments.data?.data.length === 0
                    ? 'No active course'
                    : 'Choose…'
                  : 'Pick a learner first'}
              </option>
              {enrollments.data?.data.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.course.name} ({x.code})
                </option>
              ))}
            </SelectField>
          )}
          <TextField
            label="Day"
            type="date"
            min={today}
            value={day}
            onChange={(v) => {
              setDay(v);
              setSlot(null);
            }}
          />
        </div>
        {learnerId && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4"
              checked={pickup}
              onChange={(e) => {
                setPickup(e.target.checked);
                setSlot(null);
              }}
            />{' '}
            Pick the learner up from home
          </label>
        )}
        {trial && trialBlocked && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{trialReason}</p>
        )}
        {past && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            That day has already passed. Pick today or a later day.
          </p>
        )}
        {ready && (
          <div>
            <p className="mb-1 text-sm font-medium">Free times</p>
            <Async query={avail}>
              {(a) =>
                a.slots.length === 0 ? (
                  <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                    Nothing free on this day. Try another day.
                  </p>
                ) : (
                  <ul className="grid max-h-56 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                    {a.slots.map((s) => (
                      <li key={s.start}>
                        <button
                          type="button"
                          aria-pressed={slot?.start === s.start}
                          onClick={() => setSlot(s)}
                          className={`min-h-11 w-full rounded-lg border px-2 text-sm ${slot?.start === s.start ? 'border-brand bg-brand/10 font-medium' : 'border-slate-300 hover:bg-slate-50'}`}
                        >
                          {formatTime(s.start, timezone)}
                        </button>
                      </li>
                    ))}
                  </ul>
                )
              }
            </Async>
          </div>
        )}
        {slot && (
          <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm">
            <p>
              <strong>
                {formatTime(slot.start, timezone)} to {formatTime(slot.end, timezone)}
              </strong>{' '}
              with {slot.suggestedInstructor.name} in {slot.suggestedVehicle.displayName}.
            </p>
          </div>
        )}
        {pickup && learnerId && (
          <PickupAddress
            learnerId={learnerId}
            addresses={addresses}
            loading={learner.isPending}
            value={chosenAddress}
            onChange={setAddressId}
            canAdd={can('learner:write')}
          />
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button
            disabled={!slot || !addressOk}
            loading={book.isPending}
            onClick={() =>
              slot &&
              book.mutate(
                {
                  path: '/lessons',
                  body: {
                    lessonType,
                    learnerId,
                    ...(trial ? { enquiryId } : { enrollmentId }),
                    instructorId: slot.suggestedInstructor.id,
                    vehicleId: slot.suggestedVehicle.id,
                    startsAt: slot.start,
                    endsAt: slot.end,
                    pickupRequired: pickup,
                    ...(pickup ? { pickupAddressId: chosenAddress } : {}),
                    acceptExtraCharge: true,
                  },
                },
                {
                  onSuccess: (l) => {
                    if (l.billingStatus === 'billable' && l.unitPricePaise)
                      window.alert(
                        `This lesson is extra and will be billed at ${money(l.unitPricePaise)}.`,
                      );
                    onClose();
                  },
                },
              )
            }
          >
            {trial ? 'Book trial' : 'Book lesson'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** Which of the learner's addresses to collect from, or a quick way to add one. */
function PickupAddress({
  learnerId,
  addresses,
  loading,
  value,
  onChange,
  canAdd,
}: {
  learnerId: string;
  addresses: AddressRow[];
  loading: boolean;
  value: string;
  onChange: (id: string) => void;
  canAdd: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [line1, setLine1] = useState('');
  const [pincode, setPincode] = useState('');
  const add = useSchoolAction<{ id: string }>({
    success: 'Address added',
    refresh: [['learner', learnerId]],
  });

  if (loading) return <p className="text-sm text-slate-500">Loading addresses…</p>;
  const form = adding || addresses.length === 0;
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 p-3">
      <p className="text-sm font-medium">Pick-up address</p>
      {addresses.length > 0 && !adding && (
        <SelectField label="From" value={value} onChange={onChange}>
          {addresses.map((a) => (
            <option key={a.id} value={a.id}>
              {humanize(a.label)}: {addressText(a)}
            </option>
          ))}
        </SelectField>
      )}
      {form && canAdd && (
        <div className="grid gap-2 sm:grid-cols-[1fr_8rem_auto] sm:items-end">
          <TextField label="Street and area" required value={line1} onChange={setLine1} />
          <TextField
            label="PIN code"
            inputMode="numeric"
            maxLength={6}
            required
            value={pincode}
            onChange={setPincode}
          />
          <Button
            loading={add.isPending}
            disabled={line1.trim().length < 3 || !/^[1-9]\d{5}$/.test(pincode)}
            onClick={() =>
              add.mutate(
                {
                  path: `/learners/${learnerId}/addresses`,
                  body: { label: 'home', line1: line1.trim(), pincode, isDefaultPickup: true },
                },
                {
                  onSuccess: (a) => {
                    onChange(a.id);
                    setAdding(false);
                    setLine1('');
                    setPincode('');
                  },
                },
              )
            }
          >
            Save address
          </Button>
        </div>
      )}
      {form && !canAdd && (
        <p className="text-sm text-amber-700">No address on file. Ask the school to add yours.</p>
      )}
      {addresses.length > 0 && canAdd && (
        <Button variant="ghost" size="sm" onClick={() => setAdding(!adding)}>
          {adding ? 'Use a saved address' : 'Add another address'}
        </Button>
      )}
    </div>
  );
}
