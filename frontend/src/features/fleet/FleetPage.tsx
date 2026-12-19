import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { DataTable } from '@/components/DataTable';
import { SelectField, TextField, TextareaField } from '@/components/forms';
import { Button, ErrorState, Modal, PageHeader, Spinner, StatusBadge } from '@/components/ui';
import { humanize } from '@/lib/format';
import { useSchoolAction, useSchoolList } from '@/lib/hooks';
import { errorText } from '@/lib/query';
import { useTenant } from '@/features/tenant/TenantContext';

export interface Vehicle {
  id: string;
  displayName: string;
  vehicleType: string;
  registrationNumber: string | null;
  make: string | null;
  model: string | null;
  manufactureYear: number | null;
  colour: string | null;
  fuelType: string;
  transmission: string | null;
  isDualControl: boolean;
  status: string;
  odometerKm: number | null;
  notes: string | null;
}

export function FleetPage() {
  const { can, slug } = useTenant();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Vehicle | 'new' | null>(null);
  const list = useSchoolList<Vehicle>(['vehicles'], '/vehicles', { limit: 50 });
  const write = can('fleet:write');
  return (
    <>
      <PageHeader
        title="Vehicles"
        actions={
          write && (
            <Button onClick={() => setEditing('new')}>
              <Plus className="size-4" aria-hidden /> Add vehicle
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
            rowKey={(v) => v.id}
            empty="No vehicles yet. Add your first car or scooter."
            onRowClick={(v) => void navigate(`/t/${slug}/fleet/${v.id}`)}
            columns={[
              {
                header: 'Vehicle',
                cell: (v) => <span className="font-medium">{v.displayName}</span>,
              },
              { header: 'Number', cell: (v) => v.registrationNumber ?? '' },
              { header: 'Make', cell: (v) => [v.make, v.model].filter(Boolean).join(' ') },
              {
                header: 'Type',
                cell: (v) =>
                  `${humanize(v.vehicleType)}${v.transmission ? `, ${v.transmission}` : ''}`,
              },
              { header: 'Status', cell: (v) => <StatusBadge status={v.status} /> },
              {
                header: 'Odometer',
                cell: (v) =>
                  v.odometerKm != null ? `${v.odometerKm.toLocaleString('en-IN')} km` : '',
                align: 'right',
              },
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
      {editing && (
        <VehicleForm
          vehicle={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

const FUELS = ['petrol', 'diesel', 'cng', 'electric', 'hybrid', 'none'];
const STATUSES = ['active', 'in_maintenance', 'out_of_service', 'retired'];

export function VehicleForm({
  vehicle,
  onClose,
}: {
  vehicle: Vehicle | null;
  onClose: () => void;
}) {
  const [f, setF] = useState({
    displayName: vehicle?.displayName ?? '',
    vehicleType: vehicle?.vehicleType ?? 'car',
    registrationNumber: vehicle?.registrationNumber ?? '',
    make: vehicle?.make ?? '',
    model: vehicle?.model ?? '',
    manufactureYear: vehicle?.manufactureYear ? String(vehicle.manufactureYear) : '',
    colour: vehicle?.colour ?? '',
    fuelType: vehicle?.fuelType ?? 'petrol',
    transmission: vehicle?.transmission ?? 'manual',
    isDualControl: vehicle?.isDualControl ?? true,
    odometerKm: String(vehicle?.odometerKm ?? 0),
    status: vehicle?.status ?? 'active',
    notes: vehicle?.notes ?? '',
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const act = useSchoolAction({
    success: vehicle ? 'Vehicle saved' : 'Vehicle added',
    refresh: [['vehicles'], ['setup-checklist'], ['usage']],
  });
  const simulator = f.vehicleType === 'simulator';

  return (
    <Modal
      open
      onClose={onClose}
      title={vehicle ? `Edit ${vehicle.displayName}` : 'Add a vehicle'}
      wide
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const year = f.manufactureYear.trim() ? Number(f.manufactureYear) : null;
          const reg = f.registrationNumber.replaceAll(/\s+/g, '').toUpperCase() || null;
          const common = {
            displayName: f.displayName.trim(),
            make: f.make.trim() || null,
            model: f.model.trim() || null,
            manufactureYear: year,
            colour: f.colour.trim() || null,
            fuelType: simulator ? 'none' : f.fuelType,
            transmission: simulator ? null : f.transmission,
            isDualControl: f.isDualControl,
            odometerKm: Number(f.odometerKm) || 0,
            notes: f.notes.trim() || null,
            registrationNumber: reg,
          };
          if (vehicle)
            act.mutate(
              {
                method: 'patch',
                path: `/vehicles/${vehicle.id}`,
                body: { ...common, status: f.status },
              },
              { onSuccess: onClose },
            );
          else
            act.mutate(
              {
                path: '/vehicles',
                body: {
                  ...common,
                  vehicleType: f.vehicleType,
                  make: common.make ?? undefined,
                  model: common.model ?? undefined,
                  manufactureYear: year ?? undefined,
                  colour: common.colour ?? undefined,
                  transmission: common.transmission ?? undefined,
                  notes: common.notes ?? undefined,
                  registrationNumber: reg ?? undefined,
                },
              },
              { onSuccess: onClose },
            );
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Name on the schedule"
            required
            value={f.displayName}
            onChange={set('displayName')}
            hint="For example Car 1 or Scooter 2"
          />
          <SelectField
            label="Kind"
            value={f.vehicleType}
            onChange={set('vehicleType')}
            disabled={!!vehicle}
          >
            <option value="car">Car</option>
            <option value="scooter">Scooter</option>
            <option value="simulator">Simulator</option>
          </SelectField>
          {!simulator && (
            <TextField
              label="Registration number"
              value={f.registrationNumber}
              onChange={set('registrationNumber')}
              hint="Letters and digits, like MH12AB1234"
            />
          )}
          <TextField label="Make" value={f.make} onChange={set('make')} />
          <TextField label="Model" value={f.model} onChange={set('model')} />
          <TextField
            label="Year"
            type="number"
            min={1990}
            max={2100}
            value={f.manufactureYear}
            onChange={set('manufactureYear')}
          />
          <TextField label="Colour" value={f.colour} onChange={set('colour')} />
          {!simulator && (
            <>
              <SelectField label="Fuel" value={f.fuelType} onChange={set('fuelType')}>
                {FUELS.filter((x) => x !== 'none').map((x) => (
                  <option key={x} value={x}>
                    {humanize(x)}
                  </option>
                ))}
              </SelectField>
              <SelectField label="Gearbox" value={f.transmission} onChange={set('transmission')}>
                <option value="manual">Manual</option>
                <option value="automatic">Automatic</option>
              </SelectField>
            </>
          )}
          <TextField
            label="Odometer (km)"
            type="number"
            min={0}
            value={f.odometerKm}
            onChange={set('odometerKm')}
          />
          {vehicle && (
            <SelectField label="Status" value={f.status} onChange={set('status')}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {humanize(s)}
                </option>
              ))}
            </SelectField>
          )}
        </div>
        {!simulator && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4"
              checked={f.isDualControl}
              onChange={(e) => setF((p) => ({ ...p, isDualControl: e.target.checked }))}
            />
            Dual controls (instructor can brake)
          </label>
        )}
        <TextareaField label="Notes" value={f.notes} onChange={set('notes')} />
        {vehicle && f.status !== 'active' && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            A vehicle that is not active is not offered for new bookings.
          </p>
        )}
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
