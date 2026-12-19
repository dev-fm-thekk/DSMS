import { useMemo, useState } from 'react';
import { SelectField, TextField } from '@/components/forms';
import { Button, Modal } from '@/components/ui';
import { methodLabel, toPaise } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { openPdf } from '@/lib/pdf';
import { toast } from '@/lib/toast';
import { useTenant } from '@/features/tenant/TenantContext';

const METHODS = ['cash', 'upi', 'card', 'bank_transfer', 'cheque'];
interface Paid {
  id: string;
  receiptNumber: string;
}

/** Money received at the desk. The same request sent twice records one payment (the key is made once per dialog). */
export function RecordPayment({
  learnerId,
  learnerName,
  suggestedPaise,
  onClose,
}: {
  learnerId: string;
  learnerName: string;
  suggestedPaise?: number;
  onClose: () => void;
}) {
  const { slug } = useTenant();
  const key = useMemo(() => crypto.randomUUID(), []);
  const [method, setMethod] = useState('cash');
  const [amount, setAmount] = useState(suggestedPaise ? String(suggestedPaise / 100) : '');
  const [reference, setReference] = useState('');
  const [payer, setPayer] = useState('');
  const action = useSchoolAction<Paid>();
  const paise = toPaise(amount);
  const needsRef = method === 'upi' || method === 'cheque';

  return (
    <Modal open onClose={onClose} title={`Payment from ${learnerName}`}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!paise || paise <= 0) return toast.fail('Enter the amount.');
          action.mutate(
            {
              path: '/payments',
              body: {
                learnerId,
                amountPaise: paise,
                method,
                reference: reference.trim() || null,
                payerName: payer.trim() || undefined,
              },
              headers: { 'idempotency-key': key },
            },
            {
              onSuccess: (p) => {
                toast.ok(`Receipt ${p.receiptNumber} recorded`);
                void openPdf(slug, `/payments/${p.id}/receipt`);
                onClose();
              },
            },
          );
        }}
      >
        <TextField
          label="Amount received (₹)"
          inputMode="decimal"
          required
          value={amount}
          onChange={setAmount}
          autoFocus
        />
        <SelectField label="How was it paid?" value={method} onChange={setMethod}>
          {METHODS.map((m) => (
            <option key={m} value={m}>
              {methodLabel(m)}
            </option>
          ))}
        </SelectField>
        {needsRef && (
          <TextField
            label={method === 'upi' ? 'UPI transaction id' : 'Cheque number'}
            required
            value={reference}
            onChange={setReference}
          />
        )}
        {!needsRef && method !== 'cash' && (
          <TextField label="Reference (optional)" value={reference} onChange={setReference} />
        )}
        <TextField label="Paid by (if not the learner)" value={payer} onChange={setPayer} />
        <p className="text-xs text-slate-500">
          It pays the oldest unpaid invoice first. A receipt opens when it is saved.
        </p>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={action.isPending}>
            Record payment
          </Button>
        </div>
      </form>
    </Modal>
  );
}
