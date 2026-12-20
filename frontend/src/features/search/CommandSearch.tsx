import { Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { school } from '@/lib/api';
import { errorText } from '@/lib/query';
import { Modal, StatusBadge } from '@/components/ui';
import { useTenant } from '@/features/tenant/TenantContext';

interface Hit {
  id: string;
  code: string | null;
  fullName: string;
  phone: string;
  status: string;
}

/** Ctrl/Cmd+K: find a learner by name, phone digits or code (typing mistakes are forgiven by the API). */
export function CommandSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { slug, can } = useTenant();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 200); // wait for a pause in typing
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 0);
    else setText('');
  }, [open]);

  const allowed = can('learner:read');
  const results = useQuery({
    queryKey: [slug, 'search', q],
    queryFn: ({ signal }) =>
      school(slug).get<{ data: Hit[] }>('/learners', { q, limit: 8 }, signal),
    enabled: open && allowed && q.length >= 2,
  });

  const go = (h: Hit) => {
    onClose();
    void navigate(`/t/${slug}/learners/${h.id}`);
  };

  return (
    <Modal open={open} onClose={onClose} title="Find a learner">
      <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 shadow-sm transition-[border-color,box-shadow] duration-150 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/10">
        <Search className="size-4 text-slate-400" aria-hidden />
        <input
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Name, phone number or code"
          aria-label="Search learners"
          className="min-h-11 w-full bg-transparent text-base outline-none placeholder:text-slate-400"
        />
      </div>
      <div className="mt-3 min-h-24">
        {!allowed && <p className="text-sm text-slate-500">Your role cannot search learners.</p>}
        {allowed && q.length < 2 && (
          <p className="text-sm text-slate-500">Type at least two letters or digits.</p>
        )}
        {results.isFetching && <p className="text-sm text-slate-500">Searching…</p>}
        {results.isError && <p className="text-sm text-red-600">{errorText(results.error)}</p>}
        {results.data && results.data.data.length === 0 && !results.isFetching && (
          <p className="text-sm text-slate-500">No learner found.</p>
        )}
        <ul className="divide-y divide-slate-100">
          {results.data?.data.map((h) => (
            <li key={h.id}>
              <button
                onClick={() => go(h)}
                className="group flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition-colors duration-100 hover:bg-slate-50 active:bg-slate-100"
              >
                <span>
                  <span className="block font-medium">{h.fullName}</span>
                  <span className="text-xs text-slate-500">
                    {h.code} · {h.phone}
                  </span>
                </span>
                <StatusBadge status={h.status} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
