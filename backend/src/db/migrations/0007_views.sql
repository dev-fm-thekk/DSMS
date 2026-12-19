-- Read models (PLAN.md §6.5). All views are security_invoker, so RLS of the calling role applies:
-- a school sees only its own rows; the platform role (BYPASSRLS) sees all schools.
-- Note: no MATERIALIZED views: they bypass RLS. A rollup *table* with RLS can replace v_daily_revenue later.

-- Course countdown: "12 of 20 used, 3 booked, 5 left"
CREATE VIEW v_enrollment_usage WITH (security_invoker = true) AS
SELECT ee.tenant_id, ee.enrollment_id, ee.component_type, ee.quantity_total,
       count(l.id) FILTER (WHERE l.status IN ('completed','late_cancelled','no_show') AND NOT l.consumption_waived) AS consumed,
       count(l.id) FILTER (WHERE l.status IN ('scheduled','in_progress'))                                         AS booked,
       ee.quantity_total
         - count(l.id) FILTER (WHERE l.status IN ('completed','late_cancelled','no_show') AND NOT l.consumption_waived)
         - count(l.id) FILTER (WHERE l.status IN ('scheduled','in_progress'))                                     AS remaining
FROM enrollment_entitlements ee
LEFT JOIN lessons l
  ON l.enrollment_id = ee.enrollment_id
 AND l.tenant_id = ee.tenant_id
 AND l.billing_status = 'included'
 AND ( (ee.component_type = 'practical_lesson'  AND l.lesson_type = 'practical')
    OR (ee.component_type = 'simulator_session' AND l.lesson_type = 'simulator') )
WHERE ee.component_type IN ('practical_lesson','simulator_session')
GROUP BY ee.tenant_id, ee.enrollment_id, ee.component_type, ee.quantity_total;

-- Progress at a glance: latest level per learner per skill
CREATE VIEW v_learner_skill_progress WITH (security_invoker = true) AS
SELECT DISTINCT ON (l.learner_id, a.skill_id)
       l.tenant_id, l.learner_id, a.skill_id, a.level, r.instructor_id, r.submitted_at AS assessed_at
FROM lesson_skill_assessments a
JOIN lesson_reports r ON r.id = a.lesson_report_id AND r.tenant_id = a.tenant_id
JOIN lessons l        ON l.id = r.lesson_id        AND l.tenant_id = r.tenant_id
ORDER BY l.learner_id, a.skill_id, r.submitted_at DESC;

-- Who owes what
CREATE VIEW v_learner_balances WITH (security_invoker = true) AS
SELECT i.tenant_id, i.learner_id,
       COALESCE(sum(i.total_paise)       FILTER (WHERE i.status <> 'void' AND i.status <> 'draft'), 0) AS invoiced_paise,
       COALESCE(sum(i.amount_paid_paise) FILTER (WHERE i.status <> 'void' AND i.status <> 'draft'), 0) AS paid_paise,
       COALESCE(sum(i.balance_paise)     FILTER (WHERE i.status IN ('issued','partially_paid')), 0)    AS outstanding_paise
FROM invoices i
GROUP BY i.tenant_id, i.learner_id;

-- Outstanding invoices with age bucket (school-local date)
CREATE VIEW v_dues_ageing WITH (security_invoker = true) AS
SELECT i.tenant_id, i.id AS invoice_id, i.learner_id, i.invoice_number, i.total_paise, i.balance_paise,
       COALESCE(i.due_date, i.issue_date) AS due_date,
       GREATEST(((now() AT TIME ZONE app.tenant_timezone(i.tenant_id))::date - COALESCE(i.due_date, i.issue_date)), 0) AS days_overdue,
       CASE
         WHEN ((now() AT TIME ZONE app.tenant_timezone(i.tenant_id))::date - COALESCE(i.due_date, i.issue_date)) <= 0  THEN 'not_due'
         WHEN ((now() AT TIME ZONE app.tenant_timezone(i.tenant_id))::date - COALESCE(i.due_date, i.issue_date)) <= 30 THEN '0_30'
         WHEN ((now() AT TIME ZONE app.tenant_timezone(i.tenant_id))::date - COALESCE(i.due_date, i.issue_date)) <= 60 THEN '31_60'
         ELSE '60_plus'
       END AS bucket
FROM invoices i
WHERE i.status IN ('issued','partially_paid') AND i.balance_paise > 0;

-- Where every learner stands, from documents collected to test passed
CREATE VIEW v_licence_pipeline WITH (security_invoker = true) AS
SELECT j.tenant_id, j.id AS journey_id, j.learner_id, j.licence_class, j.stage, j.stage_changed_at,
       ll.licence_number AS ll_number, ll.issued_on AS ll_issued_on, ll.expires_on AS ll_expires_on,
       (ll.issued_on + app.setting_int(j.tenant_id, 'licence.ll_to_dl_min_days', 30)) AS dl_eligible_from,
       (ll.expires_on - (now() AT TIME ZONE app.tenant_timezone(j.tenant_id))::date)  AS ll_days_left,
       nt.next_test_at
FROM licence_journeys j
LEFT JOIN licences ll ON ll.id = j.learner_licence_id AND ll.tenant_id = j.tenant_id
LEFT JOIN LATERAL (
  SELECT min(t.scheduled_at) AS next_test_at
  FROM rto_tests t
  WHERE t.journey_id = j.id AND t.tenant_id = j.tenant_id AND t.result = 'scheduled'
) nt ON true
WHERE j.stage NOT IN ('dl_issued','withdrawn');

-- Everything that expires: LLs, vehicle papers, services due, instructor licences
CREATE VIEW v_expiring_items WITH (security_invoker = true) AS
SELECT l.tenant_id, 'learner_licence'::text AS item_type, l.learner_id AS entity_id, l.licence_number AS label, l.expires_on
FROM licences l
WHERE l.kind = 'learner_licence' AND l.status = 'active'
UNION ALL
SELECT d.tenant_id, 'vehicle_' || d.document_type::text, d.vehicle_id, v.display_name, d.expires_on
FROM (
  SELECT DISTINCT ON (vd.vehicle_id, vd.document_type) vd.*
  FROM vehicle_documents vd
  WHERE vd.expires_on IS NOT NULL
  ORDER BY vd.vehicle_id, vd.document_type, vd.expires_on DESC
) d
JOIN vehicles v ON v.id = d.vehicle_id AND v.tenant_id = d.tenant_id AND v.deleted_at IS NULL AND v.status <> 'retired'
UNION ALL
SELECT s.tenant_id, 'vehicle_service_due', s.vehicle_id, v.display_name, s.next_due_on
FROM (
  SELECT DISTINCT ON (sr.vehicle_id) sr.*
  FROM vehicle_service_records sr
  WHERE sr.status = 'completed' AND sr.next_due_on IS NOT NULL
  ORDER BY sr.vehicle_id, sr.completed_at DESC NULLS LAST
) s
JOIN vehicles v ON v.id = s.vehicle_id AND v.tenant_id = s.tenant_id AND v.deleted_at IS NULL AND v.status <> 'retired'
UNION ALL
SELECT i.tenant_id, 'instructor_licence', i.id, i.employee_code, i.driving_licence_expires_on
FROM instructors i
WHERE i.deleted_at IS NULL AND i.status = 'active';

-- What each car costs to run, per month (school-local month)
CREATE VIEW v_vehicle_costs_monthly WITH (security_invoker = true) AS
WITH costs AS (
  SELECT f.tenant_id, f.vehicle_id,
         date_trunc('month', f.filled_at AT TIME ZONE app.tenant_timezone(f.tenant_id))::date AS month,
         f.cost_paise AS fuel_paise, 0::bigint AS service_paise, 0::bigint AS document_paise, 0::bigint AS fine_paise
  FROM fuel_logs f
  UNION ALL
  SELECT s.tenant_id, s.vehicle_id,
         date_trunc('month', COALESCE(s.completed_at, s.started_at, s.scheduled_for::timestamptz) AT TIME ZONE app.tenant_timezone(s.tenant_id))::date,
         0, s.cost_paise, 0, 0
  FROM vehicle_service_records s
  WHERE s.status = 'completed'
  UNION ALL
  SELECT d.tenant_id, d.vehicle_id, date_trunc('month', d.issued_on)::date, 0, 0, COALESCE(d.cost_paise, 0), 0
  FROM vehicle_documents d
  WHERE d.issued_on IS NOT NULL
  UNION ALL
  SELECT t.tenant_id, t.vehicle_id,
         date_trunc('month', t.offence_at AT TIME ZONE app.tenant_timezone(t.tenant_id))::date, 0, 0, 0, t.amount_paise
  FROM traffic_fines t
  WHERE t.liability = 'school'
),
km AS (
  SELECT l.tenant_id, l.vehicle_id,
         date_trunc('month', l.starts_at AT TIME ZONE app.tenant_timezone(l.tenant_id))::date AS month,
         COALESCE(sum(l.end_odometer_km - l.start_odometer_km), 0) AS km_driven
  FROM lessons l
  WHERE l.status = 'completed' AND l.end_odometer_km IS NOT NULL AND l.start_odometer_km IS NOT NULL
  GROUP BY 1, 2, 3
)
SELECT c.tenant_id, c.vehicle_id, c.month,
       sum(c.fuel_paise) AS fuel_paise, sum(c.service_paise) AS service_paise,
       sum(c.document_paise) AS document_paise, sum(c.fine_paise) AS fine_paise,
       sum(c.fuel_paise + c.service_paise + c.document_paise + c.fine_paise) AS total_paise,
       COALESCE(max(k.km_driven), 0) AS km_driven
FROM costs c
LEFT JOIN km k ON k.tenant_id = c.tenant_id AND k.vehicle_id = c.vehicle_id AND k.month = c.month
GROUP BY c.tenant_id, c.vehicle_id, c.month;

-- Which cars keep breaking down (last 90 days)
CREATE VIEW v_vehicle_breakdowns WITH (security_invoker = true) AS
SELECT i.tenant_id, i.vehicle_id, v.display_name,
       count(*)                                                    AS breakdowns_90d,
       count(*) FILTER (WHERE i.reported_at >= now() - interval '30 days') AS breakdowns_30d,
       COALESCE(round(sum(extract(epoch FROM (COALESCE(i.resolved_at, now()) - i.reported_at)) / 3600)::numeric, 1), 0) AS downtime_hours_90d
FROM vehicle_incidents i
JOIN vehicles v ON v.id = i.vehicle_id AND v.tenant_id = i.tenant_id
WHERE i.incident_type = 'breakdown' AND i.reported_at >= now() - interval '90 days'
GROUP BY i.tenant_id, i.vehicle_id, v.display_name;

-- First-attempt pass rate by month, test type and course
CREATE VIEW v_first_attempt_pass_rate WITH (security_invoker = true) AS
SELECT t.tenant_id,
       date_trunc('month', t.scheduled_at AT TIME ZONE app.tenant_timezone(t.tenant_id))::date AS month,
       t.test_type, e.course_id,
       count(*) FILTER (WHERE t.result = 'passed') AS passed,
       count(*) FILTER (WHERE t.result IN ('passed','failed')) AS decided,
       CASE WHEN count(*) FILTER (WHERE t.result IN ('passed','failed')) = 0 THEN NULL
            ELSE round(100.0 * count(*) FILTER (WHERE t.result = 'passed') / count(*) FILTER (WHERE t.result IN ('passed','failed')), 1)
       END AS pass_rate_pct
FROM rto_tests t
JOIN licence_journeys j ON j.id = t.journey_id AND j.tenant_id = t.tenant_id
LEFT JOIN enrollments e ON e.id = j.enrollment_id AND e.tenant_id = j.tenant_id
WHERE t.attempt_number = 1
GROUP BY t.tenant_id, 2, t.test_type, e.course_id;

-- Enquiries → trial → enrolled, by source and month
CREATE VIEW v_enquiry_funnel WITH (security_invoker = true) AS
SELECT q.tenant_id,
       date_trunc('month', q.created_at AT TIME ZONE app.tenant_timezone(q.tenant_id))::date AS month,
       q.source,
       count(*) AS enquiries,
       count(*) FILTER (WHERE q.status IN ('trial_scheduled','trial_completed','converted')
                          OR EXISTS (SELECT 1 FROM lessons l WHERE l.enquiry_id = q.id AND l.tenant_id = q.tenant_id)) AS reached_trial,
       count(*) FILTER (WHERE q.status = 'converted') AS converted
FROM enquiries q
GROUP BY q.tenant_id, 2, q.source;

-- Hours taught per instructor per month (utilisation = this ÷ rostered minutes, computed in the service)
CREATE VIEW v_instructor_hours WITH (security_invoker = true) AS
SELECT l.tenant_id, l.instructor_id,
       date_trunc('month', l.starts_at AT TIME ZONE app.tenant_timezone(l.tenant_id))::date AS month,
       count(*) AS lessons,
       sum(extract(epoch FROM (l.ends_at - l.starts_at)) / 60)::integer AS taught_minutes
FROM lessons l
WHERE l.status IN ('completed','no_show','late_cancelled')
GROUP BY l.tenant_id, l.instructor_id, 3;

-- Who is ready for the real test
CREATE VIEW v_readiness WITH (security_invoker = true) AS
SELECT le.tenant_id, le.id AS learner_id,
       mt.attempts_considered,
       mt.avg_pct,
       (mt.attempts_considered >= rr.last_n AND mt.avg_pct >= rr.min_pct) AS ll_ready,
       sk.core_total, sk.core_competent,
       (sk.core_total > 0 AND sk.core_total = sk.core_competent) AS core_skills_ready,
       COALESCE(lr.recommends_test_readiness, false) AS instructor_recommends,
       ((sk.core_total > 0 AND sk.core_total = sk.core_competent) AND COALESCE(lr.recommends_test_readiness, false)) AS dl_ready
FROM learners le
CROSS JOIN LATERAL (
  SELECT COALESCE((app.setting_json(le.tenant_id, 'assessments.ll_ready_rule') ->> 'last_n')::int, 3)   AS last_n,
         COALESCE((app.setting_json(le.tenant_id, 'assessments.ll_ready_rule') ->> 'min_pct')::int, 80) AS min_pct
) rr
LEFT JOIN LATERAL (
  SELECT count(*) AS attempts_considered,
         COALESCE(round(avg(100.0 * a.score / a.question_count), 1), 0) AS avg_pct
  FROM (
    SELECT pa.score, pa.question_count,
           row_number() OVER (ORDER BY pa.submitted_at DESC) AS rn
    FROM practice_attempts pa
    WHERE pa.learner_id = le.id AND pa.tenant_id = le.tenant_id
      AND pa.mode = 'mock_ll_test' AND pa.status = 'submitted'
  ) a
  WHERE a.rn <= rr.last_n
) mt ON true
LEFT JOIN LATERAL (
  SELECT count(*) FILTER (WHERE s.is_core_for_test) AS core_total,
         count(*) FILTER (WHERE s.is_core_for_test AND p.level IN ('competent','test_ready')) AS core_competent
  FROM v_learner_skill_progress p
  JOIN skills s ON s.id = p.skill_id
  WHERE p.learner_id = le.id AND p.tenant_id = le.tenant_id
) sk ON true
LEFT JOIN LATERAL (
  SELECT r.recommends_test_readiness
  FROM lesson_reports r
  JOIN lessons l ON l.id = r.lesson_id AND l.tenant_id = r.tenant_id
  WHERE l.learner_id = le.id AND l.tenant_id = le.tenant_id
  ORDER BY r.submitted_at DESC
  LIMIT 1
) lr ON true
WHERE le.deleted_at IS NULL;

-- Accrual revenue per day (taxable value, GST and government fees apart) — plain view because materialized views bypass RLS
CREATE VIEW v_daily_revenue WITH (security_invoker = true) AS
SELECT i.tenant_id, i.issue_date AS day, il.line_type, e.course_id,
       sum(il.taxable_value_paise) AS taxable_paise,
       sum(il.cgst_paise + il.sgst_paise + il.igst_paise) AS gst_paise,
       sum(CASE WHEN il.line_type = 'government_fee' THEN il.line_total_paise ELSE 0 END) AS government_fee_paise
FROM invoice_lines il
JOIN invoices i ON i.id = il.invoice_id AND i.tenant_id = il.tenant_id
LEFT JOIN enrollments e ON e.id = il.enrollment_id AND e.tenant_id = il.tenant_id
WHERE i.status IN ('issued','partially_paid','paid')
GROUP BY i.tenant_id, i.issue_date, il.line_type, e.course_id;

-- Cash collected per day and method
CREATE VIEW v_daily_collections WITH (security_invoker = true) AS
SELECT p.tenant_id,
       (p.received_at AT TIME ZONE app.tenant_timezone(p.tenant_id))::date AS day,
       p.method,
       sum(p.amount_paise - p.refunded_paise) AS collected_paise,
       count(*) AS payments
FROM payments p
WHERE p.status IN ('completed','partially_refunded')
GROUP BY p.tenant_id, 2, p.method;

-- Plan usage per school (limit enforcement + platform dashboard)
CREATE VIEW v_tenant_usage WITH (security_invoker = true) AS
SELECT t.id AS tenant_id, t.slug, t.name, t.status, p.code AS plan_code,
       (SELECT count(*) FROM vehicles v WHERE v.tenant_id = t.id AND v.deleted_at IS NULL AND v.status <> 'retired')   AS vehicles,
       (SELECT count(*) FROM instructors i WHERE i.tenant_id = t.id AND i.deleted_at IS NULL AND i.status = 'active') AS instructors,
       (SELECT count(*) FROM learners l WHERE l.tenant_id = t.id AND l.deleted_at IS NULL AND l.status = 'active')    AS active_learners,
       COALESCE((t.plan_overrides ->> 'max_vehicles')::int,         p.max_vehicles)        AS max_vehicles,
       COALESCE((t.plan_overrides ->> 'max_instructors')::int,      p.max_instructors)     AS max_instructors,
       COALESCE((t.plan_overrides ->> 'max_active_learners')::int,  p.max_active_learners) AS max_active_learners
FROM tenants t
JOIN plans p ON p.id = t.plan_id;
