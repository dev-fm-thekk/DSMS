import { useNavigate } from 'react-router';
import { Async } from '@/components/Async';
import { Card, EmptyState, MoneyText, PageHeader, Spinner, StatusBadge } from '@/components/ui';
import { formatDate, methodLabel } from '@/lib/format';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { useChild } from './useChild';
import type { InvoiceRow } from '@/features/billing/BillingPage';

interface Payment {
  id: string;
  receiptNumber: string;
  method: string;
  amountPaise: number;
  receivedAt: string;
}
interface Summary {
  balancePaise: number;
  dueNowPaise: number;
}

/** What a learner or parent owes, what they have paid, and the invoices. */
export function MyBillsPage() {
  const { slug } = useTenant();
  const navigate = useNavigate();
  const { child, picker, empty, loading } = useChild();
  const id = child?.id;
  const summary = useSchoolQuery<Summary>(
    ['mine-balance', id],
    `/billing/learners/${id}/summary`,
    undefined,
    { enabled: !!id },
  );
  const invoices = useSchoolQuery<{ data: InvoiceRow[] }>(
    ['mine-invoices', id],
    '/invoices',
    { learnerId: id, limit: 20 },
    { enabled: !!id },
  );
  const payments = useSchoolQuery<{ data: Payment[] }>(
    ['mine-payments', id],
    '/payments',
    { learnerId: id, limit: 20 },
    { enabled: !!id },
  );
  if (loading) return <Spinner />;
  if (empty) return empty;
  return (
    <>
      <PageHeader title="Bills" subtitle={child?.fullName} />
      {picker}
      {summary.data && (
        <Card className="mb-4">
          <p className="text-sm text-slate-500">Still to pay</p>
          <p className="text-2xl font-semibold">
            <MoneyText paise={summary.data.balancePaise} />
          </p>
          {summary.data.dueNowPaise > 0 && (
            <p className="text-sm text-red-600">
              <MoneyText paise={summary.data.dueNowPaise} /> is due now. Pay at the school's desk.
            </p>
          )}
        </Card>
      )}
      <h2 className="mb-2 font-medium">Invoices</h2>
      <Async query={invoices}>
        {({ data }) =>
          data.length === 0 ? (
            <EmptyState title="No invoices yet" />
          ) : (
            <ul className="mb-5 space-y-2">
              {data.map((i) => (
                <li key={i.id}>
                  <button
                    className="w-full text-left"
                    onClick={() => void navigate(`/t/${slug}/billing/invoices/${i.id}`)}
                  >
                    <Card className="flex items-center justify-between gap-2 p-3">
                      <span>
                        <span className="block font-medium">{i.invoiceNumber}</span>
                        <span className="block text-xs text-slate-500">
                          {i.issueDate ? formatDate(i.issueDate) : ''}
                        </span>
                      </span>
                      <span className="text-right">
                        <MoneyText paise={i.totalPaise} />
                        <span className="block">
                          <StatusBadge status={i.status} />
                        </span>
                      </span>
                    </Card>
                  </button>
                </li>
              ))}
            </ul>
          )
        }
      </Async>
      <h2 className="mb-2 font-medium">Payments</h2>
      <Async query={payments}>
        {({ data }) =>
          data.length === 0 ? (
            <EmptyState title="No payments yet" />
          ) : (
            <ul className="space-y-2">
              {data.map((p) => (
                <li key={p.id}>
                  <Card className="flex items-center justify-between gap-2 p-3">
                    <span>
                      <span className="block font-medium">{p.receiptNumber}</span>
                      <span className="block text-xs text-slate-500">
                        {formatDate(p.receivedAt)} · {methodLabel(p.method)}
                      </span>
                    </span>
                    <MoneyText paise={p.amountPaise} />
                  </Card>
                </li>
              ))}
            </ul>
          )
        }
      </Async>
    </>
  );
}
