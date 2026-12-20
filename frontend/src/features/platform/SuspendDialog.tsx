import { useState } from 'react';
import { TextField } from '@/components/forms';
import { Button, Modal } from '@/components/ui';
import { usePlatformSend } from './useAction';

/** Ask why, then suspend: nobody at the school can sign in until it is reactivated, and nothing is deleted. */
export function SuspendDialog({
  school,
  onClose,
}: {
  school: { id: string; name: string };
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const suspend = usePlatformSend<string>({
    success: 'School suspended',
    path: `/platform/tenants/${school.id}/suspend`,
    body: (r) => ({ reason: r }),
  });
  return (
    <Modal open onClose={onClose} title={`Suspend ${school.name}`}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          suspend.mutate(reason, { onSuccess: onClose });
        }}
      >
        <p className="text-sm text-slate-600">
          Nobody at this school can sign in until you reactivate it. Their data is kept.
        </p>
        <TextField
          label="Reason"
          required
          minLength={3}
          value={reason}
          onChange={setReason}
          autoFocus
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={suspend.isPending}>
            Suspend
          </Button>
        </div>
      </form>
    </Modal>
  );
}
