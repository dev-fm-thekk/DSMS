# ADR 0007: Billing: invoices, payments, credit notes, dues

Status: accepted. Context: Phase 1, Dev A, slice 5. Two choices were put to the product owner and answered: **one invoice for the whole course** (not one per instalment), and **staff-recorded payments only** for now (no online gateway).

## The money model

| Thing           | Rule                                                                                                                                                                                                                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Amounts         | Whole **paise** as integers everywhere. GST maths lives in one place (`shared/money.ts`, with tests). Never floats.                                                                                                                                                                       |
| Course invoice  | When an enrollment becomes active, billing raises **one tax invoice for the whole course** at the agreed price (list price less discount) and issues it. Pay-as-you-go courses and free enrollments raise none.                                                                           |
| Instalments     | "Half on joining, the rest before the test" is a **payment schedule on the enrollment**, not separate invoices. Money covers the instalments in order; billing keeps their status (`upcoming`, `due`, `paid`, `overdue`) in step.                                                         |
| Rounding        | The invoice total is rounded to the rupee with a visible round-off (within 50 paise). If that makes the invoice differ from the agreed price, the schedule is **rescaled** to add up to the invoice (nothing has been paid yet at that moment), the last instalment taking the odd paise. |
| Government fees | Collected as a **pure agent**: no GST, shown apart ("Government fees (no GST)"). Stored in the invoice's non-taxable column.                                                                                                                                                              |
| Place of supply | Defaults to the school's own state: CGST + SGST. Another state: IGST.                                                                                                                                                                                                                     |
| Numbers         | `<prefix>/<financial year>/INV                                                                                                                                                                                                                                                            | RCT | CN/<6 digits>`, one counter per school, per series, per financial year, assigned **inside the issuing transaction** (gap-free; a rolled-back issue leaves no hole). |

## Immutability

Once issued, an invoice's amounts, parties and number cannot change. This is enforced by the **database** (trigger from migration 0006), not only by the service. What may change afterwards: paid and credited amounts, status, notes. Corrections are **credit notes**, never edits. A draft can be edited and deleted freely.

## Credit notes and refunds

An invoice's total never changes, so a credit note records what is taken off in its own column (`credited_paise`, migration 0010): **balance = total − paid − credited**, kept by the database as a generated column, with a check that paid + credited never exceed the total.

The credit note's GST is the invoice's own mix, rounded so the pieces add up exactly: taxable value, tax (IGST whole, or CGST and SGST in halves with an odd paisa to SGST) and non-taxable government fees in proportion.

If the invoice was already paid, the part of the payment that is no longer owed must go back: **refund = max(0, paid + credit − total)**. It is taken from the **latest payments first**, each payment's allocation is reduced by the same amount and its `refunded_paise` raised (status `partially_refunded` or `refunded`), and a refund row is written against the credit note. The refund method defaults to how each payment was made. A deferred database trigger checks allocations never exceed what a payment still holds.

Only an owner or manager can void an invoice or issue a credit note. An invoice can be voided only if nothing was paid or credited; otherwise a credit note is the way. A cancelled enrollment's invoice is voided automatically when nothing was paid; if money was taken, the office decides the refund with a credit note.

## Payments

Staff record money at the desk: cash, card, UPI, bank transfer, cheque. Rules:

- Money is always **spent on invoices**: either the ones named (they must add up to the payment, each within its balance), or the learner's oldest unpaid first. A payment larger than what is owed is refused (`OVERPAYMENT`), so there is never unexplained money.
- The invoices involved are **locked** (`SELECT … FOR UPDATE`) while the payment is applied, so two payments arriving together cannot spend the same balance twice (tested).
- An `Idempotency-Key` header makes a retry safe: the same request again returns the first payment (`200`, `Idempotent-Replayed: true`); the same key with different details is `409 IDEMPOTENCY_CONFLICT`.
- UPI and cheques need a reference. A payment cannot be dated in the future.

A cheque is recorded as received; there is no "bounced" state yet (a gap, below).

## Dues

A course invoice is for the whole course, so "overdue" cannot just mean "unpaid". `dues` splits each balance into **due now** (instalments whose trigger has happened or whose date has come, not yet covered by money) and **not yet due**. A debt is as old as its **oldest unpaid due instalment**. Ageing buckets: not due, 0–30, 31–60, 60+ days. An invoice with no schedule (an extra lesson, a licence fee) is due in full on its due date. `getInstallmentsOf` / `markInstallmentsDue` let licensing make the "before the driving test" instalment fall due when the test is booked.

## PDFs

Invoices, receipts and credit notes are **made on demand** from the stored data and sent straight back (`application/pdf`, `no-store`, `nosniff`), not stored. The invoice therefore always shows current payments. The documents carry the amount in words, GSTIN, SAC code, place of supply and the round-off; drafts and voided invoices are stamped. Built-in PDF fonts have no rupee sign, so documents write "Rs.".

## Who sees what

Staff see everything. A learner sees their own invoices, payments, receipts and balance; a parent sees a linked child's (same "progress access" rule as the rest of the app). Instructors see nothing. Parents and learners cannot record payments here (paying online is a later step).

## What we did not do

- **No online payments / gateway** (decision above). The record-payment path is the same one a gateway confirmation would call.
- **No bounced cheques or payment reversal** other than via credit note and refund.
- **No GSTR reports or e-invoicing (IRN)**. Required only above a turnover threshold; the data model carries what is needed.
- **No per-instalment invoices** (decision above). If the school's accountant later wants GST charged when each part is received, the schedule already exists to drive it.
- **The invoice wording and the 18% / SAC 999293 defaults are not tax advice.** Have an accountant confirm them (they are school settings).
- A refund is a **record**, not a money transfer: the office still sends the money.

## Found on the way

- **Settings:** reading a `jsonb` column through Drizzle parsed an already-parsed value again, so the text setting `"999293"` (the SAC code) came back as the number `999293`. Settings are now read as text and parsed once. A test keeps it fixed.
- **Row locks:** Drizzle writes `FOR UPDATE OF "app"."invoices"` with the schema, which Postgres refuses. We lock the invoice row with a separate query (which also avoids locking the learner row).
- **Migration 0010** drops and recreates `v_learner_balances` and `v_dues_ageing` (they depend on the replaced `balance_paise` column) and the generated Drizzle schema is updated by hand to match.
