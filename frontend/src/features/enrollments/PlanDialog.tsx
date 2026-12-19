import { useState } from 'react';
import type { Enrollment } from '@dsms/shared';
import { SelectField } from '@/components/forms';
import { Button, Modal } from '@/components/ui';
import { useSchoolAction } from '@/lib/hooks';
import {
  InstallmentEditor,
  evenRows,
  toInstallments,
  totalOf,
  type InstallmentRow,
} from './InstallmentEditor';

/** Change how a draft enrollment is paid: half and half, all at once, or the office's own instalments. */
export function PlanDialog({
  enrollment,
  onClose,
}: {
  enrollment: Enrollment;
  onClose: () => void;
}) {
  const net = enrollment.netPricePaise;
  const [plan, setPlan] = useState(enrollment.paymentPlan);
  const [rows, setRows] = useState<InstallmentRow[]>(() =>
    enrollment.paymentPlan === 'custom'
      ? enrollment.installments.map((i) => ({
          label: i.label,
          amount: String(i.amountPaise / 100),
          trigger: i.trigger,
          dueDate: i.dueDate ?? '',
        }))
      : evenRows(net, 2),
  );
  const act = useSchoolAction({
    success: 'Payment plan changed',
    refresh: [
      ['enrollment', enrollment.id],
      ['enrollment-readiness', enrollment.id],
    ],
  });
  const schedule = plan === 'custom' ? toInstallments(rows) : null;
  const ok = plan !== 'custom' || (schedule !== null && totalOf(rows) === net);

  return (
    <Modal open onClose={onClose} title="How will they pay?" wide>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate(
            {
              method: 'patch',
              path: `/enrollments/${enrollment.id}`,
              // If-Match makes sure nobody else changed this draft while it was open
              headers: { 'if-match': String(enrollment.version) },
              body: { paymentPlan: plan, ...(plan === 'custom' ? { installments: schedule } : {}) },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <SelectField label="Plan" value={plan} onChange={(v) => setPlan(v as typeof plan)}>
          <option value="split_50_50">Half now, half before the licence test</option>
          <option value="full_upfront">All now</option>
          <option value="custom">My own instalments</option>
        </SelectField>
        {plan === 'custom' && <InstallmentEditor netPaise={net} rows={rows} onChange={setRows} />}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={act.isPending} disabled={!ok}>
            Save plan
          </Button>
        </div>
      </form>
    </Modal>
  );
}
