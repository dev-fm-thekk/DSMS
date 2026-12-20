import { useState } from 'react';
import { SelectField, TextField, TextareaField } from '@/components/forms';
import { Button, Modal } from '@/components/ui';
import { humanize, methodLabel, toPaise } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';

/** Now, in the form "2026-12-20T09:30" that a date-and-time box wants (the person's own clock). */
const nowForInput = (): string => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

const REFRESH = [
  ['vehicle'],
  ['vehicles'],
  ['incidents'],
  ['fuel-logs'],
  ['lessons'],
  ['schedule-day'],
] as const;

/** "The car has broken down": tells the office, marks the car unavailable and flags the lessons that need a new plan. */
export function BreakdownDialog({
  vehicleId,
  vehicleName,
  lessonId,
  onClose,
}: {
  vehicleId: string;
  vehicleName: string;
  lessonId?: string;
  onClose: () => void;
}) {
  const [severity, setSeverity] = useState('high');
  const [what, setWhat] = useState('');
  const [where, setWhere] = useState('');
  const act = useSchoolAction({ success: 'Reported. The office has been told.', refresh: REFRESH });
  return (
    <Modal open onClose={onClose} title={`${vehicleName} has a problem`}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate(
            {
              path: `/vehicles/${vehicleId}/breakdown`,
              body: {
                severity,
                description: what.trim(),
                locationText: where.trim() || undefined,
                lessonId,
              },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <TextareaField
          label="What happened?"
          required
          minLength={3}
          value={what}
          onChange={setWhat}
          autoFocus
        />
        <TextField label="Where is the car?" value={where} onChange={setWhere} />
        <SelectField label="How bad is it?" value={severity} onChange={setSeverity}>
          <option value="low">Small: can still be used</option>
          <option value="medium">Medium: needs a look soon</option>
          <option value="high">Serious: stop using it</option>
          <option value="critical">Emergency</option>
        </SelectField>
        <p className="text-xs text-slate-500">
          A serious report takes the car out of the schedule and lists the lessons that need a new
          car or time.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={act.isPending}>
            Report problem
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** A fuel fill-up: litres (or kg), what it cost, and the odometer. */
export function FuelDialog({
  vehicleId,
  vehicleName,
  odometerKm,
  onClose,
}: {
  vehicleId: string;
  vehicleName: string;
  odometerKm?: number | null;
  onClose: () => void;
}) {
  const [qty, setQty] = useState('');
  const [cost, setCost] = useState('');
  const [odo, setOdo] = useState(odometerKm != null ? String(odometerKm) : '');
  const [unit, setUnit] = useState('litre');
  const [method, setMethod] = useState('cash');
  const [when, setWhen] = useState(nowForInput);
  const act = useSchoolAction({ success: 'Fuel logged', refresh: REFRESH });
  const paise = toPaise(cost);
  return (
    <Modal open onClose={onClose} title={`Fuel for ${vehicleName}`}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!paise) return;
          act.mutate(
            {
              path: `/vehicles/${vehicleId}/fuel-logs`,
              body: {
                filledAt: new Date(when).toISOString(),
                quantity: Number(qty),
                unit,
                costPaise: paise,
                odometerKm: Number(odo),
                paymentMethod: method,
              },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <TextField
          label="When"
          type="datetime-local"
          required
          max={nowForInput()}
          value={when}
          onChange={setWhen}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Quantity" inputMode="decimal" required value={qty} onChange={setQty} />
          <SelectField label="Unit" value={unit} onChange={setUnit}>
            <option value="litre">Litres</option>
            <option value="kg">Kg (CNG)</option>
            <option value="kwh">kWh (electric)</option>
          </SelectField>
        </div>
        <TextField
          label="Amount paid (₹)"
          inputMode="decimal"
          required
          value={cost}
          onChange={setCost}
        />
        <TextField
          label="Odometer now (km)"
          inputMode="numeric"
          required
          value={odo}
          onChange={setOdo}
        />
        <SelectField label="Paid by" value={method} onChange={setMethod}>
          {['cash', 'upi', 'card'].map((m) => (
            <option key={m} value={m}>
              {methodLabel(m)}
            </option>
          ))}
        </SelectField>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={act.isPending} disabled={!paise || !Number(qty)}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export { humanize };
