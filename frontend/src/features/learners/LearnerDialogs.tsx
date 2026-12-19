import { useState } from 'react';
import { ENUMS, type Address, type GuardianLink, type Learner } from '@dsms/shared';
import { SelectField, TextField, TextareaField } from '@/components/forms';
import { Button, Modal } from '@/components/ui';
import { humanize } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { toast } from '@/lib/toast';

const REFRESH = [['learner'], ['learners'], ['timeline']] as const;
const LANGUAGES: Record<string, string> = { en: 'English', hi: 'Hindi', mr: 'Marathi' };

/** An emptied optional box means "nothing here", which the API wants as null. */
const orNull = (s: string): string | null => s.trim() || null;

const Actions = ({
  onClose,
  busy,
  label,
}: {
  onClose: () => void;
  busy: boolean;
  label: string;
}) => (
  <div className="flex justify-end gap-2 pt-2">
    <Button variant="secondary" onClick={onClose}>
      Cancel
    </Button>
    <Button type="submit" loading={busy}>
      {label}
    </Button>
  </div>
);

/** Change a learner's details: date of birth, email, other phone, language, emergency contact, notes. */
export function EditLearnerDialog({ learner, onClose }: { learner: Learner; onClose: () => void }) {
  const [f, setF] = useState({
    fullName: learner.fullName,
    phone: learner.phone,
    altPhone: learner.altPhone ?? '',
    email: learner.email ?? '',
    dateOfBirth: learner.dateOfBirth ?? '',
    gender: learner.gender ?? '',
    preferredLanguage: learner.preferredLanguage,
    preferredInstructorGender: learner.preferredInstructorGender,
    preferredTransmission: learner.preferredTransmission ?? '',
    emergencyContactName: learner.emergencyContactName ?? '',
    emergencyContactPhone: learner.emergencyContactPhone ?? '',
    notes: learner.notes ?? '',
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const act = useSchoolAction({ success: 'Saved', refresh: REFRESH });
  return (
    <Modal open onClose={onClose} title={`Edit ${learner.fullName}`} wide>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate(
            {
              method: 'patch',
              path: `/learners/${learner.id}`,
              body: {
                fullName: f.fullName.trim(),
                phone: f.phone.trim(),
                altPhone: orNull(f.altPhone),
                email: orNull(f.email),
                dateOfBirth: f.dateOfBirth || null,
                gender: f.gender || null,
                preferredLanguage: f.preferredLanguage,
                preferredInstructorGender: f.preferredInstructorGender,
                preferredTransmission: f.preferredTransmission || null,
                emergencyContactName: orNull(f.emergencyContactName),
                emergencyContactPhone: orNull(f.emergencyContactPhone),
                notes: orNull(f.notes),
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
          />
          <TextField
            label="Date of birth"
            type="date"
            hint="Needed to check the minimum age when enrolling."
            value={f.dateOfBirth}
            onChange={set('dateOfBirth')}
          />
          <SelectField label="Gender" value={f.gender} onChange={set('gender')}>
            <option value="">Not said</option>
            {ENUMS.gender.map((g) => (
              <option key={g} value={g}>
                {humanize(g)}
              </option>
            ))}
          </SelectField>
          <TextField label="Other phone" type="tel" value={f.altPhone} onChange={set('altPhone')} />
          <TextField label="Email" type="email" value={f.email} onChange={set('email')} />
          <SelectField
            label="Language"
            value={f.preferredLanguage}
            onChange={(v) => set('preferredLanguage')(v)}
          >
            {ENUMS.preferred_language.map((l) => (
              <option key={l} value={l}>
                {LANGUAGES[l] ?? l}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Prefers an instructor who is"
            value={f.preferredInstructorGender}
            onChange={(v) => set('preferredInstructorGender')(v)}
          >
            {ENUMS.gender_preference.map((g) => (
              <option key={g} value={g}>
                {g === 'any' ? 'No preference' : humanize(g)}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Car type"
            value={f.preferredTransmission}
            onChange={set('preferredTransmission')}
          >
            <option value="">No preference</option>
            {ENUMS.transmission_type.map((t) => (
              <option key={t} value={t}>
                {humanize(t)}
              </option>
            ))}
          </SelectField>
          <span />
          <TextField
            label="Emergency contact"
            value={f.emergencyContactName}
            onChange={set('emergencyContactName')}
          />
          <TextField
            label="Emergency contact phone"
            type="tel"
            value={f.emergencyContactPhone}
            onChange={set('emergencyContactPhone')}
          />
        </div>
        <TextareaField label="Notes" value={f.notes} onChange={set('notes')} />
        <Actions onClose={onClose} busy={act.isPending} label="Save" />
      </form>
    </Modal>
  );
}

/** Add or change a pick-up address. */
export function AddressDialog({
  learnerId,
  address,
  onClose,
}: {
  learnerId: string;
  address?: Address;
  onClose: () => void;
}) {
  const [f, setF] = useState({
    label: address?.label ?? 'home',
    line1: address?.line1 ?? '',
    line2: address?.line2 ?? '',
    locality: address?.locality ?? '',
    pincode: address?.pincode ?? '',
    isDefaultPickup: address?.isDefaultPickup ?? true,
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const act = useSchoolAction({ success: 'Saved', refresh: REFRESH });
  return (
    <Modal open onClose={onClose} title={address ? 'Change address' : 'Add an address'}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate(
            {
              method: address ? 'patch' : 'post',
              path: `/learners/${learnerId}/addresses${address ? `/${address.id}` : ''}`,
              body: {
                label: f.label,
                line1: f.line1.trim(),
                line2: orNull(f.line2),
                locality: orNull(f.locality),
                pincode: f.pincode.trim(),
                isDefaultPickup: f.isDefaultPickup,
              },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <SelectField label="What is it?" value={f.label} onChange={set('label')}>
          {ENUMS.address_label.map((l) => (
            <option key={l} value={l}>
              {humanize(l)}
            </option>
          ))}
        </SelectField>
        <TextField
          label="House, street"
          required
          value={f.line1}
          onChange={set('line1')}
          autoFocus
        />
        <TextField label="Flat, building (optional)" value={f.line2} onChange={set('line2')} />
        <TextField label="Area" value={f.locality} onChange={set('locality')} />
        <TextField
          label="PIN code"
          required
          inputMode="numeric"
          maxLength={6}
          value={f.pincode}
          onChange={set('pincode')}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={f.isDefaultPickup}
            onChange={(e) => setF((p) => ({ ...p, isDefaultPickup: e.target.checked }))}
          />
          Pick the learner up here
        </label>
        <Actions onClose={onClose} busy={act.isPending} label="Save" />
      </form>
    </Modal>
  );
}

/** Add a parent or guardian; they can then be given a login to see lessons, progress and dues. */
export function GuardianDialog({ learnerId, onClose }: { learnerId: string; onClose: () => void }) {
  const [f, setF] = useState({
    fullName: '',
    phone: '',
    email: '',
    relationship: 'father',
    isPrimaryContact: true,
    isPayer: false,
  });
  const set = (k: 'fullName' | 'phone' | 'email' | 'relationship') => (v: string) =>
    setF((p) => ({ ...p, [k]: v }));
  const act = useSchoolAction({ success: 'Added', refresh: REFRESH });
  return (
    <Modal open onClose={onClose} title="Add a parent or guardian">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate(
            {
              path: `/learners/${learnerId}/guardians`,
              body: {
                fullName: f.fullName.trim(),
                phone: f.phone.trim(),
                email: orNull(f.email),
                relationship: f.relationship,
                isPrimaryContact: f.isPrimaryContact,
                isPayer: f.isPayer,
              },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <TextField
          label="Full name"
          required
          value={f.fullName}
          onChange={set('fullName')}
          autoFocus
        />
        <TextField
          label="Mobile number"
          type="tel"
          required
          value={f.phone}
          onChange={set('phone')}
        />
        <TextField label="Email" type="email" value={f.email} onChange={set('email')} />
        <SelectField label="Relation" value={f.relationship} onChange={set('relationship')}>
          {ENUMS.guardian_relationship.map((r) => (
            <option key={r} value={r}>
              {humanize(r)}
            </option>
          ))}
        </SelectField>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={f.isPrimaryContact}
            onChange={(e) => setF((p) => ({ ...p, isPrimaryContact: e.target.checked }))}
          />
          Main contact
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={f.isPayer}
            onChange={(e) => setF((p) => ({ ...p, isPayer: e.target.checked }))}
          />
          Pays for the course
        </label>
        <Actions onClose={onClose} busy={act.isPending} label="Add" />
      </form>
    </Modal>
  );
}

interface InviteResult {
  phone: string;
}

/** Give the learner, or a parent, an app login: they sign in with this phone number and a code sent to it. */
export function useInvite(learnerId: string) {
  const act = useSchoolAction<InviteResult>({ refresh: REFRESH });
  const toastText = (r: InviteResult) =>
    `They can now sign in with ${r.phone} and a code sent to it.`;
  return {
    busy: act.isPending,
    learner: () =>
      act.mutate(
        { path: `/learners/${learnerId}/invite` },
        { onSuccess: (r) => toast.ok(toastText(r)) },
      ),
    guardian: (g: GuardianLink) =>
      act.mutate(
        { path: `/learners/${learnerId}/guardians/${g.guardianId}/invite` },
        { onSuccess: (r) => toast.ok(toastText(r)) },
      ),
    removeGuardian: (g: GuardianLink) =>
      act.mutate({ method: 'del', path: `/learners/${learnerId}/guardians/${g.guardianId}` }),
    removeAddress: (a: Address) =>
      act.mutate({ method: 'del', path: `/learners/${learnerId}/addresses/${a.id}` }),
  };
}
