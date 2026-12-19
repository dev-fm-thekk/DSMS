import { Plus } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/DataTable';
import { SelectField, Tabs, TextField, TextareaField } from '@/components/forms';
import { Async } from '@/components/Async';
import {
  Button,
  ErrorState,
  Modal,
  MoneyText,
  PageHeader,
  Spinner,
  StatusBadge,
} from '@/components/ui';
import { formatDate, humanize, toPaise } from '@/lib/format';
import { useSchoolAction, useSchoolList } from '@/lib/hooks';
import { errorText } from '@/lib/query';
import { businessDate } from '@dsms/shared';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

interface Instructor {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  employeeCode: string | null;
  gender: string;
  drivingLicenceNumber: string;
  drivingLicenceExpiresOn: string | null;
  instructorCertificateNo: string | null;
  employmentType: string;
  status: string;
  joinedOn: string;
  bio: string | null;
  vehicleTypes: string[];
}

const VEHICLES: [string, string][] = [
  ['car', 'Car'],
  ['scooter', 'Scooter'],
  ['simulator', 'Simulator'],
];

export function InstructorsPage() {
  const { can } = useTenant();
  const [open, setOpen] = useState<Instructor | 'new' | null>(null);
  const list = useSchoolList<Instructor>(['instructors'], '/instructors', { limit: 50 });
  const manage = can('instructor:manage');
  return (
    <>
      <PageHeader
        title="Instructors"
        actions={
          manage && (
            <Button onClick={() => setOpen('new')}>
              <Plus className="size-4" aria-hidden /> Add instructor
            </Button>
          )
        }
      />
      {list.query.isPending ? (
        <Spinner />
      ) : list.query.isError ? (
        <ErrorState message={errorText(list.query.error)} />
      ) : (
        <>
          <DataTable
            rows={list.rows}
            rowKey={(i) => i.id}
            empty="No instructors yet. Add the people who teach."
            onRowClick={manage ? (i) => setOpen(i) : undefined}
            columns={[
              { header: 'Name', cell: (i) => <span className="font-medium">{i.fullName}</span> },
              { header: 'Code', cell: (i) => i.employeeCode ?? '' },
              { header: 'Phone', cell: (i) => i.phone },
              { header: 'Teaches', cell: (i) => i.vehicleTypes.map(humanize).join(', ') },
              { header: 'Employment', cell: (i) => humanize(i.employmentType) },
              {
                header: 'Licence until',
                cell: (i) =>
                  i.drivingLicenceExpiresOn ? formatDate(i.drivingLicenceExpiresOn) : '',
              },
              { header: 'Status', cell: (i) => <StatusBadge status={i.status} /> },
            ]}
          />
          {list.hasMore && (
            <div className="mt-3 text-center">
              <Button variant="secondary" loading={list.loadingMore} onClick={list.more}>
                Load more
              </Button>
            </div>
          )}
        </>
      )}
      {open === 'new' && <AddInstructor onClose={() => setOpen(null)} />}
      {open && open !== 'new' && (
        <InstructorDialog instructor={open} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

function VehicleChecks({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium">Can teach</legend>
      <div className="flex flex-wrap gap-3">
        {VEHICLES.map(([v, label]) => (
          <label key={v} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4"
              checked={value.includes(v)}
              onChange={(e) =>
                onChange(e.target.checked ? [...value, v] : value.filter((x) => x !== v))
              }
            />
            {label}
          </label>
        ))}
      </div>
      {value.length === 0 && <p className="mt-1 text-xs text-red-600">Pick at least one.</p>}
    </fieldset>
  );
}

function AddInstructor({ onClose }: { onClose: () => void }) {
  const { timezone } = useTenant();
  const [f, setF] = useState({
    fullName: '',
    phone: '',
    email: '',
    employeeCode: '',
    gender: 'male',
    licence: '',
    licenceExpiry: '',
    employmentType: 'full_time',
    joinedOn: businessDate(new Date(), timezone),
    rate: '',
  });
  const [types, setTypes] = useState<string[]>(['car']);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const act = useSchoolAction({
    success: 'Instructor added. They can sign in with their phone number.',
    refresh: [['instructors'], ['setup-checklist'], ['usage']],
  });
  const rate = f.rate.trim() ? toPaise(f.rate) : undefined;

  return (
    <Modal open onClose={onClose} title="Add an instructor" wide>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate(
            {
              path: '/instructors',
              body: {
                person: {
                  fullName: f.fullName.trim(),
                  phone: f.phone.trim(),
                  email: f.email.trim() || undefined,
                },
                employeeCode: f.employeeCode.trim(),
                gender: f.gender,
                drivingLicenceNumber: f.licence.trim(),
                drivingLicenceExpiresOn: f.licenceExpiry,
                employmentType: f.employmentType,
                joinedOn: f.joinedOn,
                vehicleTypes: types,
                hourlyRatePaise: rate || undefined,
              },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="Full name" required value={f.fullName} onChange={set('fullName')} />
          <TextField
            label="Mobile number"
            type="tel"
            required
            value={f.phone}
            onChange={set('phone')}
            hint="They sign in with this and a code."
          />
          <TextField
            label="Email (optional)"
            type="email"
            value={f.email}
            onChange={set('email')}
          />
          <TextField
            label="Staff code"
            required
            value={f.employeeCode}
            onChange={set('employeeCode')}
            hint="For example INS-11"
          />
          <SelectField label="Gender" value={f.gender} onChange={set('gender')}>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
            <option value="undisclosed">Prefer not to say</option>
          </SelectField>
          <SelectField label="Employment" value={f.employmentType} onChange={set('employmentType')}>
            <option value="full_time">Full time</option>
            <option value="part_time">Part time</option>
            <option value="contract">Contract</option>
          </SelectField>
          <TextField
            label="Driving licence number"
            required
            minLength={3}
            value={f.licence}
            onChange={set('licence')}
          />
          <TextField
            label="Licence valid until"
            type="date"
            required
            value={f.licenceExpiry}
            onChange={set('licenceExpiry')}
          />
          <TextField
            label="Joined on"
            type="date"
            required
            value={f.joinedOn}
            onChange={set('joinedOn')}
          />
          <TextField
            label="Pay per hour (₹)"
            inputMode="decimal"
            value={f.rate}
            onChange={set('rate')}
            hint="Used for payroll. You can add it later."
          />
        </div>
        <VehicleChecks value={types} onChange={setTypes} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={act.isPending} disabled={types.length === 0}>
            Add instructor
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function InstructorDialog({
  instructor,
  onClose,
}: {
  instructor: Instructor;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'details' | 'shifts' | 'pay'>('details');
  return (
    <Modal open onClose={onClose} title={instructor.fullName} wide>
      <Tabs
        tabs={[
          { id: 'details', label: 'Details' },
          { id: 'shifts', label: 'Weekly shifts' },
          { id: 'pay', label: 'Pay rate' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'details' && <Details i={instructor} onDone={onClose} />}
      {tab === 'shifts' && <Shifts i={instructor} />}
      {tab === 'pay' && <Pay i={instructor} />}
    </Modal>
  );
}

function Details({ i, onDone }: { i: Instructor; onDone: () => void }) {
  const [f, setF] = useState({
    gender: i.gender,
    licence: i.drivingLicenceNumber,
    expiry: i.drivingLicenceExpiresOn ?? '',
    employmentType: i.employmentType,
    status: i.status,
    bio: i.bio ?? '',
  });
  const [types, setTypes] = useState<string[]>(i.vehicleTypes);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const act = useSchoolAction({ success: 'Saved', refresh: [['instructors'], ['usage']] });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        act.mutate(
          {
            method: 'patch',
            path: `/instructors/${i.id}`,
            body: {
              gender: f.gender,
              drivingLicenceNumber: f.licence.trim(),
              drivingLicenceExpiresOn: f.expiry || undefined,
              employmentType: f.employmentType,
              status: f.status,
              bio: f.bio.trim() || null,
              vehicleTypes: types,
              ...(f.status === 'inactive' && i.status !== 'inactive'
                ? { leftOn: businessDate(new Date(), 'Asia/Kolkata') }
                : {}),
            },
          },
          { onSuccess: onDone },
        );
      }}
    >
      <p className="text-sm text-slate-600">
        {i.phone}
        {i.employeeCode ? ` · ${i.employeeCode}` : ''}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Driving licence number"
          required
          value={f.licence}
          onChange={set('licence')}
        />
        <TextField
          label="Licence valid until"
          type="date"
          value={f.expiry}
          onChange={set('expiry')}
        />
        <SelectField label="Employment" value={f.employmentType} onChange={set('employmentType')}>
          <option value="full_time">Full time</option>
          <option value="part_time">Part time</option>
          <option value="contract">Contract</option>
        </SelectField>
        <SelectField label="Status" value={f.status} onChange={set('status')}>
          <option value="active">Active</option>
          <option value="inactive">Left or on a break</option>
        </SelectField>
      </div>
      <VehicleChecks value={types} onChange={setTypes} />
      <TextareaField label="About" value={f.bio} onChange={set('bio')} />
      {f.status === 'inactive' && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          They will not be offered for new lessons.
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          Close
        </Button>
        <Button type="submit" loading={act.isPending} disabled={types.length === 0}>
          Save
        </Button>
      </div>
    </form>
  );
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
interface Shift {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
}
interface Slot {
  shiftTemplateId: string;
  weekday: number;
  effectiveFrom: string;
  effectiveTo: string | null;
}

/** Which shift the instructor works on each day of the week (blank = day off). */
function Shifts({ i }: { i: Instructor }) {
  const { timezone } = useTenant();
  const shifts = useSchoolQuery<{ data: Shift[] }>(['shift-templates'], '/shift-templates');
  const roster = useSchoolQuery<{ data: Slot[] }>(['roster', i.id], `/instructors/${i.id}/roster`);
  return (
    <Async query={shifts}>
      {(s) => (
        <Async query={roster}>
          {(r) => (
            <RosterForm
              i={i}
              shifts={s.data}
              current={r.data}
              today={businessDate(new Date(), timezone)}
            />
          )}
        </Async>
      )}
    </Async>
  );
}

function RosterForm({
  i,
  shifts,
  current,
  today,
}: {
  i: Instructor;
  shifts: Shift[];
  current: Slot[];
  today: string;
}) {
  const open = current.filter((x) => !x.effectiveTo || x.effectiveTo >= today);
  const [week, setWeek] = useState<Record<number, string>>(
    Object.fromEntries(open.map((x) => [x.weekday, x.shiftTemplateId])),
  );
  const act = useSchoolAction({
    success: 'Weekly shifts saved',
    refresh: [['roster', i.id], ['availability']],
  });
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        act.mutate({
          method: 'put',
          path: `/instructors/${i.id}/roster`,
          body: {
            assignments: Object.entries(week)
              .filter(([, shift]) => shift)
              .map(([day, shift]) => ({
                shiftTemplateId: shift,
                weekday: Number(day),
                effectiveFrom: today,
              })),
          },
        });
      }}
    >
      <ul className="space-y-2">
        {DAYS.map((name, idx) => (
          <li key={name} className="grid grid-cols-[7rem_1fr] items-center gap-2">
            <span className="text-sm">{name}</span>
            <select
              aria-label={name}
              className="min-h-11 rounded-lg border border-slate-300 px-2"
              value={week[idx + 1] ?? ''}
              onChange={(e) => setWeek((w) => ({ ...w, [idx + 1]: e.target.value }))}
            >
              <option value="">Day off</option>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.startTime} to {s.endTime})
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-500">
        Changes apply from today. Lessons already booked are not moved.
      </p>
      <Button type="submit" loading={act.isPending}>
        Save shifts
      </Button>
    </form>
  );
}

interface Rate {
  id: string;
  hourlyRatePaise: number;
  effectiveFrom: string;
  effectiveTo: string | null;
}

function Pay({ i }: { i: Instructor }) {
  const { timezone } = useTenant();
  const rates = useSchoolQuery<{ data: Rate[] }>(
    ['pay-rates', i.id],
    `/instructors/${i.id}/pay-rates`,
  );
  const [rate, setRate] = useState('');
  const [from, setFrom] = useState(businessDate(new Date(), timezone));
  const act = useSchoolAction({ success: 'New rate saved', refresh: [['pay-rates', i.id]] });
  const paise = toPaise(rate);
  return (
    <div className="space-y-4">
      <Async query={rates}>
        {(r) =>
          r.data.length === 0 ? (
            <p className="text-sm text-slate-500">
              No pay rate yet. Payroll cannot work out their pay without one.
            </p>
          ) : (
            <ul className="space-y-1 text-sm">
              {r.data.map((x) => (
                <li key={x.id} className="flex justify-between gap-2">
                  <span>
                    From {formatDate(x.effectiveFrom)}
                    {x.effectiveTo ? ` to ${formatDate(x.effectiveTo)}` : ' (current)'}
                  </span>
                  <span>
                    <MoneyText paise={x.hourlyRatePaise} /> per hour
                  </span>
                </li>
              ))}
            </ul>
          )
        }
      </Async>
      <form
        className="space-y-3 rounded-lg bg-slate-50 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (paise)
            act.mutate(
              {
                path: `/instructors/${i.id}/pay-rates`,
                body: { hourlyRatePaise: paise, effectiveFrom: from },
              },
              { onSuccess: () => setRate('') },
            );
        }}
      >
        <p className="text-sm font-medium">Change the rate</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="New rate per hour (₹)"
            inputMode="decimal"
            required
            value={rate}
            onChange={setRate}
          />
          <TextField label="From" type="date" required value={from} onChange={setFrom} />
        </div>
        <Button type="submit" loading={act.isPending} disabled={!paise}>
          Save rate
        </Button>
      </form>
    </div>
  );
}
