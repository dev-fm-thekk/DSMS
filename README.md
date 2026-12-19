# Driving School Management SaaS

A multi-tenant platform for driving schools: enquiries → trial → enrollment → lessons → progress → licence → fees, with the owner's dashboard on top. Each school is a **tenant** at `/t/<slug>`; FirstGear Driving School (Pune) is the reference school used for seed data and the demo.

- **Plan, architecture, DB design, phases:** [PLAN.md](PLAN.md)
- **Decisions:** [docs/adr](docs/adr)
- **Status:** Phase 0 (backend + database foundation) is done. Phase 1, Dev A: school signup, profile, usage and plan limits, settings, courses, enquiries (with the school's public enquiry form) and learners (search, addresses, guardians, logins, timeline) are built; documents (upload from the camera, review, requirement checklist) and enrollments (price snapshot, payment schedule, agreement signed from an SMS link / in the app / at the desk, activation, hold / cancel / complete, course countdown) and billing (GST invoices raised when an enrollment starts, payments with receipts, credit notes and refunds, dues ageing, PDFs) licensing, the owner dashboard, reports (CSV and share links), payroll and a demo story (`pnpm db:seed:demo`) are built, and Dev B's instructors, fleet, scheduling, progress, assessments, notifications, jobs and platform modules are merged. Run `pnpm db:migrate` after pulling: there are new migrations (0009, 0010). **Frontend (React + Vite PWA):** sign-in for every role, the school picker, role home screens and the install/offline shell are done (Phase 3). Phase 4 screens built so far: learners with the Learner 360 page (details, timeline, enrollments, billing, documents with camera capture and review), the enquiries board and the public enquiry page, the enrollment wizard with signing at the desk or from the SMS link, billing (who owes, invoices with GST, payments and receipts, credit notes), the day schedule with slot-based booking and start/finish/cancel, the licence board, and vehicle and instructor lists. Also built since: school signup with a get-started checklist, courses and prices, school settings and booking/billing rules, plan and usage, the lesson report with skill levels and the progress tab, practice tests for learners, the learner and parent lessons and bills screens, reports (CSV, PDF and an expiring shared link with its own public page), payroll with the instructor's own pay page, licence files (book tests, record results and licence details) and platform admin actions (suspend, reactivate, mark as paying). Vehicle add/edit and instructor add/edit forms (with weekly shifts and pay rate) are in, so a new school can set up its cars and team and start booking. Adding an instructor takes their name and phone: they get a login to the school and sign in with a code. Each vehicle has a profile page (papers with expiry warnings, service history, fuel log with mileage, breakdowns and fines); instructors can report a car problem or log fuel from their lesson on the phone. The Disruptions page lists the lessons a breakdown or absence knocked out and lets the office use the suggested fix (one lesson or all), pick another car or instructor, move the lesson, or cancel it. Messages: a bell with an unread count in the top bar (staff and phone layouts), an inbox where tapping a message marks it read and opens what it is about, and a "What I get" tab to turn individual messages off for the app or for texts. A payment plan can also be the office's own instalments (any number, each with an amount and a due time, adding up to the exact fee), when creating an enrollment or on a draft with "Change plan". Not built yet: web push and live updates (the bell checks every minute).
- **API description:** [docs/api/openapi.json](docs/api/openapi.json) is the contract for the frontend (also at `/api/docs` when the API runs). Run `pnpm openapi:snapshot` and commit it whenever an endpoint or a request changes; a test fails if it is out of date.
- **Building a module:** [docs/MODULES.md](docs/MODULES.md) is the checklist; [ADR 0004](docs/adr/0004-module-structure-and-data-access.md) has the rules.

```
shared/     @dsms/shared    enums, money/GST maths, time helpers, error codes, permissions, Zod schemas (used by both sides)
backend/    @dsms/backend   Express 5 API, Postgres migrations, seeds, tests
frontend/   @dsms/frontend React 19 + Vite PWA (Tailwind, TanStack Query)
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

## Run the web app

With the API running (`pnpm dev:be`), in a second terminal:

```powershell
pnpm dev:fe
```

Then open http://localhost:5173 (use `127.0.0.1` if `localhost` does not load). Vite forwards `/api` to the API on port 4000, so there is no CORS setup and the refresh cookie stays first-party. Sign in with the dev logins above; learners and instructors use the **Phone and code** tab with the fixed dev code `123456`. A learner's signing link looks like `/t/firstgear/sign/<token>`, and the public enquiry form is at `/enquire/firstgear`.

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
