-- Tenant context, generic trigger functions, numbering and setting lookups.
-- The runner sets search_path = app, public, extensions.

-- ── Tenant / user context (set per transaction by withTenant / withUser) ──────
-- Missing setting => NULL => every RLS policy matches zero rows (fail closed).
CREATE FUNCTION app.current_tenant_id() RETURNS uuid
LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('app.tenant_id', true), '')::uuid $$;

CREATE FUNCTION app.current_user_id() RETURNS uuid
LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('app.user_id', true), '')::uuid $$;

-- ── Generic trigger functions ─────────────────────────────────────────────────
CREATE FUNCTION app.set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- Optimistic locking: every UPDATE bumps `version` (clients send If-Match: <version>).
CREATE FUNCTION app.bump_version() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.version := OLD.version + 1;
  RETURN NEW;
END $$;

CREATE FUNCTION app.tenant_id_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id THEN
    RAISE EXCEPTION 'tenant_id is immutable' USING ERRCODE = 'check_violation', HINT = 'TENANT_IMMUTABLE';
  END IF;
  RETURN NEW;
END $$;

-- ── Per-tenant numbering (gap-free inside the issuing transaction) ────────────
CREATE FUNCTION app.next_document_number(p_tenant uuid, p_series text, p_fy text DEFAULT 'ALL')
RETURNS integer
LANGUAGE sql AS $$
  INSERT INTO app.document_sequences (tenant_id, series, financial_year, last_value)
  VALUES (p_tenant, p_series, p_fy, 1)
  ON CONFLICT (tenant_id, series, financial_year)
  DO UPDATE SET last_value = app.document_sequences.last_value + 1
  RETURNING last_value
$$;

-- 'L-000123', 'ENQ-000045', 'E-000007'
CREATE FUNCTION app.next_tenant_code(p_tenant uuid, p_series text) RETURNS text
LANGUAGE sql AS $$
  SELECT p_series || '-' || lpad(app.next_document_number(p_tenant, p_series)::text, 6, '0')
$$;

-- Indian financial year of a date: 2026-04-01 -> '2026-27'
CREATE FUNCTION app.financial_year(p_date date) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN extract(month FROM p_date) >= 4
              THEN extract(year FROM p_date)::int || '-' || lpad(((extract(year FROM p_date)::int + 1) % 100)::text, 2, '0')
              ELSE (extract(year FROM p_date)::int - 1) || '-' || lpad((extract(year FROM p_date)::int % 100)::text, 2, '0')
         END
$$;

-- 'FG/2026-27/INV/000123' using the school's invoice_prefix. Call inside the issuing transaction.
CREATE FUNCTION app.issue_document_number(p_tenant uuid, p_series text, p_issue_date date) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_prefix text;
  v_fy text := app.financial_year(p_issue_date);
  v_n integer;
BEGIN
  SELECT invoice_prefix INTO v_prefix FROM app.tenant_profile WHERE tenant_id = p_tenant;
  IF v_prefix IS NULL THEN
    RAISE EXCEPTION 'tenant % has no profile / invoice prefix', p_tenant USING ERRCODE = 'check_violation';
  END IF;
  v_n := app.next_document_number(p_tenant, p_series, v_fy);
  RETURN v_prefix || '/' || v_fy || '/' || p_series || '/' || lpad(v_n::text, 6, '0');
END $$;

-- Fill human-readable codes on insert: trigger arg = series.
CREATE FUNCTION app.assign_code() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.code IS NULL OR NEW.code = '' THEN
    NEW.code := app.next_tenant_code(NEW.tenant_id, TG_ARGV[0]);
  END IF;
  RETURN NEW;
END $$;

-- ── Settings lookups (fall back to the given default when the school has no row) ──
CREATE FUNCTION app.setting_json(p_tenant uuid, p_key text) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT value FROM app.settings WHERE tenant_id = p_tenant AND key = p_key
$$;

CREATE FUNCTION app.setting_int(p_tenant uuid, p_key text, p_default integer) RETURNS integer
LANGUAGE sql STABLE AS $$
  SELECT COALESCE((SELECT (value #>> '{}')::integer FROM app.settings WHERE tenant_id = p_tenant AND key = p_key), p_default)
$$;

CREATE FUNCTION app.tenant_timezone(p_tenant uuid) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT COALESCE((SELECT timezone FROM app.tenant_profile WHERE tenant_id = p_tenant), 'Asia/Kolkata')
$$;
