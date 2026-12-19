import { ArrowLeft, FileText } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import type { Invoice } from '@dsms/shared';
import { Async } from '@/components/Async';
import { SelectField, TextField, TextareaField } from '@/components/forms';
import {
  Button,
  Card,
  ConfirmDialog,
  Modal,
  MoneyText,
  PageHeader,
  StatusBadge,
} from '@/components/ui';
import { formatDate, humanize, methodLabel, toPaise } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { openPdf } from '@/lib/pdf';
import { toast } from '@/lib/toast';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

export function InvoicePage() {
  const { id = '' } = useParams();
  const { slug, me, can, experience } = useTenant();
  const q = useSchoolQuery<Invoice>(['invoice', id], `/invoices/${id}`);
  const manager = me.roles.includes('owner') || me.roles.includes('manager');
  const [voiding, setVoiding] = useState(false);
  const [crediting, setCrediting] = useState(false);
  const act = useSchoolAction({ refresh: [['invoice', id], ['invoices'], ['dues'], ['payments']] });
  const [reason, setReason] = useState('');

  return (
    <Async query={q}>
      {(inv) => {
        const live = inv.status !== 'draft' && inv.status !== 'void';
        return (
          <>
            <Link
              to={`/t/${slug}/${experience === 'staff' ? 'billing' : 'bills'}`}
              className="mb-2 inline-flex items-center gap-1 text-sm text-slate-600 hover:underline"
            >
              <ArrowLeft className="size-4" aria-hidden />{' '}
              {experience === 'staff' ? 'Billing' : 'Bills'}
            </Link>
            <PageHeader
              title={inv.invoiceNumber ?? 'Draft invoice'}
              subtitle={`${inv.learner.fullName}${inv.issueDate ? ` · ${formatDate(inv.issueDate)}` : ''}`}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={inv.status} />
                  <Button
                    variant="secondary"
                    onClick={() => void openPdf(slug, `/invoices/${inv.id}/pdf`)}
                  >
                    <FileText className="size-4" aria-hidden /> PDF
                  </Button>
                  {inv.status === 'draft' && can('invoice:write') && (
                    <Button
                      loading={act.isPending}
                      onClick={() => act.mutate({ path: `/invoices/${inv.id}/issue` })}
                    >
                      Issue
                    </Button>
                  )}
                  {manager &&
                    live &&
                    inv.balancePaise > 0 &&
                    inv.paidPaise === 0 &&
                    inv.creditedPaise === 0 && (
                      <Button variant="secondary" onClick={() => setVoiding(true)}>
                        Void
                      </Button>
                    )}
                  {manager && live && inv.totalPaise - inv.creditedPaise > 0 && (
                    <Button variant="secondary" onClick={() => setCrediting(true)}>
                      Credit note
                    </Button>
                  )}
                </div>
              }
            />
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-1">Item</th>
                      <th className="py-1 text-right">Qty</th>
                      <th className="py-1 text-right">GST</th>
                      <th className="py-1 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inv.lines.map((l) => (
                      <tr key={l.id}>
                        <td className="py-2">
                          {l.description}
                          {l.taxTreatment === 'pure_agent' && (
                            <span className="block text-xs text-slate-500">
                              Government fee: no GST
                            </span>
                          )}
                        </td>
                        <td className="py-2 text-right">{l.quantity}</td>
                        <td className="py-2 text-right tabular-nums">
                          <MoneyText paise={l.cgstPaise + l.sgstPaise + l.igstPaise} />
                        </td>
                        <td className="py-2 text-right">
                          <MoneyText paise={l.lineTotalPaise} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <dl className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-sm">
                  <Row k="Taxable value" v={inv.taxableValuePaise} />
                  {inv.cgstPaise > 0 && <Row k="CGST" v={inv.cgstPaise} />}
                  {inv.sgstPaise > 0 && <Row k="SGST" v={inv.sgstPaise} />}
                  {inv.igstPaise > 0 && <Row k="IGST" v={inv.igstPaise} />}
                  {inv.nonTaxablePaise > 0 && (
                    <Row k="Government fees (no GST)" v={inv.nonTaxablePaise} />
                  )}
                  {inv.roundOffPaise !== 0 && <Row k="Round off" v={inv.roundOffPaise} />}
                  <Row k="Total" v={inv.totalPaise} bold />
                  {inv.status !== 'draft' && (
                    <>
                      <Row k="Paid" v={inv.paidPaise} />
                      {inv.creditedPaise > 0 && <Row k="Credited" v={inv.creditedPaise} />}
                      <Row k="Balance" v={inv.balancePaise} bold />
                    </>
                  )}
                </dl>
              </Card>
              <div className="space-y-3">
                <Card>
                  <h2 className="mb-2 font-medium">Payments</h2>
                  {inv.payments.length === 0 ? (
                    <p className="text-sm text-slate-500">None yet.</p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {inv.payments.map((p) => (
                        <li key={p.paymentId} className="flex justify-between gap-2">
                          <span>
                            {p.receiptNumber}
                            <span className="block text-xs text-slate-500">
                              {formatDate(p.receivedAt)} · {methodLabel(p.method)}
                            </span>
                          </span>
                          <MoneyText paise={p.amountPaise} />
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
                {inv.creditNotes.length > 0 && (
                  <Card>
                    <h2 className="mb-2 font-medium">Credit notes</h2>
                    <ul className="space-y-2 text-sm">
                      {inv.creditNotes.map((n) => (
                        <li key={n.id}>
                          <div className="flex justify-between gap-2">
                            <span>{n.creditNoteNumber}</span>
                            <MoneyText paise={n.totalPaise} />
                          </div>
                          <p className="text-xs text-slate-500">
                            {n.reason}
                            {n.refundedPaise > 0 ? ` · refunded ${n.refundedPaise / 100}` : ''}
                          </p>
                          <button
                            className="text-xs text-brand underline"
                            onClick={() => void openPdf(slug, `/credit-notes/${n.id}/pdf`)}
                          >
                            PDF
                          </button>
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}
                <Card>
                  <p className="text-xs text-slate-500">
                    {humanize(inv.placeOfSupplyName)} · bill to {inv.billTo.name}
                  </p>
                </Card>
              </div>
            </div>

            <ConfirmDialog
              open={voiding}
              title="Void this invoice?"
              message="Nobody has paid it. It will be cancelled and cannot be used again."
              confirmLabel="Void invoice"
              danger
              busy={act.isPending}
              onCancel={() => setVoiding(false)}
              onConfirm={() => {
                if (reason.trim().length < 3) {
                  toast.fail('Say why first (below).');
                  return;
                }
                act.mutate(
                  { path: `/invoices/${inv.id}/void`, body: { reason } },
                  { onSuccess: () => setVoiding(false) },
                );
              }}
            />
            {voiding && (
              <div className="fixed inset-x-0 bottom-4 z-[70] mx-auto w-[min(28rem,92vw)] rounded-lg bg-white p-3 shadow-lg">
                <TextField label="Reason for voiding" value={reason} onChange={setReason} />
              </div>
            )}
            {crediting && <CreditNote invoice={inv} onClose={() => setCrediting(false)} />}
          </>
        );
      }}
    </Async>
  );
}

const Row = ({ k, v, bold }: { k: string; v: number; bold?: boolean }) => (
  <div className={`flex justify-between ${bold ? 'font-semibold' : ''}`}>
    <dt>{k}</dt>
    <dd>
      <MoneyText paise={v} />
    </dd>
  </div>
);

function CreditNote({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [method, setMethod] = useState('');
  const act = useSchoolAction({ success: 'Credit note issued' });
  const max = invoice.totalPaise - invoice.creditedPaise;
  return (
    <Modal open onClose={onClose} title="Credit note">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const paise = toPaise(amount);
          if (!paise || paise <= 0 || paise > max)
            return toast.fail(`Enter an amount up to ₹${max / 100}.`);
          act.mutate(
            {
              path: `/invoices/${invoice.id}/credit-notes`,
              body: { amountPaise: paise, reason, refundMethod: method || undefined },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <TextField
          label={`Amount to take off, including GST (up to ₹${max / 100})`}
          inputMode="decimal"
          required
          value={amount}
          onChange={setAmount}
        />
        <TextareaField label="Reason" required minLength={3} value={reason} onChange={setReason} />
        {invoice.paidPaise > 0 && (
          <SelectField label="If money must go back, how?" value={method} onChange={setMethod}>
            <option value="">The way it was paid</option>
            {['cash', 'upi', 'bank_transfer', 'cheque'].map((m) => (
              <option key={m} value={m}>
                {methodLabel(m)}
              </option>
            ))}
          </SelectField>
        )}
        <p className="text-xs text-slate-500">
          Anything already paid beyond what is still owed is recorded as refunded. The school still
          has to send the money.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={act.isPending}>
            Issue credit note
          </Button>
        </div>
      </form>
    </Modal>
  );
}
