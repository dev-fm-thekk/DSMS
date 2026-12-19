-- Privileges and RLS for the GLOBAL tables (PLAN.md §3A.2, §6.9).
-- Tenant tables got their policies in 0005. Default privileges (set by db:bootstrap) already grant
-- app_runtime and app_platform DML on new objects; this file narrows them.

-- Identity/auth tables: only the platform role may touch them (auth module, provisioning, platform admin).
REVOKE ALL ON auth_sessions, otp_challenges, platform_admins FROM app_runtime;

-- A school's code may READ the people in its own school, never write the global identity tables.
REVOKE INSERT, UPDATE, DELETE ON users, tenants, plans FROM app_runtime;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY members_of_current_tenant ON users FOR SELECT TO app_runtime
  USING (EXISTS (
    SELECT 1 FROM tenant_memberships m
    WHERE m.user_id = users.id AND m.tenant_id = app.current_tenant_id() AND m.status <> 'removed'
  ));

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_tenant ON tenants FOR SELECT TO app_runtime
  USING (id = app.current_tenant_id());

-- plans are public information (shown on the signup page): readable, not writable.

-- Views are read-only for the runtime role.
REVOKE INSERT, UPDATE, DELETE ON
  v_enrollment_usage, v_learner_skill_progress, v_learner_balances, v_dues_ageing, v_licence_pipeline,
  v_expiring_items, v_vehicle_costs_monthly, v_vehicle_breakdowns, v_first_attempt_pass_rate,
  v_enquiry_funnel, v_instructor_hours, v_readiness, v_daily_revenue, v_daily_collections, v_tenant_usage
FROM app_runtime, app_platform;

-- Migration bookkeeping is not for the app.
REVOKE ALL ON schema_migrations FROM app_runtime, app_platform;
