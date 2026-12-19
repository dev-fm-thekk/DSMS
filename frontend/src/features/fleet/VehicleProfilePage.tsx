import { ArrowLeft, Fuel, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Async } from '@/components/Async';
import { DataTable } from '@/components/DataTable';
import { SelectField, Tabs, TextField, TextareaField } from '@/components/forms';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  MoneyText,
  PageHeader,
  StatusBadge,
} from '@/components/ui';
import { formatDate, formatDateTime, humanize, methodLabel, toPaise } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { VehicleForm, type Vehicle } from './FleetPage';
import { BreakdownDialog, FuelDialog } from './VehicleDialogs';

type Tab = 'overview' | 'documents' | 'service' | 'fuel' | 'incidents' | 'fines';

interface Doc {
  id: string;
  document_type: string;
  document_number: string | null;
  issuer: string | null;
  issued_on: string | null;
  expires_on: string | null;
  cost_paise: number | null;
}
interface Service {
  id: string;
  service_type: string;
  status: string;
  scheduled_for: string | null;
  completed_at: string | null;
  odometer_km: number | null;
  vendor_name: string | null;
  description: string | null;
  cost_paise: number;
  next_due_on: string | null;
}
interface Fuel {
  id: string;
  filled_at: string;
  quantity: number;
  unit: string;
  cost_paise: number;
  odometer_km: number;
  payment_method: string | null;
}
interface Incident {
  id: string;
  incident_type: string;
  severity: string;
  status: string;
  reported_at: string;
  location_text: string | null;
  description: string | null;
  resolution_notes?: string | null;
}
interface FineRow {
  id: string;
  challan_number: string;
  offence_type: string;
  offence_at: string;
  amount_paise: number;
  due_on: string | null;
  status: string;
  liability: string;
}

const daysUntil = (iso: string) =>
  Math.ceil((new Date(`${iso}T00:00:00`).getTime() - Date.now()) / 86_400_000);

/** Everything about one car: papers, servicing, fuel, breakdowns and fines. */
export function VehicleProfilePage() {
  const { id = '' } = useParams();
  const { slug, can } = useTenant();
  const [tab, setTab] = useState<Tab>('overview');
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState<null | 'breakdown' | 'fuel'>(null);
  const q = useSchoolQuery<Vehicle>(['vehicle', id], `/vehicles/${id}`);
  return (
    <Async query={q}>
      {(v) => (
        <>
          <Link
            to={`/t/${slug}/fleet`}
            className="mb-2 inline-flex items-center gap-1 text-sm text-slate-600 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden /> Vehicles
          </Link>
          <PageHeader
            title={v.displayName}
            subtitle={[
              v.registrationNumber,
              [v.make, v.model].filter(Boolean).join(' '),
              v.manufactureYear,
            ]
              .filter(Boolean)
              .join(' · ')}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={v.status} />
                {can('fleet:log_fuel') && (
                  <Button variant="secondary" onClick={() => setDialog('fuel')}>
                    <Fuel className="size-4" aria-hidden /> Log fuel
                  </Button>
                )}
                {can('fleet:report_breakdown') && (
                  <Button variant="secondary" onClick={() => setDialog('breakdown')}>
                    <TriangleAlert className="size-4" aria-hidden /> Report a problem
                  </Button>
                )}
                {can('fleet:write') && <Button onClick={() => setEditing(true)}>Edit</Button>}
              </div>
            }
          />
          <Tabs
            tabs={[
              { id: 'overview', label: 'Overview' },
              { id: 'documents', label: 'Papers' },
              { id: 'service', label: 'Service' },
              { id: 'fuel', label: 'Fuel' },
              { id: 'incidents', label: 'Breakdowns' },
              ...(can('fine:read') ? [{ id: 'fines' as const, label: 'Fines' }] : []),
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === 'overview' && <Overview v={v} id={id} />}
          {tab === 'documents' && <Documents id={id} />}
          {tab === 'service' && <Services id={id} />}
          {tab === 'fuel' && <FuelTab id={id} />}
          {tab === 'incidents' && <Incidents id={id} />}
          {tab === 'fines' && <Fines id={id} />}
          {editing && <VehicleForm vehicle={v} onClose={() => setEditing(false)} />}
          {dialog === 'fuel' && (
            <FuelDialog
              vehicleId={id}
              vehicleName={v.displayName}
              odometerKm={v.odometerKm}
              onClose={() => setDialog(null)}
            />
          )}
          {dialog === 'breakdown' && (
            <BreakdownDialog
              vehicleId={id}
              vehicleName={v.displayName}
              onClose={() => setDialog(null)}
            />
          )}
        </>
      )}
    </Async>
  );
}

const Item = ({ k, v }: { k: string; v: React.ReactNode }) =>
  v ? (
    <div>
      <dt className="text-xs text-slate-500">{k}</dt>
      <dd className="text-sm">{v}</dd>
    </div>
  ) : null;

function Overview({ v, id }: { v: Vehicle; id: string }) {
  const docs = useSchoolQuery<{ data: Doc[] }>(['vehicle-docs', id], `/vehicles/${id}/documents`);
  const services = useSchoolQuery<{ data: Service[] }>(
    ['vehicle-services', id],
    `/vehicles/${id}/services`,
  );
  const dueDocs = (docs.data?.data ?? [])
    .filter((d) => d.expires_on && daysUntil(d.expires_on) <= 30)
    .sort((a, b) => a.expires_on!.localeCompare(b.expires_on!));
  const nextService = (services.data?.data ?? [])
    .filter((s) => s.next_due_on)
    .sort((a, b) => a.next_due_on!.localeCompare(b.next_due_on!))[0];
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <h2 className="mb-3 font-medium">Details</h2>
        <dl className="grid grid-cols-2 gap-3">
          <Item k="Kind" v={humanize(v.vehicleType)} />
          <Item k="Gearbox" v={v.transmission && humanize(v.transmission)} />
          <Item k="Fuel" v={humanize(v.fuelType)} />
          <Item k="Dual controls" v={v.isDualControl ? 'Yes' : 'No'} />
          <Item k="Colour" v={v.colour} />
          <Item
            k="Odometer"
            v={v.odometerKm != null && `${v.odometerKm.toLocaleString('en-IN')} km`}
          />
        </dl>
        {v.notes && (
          <p className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-600">{v.notes}</p>
        )}
      </Card>
      <Card>
        <h2 className="mb-3 font-medium">Needs attention</h2>
        {dueDocs.length === 0 && !nextService && (
          <p className="text-sm text-slate-500">Nothing due in the next 30 days.</p>
        )}
        <ul className="space-y-2 text-sm">
          {dueDocs.map((d) => (
            <li key={d.id} className="flex justify-between gap-2">
              <span>{humanize(d.document_type)}</span>
              <Badge tone={daysUntil(d.expires_on!) < 0 ? 'bad' : 'warn'}>
                {daysUntil(d.expires_on!) < 0
                  ? `Expired ${formatDate(d.expires_on!)}`
                  : `Expires ${formatDate(d.expires_on!)}`}
              </Badge>
            </li>
          ))}
          {nextService && (
            <li className="flex justify-between gap-2">
              <span>Next service</span>
              <Badge
                tone={
                  daysUntil(nextService.next_due_on!) < 0
                    ? 'bad'
                    : daysUntil(nextService.next_due_on!) <= 30
                      ? 'warn'
                      : 'neutral'
                }
              >
                {formatDate(nextService.next_due_on!)}
              </Badge>
            </li>
          )}
        </ul>
      </Card>
    </div>
  );
}

const DOC_TYPES = [
  'registration_certificate',
  'insurance',
  'puc_certificate',
  'fitness_certificate',
  'road_tax',
  'permit',
];

function Documents({ id }: { id: string }) {
  const { can } = useTenant();
  const q = useSchoolQuery<{ data: Doc[] }>(['vehicle-docs', id], `/vehicles/${id}/documents`);
  const [adding, setAdding] = useState(false);
  return (
    <>
      {can('fleet:write') && (
        <div className="mb-3">
          <Button onClick={() => setAdding(true)}>Add a paper</Button>
        </div>
      )}
      <Async query={q}>
        {({ data }) => (
          <DataTable
            rows={data}
            rowKey={(d) => d.id}
            empty="No papers recorded. Add the insurance, pollution certificate and the rest."
            columns={[
              {
                header: 'Paper',
                cell: (d) => <span className="font-medium">{humanize(d.document_type)}</span>,
              },
              { header: 'Number', cell: (d) => d.document_number ?? '' },
              { header: 'Issued by', cell: (d) => d.issuer ?? '' },
              {
                header: 'Valid until',
                cell: (d) =>
                  d.expires_on ? (
                    <Badge
                      tone={
                        daysUntil(d.expires_on) < 0
                          ? 'bad'
                          : daysUntil(d.expires_on) <= 30
                            ? 'warn'
                            : 'good'
                      }
                    >
                      {formatDate(d.expires_on)}
                    </Badge>
                  ) : (
                    ''
                  ),
              },
              {
                header: 'Cost',
                cell: (d) => (d.cost_paise ? <MoneyText paise={d.cost_paise} /> : ''),
                align: 'right',
              },
            ]}
          />
        )}
      </Async>
      {adding && <AddDoc id={id} onClose={() => setAdding(false)} />}
    </>
  );
}

function AddDoc({ id, onClose }: { id: string; onClose: () => void }) {
  const [f, setF] = useState({
    documentType: 'insurance',
    documentNumber: '',
    issuer: '',
    issuedOn: '',
    expiresOn: '',
    cost: '',
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const act = useSchoolAction({ success: 'Paper added', refresh: [['vehicle-docs', id]] });
  const cost = f.cost.trim() ? toPaise(f.cost) : undefined;
  return (
    <Modal open onClose={onClose} title="Add a paper">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate(
            {
              path: `/vehicles/${id}/documents`,
              body: {
                documentType: f.documentType,
                documentNumber: f.documentNumber.trim() || undefined,
                issuer: f.issuer.trim() || undefined,
                issuedOn: f.issuedOn || undefined,
                expiresOn: f.expiresOn || undefined,
                costPaise: cost || undefined,
              },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <SelectField label="Kind" value={f.documentType} onChange={set('documentType')}>
          {DOC_TYPES.map((t) => (
            <option key={t} value={t}>
              {humanize(t)}
            </option>
          ))}
        </SelectField>
        <TextField label="Number" value={f.documentNumber} onChange={set('documentNumber')} />
        <TextField label="Issued by" value={f.issuer} onChange={set('issuer')} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Issued on" type="date" value={f.issuedOn} onChange={set('issuedOn')} />
          <TextField
            label="Valid until"
            type="date"
            value={f.expiresOn}
            onChange={set('expiresOn')}
          />
        </div>
        <TextField label="Cost (₹)" inputMode="decimal" value={f.cost} onChange={set('cost')} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={act.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const SERVICE_TYPES = [
  'periodic_service',
  'repair',
  'breakdown_repair',
  'tyre_replacement',
  'battery_replacement',
  'inspection',
  'other',
];

function Services({ id }: { id: string }) {
  const { can } = useTenant();
  const q = useSchoolQuery<{ data: Service[] }>(
    ['vehicle-services', id],
    `/vehicles/${id}/services`,
  );
  const [adding, setAdding] = useState(false);
  const done = useSchoolAction({
    success: 'Marked done',
    refresh: [
      ['vehicle-services', id],
      ['vehicle', id],
    ],
  });
  return (
    <>
      {can('fleet:write') && (
        <div className="mb-3">
          <Button onClick={() => setAdding(true)}>Record a service or repair</Button>
        </div>
      )}
      <Async query={q}>
        {({ data }) => (
          <DataTable
            rows={data}
            rowKey={(s) => s.id}
            empty="No service history yet."
            columns={[
              {
                header: 'What',
                cell: (s) => (
                  <span>
                    <span className="font-medium">{humanize(s.service_type)}</span>
                    {s.description && (
                      <span className="block text-xs text-slate-500">{s.description}</span>
                    )}
                  </span>
                ),
              },
              { header: 'When', cell: (s) => formatDate(s.completed_at ?? s.scheduled_for ?? '') },
              { header: 'Where', cell: (s) => s.vendor_name ?? '' },
              { header: 'Status', cell: (s) => <StatusBadge status={s.status} /> },
              { header: 'Next due', cell: (s) => (s.next_due_on ? formatDate(s.next_due_on) : '') },
              { header: 'Cost', cell: (s) => <MoneyText paise={s.cost_paise} />, align: 'right' },
              {
                header: '',
                cell: (s) =>
                  can('fleet:write') &&
                  ['scheduled', 'in_progress'].includes(s.status) && (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={done.isPending}
                      onClick={() =>
                        done.mutate({
                          method: 'patch',
                          path: `/vehicles/${id}/services/${s.id}`,
                          body: { status: 'completed', completedAt: new Date().toISOString() },
                        })
                      }
                    >
                      Mark done
                    </Button>
                  ),
              },
            ]}
          />
        )}
      </Async>
      {adding && <AddService id={id} onClose={() => setAdding(false)} />}
    </>
  );
}

function AddService({ id, onClose }: { id: string; onClose: () => void }) {
  const [f, setF] = useState({
    serviceType: 'periodic_service',
    status: 'completed',
    when: '',
    vendor: '',
    description: '',
    cost: '',
    odo: '',
    nextDue: '',
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const act = useSchoolAction({
    success: 'Saved',
    refresh: [
      ['vehicle-services', id],
      ['vehicle', id],
    ],
  });
  const cost = f.cost.trim() ? toPaise(f.cost) : 0;
  return (
    <Modal open onClose={onClose} title="Record a service or repair" wide>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const done = f.status === 'completed';
          act.mutate(
            {
              path: `/vehicles/${id}/services`,
              body: {
                serviceType: f.serviceType,
                status: f.status,
                ...(done
                  ? { completedAt: new Date(`${f.when}T12:00:00`).toISOString() }
                  : { scheduledFor: f.when }),
                vendorName: f.vendor.trim() || undefined,
                description: f.description.trim() || undefined,
                costPaise: cost ?? 0,
                odometerKm: f.odo.trim() ? Number(f.odo) : undefined,
                nextDueOn: f.nextDue || undefined,
              },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="What" value={f.serviceType} onChange={set('serviceType')}>
            {SERVICE_TYPES.map((t) => (
              <option key={t} value={t}>
                {humanize(t)}
              </option>
            ))}
          </SelectField>
          <SelectField label="Status" value={f.status} onChange={set('status')}>
            <option value="completed">Done</option>
            <option value="scheduled">Booked for later</option>
          </SelectField>
          <TextField
            label={f.status === 'completed' ? 'Date done' : 'Booked for'}
            type="date"
            required
            value={f.when}
            onChange={set('when')}
          />
          <TextField label="Workshop" value={f.vendor} onChange={set('vendor')} />
          <TextField label="Cost (₹)" inputMode="decimal" value={f.cost} onChange={set('cost')} />
          <TextField
            label="Odometer (km)"
            inputMode="numeric"
            value={f.odo}
            onChange={set('odo')}
          />
          <TextField
            label="Next service due on"
            type="date"
            value={f.nextDue}
            onChange={set('nextDue')}
          />
        </div>
        <TextareaField label="Notes" value={f.description} onChange={set('description')} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={act.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function FuelTab({ id }: { id: string }) {
  const q = useSchoolQuery<{ data: Fuel[] }>(['fuel-logs', id], `/vehicles/${id}/fuel-logs`);
  return (
    <Async query={q}>
      {({ data }) => {
        const sorted = [...data].sort((a, b) => b.odometer_km - a.odometer_km);
        // km per litre between the two latest fills (fuel bought at the later fill was used since the earlier one)
        const [latest, previous] = sorted;
        const kmpl =
          latest && previous && latest.odometer_km > previous.odometer_km && latest.quantity > 0
            ? (latest.odometer_km - previous.odometer_km) / latest.quantity
            : null;
        return (
          <div className="space-y-3">
            {kmpl && (
              <p className="text-sm text-slate-600">
                Recent mileage:{' '}
                <strong>
                  {kmpl.toFixed(1)} km per {latest!.unit}
                </strong>
              </p>
            )}
            <DataTable
              rows={sorted}
              rowKey={(f) => f.id}
              empty="No fuel logged yet."
              columns={[
                { header: 'When', cell: (f) => formatDateTime(f.filled_at.replace(' ', 'T')) },
                { header: 'Quantity', cell: (f) => `${f.quantity} ${f.unit}`, align: 'right' },
                {
                  header: 'Odometer',
                  cell: (f) => `${f.odometer_km.toLocaleString('en-IN')} km`,
                  align: 'right',
                },
                {
                  header: 'Paid by',
                  cell: (f) => (f.payment_method ? methodLabel(f.payment_method) : ''),
                },
                { header: 'Cost', cell: (f) => <MoneyText paise={f.cost_paise} />, align: 'right' },
              ]}
            />
          </div>
        );
      }}
    </Async>
  );
}

const SEVERITY_TONE: Record<string, 'bad' | 'warn' | 'neutral'> = {
  critical: 'bad',
  high: 'bad',
  medium: 'warn',
  low: 'neutral',
};

function Incidents({ id }: { id: string }) {
  const { can } = useTenant();
  const q = useSchoolQuery<{ data: Incident[] }>(['incidents', id], '/incidents', {
    vehicleId: id,
    limit: 50,
  });
  const [resolving, setResolving] = useState<Incident | null>(null);
  return (
    <>
      <Async query={q}>
        {({ data }) =>
          data.length === 0 ? (
            <EmptyState title="No breakdowns reported" />
          ) : (
            <ul className="space-y-2">
              {data.map((i) => (
                <li key={i.id}>
                  <Card className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium">
                        {humanize(i.incident_type)}{' '}
                        <Badge tone={SEVERITY_TONE[i.severity] ?? 'neutral'}>
                          {humanize(i.severity)}
                        </Badge>
                      </p>
                      <p className="text-sm text-slate-600">{i.description}</p>
                      <p className="text-xs text-slate-500">
                        {formatDateTime(i.reported_at.replace(' ', 'T'))}
                        {i.location_text ? ` · ${i.location_text}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={i.status} />
                      {can('fleet:write') && !['resolved', 'closed'].includes(i.status) && (
                        <Button size="sm" onClick={() => setResolving(i)}>
                          Resolve
                        </Button>
                      )}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )
        }
      </Async>
      {resolving && (
        <Resolve incident={resolving} vehicleId={id} onClose={() => setResolving(null)} />
      )}
    </>
  );
}

function Resolve({
  incident,
  vehicleId,
  onClose,
}: {
  incident: Incident;
  vehicleId: string;
  onClose: () => void;
}) {
  const [notes, setNotes] = useState('');
  const [restore, setRestore] = useState(true);
  const act = useSchoolAction({
    success: 'Resolved',
    refresh: [['incidents', vehicleId], ['vehicle', vehicleId], ['vehicles']],
  });
  return (
    <Modal open onClose={onClose} title="Resolve this problem">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate(
            {
              method: 'patch',
              path: `/incidents/${incident.id}`,
              body: {
                status: 'resolved',
                resolutionNotes: notes.trim() || null,
                restoreVehicleStatus: restore,
              },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <TextareaField label="What was done?" value={notes} onChange={setNotes} />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4"
            checked={restore}
            onChange={(e) => setRestore(e.target.checked)}
          />{' '}
          Put the car back on the schedule
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={act.isPending}>
            Resolve
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const OFFENCES = [
  'red_light_violation',
  'over_speeding',
  'no_parking',
  'wrong_side_driving',
  'no_helmet',
  'no_seatbelt',
  'mobile_phone_use',
  'lane_violation',
  'other',
];
const FINE_STATUS = ['received', 'driver_identified', 'paid', 'recovered', 'disputed', 'waived'];
const LIABILITY = ['undetermined', 'school', 'instructor', 'learner'];

function Fines({ id }: { id: string }) {
  const { can } = useTenant();
  const q = useSchoolQuery<{ data: FineRow[] }>(['fines', id], '/fines', {
    vehicleId: id,
    limit: 50,
  });
  const [adding, setAdding] = useState(false);
  const act = useSchoolAction({ refresh: [['fines', id]] });
  const write = can('fine:write');
  return (
    <>
      {write && (
        <div className="mb-3">
          <Button onClick={() => setAdding(true)}>Add a fine</Button>
        </div>
      )}
      <Async query={q}>
        {({ data }) => (
          <DataTable
            rows={data}
            rowKey={(f) => f.id}
            empty="No fines on this vehicle."
            columns={[
              {
                header: 'Challan',
                cell: (f) => <span className="font-medium">{f.challan_number}</span>,
              },
              {
                header: 'Offence',
                cell: (f) =>
                  `${humanize(f.offence_type)} · ${formatDate(f.offence_at.replace(' ', 'T'))}`,
              },
              {
                header: 'Amount',
                cell: (f) => <MoneyText paise={f.amount_paise} />,
                align: 'right',
              },
              {
                header: 'Who pays',
                cell: (f) =>
                  write ? (
                    <select
                      aria-label="Who pays"
                      className="min-h-9 rounded border border-slate-300 px-1 text-sm"
                      value={f.liability}
                      onChange={(e) =>
                        act.mutate({
                          method: 'patch',
                          path: `/fines/${f.id}`,
                          body: { liability: e.target.value },
                        })
                      }
                    >
                      {LIABILITY.map((l) => (
                        <option key={l} value={l}>
                          {humanize(l)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    humanize(f.liability)
                  ),
              },
              {
                header: 'Status',
                cell: (f) =>
                  write ? (
                    <select
                      aria-label="Status"
                      className="min-h-9 rounded border border-slate-300 px-1 text-sm"
                      value={f.status}
                      onChange={(e) =>
                        act.mutate({
                          method: 'patch',
                          path: `/fines/${f.id}`,
                          body: {
                            status: e.target.value,
                            ...(e.target.value === 'paid'
                              ? { paidAt: new Date().toISOString() }
                              : {}),
                          },
                        })
                      }
                    >
                      {FINE_STATUS.map((s) => (
                        <option key={s} value={s}>
                          {humanize(s)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <StatusBadge status={f.status} />
                  ),
              },
            ]}
          />
        )}
      </Async>
      {adding && <AddFine id={id} onClose={() => setAdding(false)} />}
    </>
  );
}

function AddFine({ id, onClose }: { id: string; onClose: () => void }) {
  const [f, setF] = useState({
    challan: '',
    offence: 'no_parking',
    at: '',
    amount: '',
    due: '',
    place: '',
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const act = useSchoolAction({ success: 'Fine added', refresh: [['fines', id]] });
  const paise = toPaise(f.amount);
  return (
    <Modal open onClose={onClose} title="Add a fine">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!paise) return;
          act.mutate(
            {
              path: '/fines',
              body: {
                vehicleId: id,
                challanNumber: f.challan.trim(),
                offenceType: f.offence,
                offenceAt: new Date(f.at).toISOString(),
                amountPaise: paise,
                dueOn: f.due || undefined,
                locationText: f.place.trim() || undefined,
              },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <TextField
          label="Challan number"
          required
          minLength={2}
          value={f.challan}
          onChange={set('challan')}
        />
        <SelectField label="Offence" value={f.offence} onChange={set('offence')}>
          {OFFENCES.map((o) => (
            <option key={o} value={o}>
              {humanize(o)}
            </option>
          ))}
        </SelectField>
        <TextField label="When" type="datetime-local" required value={f.at} onChange={set('at')} />
        <TextField label="Where" value={f.place} onChange={set('place')} />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Amount (₹)"
            inputMode="decimal"
            required
            value={f.amount}
            onChange={set('amount')}
          />
          <TextField label="Pay by" type="date" value={f.due} onChange={set('due')} />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={act.isPending} disabled={!paise}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
