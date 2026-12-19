import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Async } from '@/components/Async';
import { DataTable } from '@/components/DataTable';
import { Select, Tabs } from '@/components/forms';
import { Button, ErrorState, MoneyText, PageHeader, Spinner, StatusBadge } from '@/components/ui';
import { formatDate, methodLabel } from '@/lib/format';
import { useSchoolList } from '@/lib/hooks';
import { openPdf } from '@/lib/pdf';
import { errorText } from '@/lib/query';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { RecordPayment } from './RecordPayment';

interface DueItem {
  invoiceId: string;
  invoiceNumber: string;
  learner: { id: string; fullName: string; phone: string };
  balancePaise: number;
  dueNowPaise: number;
  daysOverdue: number;
  bucket: string;
}
interface Dues {
  items: DueItem[];
  totals: { balancePaise: number; dueNowPaise: number };
}
export interface InvoiceRow {
  id: string;
  invoiceNumber: string | null;
  status: string;
  learner: { id: string; fullName: string };
  issueDate: string | null;
  totalPaise: number;
  balancePaise: number;
}
interface PaymentRow {
  id: string;
  receiptNumber: string;
  learner: { id: string; fullName: string };
  method: string;
  amountPaise: number;
  refundedPaise: number;
  receivedAt: string;
  reference: string | null;
}

const BUCKETS: [string, string][] = [
  ['', 'All ages'],
  ['not_due', 'Not late'],
  ['0_30', 'Up to 30 days late'],
  ['31_60', '31 to 60 days'],
  ['60_plus', 'Over 60 days'],
];

export function BillingPage() {
  const { can } = useTenant();
  const [tab, setTab] = useState<'dues' | 'invoices' | 'payments'>('dues');
  return (
    <>
      <PageHeader title="Billing" />
      <Tabs
        tabs={[
          ...(can('invoice:write') ? [{ id: 'dues' as const, label: 'Who owes' }] : []),
          { id: 'invoices' as const, label: 'Invoices' },
          { id: 'payments' as const, label: 'Payments' },
        ]}
        value={can('invoice:write') ? tab : tab === 'dues' ? 'invoices' : tab}
        onChange={setTab}
      />
      {tab === 'dues' && can('invoice:write') && <DuesTab />}
      {(tab === 'invoices' || (tab === 'dues' && !can('invoice:write'))) && <InvoicesList />}
      {tab === 'payments' && <PaymentsTab />}
    </>
  );
}

function DuesTab() {
  const navigate = useNavigate();
  const { slug, can } = useTenant();
  const [bucket, setBucket] = useState('');
  const [paying, setPaying] = useState<DueItem | null>(null);
  const q = useSchoolQuery<Dues>(['dues', bucket], '/billing/dues', {
    bucket: bucket || undefined,
    limit: 200,
  });
  return (
    <>
      <Select
        aria-label="How late"
        value={bucket}
        onChange={(e) => setBucket(e.target.value)}
        className="mb-3 w-56"
      >
        {BUCKETS.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
      <Async query={q}>
        {(d) => (
          <>
            <p className="mb-2 text-sm text-slate-600">
              <MoneyText paise={d.totals.dueNowPaise} className="font-semibold text-red-600" /> due
              now, <MoneyText paise={d.totals.balancePaise} /> owed in all
            </p>
            <DataTable
              rows={d.items}
              rowKey={(i) => i.invoiceId}
              empty="Nobody owes anything."
              onRowClick={(i) => void navigate(`/t/${slug}/billing/invoices/${i.invoiceId}`)}
              columns={[
                {
                  header: 'Learner',
                  cell: (i) => (
                    <span>
                      <span className="font-medium">{i.learner.fullName}</span>
                      <span className="block text-xs text-slate-500">{i.learner.phone}</span>
                    </span>
                  ),
                },
                { header: 'Invoice', cell: (i) => i.invoiceNumber },
                {
                  header: 'Late',
                  cell: (i) => (i.daysOverdue > 0 ? `${i.daysOverdue} days` : ''),
                  align: 'right',
                },
                {
                  header: 'Due now',
                  cell: (i) => (
                    <MoneyText
                      paise={i.dueNowPaise}
                      className={i.dueNowPaise > 0 ? 'font-medium text-red-600' : ''}
                    />
                  ),
                  align: 'right',
                },
                {
                  header: 'Owed',
                  cell: (i) => <MoneyText paise={i.balancePaise} />,
                  align: 'right',
                },
                {
                  header: '',
                  cell: (i) =>
                    can('payment:record') && (
                      <Button
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPaying(i);
                        }}
                      >
                        Record payment
                      </Button>
                    ),
                },
              ]}
            />
          </>
        )}
      </Async>
      {paying && (
        <RecordPayment
          learnerId={paying.learner.id}
          learnerName={paying.learner.fullName}
          suggestedPaise={paying.dueNowPaise || paying.balancePaise}
          onClose={() => setPaying(null)}
        />
      )}
    </>
  );
}

export function InvoicesList({ learnerId }: { learnerId?: string }) {
  const navigate = useNavigate();
  const { slug } = useTenant();
  const [status, setStatus] = useState('');
  const list = useSchoolList<InvoiceRow>(['invoices'], '/invoices', {
    learnerId,
    status: status || undefined,
    limit: 25,
  });
  return (
    <>
      <Select
        aria-label="Status"
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        className="mb-3 w-44"
      >
        <option value="">All statuses</option>
        {['draft', 'issued', 'partially_paid', 'paid', 'void'].map((s) => (
          <option key={s} value={s}>
            {s.replace('_', ' ')}
          </option>
        ))}
      </Select>
      {list.query.isPending ? (
        <Spinner />
      ) : list.query.isError ? (
        <ErrorState message={errorText(list.query.error)} />
      ) : (
        <>
          <DataTable
            rows={list.rows}
            rowKey={(i) => i.id}
            empty="No invoices."
            onRowClick={(i) => void navigate(`/t/${slug}/billing/invoices/${i.id}`)}
            columns={[
              {
                header: 'Invoice',
                cell: (i) => <span className="font-medium">{i.invoiceNumber ?? 'Draft'}</span>,
              },
              ...(learnerId
                ? []
                : [{ header: 'Learner', cell: (i: InvoiceRow) => i.learner.fullName }]),
              { header: 'Date', cell: (i) => (i.issueDate ? formatDate(i.issueDate) : '') },
              { header: 'Status', cell: (i) => <StatusBadge status={i.status} /> },
              { header: 'Total', cell: (i) => <MoneyText paise={i.totalPaise} />, align: 'right' },
              {
                header: 'Balance',
                cell: (i) => <MoneyText paise={i.balancePaise} />,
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
    </>
  );
}

function PaymentsTab() {
  const { slug } = useTenant();
  const [method, setMethod] = useState('');
  const list = useSchoolList<PaymentRow>(['payments'], '/payments', {
    method: method || undefined,
    limit: 25,
  });
  return (
    <>
      <Select
        aria-label="Method"
        value={method}
        onChange={(e) => setMethod(e.target.value)}
        className="mb-3 w-44"
      >
        <option value="">All methods</option>
        {['cash', 'upi', 'card', 'bank_transfer', 'cheque'].map((m) => (
          <option key={m} value={m}>
            {methodLabel(m)}
          </option>
        ))}
      </Select>
      {list.query.isPending ? (
        <Spinner />
      ) : list.query.isError ? (
        <ErrorState message={errorText(list.query.error)} />
      ) : (
        <>
          <DataTable
            rows={list.rows}
            rowKey={(p) => p.id}
            empty="No payments yet."
            columns={[
              {
                header: 'Receipt',
                cell: (p) => <span className="font-medium">{p.receiptNumber}</span>,
              },
              { header: 'Learner', cell: (p) => p.learner.fullName },
              { header: 'Date', cell: (p) => formatDate(p.receivedAt) },
              {
                header: 'Method',
                cell: (p) => `${methodLabel(p.method)}${p.reference ? ` · ${p.reference}` : ''}`,
              },
              {
                header: 'Amount',
                cell: (p) => (
                  <span>
                    <MoneyText paise={p.amountPaise} />
                    {p.refundedPaise > 0 && (
                      <span className="block text-xs text-red-600">
                        refunded <MoneyText paise={p.refundedPaise} />
                      </span>
                    )}
                  </span>
                ),
                align: 'right',
              },
              {
                header: '',
                cell: (p) => (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void openPdf(slug, `/payments/${p.id}/receipt`)}
                  >
                    Receipt
                  </Button>
                ),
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
    </>
  );
}
