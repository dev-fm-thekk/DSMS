import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { EmptyState } from './ui';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right';
  className?: string;
}

/** A plain table that scrolls sideways on a phone. Sorting and paging are the caller's job (the API does them). */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  empty = 'Nothing here yet.',
  onRowClick,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: string;
  onRowClick?: (row: T) => void;
}) {
  if (rows.length === 0) return <EmptyState title={empty} />;
  return (
    <div className="anim-fade overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
          <tr>
            {columns.map((c) => (
              <th
                key={c.header}
                scope="col"
                className={clsx('px-3 py-2.5 font-medium', c.align === 'right' && 'text-right')}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r, i) => (
            <tr
              key={rowKey(r)}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              style={{ animationDelay: `${Math.min(i, 12) * 22}ms` }}
              className={clsx(
                'anim-fade-up transition-colors duration-100',
                onRowClick && 'cursor-pointer hover:bg-slate-50 active:bg-slate-100',
              )}
            >
              {columns.map((c) => (
                <td
                  key={c.header}
                  className={clsx(
                    'px-3 py-2.5',
                    c.align === 'right' && 'text-right tabular-nums',
                    c.className,
                  )}
                >
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
