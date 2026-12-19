# 0004. Module structure and data-access rules

**Status:** accepted (Phase 1 setup)

**Context.** Phase 0 left two shapes in the code: auth with handlers inline in the routes file, and `/me` querying the database inside a route handler. Every DB call was hand-written SQL, which the compiler cannot check (two bugs in Phase 0 came from that). Both developers now add modules in parallel, so the shape has to be one thing.

**Decision.**

1. **Layers, one job each.** `routes` (URL → permission → validation → controller) · `controller` (HTTP only: read `req.valid`, call the service, set the status code) · `service` (business rules, composes repositories, writes the audit trail) · `repository` (queries only). A layer never skips the next one: no queries in controllers or routes.
2. **The controller opens the transaction**, once per request: `tenantTx(req, (tx, actor) => service.x(tx, actor, input))`. Services receive `tx` and an `Actor` (tenant, user, roles, scope), never the request. Services call each other with the same `tx`, so one request is one atomic change.
3. **Typed queries by default.** Repositories use the Drizzle query builder over `@/db/tables` (generated from the live database), so a wrong column or type fails at compile time. Every query also names `tenant_id` explicitly: RLS is the guarantee, the filter is a second belt.
4. **Raw `sql` is the exception**, allowed for global identity queries (`modules/auth`, `core/tenancy`, provisioning), seeds, migrations and reporting views. Values are always bound parameters. **`sql.raw()` and `.unsafe()` are lint errors** outside the CLI tools.
5. **One query at a time per transaction.** No `Promise.all` over a `tx` (a transaction is one connection; `pg` 9 will reject overlapping queries).
6. **Cross-module calls go through the module's `index.ts`** (lint enforced). A module exports its router, its OpenAPI registration and the few service functions others may call (for example `getSetting`, `assertWithinPlanLimit`).
7. **Contract first.** Request/response shapes live in `shared/src/schemas/<module>.ts` as Zod; routes validate with them, OpenAPI is generated from them, the front end will import them.
8. **Every change is audited** (`audit(tx, …)` in the same transaction) and every endpoint ships with a cross-school isolation test.

**Consequences.** More files per module, but each is small and the pattern is identical everywhere, so review is fast and two people can work in separate modules without surprises. Hot-path or reporting queries that the builder expresses badly can still use raw `sql` with parameters, in a repository, with a comment saying why.
