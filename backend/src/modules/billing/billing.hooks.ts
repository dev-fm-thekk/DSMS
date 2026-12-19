import type { Tx } from '@/db/client';
import type { Actor } from '@/core/http/tenant-tx';
import { audit } from '@/core/audit/audit';
import {
  getEnrollmentBilling,
  onEnrollmentEvent,
  rescaleInstallments,
  settleInstallments,
} from '@/modules/enrollments';
import { can } from '@dsms/shared';
import { registerTimelineSource } from '@/modules/learners';
import * as repo from './billing.repository';
import { createIssuedInvoice, today } from './invoices.service';
import { inr } from '@/integrations/pdf/format';

/**
 * Raise the course invoice when an enrollment starts: one tax invoice for the whole course at the price the learner
 * agreed (list price less discount). The payment schedule then tracks when each part falls due. Pay-as-you-go courses and
 * free enrollments have nothing to bill up front. Safe to run twice: an enrollment gets one course invoice.
 */
async function invoiceForEnrollment(tx: Tx, actor: Actor, enrollmentId: string): Promise<void> {
  const t = actor.tenantId;
  const b = await getEnrollmentBilling(tx, t, enrollmentId);
  if (!b || b.pricingModel === 'per_session' || b.netPricePaise === 0) return;
  if (await repo.findEnrollmentInvoice(tx, t, enrollmentId)) return;

  const invoice = await createIssuedInvoice(tx, actor, {
    learnerId: b.learnerId,
    enrollmentId,
    lines: [
      {
        lineType: 'course_fee',
        description: `${b.courseName} (${b.code})`,
        quantity: 1,
        unitPricePaise: b.listPricePaise,
        discountPaise: b.discountPaise,
        enrollmentId,
        lessonId: null,
      },
    ],
  });
  // the invoice can differ from the agreed price by rounding (or GST on top of an exclusive price): nothing is paid yet,
  // so the schedule is rescaled to add up to the invoice
  await rescaleInstallments(tx, t, enrollmentId, invoice.totalPaise);
  await settleInstallments(tx, t, enrollmentId, 0, await today(tx, t));
}

/** A cancelled enrollment's invoice goes away if nothing was paid; otherwise the office issues a credit note (and refund). */
async function closeEnrollmentInvoice(tx: Tx, actor: Actor, enrollmentId: string): Promise<void> {
  const t = actor.tenantId;
  const inv = await repo.findEnrollmentInvoice(tx, t, enrollmentId);
  if (!inv) return;
  if (inv.status === 'draft') {
    await repo.deleteLines(tx, t, inv.id);
    await repo.deleteInvoice(tx, t, inv.id);
    return;
  }
  if (inv.status === 'issued' && inv.amountPaidPaise === 0 && inv.creditedPaise === 0) {
    await repo.updateInvoice(tx, t, inv.id, {
      status: 'void',
      voidedAt: new Date(),
      voidReason: 'Enrollment cancelled',
      updatedBy: actor.userId,
    });
    await audit(tx, {
      action: 'status_change',
      entityType: 'invoice',
      entityId: inv.id,
      changes: { status: ['issued', 'void'], reason: 'Enrollment cancelled' },
    });
  }
}

/** Wire billing into the rest of the app. Called once when the app starts. */
let hooksRegistered = false;
export function registerBillingHooks(): void {
  if (hooksRegistered) return; // createApp() can run more than once (tests)
  hooksRegistered = true;
  onEnrollmentEvent(async (tx, actor, e) => {
    if (e.type === 'activated') await invoiceForEnrollment(tx, actor, e.enrollmentId);
    if (e.type === 'cancelled') await closeEnrollmentInvoice(tx, actor, e.enrollmentId);
  });
}

/** Invoices, payments and credit notes on the learner's timeline. */
let timelineRegistered = false;
export function registerBillingTimeline(): void {
  if (timelineRegistered) return;
  timelineRegistered = true;
  registerTimelineSource(async (tx, actor, learner) => {
    // money is for people who may see invoices (staff, the learner, their parents), not for instructors
    if (!can(actor.roles, 'invoice:read')) return [];
    const t = actor.tenantId;
    const events: {
      at: string;
      type: string;
      title: string;
      detail: string | null;
      actor: null;
    }[] = [];
    for (const i of await repo.invoicesOfLearner(tx, t, learner.id)) {
      events.push({
        at: (i.issuedAt ?? i.createdAt).toISOString(),
        type: 'invoice_issued',
        title: `Invoice ${i.invoiceNumber} issued`,
        detail: inr(i.totalPaise),
        actor: null,
      });
      if (i.voidedAt)
        events.push({
          at: i.voidedAt.toISOString(),
          type: 'invoice_void',
          title: `Invoice ${i.invoiceNumber} voided`,
          detail: i.voidReason,
          actor: null,
        });
    }
    for (const p of await repo.paymentsOfLearner(tx, t, learner.id)) {
      events.push({
        at: p.receivedAt.toISOString(),
        type: 'payment_received',
        title: `Payment ${p.receiptNumber} received`,
        detail: `${inr(p.amountPaise)} by ${p.method.replace('_', ' ')}`,
        actor: null,
      });
    }
    for (const c of await repo.creditNotesOfLearner(tx, t, learner.id)) {
      events.push({
        at: c.issuedAt.toISOString(),
        type: 'credit_note_issued',
        title: `Credit note ${c.creditNoteNumber} issued`,
        detail: `${inr(c.totalPaise)}: ${c.reason}`,
        actor: null,
      });
    }
    return events;
  });
}
