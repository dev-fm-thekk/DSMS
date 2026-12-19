import { addDays, businessDate, type JobName } from '@dsms/shared';
import { withTenant, type Tx } from '@/db/client';
import { rows, sql } from '@/db/sql';
import { getSetting, getTenantTimezone } from '@/core/tenancy/settings';
import { cleanupGlobalAuthArtifacts, listTenantsForJobs } from '@/jobs/fanout';
import {
  createNotification,
  dispatchQueuedNotifications,
  notifyUsers,
} from '@/modules/notifications';

export interface JobRunResult {
  jobName: JobName;
  tenantId?: string;
  processed: number;
  details?: Record<string, unknown>;
}

/** Execute a tenant-scoped background job inside `withTenant`. */
export async function runTenantJob(
  tenantId: string,
  jobName: JobName,
  now: Date = new Date(),
): Promise<JobRunResult> {
  return withTenant(tenantId, async (tx) => {
    switch (jobName) {
      case 'outbox.dispatch': {
        const count = await dispatchOutbox(tx);
        return { jobName, tenantId, processed: count };
      }
      case 'notifications.send': {
        const count = await dispatchQueuedNotifications(tx, 50);
        return { jobName, tenantId, processed: count };
      }
      case 'lessons.reminders': {
        const count = await runLessonReminders(tx, tenantId, now);
        return { jobName, tenantId, processed: count };
      }
      case 'lessons.auto_no_show_check': {
        const count = await runAutoNoShowCheck(tx, tenantId, now);
        return { jobName, tenantId, processed: count };
      }
      case 'fleet.document_expiry': {
        const count = await runFleetDocumentExpiry(tx, tenantId, now);
        return { jobName, tenantId, processed: count };
      }
      case 'fleet.service_due': {
        const count = await runFleetServiceDue(tx, tenantId, now);
        return { jobName, tenantId, processed: count };
      }
      case 'licensing.expiry': {
        const count = await runLicensingExpiry(tx, tenantId, now);
        return { jobName, tenantId, processed: count };
      }
      case 'licensing.dl_eligible': {
        const count = await runDlEligibleReminders(tx, tenantId, now);
        return { jobName, tenantId, processed: count };
      }
      case 'billing.dues': {
        const count = await runBillingDuesReminders(tx, tenantId, now);
        return { jobName, tenantId, processed: count };
      }
      case 'enquiries.follow_ups': {
        const count = await runEnquiryFollowUpReminders(tx, tenantId, now);
        return { jobName, tenantId, processed: count };
      }
      case 'maintenance.cleanup': {
        const count = await runTenantMaintenanceCleanup(tx);
        return { jobName, tenantId, processed: count };
      }
    }
  });
}

/** Fan-out a job across all usable tenants (skips suspended/cancelled). */
export async function runFanoutJob(
  jobName: JobName,
  now: Date = new Date(),
): Promise<{
  jobName: JobName;
  tenantsProcessed: number;
  totalProcessed: number;
  results: JobRunResult[];
}> {
  const tenants = await listTenantsForJobs();
  const results: JobRunResult[] = [];
  let totalProcessed = 0;

  for (const t of tenants) {
    const r = await runTenantJob(t.id, jobName, now);
    results.push(r);
    totalProcessed += r.processed;
  }

  if (jobName === 'maintenance.cleanup') {
    await cleanupGlobalAuthArtifacts();
  }

  return {
    jobName,
    tenantsProcessed: tenants.length,
    totalProcessed,
    results,
  };
}

// ── Individual job handlers ──────────────────────────────────────────────────

async function dispatchOutbox(tx: Tx): Promise<number> {
  const pending = await rows<{ id: number; event_type: string; aggregate_id: string }>(
    tx,
    sql`SELECT id, event_type, aggregate_id
        FROM outbox_events
        WHERE processed_at IS NULL
        ORDER BY id ASC
        LIMIT 100
        FOR UPDATE SKIP LOCKED`,
  );
  for (const ev of pending) {
    await tx.execute(
      sql`UPDATE outbox_events SET processed_at = now(), attempts = attempts + 1 WHERE id = ${ev.id}`,
    );
  }
  return pending.length;
}

async function runLessonReminders(tx: Tx, tenantId: string, now: Date): Promise<number> {
  const tz = await getTenantTimezone(tx);
  const tomorrow = addDays(businessDate(now, tz), 1);

  const lessons = await rows<{
    id: string;
    starts_at: string | Date;
    learner_name: string;
    learner_user_id: string | null;
    instructor_name: string;
    instructor_user_id: string;
    vehicle_name: string;
  }>(
    tx,
    sql`SELECT l.id, l.starts_at, le.full_name AS learner_name, le.user_id AS learner_user_id,
               iu.full_name AS instructor_name, i.user_id AS instructor_user_id,
               v.display_name AS vehicle_name
        FROM lessons l
        JOIN learners le ON le.id = l.learner_id AND le.tenant_id = l.tenant_id
        JOIN instructors i ON i.id = l.instructor_id AND i.tenant_id = l.tenant_id
        JOIN users iu ON iu.id = i.user_id
        JOIN vehicles v ON v.id = l.vehicle_id AND v.tenant_id = l.tenant_id
        WHERE l.status = 'scheduled'
          AND (l.starts_at AT TIME ZONE ${tz})::date = ${tomorrow}::date`,
  );

  let sent = 0;
  for (const l of lessons) {
    if (l.learner_user_id) {
      const n = await createNotification(tx, tenantId, {
        userId: l.learner_user_id,
        channel: 'in_app',
        type: 'lesson_reminder',
        title: 'Lesson reminder for tomorrow',
        body: `You have a lesson tomorrow with ${l.instructor_name} in ${l.vehicle_name}.`,
        data: { lessonId: l.id, date: tomorrow },
        dedupeKey: `lesson_reminder:${l.id}:${tomorrow}`,
      });
      if (n) sent++;
    }
  }
  return sent;
}

async function runAutoNoShowCheck(tx: Tx, tenantId: string, now: Date): Promise<number> {
  const overdue = await rows<{ id: string; instructor_user_id: string; learner_name: string }>(
    tx,
    sql`SELECT l.id, i.user_id AS instructor_user_id, le.full_name AS learner_name
        FROM lessons l
        JOIN instructors i ON i.id = l.instructor_id AND i.tenant_id = l.tenant_id
        JOIN learners le ON le.id = l.learner_id AND le.tenant_id = l.tenant_id
        WHERE l.status = 'scheduled' AND l.ends_at < ${now.toISOString()}::timestamptz`,
  );
  let sent = 0;
  for (const l of overdue) {
    const n = await createNotification(tx, tenantId, {
      userId: l.instructor_user_id,
      channel: 'in_app',
      type: 'lesson_reminder',
      title: 'Close overdue lesson',
      body: `Please mark ${l.learner_name}'s lesson as completed or no-show.`,
      data: { lessonId: l.id },
      dedupeKey: `lesson_overdue_nudge:${l.id}`,
    });
    if (n) sent++;
  }
  return sent;
}

async function fleetContactUserIds(tx: Tx): Promise<string[]> {
  const configured = await getSetting(tx, 'routing.vehicle_breakdown_user_ids');
  if (configured.length > 0) return configured;
  const owners = await rows<{ user_id: string }>(
    tx,
    sql`SELECT DISTINCT r.user_id
        FROM membership_roles r
        JOIN tenant_memberships m ON m.tenant_id = r.tenant_id AND m.user_id = r.user_id
        WHERE r.role IN ('owner', 'manager') AND m.status = 'active'`,
  );
  return owners.map((o) => o.user_id);
}

async function runFleetDocumentExpiry(tx: Tx, tenantId: string, now: Date): Promise<number> {
  const tz = await getTenantTimezone(tx);
  const today = businessDate(now, tz);
  const thresholds = await getSetting(tx, 'reminders.vehicle_doc_days');
  const maxDays = Math.max(...thresholds);
  const contacts = await fleetContactUserIds(tx);
  if (contacts.length === 0) return 0;

  const items = await rows<{
    item_type: string;
    entity_id: string;
    label: string;
    expires_on: string;
    days_left: number;
  }>(
    tx,
    sql`SELECT item_type, entity_id, label, expires_on::text AS expires_on,
               (expires_on - ${today}::date)::int AS days_left
        FROM v_expiring_items
        WHERE item_type LIKE 'vehicle_%'
          AND item_type <> 'vehicle_service_due'
          AND (expires_on - ${today}::date) BETWEEN 0 AND ${maxDays}`,
  );

  let sent = 0;
  for (const item of items) {
    if (!thresholds.includes(item.days_left)) continue;
    sent += await notifyUsers(tx, tenantId, contacts, {
      type: 'vehicle_document_expiring',
      title: `${item.label}: document expiring`,
      body: `${item.item_type.replace('vehicle_', '')} expires on ${item.expires_on} (${item.days_left} days left).`,
      data: { vehicleId: item.entity_id, itemType: item.item_type, expiresOn: item.expires_on },
      dedupeKey: `veh_doc:${item.entity_id}:${item.item_type}:${item.expires_on}:${item.days_left}`,
    });
  }
  return sent;
}

async function runFleetServiceDue(tx: Tx, tenantId: string, now: Date): Promise<number> {
  const tz = await getTenantTimezone(tx);
  const today = businessDate(now, tz);
  const contacts = await fleetContactUserIds(tx);
  if (contacts.length === 0) return 0;

  const due = await rows<{
    vehicle_id: string;
    display_name: string;
    next_due_on: string | null;
    next_due_odometer_km: number | null;
    odometer_km: number;
  }>(
    tx,
    sql`SELECT DISTINCT ON (s.vehicle_id)
               s.vehicle_id, v.display_name, s.next_due_on::text AS next_due_on,
               s.next_due_odometer_km, v.odometer_km
        FROM vehicle_service_records s
        JOIN vehicles v ON v.id = s.vehicle_id AND v.tenant_id = s.tenant_id
        WHERE s.status = 'completed'
          AND v.deleted_at IS NULL AND v.status <> 'retired'
          AND (
            (s.next_due_on IS NOT NULL AND s.next_due_on <= (${today}::date + interval '15 days')::date)
            OR (s.next_due_odometer_km IS NOT NULL AND v.odometer_km >= s.next_due_odometer_km - 500)
          )
        ORDER BY s.vehicle_id, s.completed_at DESC NULLS LAST`,
  );

  let sent = 0;
  for (const d of due) {
    sent += await notifyUsers(tx, tenantId, contacts, {
      type: 'vehicle_service_due',
      title: `${d.display_name}: service due`,
      body: `Service is due soon${d.next_due_on ? ` (date: ${d.next_due_on})` : ''}${d.next_due_odometer_km ? ` (odometer: ${d.odometer_km}/${d.next_due_odometer_km} km)` : ''}.`,
      data: { vehicleId: d.vehicle_id },
      dedupeKey: `veh_service_due:${d.vehicle_id}:${today}`,
    });
  }
  return sent;
}

async function runLicensingExpiry(tx: Tx, tenantId: string, now: Date): Promise<number> {
  const tz = await getTenantTimezone(tx);
  const today = businessDate(now, tz);
  const thresholds = await getSetting(tx, 'reminders.licence_expiry_days');
  const maxDays = Math.max(...thresholds);

  // Transition expired LLs
  await tx.execute(
    sql`UPDATE licences SET status = 'expired'::licence_status
        WHERE kind = 'learner_licence' AND status = 'active' AND expires_on < ${today}::date`,
  );
  await tx.execute(
    sql`UPDATE licence_journeys j SET stage = 'll_expired'::licence_stage, stage_changed_at = now()
        FROM licences l
        WHERE j.learner_licence_id = l.id AND j.tenant_id = l.tenant_id
          AND l.expires_on < ${today}::date
          AND j.stage IN ('ll_issued', 'dl_test_failed')`,
  );

  const expiring = await rows<{
    id: string;
    learner_id: string;
    user_id: string | null;
    licence_number: string;
    expires_on: string;
    days_left: number;
  }>(
    tx,
    sql`SELECT l.id, l.learner_id, le.user_id, l.licence_number, l.expires_on::text AS expires_on,
               (l.expires_on - ${today}::date)::int AS days_left
        FROM licences l
        JOIN learners le ON le.id = l.learner_id AND le.tenant_id = l.tenant_id
        WHERE l.kind = 'learner_licence' AND l.status = 'active'
          AND (l.expires_on - ${today}::date) BETWEEN 0 AND ${maxDays}`,
  );

  let sent = 0;
  for (const e of expiring) {
    if (!thresholds.includes(e.days_left) || !e.user_id) continue;
    const n = await createNotification(tx, tenantId, {
      userId: e.user_id,
      channel: 'in_app',
      type: 'll_expiring',
      title: 'Learner licence expiring soon',
      body: `Your LL ${e.licence_number} expires on ${e.expires_on} (${e.days_left} days left).`,
      data: { licenceId: e.id, expiresOn: e.expires_on },
      dedupeKey: `ll_expiring:${e.id}:${e.days_left}`,
    });
    if (n) sent++;
  }
  return sent;
}

async function runDlEligibleReminders(tx: Tx, tenantId: string, now: Date): Promise<number> {
  const tz = await getTenantTimezone(tx);
  const today = businessDate(now, tz);
  const eligible = await rows<{
    journey_id: string;
    user_id: string | null;
    dl_eligible_from: string;
  }>(
    tx,
    sql`SELECT p.journey_id, le.user_id, p.dl_eligible_from::text AS dl_eligible_from
        FROM v_licence_pipeline p
        JOIN learners le ON le.id = p.learner_id AND le.tenant_id = p.tenant_id
        WHERE p.stage = 'll_issued' AND p.dl_eligible_from = ${today}::date`,
  );
  let sent = 0;
  for (const e of eligible) {
    if (!e.user_id) continue;
    const n = await createNotification(tx, tenantId, {
      userId: e.user_id,
      channel: 'in_app',
      type: 'dl_test_eligible',
      title: 'Eligible for driving test',
      body: 'You can now book your permanent driving licence test.',
      data: { journeyId: e.journey_id },
      dedupeKey: `dl_eligible:${e.journey_id}`,
    });
    if (n) sent++;
  }
  return sent;
}

async function runBillingDuesReminders(tx: Tx, tenantId: string, now: Date): Promise<number> {
  const tz = await getTenantTimezone(tx);
  const today = businessDate(now, tz);
  const dues = await rows<{
    invoice_id: string;
    user_id: string | null;
    invoice_number: string | null;
    balance_paise: number;
    days_overdue: number;
  }>(
    tx,
    sql`SELECT d.invoice_id, le.user_id, d.invoice_number, d.balance_paise, d.days_overdue
        FROM v_dues_ageing d
        JOIN learners le ON le.id = d.learner_id AND le.tenant_id = d.tenant_id
        WHERE d.days_overdue >= 0`,
  );
  let sent = 0;
  for (const d of dues) {
    if (!d.user_id) continue;
    const n = await createNotification(tx, tenantId, {
      userId: d.user_id,
      channel: 'in_app',
      type: d.days_overdue > 0 ? 'payment_overdue' : 'payment_due',
      title: d.days_overdue > 0 ? 'Payment overdue' : 'Payment due',
      body: `Invoice ${d.invoice_number ?? d.invoice_id} has a balance due.`,
      data: { invoiceId: d.invoice_id, balancePaise: Number(d.balance_paise) },
      dedupeKey: `dues:${d.invoice_id}:${today}`,
    });
    if (n) sent++;
  }
  return sent;
}

async function runEnquiryFollowUpReminders(tx: Tx, tenantId: string, now: Date): Promise<number> {
  const tz = await getTenantTimezone(tx);
  const today = businessDate(now, tz);
  const overdue = await rows<{ id: string; full_name: string; assigned_to: string | null }>(
    tx,
    sql`SELECT id, full_name, assigned_to
        FROM enquiries
        WHERE status NOT IN ('converted', 'lost')
          AND assigned_to IS NOT NULL
          AND next_follow_up_at <= ${now.toISOString()}::timestamptz`,
  );
  let sent = 0;
  for (const q of overdue) {
    if (!q.assigned_to) continue;
    const n = await createNotification(tx, tenantId, {
      userId: q.assigned_to,
      channel: 'in_app',
      type: 'enquiry_follow_up_due',
      title: 'Enquiry follow-up due',
      body: `Follow up with ${q.full_name}.`,
      data: { enquiryId: q.id },
      dedupeKey: `enq_followup:${q.id}:${today}`,
    });
    if (n) sent++;
  }
  return sent;
}

async function runTenantMaintenanceCleanup(tx: Tx): Promise<number> {
  const res = await tx.execute(sql`DELETE FROM idempotency_keys WHERE expires_at < now()`);
  return res.rowCount ?? 0;
}
