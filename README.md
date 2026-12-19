# Driving School Management SaaS

A multi-tenant platform for driving schools: enquiries → trial → enrollment → lessons → progress → licence → fees, with the owner's dashboard on top. Each school is a **tenant** at `/t/<slug>`; FirstGear Driving School (Pune) is the reference school used for seed data and the demo.

- **Plan, architecture, DB design, phases:** [PLAN.md](PLAN.md)
- **Decisions:** [docs/adr](docs/adr)
- **Status:** Phase 0 (backend + database foundation) is done. Phase 1, Dev A: school signup, profile, usage and plan limits, settings, courses, enquiries (with the school's public enquiry form) and learners (search, addresses, guardians, logins, timeline) are built; documents (upload from the camera, review, requirement checklist) and enrollments (price snapshot, payment schedule, agreement signed from an SMS link / in the app / at the desk, activation, hold / cancel / complete, course countdown) and billing (GST invoices raised when an enrollment starts, payments with receipts, credit notes and refunds, dues ageing, PDFs) licensing, the owner dashboard, reports (CSV and share links), payroll and a demo story (`pnpm db:seed:demo`) are built, and Dev B's instructors, fleet, scheduling, progress, assessments, notifications, jobs and platform modules are merged. Run `pnpm db:migrate` after pulling: there are new migrations (0009, 0010). Frontend is parked until the backend API is frozen (PLAN.md §13).
- **API description:** [docs/api/openapi.json](docs/api/openapi.json) is the contract for the frontend (also at `/api/docs` when the API runs). Run `pnpm openapi:snapshot` and commit it whenever an endpoint or a request changes; a test fails if it is out of date.
- **Building a module:** [docs/MODULES.md](docs/MODULES.md) is the checklist; [ADR 0004](docs/adr/0004-module-structure-and-data-access.md) has the rules.

```
shared/     @dsms/shared    enums, money/GST maths, time helpers, error codes, permissions, Zod schemas (used by both sides)
backend/    @dsms/backend   Express 5 API, Postgres migrations, seeds, tests
frontend/   (not started)   React + Vite PWA
```

## Prerequisites

- Node.js 24 (`.nvmrc`)
- pnpm 10: `npm install -g pnpm@10` (or `corepack enable`)

```powershell
pnpm install
```

## Run it

### Option A: Supabase (the team setup)

Supabase is used **only as a Postgres host**: no Supabase auth, storage, edge functions or REST API. Use the direct connection or the session pooler (port 5432), not the transaction pooler.

1. Create a Supabase project and copy its `postgres` connection string.
2. `copy backend\.env.example backend\.env` and fill in `DATABASE_URL_ADMIN` and the role URLs.
3. Set up the database (once):

```powershell
pnpm db:bootstrap   # creates the 3 app roles, extensions and the `app` schema (needs the admin URL)
pnpm db:migrate     # applies backend/src/db/migrations/*.sql
pnpm db:seed        # plans, shared skills + question bank, FirstGear and Roadstar demo schools
pnpm dev:be         # API on http://localhost:4000, docs on /api/docs
```

### Option B: local Postgres, no Docker, no account

```powershell
pnpm -F @dsms/backend db:local        # starts an embedded Postgres 17, migrates, seeds, writes backend/.env
pnpm dev:be                           # in a second terminal
```

Data lives in `.embedded-pg/` (ignored by git). `db:local --fresh` wipes it.

## Dev logins (local only, created by `db:seed`)

Staff sign in with email + password (`DevPass#2026`). Everyone else signs in with a phone number and a one-time code; with `OTP_DEV_FIXED_CODE=123456` in `.env` the code is always `123456` (refused in production).

| Who                                                        | Sign in with                             | School(s)               |
| ---------------------------------------------------------- | ---------------------------------------- | ----------------------- |
| Platform admin                                             | `admin@platform.test`                    | `/platform` (no school) |
| FirstGear owner                                            | `owner@firstgear.test`                   | firstgear               |
| FirstGear manager                                          | `manager@firstgear.test`                 | firstgear               |
| Priya (office staff at FirstGear, **manager at Roadstar**) | `staff@firstgear.test`                   | firstgear + roadstar    |
| Roadstar owner                                             | `owner@roadstar.test`                    | roadstar                |
| Instructors (10)                                           | phones `+919900000101` … `+919900000110` | firstgear               |
| Learner Aarav                                              | phone `+919900000201`                    | firstgear               |
| Guardian Sunil (Aarav's father)                            | phone `+919900000301`                    | firstgear               |

## Try the API

```powershell
# staff login → pick a school → who am I
$s = Invoke-RestMethod -Method Post http://localhost:4000/api/v1/auth/login -ContentType 'application/json' -Body '{"email":"owner@firstgear.test","password":"DevPass#2026"}'
$t = Invoke-RestMethod -Method Post http://localhost:4000/api/v1/auth/select-tenant -ContentType 'application/json' -Headers @{Authorization="Bearer $($s.accessToken)"} -Body '{"slug":"firstgear"}'
Invoke-RestMethod http://localhost:4000/api/v1/t/firstgear/me -Headers @{Authorization="Bearer $($t.accessToken)"}
```

Or open http://localhost:4000/api/docs.

## Commands

| Command                                       | What it does                                                                             |
| --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm test`                                   | all tests (shared unit tests + backend DB/API tests against a real Postgres)             |
| `pnpm typecheck` · `pnpm lint` · `pnpm build` | what CI runs                                                                             |
| `pnpm db:reset`                               | **dev only**: drop schema `app` and rebuild (bootstrap → migrate → seed)                 |
| `pnpm db:pull`                                | regenerate `backend/src/db/schema.generated.ts` from the live database after a migration |

Tests start their own throwaway Postgres (embedded) so nothing has to be running. In CI set `TEST_DATABASE_URL_ADMIN` to use a service container instead.

## How the backend is organised

```
backend/src/
  config/env.ts            validated environment (fails fast)
  core/                    cross-cutting: errors, request context, middleware, tenancy, security, openapi
  db/
    migrations/*.sql       the schema. Hand-reviewed, forward-only, checksummed
    schema.generated.ts    Drizzle types introspected from the migrated database (never edit by hand)
    client.ts              withTenant() / withPlatform() / safety check for the runtime role
    seed/  cli/  tools/    seeds, db:* commands, the one-off SQL generator
  modules/<feature>/       routes → service → repository, public surface in index.ts
test/                      db (schema guard, isolation, constraints) and api (auth, openapi) tests
```

## The tenancy rules every change must respect

1. Tenant data is reached **only** through `withTenant(tenantId, tx => …)`. It sets `app.tenant_id` for the transaction; without it every query returns zero rows.
2. `withPlatform()` bypasses isolation. It may only be used by auth, tenant provisioning, platform admin and the tenant resolver (ESLint enforces this).
3. New table? It needs `tenant_id`, RLS policy, composite foreign keys to other tenant tables and tenant-prefixed unique keys, or it must be on the documented global list. `test/db/schema-guard.test.ts` fails the build otherwise.
4. Other modules are imported through their `index.ts` only (ESLint enforces this).
5. Money is integer paise. Times are `timestamptz`; business dates are computed in the school's timezone.
6. Never edit a migration that has been merged. Add a new one, then `pnpm db:pull`.

## Notes

- TypeScript is pinned to 6.0 because `typescript-eslint` does not support 7.x yet. Typecheck passes on both.
- Git hooks (lint-staged, commitlint) skip quietly if pnpm is missing.
