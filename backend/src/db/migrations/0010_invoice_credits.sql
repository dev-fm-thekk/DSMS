-- Credit notes need somewhere to land. An issued invoice is immutable (its total never changes), so what a credit
-- note takes off is recorded next to what was paid: balance = total - paid - credited.
-- Both views that read the balance are recreated (they depend on the column that is replaced).

DROP VIEW v_dues_ageing;
DROP VIEW v_learner_balances;

ALTER TABLE invoices DROP COLUMN balance_paise;
ALTER TABLE invoices ADD COLUMN credited_paise bigint NOT NULL DEFAULT 0 CHECK (credited_paise >= 0);
ALTER TABLE invoices
  ADD COLUMN balance_paise bigint GENERATED ALWAYS AS (total_paise - amount_paid_paise - credited_paise) STORED;
ALTER TABLE invoices
  ADD CONSTRAINT invoices_settled_within_total CHECK (amount_paid_paise + credited_paise <= total_paise);

-- Where every learner stands: billed, paid, credited back, still owed
CREATE VIEW v_learner_balances WITH (security_invoker = true) AS
SELECT i.tenant_id, i.learner_id,
       COALESCE(sum(i.total_paise)       FILTER (WHERE i.status <> 'void' AND i.status <> 'draft'), 0) AS invoiced_paise,
       COALESCE(sum(i.amount_paid_paise) FILTER (WHERE i.status <> 'void' AND i.status <> 'draft'), 0) AS paid_paise,
       COALESCE(sum(i.credited_paise)    FILTER (WHERE i.status <> 'void' AND i.status <> 'draft'), 0) AS credited_paise,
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

REVOKE INSERT, UPDATE, DELETE ON v_learner_balances, v_dues_ageing FROM app_runtime, app_platform;
