# 0002. Multi-tenancy: shared schema, Postgres RLS, composite foreign keys

**Status:** accepted (Phase 0)

**Decision.** One database, one schema, `tenant_id` on every school-owned table. Isolation is enforced in three layers: (1) request: `/t/:slug` + token `tid` + live membership check; (2) application: tenant data only through `withTenant()`; (3) database: RLS on every tenant table, composite `(tenant_id, x_id)` foreign keys, tenant-prefixed unique keys, immutable `tenant_id`.

**Three database roles.**

- `app_migrator` owns the objects and runs migrations.
- `app_runtime` runs the API for tenant work: no superuser, no BYPASSRLS, not an owner. The server refuses to start if its role could bypass RLS.
- `app_platform` bypasses RLS (BYPASSRLS, or inherits the owner where the host does not allow that attribute, e.g. some managed Postgres). Only auth, provisioning, platform admin and the tenant resolver may use it (lint rule).

**Deliberately not done.**

- `FORCE ROW LEVEL SECURITY` is not used: it would remove the owner fallback above. The startup self-check and the role split cover the same risk.
- No materialized views: they ignore RLS. Reporting uses security-invoker views (a rollup table with RLS can replace them if needed).
- `users` is global; school code can read only users who are members of the current school (RLS on `users`). Creating or updating identities goes through `app_platform` (auth/provisioning code).

**Consequences.** A forgotten `WHERE tenant_id = …` returns nothing instead of leaking. The CI guard test fails if a table has no policy or a tenant-to-tenant FK is not composite.
