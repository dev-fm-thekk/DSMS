-- Business-rule triggers and constraints that cannot be expressed as plain column checks (PLAN.md §6.6).

-- ── Human-readable codes: unique per school, assigned on insert ───────────────
ALTER TABLE enquiries   ADD CONSTRAINT enquiries_code_key   UNIQUE (tenant_id, code);
ALTER TABLE learners    ADD CONSTRAINT learners_code_key    UNIQUE (tenant_id, code);
ALTER TABLE enrollments ADD CONSTRAINT enrollments_code_key UNIQUE (tenant_id, code);
ALTER TABLE invoices    ADD CONSTRAINT invoices_invoice_number_key UNIQUE (tenant_id, invoice_number);
ALTER TABLE payments    ADD CONSTRAINT payments_receipt_number_key UNIQUE (tenant_id, receipt_number);

-- Code columns are NOT NULL; the BEFORE trigger fills them, so allow the INSERT to omit them.
ALTER TABLE enquiries   ALTER COLUMN code DROP NOT NULL;
ALTER TABLE learners    ALTER COLUMN code DROP NOT NULL;
ALTER TABLE enrollments ALTER COLUMN code DROP NOT NULL;
CREATE TRIGGER enquiries_assign_code   BEFORE INSERT ON enquiries   FOR EACH ROW EXECUTE FUNCTION app.assign_code('ENQ');
CREATE TRIGGER learners_assign_code    BEFORE INSERT ON learners    FOR EACH ROW EXECUTE FUNCTION app.assign_code('L');
CREATE TRIGGER enrollments_assign_code BEFORE INSERT ON enrollments FOR EACH ROW EXECUTE FUNCTION app.assign_code('E');
-- A row can still never be stored without a code:
ALTER TABLE enquiries   ADD CONSTRAINT enquiries_code_present   CHECK (code IS NOT NULL);
ALTER TABLE learners    ADD CONSTRAINT learners_code_present    CHECK (code IS NOT NULL);
ALTER TABLE enrollments ADD CONSTRAINT enrollments_code_present CHECK (code IS NOT NULL);

-- ── Invoices: immutable once issued; corrections go through credit notes ──────
CREATE FUNCTION app.invoices_immutable_after_issue() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'an issued invoice cannot be deleted; void it' USING ERRCODE = 'check_violation', HINT = 'INVOICE_IMMUTABLE';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.status <> 'draft' THEN
    IF NEW.status = 'draft' THEN
      RAISE EXCEPTION 'an issued invoice cannot go back to draft' USING ERRCODE = 'check_violation', HINT = 'INVOICE_IMMUTABLE';
    END IF;
    IF ROW(NEW.learner_id, NEW.enrollment_id, NEW.invoice_number, NEW.financial_year, NEW.issue_date,
           NEW.bill_to_name, NEW.bill_to_phone, NEW.bill_to_address, NEW.bill_to_gstin, NEW.place_of_supply_state,
           NEW.taxable_value_paise, NEW.cgst_paise, NEW.sgst_paise, NEW.igst_paise,
           NEW.non_taxable_paise, NEW.round_off_paise, NEW.total_paise, NEW.issued_at, NEW.issued_by)
       IS DISTINCT FROM
       ROW(OLD.learner_id, OLD.enrollment_id, OLD.invoice_number, OLD.financial_year, OLD.issue_date,
           OLD.bill_to_name, OLD.bill_to_phone, OLD.bill_to_address, OLD.bill_to_gstin, OLD.place_of_supply_state,
           OLD.taxable_value_paise, OLD.cgst_paise, OLD.sgst_paise, OLD.igst_paise,
           OLD.non_taxable_paise, OLD.round_off_paise, OLD.total_paise, OLD.issued_at, OLD.issued_by)
    THEN
      RAISE EXCEPTION 'an issued invoice cannot be changed; issue a credit note' USING ERRCODE = 'check_violation', HINT = 'INVOICE_IMMUTABLE';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER invoices_immutable_after_issue
  BEFORE UPDATE OR DELETE ON invoices
  FOR EACH ROW EXECUTE FUNCTION app.invoices_immutable_after_issue();

CREATE FUNCTION app.invoice_lines_lock() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_status invoice_status;
  v_invoice uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.invoice_id ELSE NEW.invoice_id END;
BEGIN
  SELECT status INTO v_status FROM app.invoices WHERE id = v_invoice;
  IF v_status IS NOT NULL AND v_status <> 'draft' THEN
    RAISE EXCEPTION 'lines of an issued invoice cannot change' USING ERRCODE = 'check_violation', HINT = 'INVOICE_IMMUTABLE';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;

CREATE TRIGGER invoice_lines_lock
  BEFORE INSERT OR UPDATE OR DELETE ON invoice_lines
  FOR EACH ROW EXECUTE FUNCTION app.invoice_lines_lock();

-- ── Payments: allocations never exceed what was paid (deferred, end of transaction) ─
CREATE FUNCTION app.payment_allocations_within_payment() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_payment uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.payment_id ELSE NEW.payment_id END;
  v_allocated bigint;
  v_available bigint;
BEGIN
  SELECT COALESCE(SUM(amount_paise), 0) INTO v_allocated FROM app.payment_allocations WHERE payment_id = v_payment;
  SELECT amount_paise - refunded_paise INTO v_available FROM app.payments WHERE id = v_payment;
  IF v_available IS NOT NULL AND v_allocated > v_available THEN
    RAISE EXCEPTION 'allocations (%) exceed the payment (%)', v_allocated, v_available
      USING ERRCODE = 'check_violation', HINT = 'OVERPAYMENT';
  END IF;
  RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER payment_allocations_within_payment
  AFTER INSERT OR UPDATE OR DELETE ON payment_allocations
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION app.payment_allocations_within_payment();

-- ── Licensing: driving-test window (PLAN.md §7.7) ─────────────────────────────
--   date >= LL issue + licence.ll_to_dl_min_days (default 30)
--   date <= LL expiry
--   re-test >= previous failed attempt + licence.dl_retest_min_days (default 7)
CREATE FUNCTION app.enforce_dl_test_window() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_tz text := app.tenant_timezone(NEW.tenant_id);
  v_day date := (NEW.scheduled_at AT TIME ZONE v_tz)::date;
  v_ll record;
  v_prev record;
  v_min_days integer := app.setting_int(NEW.tenant_id, 'licence.ll_to_dl_min_days', 30);
  v_retest_days integer := app.setting_int(NEW.tenant_id, 'licence.dl_retest_min_days', 7);
BEGIN
  IF NEW.test_type <> 'dl_driving_test' OR NEW.result <> 'scheduled' THEN
    RETURN NEW;
  END IF;

  SELECT l.issued_on, l.expires_on INTO v_ll
  FROM app.licence_journeys j
  JOIN app.licences l ON l.id = j.learner_licence_id AND l.tenant_id = j.tenant_id
  WHERE j.id = NEW.journey_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'DL_TEST_WINDOW: a learner licence is required before booking the driving test'
      USING ERRCODE = 'check_violation', HINT = 'DL_TEST_WINDOW';
  END IF;
  IF v_day < v_ll.issued_on + v_min_days THEN
    RAISE EXCEPTION 'DL_TEST_WINDOW: earliest driving test date is % (learner licence issued % + % days)',
      v_ll.issued_on + v_min_days, v_ll.issued_on, v_min_days
      USING ERRCODE = 'check_violation', HINT = 'DL_TEST_WINDOW';
  END IF;
  IF v_day > v_ll.expires_on THEN
    RAISE EXCEPTION 'DL_TEST_WINDOW: the learner licence expires on %', v_ll.expires_on
      USING ERRCODE = 'check_violation', HINT = 'DL_TEST_WINDOW';
  END IF;

  IF NEW.attempt_number > 1 THEN
    SELECT scheduled_at, result INTO v_prev
    FROM app.rto_tests
    WHERE journey_id = NEW.journey_id AND test_type = NEW.test_type AND attempt_number = NEW.attempt_number - 1;
    IF FOUND AND v_prev.result = 'failed'
       AND v_day < (v_prev.scheduled_at AT TIME ZONE v_tz)::date + v_retest_days THEN
      RAISE EXCEPTION 'DL_TEST_WINDOW: a re-test must be at least % days after the failed attempt', v_retest_days
        USING ERRCODE = 'check_violation', HINT = 'DL_TEST_WINDOW';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER enforce_dl_test_window
  BEFORE INSERT OR UPDATE OF scheduled_at, result, journey_id ON rto_tests
  FOR EACH ROW EXECUTE FUNCTION app.enforce_dl_test_window();

-- ── Memberships: a school always keeps at least one active owner ──────────────
CREATE FUNCTION app.last_owner_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_tenant uuid := OLD.tenant_id;
BEGIN
  IF EXISTS (SELECT 1 FROM app.tenants t WHERE t.id = v_tenant AND t.status = 'cancelled') THEN
    RETURN NULL;
  END IF;
  -- only matters if the tenant still exists and had an owner before
  IF NOT EXISTS (SELECT 1 FROM app.tenants t WHERE t.id = v_tenant) THEN
    RETURN NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM app.membership_roles r
    JOIN app.tenant_memberships m ON m.tenant_id = r.tenant_id AND m.user_id = r.user_id
    WHERE r.tenant_id = v_tenant AND r.role = 'owner' AND m.status = 'active'
  ) THEN
    RAISE EXCEPTION 'a school must keep at least one active owner' USING ERRCODE = 'check_violation', HINT = 'LAST_OWNER';
  END IF;
  RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER membership_roles_last_owner
  AFTER UPDATE OR DELETE ON membership_roles
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (OLD.role = 'owner') EXECUTE FUNCTION app.last_owner_guard();

CREATE CONSTRAINT TRIGGER tenant_memberships_last_owner
  AFTER UPDATE OR DELETE ON tenant_memberships
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION app.last_owner_guard();
