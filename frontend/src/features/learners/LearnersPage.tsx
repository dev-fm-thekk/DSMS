import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { DataTable } from '@/components/DataTable';
import { TextField } from '@/components/forms';
import {
  Button,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  Spinner,
  StatusBadge,
} from '@/components/ui';
import { Select } from '@/components/forms';
import { useSchoolAction, useSchoolList } from '@/lib/hooks';
import { toast } from '@/lib/toast';
import { sameNumberNote } from './sameNumber';
import { errorText } from '@/lib/query';
import { useTenant } from '@/features/tenant/TenantContext';
import { formatDate } from '@/lib/format';

export interface LearnerRow {
  id: string;
  code: string | null;
  fullName: string;
  phone: string;
  status: string;
  ageYears: number | null;
  createdAt: string;
}

export function LearnersPage() {
  const { slug, can } = useTenant();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 250);
    return () => clearTimeout(t);
  }, [text]);
  const list = useSchoolList<LearnerRow>(['learners'], '/learners', {
    q: q.length >= 2 ? q : undefined,
    status: status || undefined,
    limit: 25,
  });

  return (
    <>
      <PageHeader
        title="Learners"
        actions={
          can('learner:write') && (
            <Button onClick={() => setAdding(true)}>
              <Plus className="size-4" aria-hidden /> Add learner
            </Button>
          )
        }
      />
      <div className="mb-3 flex flex-wrap gap-2">
        <Input
          aria-label="Search learners"
          placeholder="Search name, phone or code"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="max-w-xs"
        />
        <Select
          aria-label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="w-40"
        >
          <option value="">All statuses</option>
          {['prospect', 'active', 'inactive', 'completed'].map((s) => (
            <option key={s} value={s}>
              {s[0]!.toUpperCase() + s.slice(1)}
            </option>
          ))}
        </Select>
      </div>
      {list.query.isPending ? (
        <Spinner />
      ) : list.query.isError ? (
        <ErrorState
          message={errorText(list.query.error)}
          onRetry={() => void list.query.refetch()}
        />
      ) : (
        <>
          <DataTable
            rows={list.rows}
            rowKey={(l) => l.id}
            empty="No learners found."
            onRowClick={(l) => void navigate(`/t/${slug}/learners/${l.id}`)}
            columns={[
              { header: 'Name', cell: (l) => <span className="font-medium">{l.fullName}</span> },
              { header: 'Code', cell: (l) => l.code ?? '' },
              { header: 'Phone', cell: (l) => l.phone },
              { header: 'Age', cell: (l) => l.ageYears ?? '', align: 'right' },
              { header: 'Status', cell: (l) => <StatusBadge status={l.status} /> },
              { header: 'Joined', cell: (l) => formatDate(l.createdAt) },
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
      <AddLearner
        open={adding}
        onClose={() => setAdding(false)}
        onCreated={(id) => void navigate(`/t/${slug}/learners/${id}`)}
      />
    </>
  );
}

function AddLearner({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [f, setF] = useState({ fullName: '', phone: '', dateOfBirth: '' });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const action = useSchoolAction<{
    id: string;
    possibleDuplicates?: { fullName: string; code: string }[];
  }>({ success: 'Learner added' });
  return (
    <Modal open={open} onClose={onClose} title="Add a learner">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          action.mutate(
            {
              path: '/learners',
              body: {
                fullName: f.fullName.trim(),
                phone: f.phone.trim(),
                dateOfBirth: f.dateOfBirth || undefined,
              },
            },
            {
              onSuccess: (l) => {
                const note = sameNumberNote(l.possibleDuplicates);
                if (note) toast.ok(note);
                onClose();
                setF({ fullName: '', phone: '', dateOfBirth: '' });
                onCreated(l.id);
              },
            },
          );
        }}
      >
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
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={action.isPending}>
            Add learner
          </Button>
        </div>
      </form>
    </Modal>
  );
}
