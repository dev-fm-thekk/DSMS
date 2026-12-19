# Driving School Management SaaS (multi-tenant) · Build Plan

> **Status:** v0.5 (2026-12-19) · **Phase 0 done · Phase 1–2 (Dev B backend) done** · **Owners:** Dev A, Dev B · **Format:** 24-hour final round
> Source of truth for architecture, DB design, phases and work split. Change it by PR. Decisions marked **[DEFAULT]** are assumptions waiting on confirmation (see §15 Open Questions).
>
> **Confirmed decisions:** 24 h round · vertical slices, backend + DB first · phone OTP for learners/guardians · course prices GST-inclusive and editable by the school.
> **Multi-tenant SaaS (confirmed):** shared schema + `tenant_id` + Postgres RLS · tenant in the URL path (`/t/:slug`) · global users with per-school memberships · light SaaS layer (signup, platform admin, plans/limits; subscription payments manual). FirstGear is tenant #1, not the product.

---

## Table of contents

1. [Goal and scope](#1-goal-and-scope)
2. [Requirement traceability (problem statement → features)](#2-requirement-traceability)
3. [Actors, roles and use cases](#3-actors-roles-and-use-cases)
3A. [Multi-tenancy and SaaS model](#3a-multi-tenancy-and-saas-model)
4. [Tech stack and decisions](#4-tech-stack-and-decisions)
5. [Repository and code architecture](#5-repository-and-code-architecture)
6. [Database architecture](#6-database-architecture)
7. [Core business rules and algorithms](#7-core-business-rules-and-algorithms)
8. [API design](#8-api-design)
9. [Frontend and PWA design](#9-frontend-and-pwa-design)
10. [Background jobs and notifications](#10-background-jobs-and-notifications)
11. [Security, privacy and compliance](#11-security-privacy-and-compliance)
12. [Quality: testing, observability, NFRs](#12-quality-testing-observability-nfrs)
13. [Phases and work split](#13-phases-and-work-split)
14. [Collaboration workflow](#14-collaboration-workflow)
15. [Open questions](#15-open-questions)
16. [Demo script](#16-demo-script)
17. [Risks and mitigations](#17-risks-and-mitigations)
18. [Glossary](#18-glossary)

---

## 1. Goal and scope

Build a **multi-tenant SaaS platform for driving schools**. Each school signs up, gets its own workspace at `/t/<slug>`, configures its courses, prices, fleet and staff, and then takes a learner **from first phone call to licence in hand** while the owner gets a clear picture of money and fleet. Every school's data is isolated from every other school's (§3A).

**FirstGear Driving School (Pune)** is tenant #1: the reference customer described in the problem statement, the seed data and the demo. No code may depend on its name, prices, fleet size or GSTIN.

**Platform scale target:** 50–500 schools · up to ~120 new learners per school per month · at the top end ≈ 15M lesson rows a year in one database. Per-school volume is small; the hard parts are **correctness** (no double booking, licence date rules, GST maths), **isolation** (no cross-school leakage) and **usability on phones**.

**Reference tenant (FirstGear, used for seed data and the demo):** Pune · ~120 new learners a month · 12 dual-control cars · 6 scooters · 10 instructors · 4 courses · office team for enquiries, fees and RTO paperwork · about 2,500 lessons a month.

FirstGear's courses. They are also the **starter templates** every new school receives at signup (all editable: names, durations, prices, components):

| Course | Code | Price | What it includes |
|---|---|---|---|
| Two-Wheeler | `TWO_WHEELER` | ₹3,500 | 10 × 30-min scooter riding lessons + 1 road-signs class |
| Car Learner | `CAR_LEARNER` | ₹7,500 | 20 × 45-min dual-control car lessons, home pick-up, theory classes, 4 simulator sessions |
| Car + Licence | `CAR_LICENCE` | ₹10,500 | Car Learner + licence form help + RTO test booking + school car on test day |
| Refresher | `REFRESHER` | ₹700 / lesson | 60-min lesson for existing licence holders |

Extra lessons after a course is used up: set price per course (example ₹450). Government (RTO) fees are billed separately at actuals.

**In scope:** everything in the six scenes of the problem statement (§2) **delivered as a multi-tenant SaaS**: school signup and onboarding, strict tenant isolation, memberships, plans and limits, a platform admin area (§3A). **Out of scope for the hackathon:** subscription payment collection (plans are assigned manually), custom domains/subdomains, multi-branch inside one school, non-Indian regions, impersonation ("view as"), route optimisation for pick-ups, real RTO (Sarathi) integration, native mobile apps (the PWA covers mobile).

---

## 2. Requirement traceability

Every bold requirement in the problem statement maps to a feature and an owner module. This table is our acceptance checklist; the demo (§16) walks it top to bottom.

| ID | Requirement (from the PDF) | Feature | Module(s) | Priority |
|---|---|---|---|---|
| **Scene 1 — A nervous beginner calls** |||||
| R1.1 | Enquiries from calls, walk-ins, WhatsApp must not be forgotten | Enquiry inbox with source, owner, follow-up date, overdue alerts, pipeline board | `enquiries` | P0 |
| R1.2 | Know who they are, vehicle, learner's licence status, pick-up time and place | Enquiry form: contact, vehicle type, `has_learner_licence`, time preference, pick-up address with map pin | `enquiries` | P0 |
| R1.3 | Trial lesson first | Book trial lesson from the enquiry (real slot, real instructor and car) | `enquiries`, `scheduling` | P0 |
| R1.4 | Join a course without re-entering details | Trial creates a `prospect` learner; enrollment wizard pre-fills from it | `learners`, `enrollments` | P0 |
| R1.5 | ID, address proof, photos collected once | Learner document vault with camera capture, verification; reused by licence journey | `documents` | P0 |
| R1.6 | Enrollment form signed on their phone | Signing link (token) → mobile page → signature pad → signed PDF stored | `enrollments` (agreements) | P0 |
| R1.7 | Any staff finds a learner quickly and sees history | Global search (name / phone / code, fuzzy) + learner 360 timeline | `learners` | P0 |
| R1.8 | Father enrolls son who just turned 18 | Guardians linked to learners (payer, progress viewer), age check per course | `learners` | P1 |
| **Scene 2 — The 7 AM rush** |||||
| R2.1 | Car 45 min, scooter 30 min, 6 AM–8 PM, morning/evening shifts | Course-driven durations, operating-hours setting, shift templates per instructor | `scheduling`, `instructors` | P0 |
| R2.2 | Instructor sick, car at garage | Leave and vehicle downtime become DB-level blocks; Disruption Center reassigns affected lessons | `instructors`, `fleet`, `scheduling` | P1 |
| R2.3 | Home pick-up, woman instructor requests | Pick-up flag + travel buffer; learner `preferred_instructor_gender` filters availability | `scheduling` | P0 |
| R2.4 | Learners see free slots, book or move their own lessons | Learner booking screen on availability API, self-service move/cancel | `scheduling` | P0 |
| R2.5 | Reminder the day before | Scheduled job at 18:00 (school's local time) for tomorrow's lessons (push + SMS/WhatsApp) | `notifications`, `jobs` | P1 |
| R2.6 | 20-lesson course counts down on its own | Entitlements snapshot at enrollment; usage view | `enrollments`, `scheduling` | P0 |
| R2.7 | Cancelled < 3 h before still counts | Late cancellation rule (configurable window) | `scheduling` | P0 |
| R2.8 | Extra lessons after course charged (₹450) | Bookings beyond entitlement are `billable` at the enrollment's extra price, invoiced when used | `scheduling`, `billing` | P0 |
| R2.9 | Never the same instructor or car at the same time | Postgres **exclusion constraints** on a reservation table (DB guarantee, not just app checks) | `scheduling` (DB) | P0 |
| **Scene 3 — Clutch, brake and the hill start** |||||
| R3.1 | Instructor notes what was practised and how well, on their phone | Post-lesson report: per-skill level + rating + notes; works offline | `progress` | P0 |
| R3.2 | Any instructor sees progress at a glance | Skill matrix (latest level per skill) + last reports on the lesson card | `progress` | P0 |
| R3.3 | Parent paying sees progress | Guardian portal (read-only progress, lessons, dues) | `progress`, `learners` | P1 |
| R3.4 | Practice tests on phone | Question bank, mock LL test, category practice | `assessments` | P1 |
| R3.5 | School knows who is ready for the real test | Readiness board: LL readiness from mock scores, DL readiness from skills + instructor recommendation | `assessments`, `progress` | P1 |
| **Scene 4 — From learner's licence to test day** |||||
| R4.1 | Wait ≥ 30 days after LL before DL test; LL expires after 6 months | Rules enforced in service **and** DB trigger; dates computed from settings | `licensing` | P0 |
| R4.2 | Where every learner stands, documents collected → test passed | Licence journey stages + Kanban board + stage history | `licensing` | P0 |
| R4.3 | No licence runs out unnoticed | Expiry dashboard + reminders at 30/15/7 days | `licensing`, `jobs` | P1 |
| R4.4 | Test day: the car they practised in | Test-day lesson auto-reserves the enrollment's primary vehicle (fallback: most-used vehicle) | `licensing`, `scheduling` | P0 |
| R4.5 | Fail → extra lessons + new test date | Fail action: offer billable extra lessons, re-test date ≥ retest gap | `licensing` | P1 |
| R4.6 | Pass → review request + next course offer | Pass action: review request, upsell enquiry (e.g. Two-Wheeler → Car Learner) | `licensing`, `reviews`, `enquiries` | P1 |
| **Scene 5 — "Car 7 won't start!"** |||||
| R5.1 | Papers, services, fuel costs in one place | Vehicle profile: documents, service log, fuel log, incidents, fines, cost summary | `fleet` | P0 |
| R5.2 | Reminders before anything falls due | Document expiry and service due (date or km) reminders | `fleet`, `jobs` | P1 |
| R5.3 | Breakdown reaches the right person at once | One-tap breakdown report (instructor) → instant push + SMS to configured fleet contacts | `fleet`, `notifications` | P0 |
| R5.4 | Its lessons move to another car, learners told in time | Breakdown opens a disruption, suggests free same-type vehicles, bulk reassign, notify learners | `scheduling` | P0 |
| R5.5 | Every fine traced to whoever was driving | Fine offence time is matched to lesson / vehicle usage log → instructor + learner | `fleet` | P0 |
| R5.6 | Owner sees which cars keep breaking down | Breakdown frequency and cost-per-km per vehicle | `reports` | P1 |
| **Scene 6 — The owner, at the end of the month** |||||
| R6.1 | Earned how much, from where (courses, extras, licence services, refresher), by cash/card/UPI | Revenue by line type, course and payment method | `billing`, `reports` | P1 |
| R6.2 | Who still owes us; half on joining, rest before test | Installment plans tied to events (`before_dl_test`), dues ageing | `billing` | P0 |
| R6.3 | Clear bill with GST; govt fees shown apart from school fee | GST tax invoice (CGST/SGST), government fees as pure-agent lines with no GST, PDF | `billing` | P0 |
| R6.4 | Instructors paid for hours taught | Payroll periods computed from completed lessons and classes | `payroll` | P1 |
| R6.5 | Today/week/month: income per course, car running cost, first-try pass rate, enquiry → learner conversion | Owner dashboard | `reports` | P0 |
| R6.6 | Share these numbers | CSV/PDF export + expiring read-only share link + Web Share | `reports` | P1 |

### SaaS platform requirements (added beyond the PDF)

| ID | Requirement | Feature | Module(s) | Priority |
|---|---|---|---|---|
| S1 | A new school can sign up and start using the product without our help | Public signup → `provisionTenant()` → setup checklist (§3A.6) | `tenants`, `auth` | P0 |
| S2 | No school can ever read or change another school's data | RLS + composite FKs + path/token tenant match + generated isolation tests (§3A.2) | `core/tenancy`, DB | P0 |
| S3 | One person can work at, or have children at, several schools | Global users + memberships, school picker, `select-tenant` | `auth` | P0 |
| S4 | Schools are customers on plans | Plans, limits, feature flags, trial and suspension behaviour (§3A.4–5) | `tenants`, `platform` | P0 |
| S5 | The SaaS operator can manage schools | Platform admin: list/search, create, suspend, change plan, usage | `platform` | P0 |
| S6 | Each school runs on its own configuration | Tenant profile, settings, courses and prices, per-tenant numbering, GST identity, timezone | `settings`, `tenants`, `billing` | P0 |
| S7 | Reminders and jobs run per school at its local time | Tenant fan-out jobs (§10) | `jobs` | P1 |
| S8 | A school's app feels like its own | Logo, brand colour, school name in messages, public enquiry page | `tenants`, `notifications` | P1 |

---

## 3. Actors, roles and use cases

### 3.1 Roles

| Role | Who | Main device |
|---|---|---|
| `owner` | School owner | Desktop + phone |
| `manager` | Office manager / ops lead (also fleet contact) | Desktop |
| `office_staff` | Front desk, accounts, RTO paperwork | Desktop |
| `instructor` | 10 instructors | Phone (PWA) |
| `learner` | Learners | Phone (PWA) |
| `guardian` | Parent paying for the course | Phone (PWA) |
| `platform_admin` | SaaS operator (**not** a school role; listed in `platform_admins`, works in `/platform`) | Desktop |

Roles are granted **per school**: a user can hold several roles inside one school (`membership_roles`), for example an owner who also teaches, and can be a member of several schools (`tenant_memberships`), for example a parent with children at two schools. All permissions below apply inside one school only.

### 3.2 Permission matrix

`✓` full · `R` read · `O` own records only · `L` linked learners only · `–` none

| Capability | owner | manager | office_staff | instructor | learner | guardian |
|---|---|---|---|---|---|---|
| Enquiries and follow-ups | ✓ | ✓ | ✓ | – | – | – |
| Learner profiles, search, 360 | ✓ | ✓ | ✓ | R | O | L (R) |
| Documents upload / verify | ✓ | ✓ | ✓ | – | O (upload) | L (upload) |
| Enrollments, agreements | ✓ | ✓ | ✓ | R | O (sign) | L (sign) |
| Book / move / cancel lessons | ✓ | ✓ | ✓ | R (own schedule) | O | L |
| Lesson reports (write) | ✓ | ✓ | – | O (own lessons) | – | – |
| Learner progress (read) | ✓ | ✓ | ✓ | ✓ (any learner) | O | L |
| Practice tests | R | R | R | R | O | L (R) |
| Licence journey | ✓ | ✓ | ✓ | R | O (R) | L (R) |
| Instructor leave | ✓ (approve) | ✓ (approve) | R | O (request) | – | – |
| Fleet (docs, service, fuel) | ✓ | ✓ | ✓ | report breakdown, log fuel | – | – |
| Traffic fines | ✓ | ✓ | ✓ | O (R) | – | – |
| Invoices and payments | ✓ | ✓ | ✓ | – | O (R, pay) | L (R, pay) |
| Payroll | ✓ | ✓ (prepare) | – | O (R) | – | – |
| Reports, dashboard, share | ✓ | ✓ | – | – | – | – |
| Users, settings, courses | ✓ | ✓ (no owner mgmt) | – | – | – | – |

Permissions live in code (`shared/src/auth/permissions.ts`) as `resource:action:scope` strings mapped from roles. The `platform_admin` permission set (`tenants:*`, `plans:*`) is separate and never reaches tenant data. Ownership scopes (`O`, `L`) are checked in services through policy functions.

### 3.3 Use cases

**Office staff**
- UC-01 Log an enquiry from a call, walk-in or WhatsApp (source, vehicle, LL status, time preference, pick-up).
- UC-02 Log follow-up activity; set next follow-up; see overdue follow-ups.
- UC-03 Book a trial lesson for an enquiry (creates a prospect learner).
- UC-04 Convert enquiry/trial into an enrollment (pre-filled), choose course and payment plan, apply discount.
- UC-05 Collect documents (upload or camera), verify or reject them.
- UC-06 Send the enrollment agreement for phone signature; track signed status.
- UC-07 Search any learner by name, phone or code; open their 360 view.
- UC-08 Book, move or cancel lessons for any learner; override rules with a reason.
- UC-09 Record payments (cash, card, UPI, bank), allocate to invoices, print receipts.
- UC-10 Issue GST invoices, add government fee lines, issue credit notes.
- UC-11 Move a learner through the licence journey; record LL/DL numbers and RTO test dates/results.
- UC-12 Log vehicle documents, services, fuel; record a traffic fine and trace the driver.
- UC-13 Mark a group class session (theory / road signs) and its attendance.

**Manager**
- UC-20 Handle the 7 AM rush: see the day grid by instructor and vehicle, spot gaps, reassign.
- UC-21 Record or approve instructor leave; resolve the lessons it affects (Disruption Center).
- UC-22 Receive breakdown alerts; mark vehicle out of service; bulk move its lessons.
- UC-23 Prepare and finalise payroll for a period.
- UC-24 Manage courses, prices, settings, shifts, users.

**Instructor**
- UC-30 See today's schedule with pick-up addresses and learner notes (works offline).
- UC-31 Start and complete a lesson (odometer optional); mark no-show.
- UC-32 Write a post-lesson report: skills practised, level per skill, rating, notes, "test ready" flag.
- UC-33 See any learner's progress before a lesson (continuity when instructors change).
- UC-34 Report a breakdown or incident in one tap; log fuel.
- UC-35 Request leave; see hours taught and pay.

**Learner**
- UC-40 Install the app, log in, see next lesson, lessons used / booked / left.
- UC-41 See free slots (with woman-instructor preference and pick-up), book, move, cancel.
- UC-42 Get reminders the day before and on changes.
- UC-43 Upload documents; sign the enrollment agreement.
- UC-44 See progress (skill matrix, instructor notes).
- UC-45 Take mock LL tests and category practice; see readiness.
- UC-46 See licence journey: dates, eligibility window, expiry warnings.
- UC-47 See invoices and dues; pay; download bills.
- UC-48 Leave a review after passing; see the next-course offer.

**Guardian**
- UC-50 See linked learner's progress, schedule and dues; pay; sign on behalf of the learner where allowed.

**Owner**
- UC-60 Dashboard for today / this week / this month: revenue by stream, course and method; collections; dues; car running costs; breakdowns per car; first-attempt pass rate; enquiry conversion; instructor utilisation.
- UC-61 Export or share a report with an expiring read-only link.

**System**
- UC-70 Send day-before lesson reminders.
- UC-71 Alert before vehicle documents expire or service falls due.
- UC-72 Alert before LLs expire and when DL test eligibility opens.
- UC-73 Alert staff about follow-ups due and installments due or overdue.
- UC-74 Route breakdown alerts instantly to fleet contacts.

---

## 3A. Multi-tenancy and SaaS model

The product is a **multi-tenant SaaS for driving schools**. A *tenant* is one driving school. FirstGear is simply tenant #1 and the school the demo is built around; nothing in the code may know its name, prices, fleet size or GSTIN.

### 3A.1 Decisions (confirmed)

| Topic | Decision |
|---|---|
| Isolation model | **Shared database, shared schema, `tenant_id` on every tenant-owned table, enforced by Postgres Row-Level Security** (RLS) plus composite foreign keys. Not schema-per-tenant or DB-per-tenant |
| Tenant in the URL | **Path prefix**: web app `/t/:tenantSlug/...`, API `/api/v1/t/:tenantSlug/...`. No wildcard DNS needed. Custom domains and subdomains are future work |
| Identity | **Global `users`** (one account per phone/email) + **`tenant_memberships`** with roles per school. One person can belong to several schools |
| SaaS scope (24 h) | **Light:** self-serve school signup and onboarding, platform super-admin (list, suspend, change plan), plans with limits and feature flags stored and enforced. **Subscription payments are manual** (no gateway) |
| Region | India-first: GST, RTO, LL/DL rules and Pune-style defaults ship as **per-tenant settings with Indian defaults**. Other countries are out of scope |
| Branches | One tenant = one school. Multi-branch inside a tenant is out of scope (§15, Q11) |

### 3A.2 Three layers of isolation

A bug in one layer must not leak data. All three exist from day one.

| Layer | Mechanism | Failure it catches |
|---|---|---|
| 1. Request | Tenant slug in the path → looked up → caller's active membership checked → access token carries `tid` and must match the path. Middleware puts `tenantId`, `userId`, `roles` in the request context | Wrong school in URL, stolen link, token for school A used on school B |
| 2. Application | All tenant data access goes through `withTenant(tenantId, tx => …)`. Repositories only receive that `tx`. Controllers and services never get a raw pool | A developer forgetting a `WHERE tenant_id = …` |
| 3. Database | RLS policy on **every** tenant table (`tenant_id = app.current_tenant_id()`), a runtime role that is not superuser, not `BYPASSRLS` and not a table owner (the server **refuses to start** otherwise; see ADR 0002 for why `FORCE RLS` is not used); **composite FKs** `(tenant_id, x_id)` so a row can never point at another school's row; unique constraints prefixed with `tenant_id` | Any bug in layers 1–2, a raw SQL query, a bad join, a forged id in a request body |

**`withTenant` in one paragraph.** It opens a transaction on the `app_runtime` connection and runs `SELECT set_config('app.tenant_id', $1, true)` (transaction-local, so it is safe with the session pooler and also with PgBouncer). If nothing is set, `app.current_tenant_id()` returns `NULL` and every policy matches **zero rows**, so the system fails closed.

**Three database roles** (created by `pnpm db:bootstrap` with an admin connection; passwords in env):

| Role | Used by | RLS |
|---|---|---|
| `app_migrator` | CI/CD and `pnpm db:migrate` (owns objects) | Owner |
| `app_runtime` | API and workers for all tenant work (`DATABASE_URL`) | **Enforced** |
| `app_platform` | Only `modules/auth` (identity), `modules/tenants` (provisioning), `modules/platform`, the tenant resolver in `core/tenancy` and the job fan-out (`DATABASE_URL_PLATFORM`) | `BYPASSRLS` (or inherits the owner where the host will not grant that attribute) |

An ESLint boundary rule allows `withPlatform()` to be imported only from those places. Supabase's default `postgres` role bypasses RLS, so it is **never** used by the running app.

**Composite foreign keys.** Every tenant table has `UNIQUE (tenant_id, id)`. References between tenant tables are `FOREIGN KEY (tenant_id, learner_id) REFERENCES learners (tenant_id, id)`. In the DDL of §6.4 they are written as plain `REFERENCES learners(id)` for readability; the Drizzle helper `tenantRef()` generates the composite form (§6.9). Nullable references use `MATCH SIMPLE`, which skips the check when the column is `NULL`.

### 3A.3 Tenant resolution, login and tokens

```
Learner / staff / guardian                              API
────────────────────────────────────────────────────────────────────────────
1. POST /api/v1/auth/otp/request  {phone}               global, rate-limited
2. POST /api/v1/auth/otp/verify   {phone, code}   →     { accessToken (no tenant), memberships: [{slug, name, roles}] }
3. one membership  → auto-select;  several → school picker
4. POST /api/v1/auth/select-tenant {slug}         →     tenant-scoped accessToken { sub, tid, roles }  + refresh cookie
5. GET  /api/v1/t/:slug/...  (Authorization: Bearer)    middleware: token.tid must equal the school behind :slug
```

- Staff may use email + password instead of OTP at step 1–2; the rest is identical.
- **Slug rules:** 3–30 chars, `[a-z0-9-]`, no leading/trailing dash, unique, **reserved words** rejected (`api`, `t`, `platform`, `admin`, `auth`, `login`, `signup`, `app`, `www`, `static`, `assets`, `docs`, `health`, `public`). Only a platform admin can change a slug after creation (links break otherwise).
- Switching school = step 4 again; the SPA clears its query cache and the service-worker data caches (§9.3).
- The refresh token is tied to the user, not the school; refresh re-issues the token for the same `tid` and re-checks that the membership is still active.
- Public pages need no login but still carry the slug: `/t/:slug/enquire`, `/t/:slug/sign/:token`, `/t/:slug/shared/:token`. Tokens in `access_tokens` also carry `tenant_id`, so a link is only valid under its own school.

### 3A.4 Tenant lifecycle and behaviour

| `tenants.status` | Meaning | What the API does |
|---|---|---|
| `trialing` | New school, trial window (14 days **[DEFAULT]**) | Full access; banner with days left |
| `active` | Paying / approved | Full access |
| `past_due` | Subscription unpaid (set manually by platform admin) | Full access + banner for owner; platform admin decides when to suspend |
| `suspended` | Blocked by platform admin | Every tenant route returns `403 TENANT_SUSPENDED`, except `GET /me` and the owner's billing/contact page. Background jobs and notifications skip the tenant |
| `cancelled` | School left | Owner can export data for 30 days (read-only), then data purge job **[DEFAULT]** |

### 3A.5 Plans, limits and feature flags

Table `plans` stores limits and feature flags; `tenants.plan_id` points at one; `tenants.plan_overrides` (jsonb) lets a platform admin grant a custom limit to one school. Enforcement is in services, never only in the UI.

| Plan (**[DEFAULT]** example, prices to be decided, Q16) | Vehicles | Instructors | Active learners | Features |
|---|---|---|---|---|
| `starter` | 5 | 3 | 100 | core scheduling, enquiries, learners, billing |
| `growth` | 25 | 15 | 500 | + payroll, guardian portal, report sharing, push/SMS reminders |
| `scale` | unlimited | unlimited | unlimited | everything + priority support |

- Creating a vehicle / instructor / learner beyond the limit → `403 PLAN_LIMIT_REACHED` with `{limit, current, plan}`; the UI shows an "Upgrade" message that tells the owner to contact support (manual upgrade by platform admin).
- Feature-gated routes use `requireFeature('payroll')` → `403 FEATURE_NOT_IN_PLAN`.
- `v_tenant_usage` (§6.5) gives current usage per tenant for both enforcement and the platform dashboard.
- FirstGear and the demo school are on `scale` (so the demo never trips a limit); a second demo school on `starter` shows the limit message.

### 3A.6 Onboarding and provisioning

`provisionTenant(input)` is **one idempotent transaction** on `app_platform`, shared by self-serve signup, the platform admin's "create school" and the demo seed.

It creates, in order: user (if the phone/email is new) → `tenants` (slug, plan `starter`, status `trialing`) → `tenant_profile` (name, address, state, optional GSTIN, invoice prefix) → `tenant_memberships` + `membership_roles` (`owner`) → default `settings` rows from the registry → **starter templates** (editable, not locked): the four courses with components and prices from §1, morning/evening `shift_templates`, standard fleet-contact routing → `audit_logs` entry. The platform skills library and question bank are *shared*, not copied.

Self-serve flow (public): `POST /api/v1/public/signup` (phone OTP-verified, slug availability check, honeypot + rate limit) → owner lands in the **setup checklist**: school details → review courses and prices → add vehicles → add instructors and rosters → invite staff → open the public enquiry link.

### 3A.7 Platform admin

A separate area (`/platform` in the web app, `/api/v1/platform/*` in the API) for the SaaS operator, reachable only by users listed in `platform_admins`. It is **not** a tenant role and has no access to tenant screens.

| Capability | Phase |
|---|---|
| List and search schools; see status, plan, usage vs limits, created date, last activity | P0 |
| Create a school (`provisionTenant`), suspend / reactivate, set `past_due`, cancel | P0 |
| Change plan, set overrides, extend trial | P0 |
| Reserved-slug / slug rename, view platform audit log | P1 |
| Impersonate a tenant user ("view as") | **Out of scope** (privacy risk; add later with consent and audit) |
| Subscription invoicing and payment collection | **Out of scope** (manual) |

### 3A.8 What belongs to the platform and what to the tenant

| Data | Scope |
|---|---|
| `users`, `auth_sessions`, `otp_challenges` | Platform (global identity) |
| `tenants`, `plans`, `platform_admins` | Platform |
| `skills` (skill catalogue), `questions` / `question_options` (practice-test bank) | **Library:** platform rows (`tenant_id IS NULL`) are visible to all schools; a school can add its own |
| Everything else: profile, settings, courses, prices, learners, enquiries, fleet, lessons, invoices, payroll, files, notifications, audit, memberships | **Tenant** (`tenant_id NOT NULL`, RLS) |

### 3A.9 Cross-cutting consequences

| Area | What changes for multi-tenancy |
|---|---|
| Jobs (§10) | A cron job is a **fan-out**: it selects active/trialing tenants and enqueues one job per tenant with `tenantId` and a `singletonKey` including it. Workers run inside `withTenant`. "18:00 reminders" use each tenant's `timezone` |
| Files | Object keys are `tenants/<tenantId>/<kind>/<uuid>`; presign/download checks the key prefix against the caller's tenant; storage listing is never exposed |
| Notifications | Templates render the school's name; SMS/WhatsApp sender IDs are per-tenant settings (platform default if unset). Cost per message tracked later (out of scope) |
| Search | Fuzzy search always runs through `withTenant`, so it cannot cross schools |
| Numbers | Learner/enquiry/enrollment codes and invoice/receipt numbers are **per tenant** (`document_sequences` keyed by tenant) |
| Rate limits & quotas | Per IP **and** per tenant on expensive routes (availability, search, reports); OTP limits per phone |
| Logging & audit | `tenantId` on every log line and `audit_logs` row; platform actions have `tenant_id NULL` |
| Caching (frontend) | TanStack Query keys start with `[tenantSlug, …]`; service worker caches keyed by URL (already contains the slug); wiped on school switch and logout |
| Reports and shares | Aggregations run under RLS; share tokens carry `tenant_id` |
| Data protection | Each school is the data fiduciary for its learners; the platform is the processor. Learner documents never leave their tenant's key prefix. Tenant export and purge are required for `cancelled` schools |

---

## 4. Tech stack and decisions

### 4.1 Frontend: **React + Vite** (not Next.js) — recommendation

| Factor | React + Vite SPA | Next.js |
|---|---|---|
| Separate Express backend | Natural fit: pure client of `/api/v1` | Server features (route handlers, server actions, RSC) mostly unused or duplicate Express |
| PWA | `vite-plugin-pwa` (Workbox, `injectManifest`) is mature and simple | Needs Serwist/next-pwa; App Router + SW caching has more sharp edges |
| Offline instructor app | SPA shell caches cleanly | SSR pages complicate offline |
| SEO | Not needed (app is behind login; one public enquiry page) | Strength we don't need |
| Deploy | Static files on any CDN | Needs Node runtime or Vercel |
| Team speed | Less framework surface in a hackathon | More concepts |

**Decision:** React 19 + Vite + TypeScript SPA. If the team strongly prefers Next.js, the feature-folder layout in §5.4 ports over unchanged.

### 4.2 Full stack

| Layer | Choice | Why |
|---|---|---|
| Runtime | Node.js 24 LTS, TypeScript (strict), ESM | Current LTS |
| Package manager | pnpm workspaces | One repo, three packages, shared types |
| Backend framework | Express 5 | Requested; async error handling built in |
| Validation / contracts | Zod (in `shared/`) | One schema used by FE forms and BE validation |
| API docs | `@asteasolutions/zod-to-openapi` + Swagger UI at `/api/docs` | Generated from the same Zod schemas |
| DB | PostgreSQL 17 (local: Supabase Postgres; prod: any managed Postgres) | Requested |
| DB access | **Drizzle ORM** + `pg` (node-postgres), schema **introspected** from the migrated database (`pnpm db:pull` → `schema.generated.ts`); raw `sql` for identity/reporting queries | Type-safe and SQL-close. Prisma can't model `tstzrange`, exclusion constraints or RLS well |
| Migrations | **Hand-reviewed SQL files** (`backend/src/db/migrations`) applied by a small forward-only runner (advisory lock, checksums) | One migration system; constraints, RLS and triggers visible in review (ADR 0001). **No Supabase migrations, auth, storage, edge functions or PostgREST** |
| Jobs / scheduling | **pg-boss** | Queue and cron on Postgres; no Redis to run |
| Auth | Own: JWT access token (15 min, carries `sub` + `tid` + roles) + rotating refresh token (httpOnly cookie, hashed in DB); argon2id; phone OTP for learners/guardians; global users + per-school memberships | Not tied to Supabase Auth |
| Multi-tenancy | Shared schema + `tenant_id` + **Postgres RLS** (forced) + composite FKs; `withTenant()` sets `app.tenant_id` per transaction; three DB roles (`app_migrator`, `app_runtime`, `app_platform`) | Isolation enforced by the database, not only by code (§3A) |
| Tenant routing | `/t/:slug` path prefix in web app and API | No wildcard DNS; one origin for the PWA |
| File storage | Storage adapter: `local` (dev disk) / `s3` (S3, R2 or MinIO) with presigned URLs | Not tied to Supabase Storage |
| PDF | PDFKit | Invoices, receipts, agreements, payslips |
| Push | Web Push (VAPID) via `web-push` | PWA notifications |
| SMS / WhatsApp / Email | Provider adapters with `console` driver in dev **[DEFAULT]** | Real provider pluggable later |
| Logging | pino + pino-http, request IDs | Structured logs |
| Testing | Vitest, Supertest, Testcontainers (Postgres) / test DB; Playwright for E2E | |
| FE routing / data | React Router v7, TanStack Query v5, Zustand (small UI/auth state) | |
| FE UI | Tailwind CSS v4 + shadcn/ui + lucide icons, TanStack Table, Recharts, dnd-kit (drag lessons), signature_pad, date-fns + date-fns-tz | |
| FE forms | React Hook Form + Zod resolver | Shared schemas |
| FE offline | vite-plugin-pwa (Workbox), Dexie (IndexedDB) outbox | |
| Tooling | ESLint (flat config, `eslint-plugin-boundaries`), Prettier, Husky + lint-staged, commitlint (Conventional Commits) | |
| CI | GitHub Actions: install → lint → typecheck → test → build | |
| Containers | Dockerfiles for backend and frontend (nginx), `docker-compose.yml` for prod-like local | |

### 4.3 Supabase usage rule

Supabase is **only a Postgres host** in development. The backend connects with `DATABASE_URL`.

- Use the **direct connection or session pooler** (port 5432) for the app and migrations. The transaction pooler (6543) breaks prepared statements and `LISTEN`, which pg-boss uses.
- All our objects live in a dedicated schema **`app`**, not `public`. On hosted Supabase, `public` is exposed through the auto-generated REST API to the anon key; `app` is not. Tenant isolation uses RLS **with** policies on every tenant table (§3A.2, §6.9).
- Three DB roles: `app_migrator` (DDL, used by CI migrations), `app_runtime` (DML only, **RLS enforced**, used by the API and workers) and `app_platform` (`BYPASSRLS`, used only by platform admin, tenant provisioning and job fan-out). Supabase's default `postgres` role bypasses RLS and is never used by the running app.

---

## 5. Repository and code architecture

### 5.1 Monorepo layout

```
final-hack/
├─ PLAN.md
├─ README.md
├─ package.json                 # root scripts: dev, build, lint, test, db:*
├─ pnpm-workspace.yaml          # shared, backend, frontend
├─ .nvmrc  .editorconfig  .gitignore  .prettierrc  commitlint.config.js
├─ .github/
│  ├─ workflows/ci.yml
│  ├─ CODEOWNERS                # module ownership (see §13.1)
│  └─ pull_request_template.md
├─ docker-compose.yml           # postgres + backend + frontend (prod-like)
├─ docs/
│  ├─ adr/                      # architecture decision records (short)
│  └─ api/                      # exported OpenAPI snapshot
├─ shared/                      # @dsms/shared   (scope is a placeholder until the product name is chosen, Q15)
├─ backend/                     # @dsms/backend
└─ frontend/                    # @dsms/frontend
```

### 5.2 `shared/` — contracts used by both sides

```
shared/src/
├─ enums.ts            # every enum as `as const` arrays → Drizzle pgEnum + Zod enum (single source)
├─ constants.ts        # defaults: durations, cancellation window, GST rate bps
├─ settings-registry.ts # every setting key: Zod type + default (copied into a school at provisioning)
├─ tenancy.ts          # slug rules, reserved slugs, plan limit/feature keys, tenant status helpers
├─ auth/permissions.ts # role → permission map
├─ money.ts            # paise helpers, GST split, rounding (integer maths only)
├─ time.ts             # timezone helpers (tenant tz, default Asia/Kolkata), slot maths
├─ errors.ts           # error code catalogue (SLOT_CONFLICT, ENTITLEMENT_EXHAUSTED, …)
└─ schemas/            # Zod request/response schemas per module
   ├─ enquiries.ts  learners.ts  enrollments.ts  scheduling.ts  progress.ts
   ├─ assessments.ts  licensing.ts  fleet.ts  billing.ts  payroll.ts
   └─ reports.ts  notifications.ts  common.ts (pagination, ids, phone, pincode)
```

### 5.3 `backend/` — module-first

```
backend/
├─ drizzle.config.ts            # used only by `drizzle-kit pull` (introspection), schemaFilter: ['app']
├─ src/
│  ├─ server.ts                 # boot, graceful shutdown
│  ├─ app.ts                    # express app: middleware chain, routers, error handler
│  ├─ config/env.ts             # Zod-validated env (fail fast)
│  ├─ core/                     # cross-cutting, no business logic
│  │  ├─ http/                  # asyncHandler, response helpers, pagination
│  │  ├─ middleware/            # requestId, auth (JWT), requirePermission, validate(zod),
│  │  │                         # rateLimit, idempotency, errorHandler, notFound
│  │  ├─ errors/                # AppError, DB error mapper (23P01 → 409 SLOT_CONFLICT, 23505 → 409)
│  │  ├─ context/               # AsyncLocalStorage request context (user, tenant, requestId)
│  │  ├─ tenancy/               # tenant directory (slug → school, membership roles; short cache). Middleware lives in middleware/auth.ts
│  │  ├─ openapi/               # zod-to-openapi registry; each module registers its routes in <module>.openapi.ts
│  │  ├─ logger.ts
│  │  ├─ events/                # in-process domain events + transactional outbox writer
│  │  └─ audit/                 # audit.log(tx, {...})
│  ├─ db/
│  │  ├─ client.ts              # pg pools + drizzle; withTenant(tenantId, tx => …), withUser(), withPlatform() (restricted import)
│  │  ├─ schema.generated.ts    # introspected Drizzle schema (generated by db:pull, never edited)
│  │  ├─ sql.ts                 # rows()/one() helpers for raw SQL
│  │  ├─ bootstrap.ts migrator.ts  # roles/extensions/schema setup; forward-only SQL runner
│  │  ├─ migrations/            # 0001_enums … 0008_security (hand-reviewed SQL, source of truth)
│  │  ├─ cli/                   # db:bootstrap, db:migrate, db:seed, db:reset, db:pull, db:local
│  │  ├─ tools/                 # gen-schema-sql.ts (one-off generator of 0001–0003, 0005)
│  │  └─ seed/                  # platform (plans, skills, questions), FirstGear + Roadstar, dev credentials
│  ├─ integrations/             # adapters behind interfaces
│  │  ├─ storage/  (local.ts, s3.ts)
│  │  ├─ sms/      (console.ts, msg91.ts)
│  │  ├─ whatsapp/ (console.ts, meta-cloud.ts)
│  │  ├─ email/    (console.ts, smtp.ts)
│  │  ├─ push/     (web-push.ts)
│  │  └─ pdf/      (invoice.ts, receipt.ts, agreement.ts, payslip.ts, report.ts)
│  ├─ jobs/                     # pg-boss bootstrap, cron schedules, workers (see §10)
│  └─ modules/
│     ├─ auth/                  # login, OTP, refresh, logout, invites, memberships, select-tenant
│     ├─ users/                 # staff user admin, roles
│     ├─ tenants/               # signup, provisionTenant(), tenant profile, plan limits, usage
│     ├─ platform/              # platform admin: schools, plans, suspend, overrides (app_platform role only)
│     ├─ settings/              # tenant settings registry
│     ├─ files/                 # upload/presign, metadata
│     ├─ enquiries/
│     ├─ learners/              # learners, addresses, guardians, search, timeline
│     ├─ documents/             # learner documents
│     ├─ courses/
│     ├─ enrollments/           # enrollments, entitlements, agreements, installments
│     ├─ instructors/           # profiles, qualifications, shifts, leave, pay rates
│     ├─ fleet/                 # vehicles, docs, services, fuel, incidents, fines, usage logs
│     ├─ scheduling/            # availability, lessons, reservations, classes, disruptions
│     ├─ progress/              # skills, lesson reports, progress views
│     ├─ assessments/           # question bank, practice attempts, readiness
│     ├─ licensing/             # licence journeys, licences, RTO tests
│     ├─ billing/               # invoices, lines, payments, allocations, credit notes, GST
│     ├─ payroll/
│     ├─ notifications/         # in-app, push subscriptions, preferences, dispatch
│     ├─ reviews/
│     └─ reports/               # dashboard queries, exports, share links
└─ test/                        # global setup, DB helpers, factories
```

**Inside one module** (example `scheduling/`):

```
scheduling/
├─ index.ts                     # PUBLIC API of the module (only import surface for other modules)
├─ scheduling.routes.ts         # router: path → middleware → controller
├─ controllers/                 # HTTP only: parse, call service, shape response
│  ├─ availability.controller.ts
│  ├─ lessons.controller.ts
│  └─ disruptions.controller.ts
├─ services/                    # business rules, transactions, events
│  ├─ availability.service.ts
│  ├─ booking.service.ts
│  ├─ cancellation.service.ts
│  ├─ reservation.service.ts
│  └─ disruption.service.ts
├─ repositories/                # Drizzle queries only; accept `tx`
│  ├─ lessons.repo.ts
│  └─ reservations.repo.ts
├─ scheduling.policies.ts       # pure rule functions (late cancel?, can learner move?)
├─ scheduling.events.ts         # event names + payload types
└─ __tests__/                   # unit (policies) + integration (routes against test DB)
```

**Rules**
1. Layering: `routes → controller → service → repository`. Controllers never touch the DB; repositories never hold business rules.
2. Modules talk only through each other's `index.ts`. No importing another module's repository. Enforced by `eslint-plugin-boundaries`.
3. Every write that touches more than one table runs inside `withTenant`, and `tx` is passed down.
4. Side effects (notifications, PDFs) go through domain events → transactional outbox → pg-boss worker, so a failed SMS never rolls back a booking.
5. Money is integer **paise** (`bigint`) everywhere; never floats.
6. Time: store `timestamptz` (UTC). Business rules (operating hours, "tomorrow", business dates) are computed in the **tenant's timezone** (`tenant_profile.timezone`, `Asia/Kolkata` for Indian schools) with `date-fns-tz`.
7. Tenancy: no code outside `db/client.ts` touches a raw pool; `withPlatform()` is importable only from `modules/platform`, `modules/tenants` (provisioning) and `jobs/fanout` (ESLint boundary rule). Tenant id always comes from the request context, never from a request body. Every new table is tenant-scoped unless it is on the global/library allow-list (§6.9).

### 5.4 `frontend/` — feature-first

```
frontend/
├─ index.html
├─ vite.config.ts               # vite-plugin-pwa (injectManifest)
├─ public/                      # icons (192/512/maskable), screenshots for install UI
└─ src/
   ├─ main.tsx
   ├─ app/
   │  ├─ App.tsx  providers.tsx  router.tsx   # routes: /t/:slug/* (school), /platform/*, public
   │  ├─ layouts/               # PublicLayout, StaffLayout (sidebar), MobileLayout (bottom tabs)
   │  └─ guards/                # RequireAuth, RequireRole, RequireTenant (slug/status/plan), RequirePlatformAdmin
   ├─ features/
   │  ├─ auth/
   │  │  ├─ api/                # TanStack Query hooks: useLogin, useRequestOtp…
   │  │  ├─ components/
   │  │  ├─ pages/
   │  │  ├─ store.ts            # Zustand: session
   │  │  └─ index.ts            # public exports
   │  ├─ tenants/               # signup, onboarding wizard, setup checklist, school picker, plan/usage banners
   │  ├─ platform/              # platform admin UI: schools table, plans, usage
   │  ├─ enquiries/  learners/  documents/  enrollments/
   │  ├─ scheduling/            # day grid, booking flow, disruption center
   │  ├─ instructors/  fleet/  progress/  assessments/  licensing/
   │  ├─ billing/  payroll/  reports/  notifications/  settings/
   │  └─ dashboard/             # role home screens
   ├─ components/
   │  ├─ ui/                    # shadcn primitives
   │  └─ common/                # DataTable, PageHeader, EmptyState, ErrorState, MoneyText,
   │                            # DateTimeText, StatusBadge, ConfirmDialog, CameraCapture, SignaturePad
   ├─ lib/
   │  ├─ api-client.ts          # fetch wrapper: base URL + /t/:slug, auth header, refresh-on-401, error envelope
   │  ├─ query-client.ts
   │  ├─ permissions.ts         # uses shared permission map
   │  └─ format.ts              # ₹ formatting, tenant-timezone dates
   ├─ pwa/
   │  ├─ sw.ts                  # service worker: precache, runtime caching, push, background sync
   │  ├─ register.ts  install-prompt.tsx  push.ts
   │  └─ outbox.ts              # Dexie queue for offline writes (lesson reports, attendance)
   ├─ mocks/                    # MSW handlers (FE works before BE endpoints exist)
   └─ styles/
```

Features import each other only through `index.ts` (same boundary lint rule).

---

## 6. Database architecture

### 6.1 Conventions (apply to every table)

| Concern | Convention |
|---|---|
| Schema | `app` |
| Tenancy | Every business table has `tenant_id uuid NOT NULL` (macro `/* TENANT */`), **forced RLS**, composite FKs `(tenant_id, x_id)`, and unique keys prefixed with `tenant_id`. Global tables: `tenants`, `plans`, `platform_admins`, `users`, `auth_sessions`, `otp_challenges`. Library tables (`skills`, `questions`, `question_options`) have nullable `tenant_id`. Full rules: §6.9 |
| Naming | `snake_case`, plural table names, singular columns; FK = `<entity>_id`; constraints named `<table>_<cols>_<type>` |
| Primary keys | `uuid DEFAULT gen_random_uuid()`. Human-readable codes where people quote them (`L-000123`, `ENQ-000123`, invoice numbers) come from **per-tenant** counters (`document_sequences`), never global sequences |
| Timestamps | `timestamptz`, UTC. Every mutable table has `created_at`, `updated_at` (trigger `set_updated_at`), `created_by`, `updated_by` → written below as `/* AUDIT */` |
| Soft delete | `deleted_at` on master data (users, learners, instructors, vehicles, courses). **Financial and history tables are never deleted** (void / reverse instead) |
| Money | `bigint` paise with `CHECK (>= 0)`; GST rate in basis points (`1800` = 18%) |
| Enums | Native Postgres enums, declared once in `shared/enums.ts` → `pgEnum`. Add values only (never remove/rename in place) |
| Phone | E.164 `varchar(16)` with CHECK `^\+[1-9][0-9]{7,14}$` |
| Email | `citext` |
| FKs | Always indexed. Default `ON DELETE RESTRICT`; `CASCADE` only for pure child rows |
| Uniqueness with soft delete | Partial unique indexes `WHERE deleted_at IS NULL` |
| Concurrency | Exclusion constraints for time overlaps; `SELECT … FOR UPDATE` on the parent row for counters (entitlements, invoice numbers); `version` column for optimistic locking on lessons and invoices |
| Search | `pg_trgm` GIN indexes on names, phones, codes |
| Integrity in DB, not only app | CHECKs for invariants, exclusion constraints, immutability triggers for issued invoices, DL test window trigger |
| History | `*_events` / `*_history` tables for state machines; generic `audit_logs` for everything else |

Extensions: `citext`, `btree_gist` (uuid `=` inside GiST exclusion constraints), `pg_trgm`. `gen_random_uuid()` is built in.

### 6.2 Domain map (ER overview)

```mermaid
erDiagram
  tenants ||--|| tenant_profile : describes
  plans ||--o{ tenants : "limits for"
  tenants ||--o{ tenant_memberships : has
  users ||--o{ tenant_memberships : "belongs to schools via"
  tenant_memberships ||--o{ membership_roles : grants
  tenants ||--o{ learners : "owns (and every other tenant table)"
  users ||--o| instructors : "is"
  users ||--o| learners : "may log in as"
  users ||--o| guardians : "may log in as"
  enquiries ||--o{ enquiry_activities : logs
  enquiries |o--o| learners : "converts to"
  learners ||--o{ learner_addresses : has
  learners ||--o{ learner_guardians : ""
  guardians ||--o{ learner_guardians : ""
  learners ||--o{ learner_documents : uploads
  learners ||--o{ enrollments : joins
  courses ||--o{ course_components : defines
  courses ||--o{ enrollments : ""
  enrollments ||--o{ enrollment_entitlements : snapshots
  enrollments ||--o| enrollment_agreements : signed
  enrollments ||--o{ enrollment_installments : plans
  enrollments ||--o{ lessons : consumes
  instructors ||--o{ lessons : teaches
  vehicles ||--o{ lessons : used_in
  lessons ||--o{ resource_reservations : blocks
  instructor_leaves ||--o{ resource_reservations : blocks
  vehicle_incidents ||--o{ resource_reservations : blocks
  lessons ||--o| lesson_reports : gets
  lesson_reports ||--o{ lesson_skill_assessments : rates
  skills ||--o{ lesson_skill_assessments : ""
  learners ||--o{ licence_journeys : pursues
  licence_journeys ||--o{ rto_tests : attempts
  rto_tests ||--o| lessons : "test-day lesson"
  learners ||--o{ invoices : billed
  invoices ||--o{ invoice_lines : contains
  payments ||--o{ payment_allocations : splits
  invoices ||--o{ payment_allocations : settles
  vehicles ||--o{ vehicle_documents : has
  vehicles ||--o{ vehicle_service_records : has
  vehicles ||--o{ fuel_logs : has
  vehicles ||--o{ vehicle_incidents : has
  vehicles ||--o{ traffic_fines : gets
  traffic_fines }o--o| lessons : "traced to"
  payroll_periods ||--o{ payroll_entries : ""
  payroll_entries ||--o{ payroll_entry_lines : ""
```

### 6.3 Enums

```sql
-- Identity & access
CREATE TYPE user_role              AS ENUM ('owner','manager','office_staff','instructor','learner','guardian');
CREATE TYPE user_status            AS ENUM ('invited','active','suspended','deactivated');
CREATE TYPE tenant_status          AS ENUM ('trialing','active','past_due','suspended','cancelled');  -- tenants (a school)
CREATE TYPE membership_status      AS ENUM ('invited','active','suspended','removed');               -- user ↔ school
CREATE TYPE gender                 AS ENUM ('female','male','other','undisclosed');
CREATE TYPE gender_preference      AS ENUM ('any','female','male');
CREATE TYPE preferred_language     AS ENUM ('en','mr','hi');
CREATE TYPE otp_purpose            AS ENUM ('login','verify_phone','verify_email','reset_password','signup');  -- 'signup' added in Phase 0
CREATE TYPE token_purpose          AS ENUM ('user_invite','agreement_signing','report_share');

-- CRM
CREATE TYPE enquiry_source         AS ENUM ('phone_call','walk_in','whatsapp','website','referral','social_media','existing_learner','other');
CREATE TYPE enquiry_status         AS ENUM ('new','contacted','follow_up','trial_scheduled','trial_completed','converted','lost');
CREATE TYPE enquiry_lost_reason    AS ENUM ('price','timing','location','chose_competitor','unreachable','not_interested','underage','other');
CREATE TYPE enquiry_activity_type  AS ENUM ('call','whatsapp','sms','email','visit','note','status_change');
CREATE TYPE time_preference        AS ENUM ('early_morning','morning','afternoon','evening','flexible');

-- Learners & documents
CREATE TYPE learner_status         AS ENUM ('prospect','active','completed','inactive');
CREATE TYPE guardian_relationship  AS ENUM ('father','mother','spouse','sibling','legal_guardian','other');
CREATE TYPE address_label          AS ENUM ('home','work','college','other');
CREATE TYPE document_type          AS ENUM ('aadhaar_card','pan_card','passport','voter_id','existing_driving_licence',
                                            'learner_licence','address_proof','passport_photo','signature','age_proof',
                                            'medical_certificate','signed_enrollment_form','other');
CREATE TYPE document_status        AS ENUM ('pending_review','verified','rejected','expired');
CREATE TYPE storage_provider       AS ENUM ('local','s3');

-- Courses & enrollments
CREATE TYPE vehicle_type           AS ENUM ('car','scooter','simulator');
CREATE TYPE licence_class          AS ENUM ('mcwog','mcwg','lmv');         -- scooter, geared bike, car
CREATE TYPE course_pricing_model   AS ENUM ('package','per_session');
CREATE TYPE course_component_type  AS ENUM ('practical_lesson','theory_class','road_signs_class','simulator_session',
                                            'home_pickup','licence_assistance','rto_test_booking','test_day_vehicle');
CREATE TYPE enrollment_status      AS ENUM ('draft','active','on_hold','completed','cancelled');
CREATE TYPE payment_plan           AS ENUM ('full_upfront','split_50_50','custom');
CREATE TYPE agreement_status       AS ENUM ('pending','signed','voided');
CREATE TYPE signer_relation        AS ENUM ('self','guardian');

-- Instructors
CREATE TYPE employment_type        AS ENUM ('full_time','part_time','contract');
CREATE TYPE instructor_status      AS ENUM ('active','inactive');
CREATE TYPE leave_type             AS ENUM ('sick','casual','planned','emergency','other');
CREATE TYPE leave_status           AS ENUM ('pending','approved','rejected','cancelled');

-- Fleet
CREATE TYPE transmission_type      AS ENUM ('manual','automatic');
CREATE TYPE fuel_type              AS ENUM ('petrol','diesel','cng','electric','hybrid','none');
CREATE TYPE vehicle_status         AS ENUM ('active','in_maintenance','out_of_service','retired');
CREATE TYPE vehicle_document_type  AS ENUM ('registration_certificate','insurance','puc_certificate','fitness_certificate','road_tax','permit');
CREATE TYPE service_type           AS ENUM ('periodic_service','repair','breakdown_repair','tyre_replacement','battery_replacement','inspection','other');
CREATE TYPE service_status         AS ENUM ('scheduled','in_progress','completed','cancelled');
CREATE TYPE fuel_unit              AS ENUM ('litre','kg','kwh');
CREATE TYPE incident_type          AS ENUM ('breakdown','accident','damage','theft','other');
CREATE TYPE incident_severity      AS ENUM ('low','medium','high','critical');
CREATE TYPE incident_status        AS ENUM ('reported','acknowledged','in_progress','resolved','closed');
CREATE TYPE traffic_offence_type   AS ENUM ('red_light_violation','over_speeding','no_parking','wrong_side_driving','no_helmet',
                                            'no_seatbelt','mobile_phone_use','lane_violation','other');
CREATE TYPE fine_status            AS ENUM ('received','driver_identified','paid','recovered','disputed','waived');
CREATE TYPE fine_liability         AS ENUM ('undetermined','school','instructor','learner');
CREATE TYPE vehicle_usage_purpose  AS ENUM ('lesson','rto_test','service_trip','fuel_trip','transfer','other');

-- Scheduling
CREATE TYPE lesson_type            AS ENUM ('trial','practical','simulator','refresher','test_day');
CREATE TYPE lesson_status          AS ENUM ('scheduled','in_progress','completed','cancelled','late_cancelled','no_show');
CREATE TYPE lesson_billing_status  AS ENUM ('included','billable','invoiced','waived','complimentary');
CREATE TYPE booking_channel        AS ENUM ('learner_app','guardian_app','staff_portal','system');
CREATE TYPE cancellation_actor     AS ENUM ('learner','guardian','staff','instructor','system');
CREATE TYPE cancellation_reason    AS ENUM ('learner_request','learner_unwell','instructor_unavailable','vehicle_unavailable',
                                            'weather','emergency','other');
CREATE TYPE lesson_event_type      AS ENUM ('created','rescheduled','instructor_changed','vehicle_changed','cancelled',
                                            'started','completed','marked_no_show','consumption_waived','reminder_sent');
CREATE TYPE class_type             AS ENUM ('theory','road_signs');
CREATE TYPE class_session_status   AS ENUM ('scheduled','completed','cancelled');
CREATE TYPE attendance_status      AS ENUM ('registered','attended','absent','excused');
CREATE TYPE reservation_source     AS ENUM ('lesson','class_session','instructor_leave','vehicle_service','vehicle_incident');
CREATE TYPE disruption_type        AS ENUM ('instructor_absence','vehicle_breakdown','vehicle_maintenance','weather','other');
CREATE TYPE disruption_status      AS ENUM ('open','resolving','resolved');
CREATE TYPE impact_resolution      AS ENUM ('pending','instructor_reassigned','vehicle_reassigned','rescheduled','cancelled');

-- Progress & assessments
CREATE TYPE skill_category         AS ENUM ('vehicle_control','manoeuvres','road_awareness','rules_and_signals','safety');
CREATE TYPE skill_level            AS ENUM ('not_started','introduced','needs_practice','competent','test_ready'); -- ordered
CREATE TYPE question_category      AS ENUM ('road_signs','traffic_rules','road_safety','vehicle_basics','first_aid_emergency');
CREATE TYPE practice_mode          AS ENUM ('mock_ll_test','category_practice');
CREATE TYPE practice_attempt_status AS ENUM ('in_progress','submitted','expired');

-- Licensing
CREATE TYPE licence_kind           AS ENUM ('learner_licence','driving_licence');
CREATE TYPE licence_status         AS ENUM ('active','expired','superseded','revoked');
CREATE TYPE licence_source         AS ENUM ('obtained_via_school','external');
CREATE TYPE licence_stage          AS ENUM ('documents_pending','documents_verified','ll_applied','ll_test_scheduled',
                                            'll_test_failed','ll_issued','dl_test_booked','dl_test_failed',
                                            'dl_test_passed','dl_issued','ll_expired','withdrawn');
CREATE TYPE rto_test_type          AS ENUM ('ll_online_test','dl_driving_test');
CREATE TYPE rto_test_result        AS ENUM ('scheduled','passed','failed','absent','cancelled');

-- Billing
CREATE TYPE invoice_status         AS ENUM ('draft','issued','partially_paid','paid','void');
CREATE TYPE invoice_line_type      AS ENUM ('course_fee','extra_lesson','refresher_lesson','trial_lesson',
                                            'licence_service_fee','government_fee','fine_recovery','other');
CREATE TYPE tax_treatment          AS ENUM ('taxable','exempt','pure_agent');
CREATE TYPE payment_method         AS ENUM ('cash','card','upi','bank_transfer','cheque','online_gateway');
CREATE TYPE payment_status         AS ENUM ('pending','completed','failed','refunded','partially_refunded');
CREATE TYPE installment_trigger    AS ENUM ('on_enrollment','before_ll_test','before_dl_test','fixed_date');
CREATE TYPE installment_status     AS ENUM ('upcoming','due','paid','overdue','waived');

-- Payroll
CREATE TYPE payroll_period_status  AS ENUM ('draft','finalized','paid');
CREATE TYPE payroll_line_type      AS ENUM ('lesson','class_session','test_day_duty','bonus','deduction','fine_recovery');

-- Notifications
CREATE TYPE notification_channel   AS ENUM ('in_app','push','sms','whatsapp','email');
CREATE TYPE notification_status    AS ENUM ('queued','sent','delivered','failed','read');
CREATE TYPE notification_type      AS ENUM (
  'enquiry_follow_up_due','trial_lesson_booked','enrollment_confirmed','agreement_signature_requested',
  'lesson_booked','lesson_rescheduled','lesson_cancelled','lesson_reassigned','lesson_reminder',
  'lesson_report_published','instructor_daily_schedule','leave_request_submitted','leave_request_decided',
  'vehicle_breakdown_reported','vehicle_document_expiring','vehicle_service_due','traffic_fine_recorded',
  'll_expiring','dl_test_eligible','rto_test_reminder','rto_test_result',
  'invoice_issued','payment_due','payment_overdue','payment_received','review_request','course_offer','tenant_status_changed');  -- tenant_status_changed added in Phase 0

-- Reports & audit
CREATE TYPE report_type            AS ENUM ('owner_dashboard','revenue','dues','fleet_costs','pass_rates','enquiry_conversion','instructor_hours');
CREATE TYPE audit_action           AS ENUM ('create','update','delete','status_change','login','logout','export','share','view_sensitive');
```

### 6.4 Tables

`/* AUDIT */` = `created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), created_by uuid REFERENCES users(id), updated_by uuid REFERENCES users(id)`.
`id` = `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`.
`/* TENANT */` = `tenant_id uuid NOT NULL REFERENCES tenants(id)` as the first column of every tenant-owned table (rules in §6.9). Tables in this section that show an explicit `tenant_id` (settings, skills, questions, audit_logs, …) are the exceptions; `users`, `auth_sessions`, `otp_challenges` are global.

#### 6.4.1 Identity, access, settings, files

```sql
CREATE TABLE users (
  id,
  full_name          text NOT NULL CHECK (length(btrim(full_name)) BETWEEN 2 AND 120),
  email              citext,
  phone              varchar(16) CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  password_hash      text,                                   -- argon2id; NULL for OTP-only users
  status             user_status NOT NULL DEFAULT 'invited',
  gender             gender,
  preferred_language preferred_language NOT NULL DEFAULT 'en',
  email_verified_at  timestamptz,
  phone_verified_at  timestamptz,
  last_login_at      timestamptz,
  /* AUDIT */, deleted_at timestamptz,
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
);
CREATE UNIQUE INDEX users_email_uq ON users (email) WHERE deleted_at IS NULL AND email IS NOT NULL;
CREATE UNIQUE INDEX users_phone_uq ON users (phone) WHERE deleted_at IS NULL AND phone IS NOT NULL;

-- `users` is GLOBAL (one identity per phone/email across all schools). What a person may do in a school
-- lives in tenant_memberships + membership_roles. A guardian with children at two schools, or an
-- instructor teaching at two schools, logs in once and picks the school.
CREATE TABLE tenant_memberships (
  tenant_id    uuid NOT NULL REFERENCES tenants(id),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status       membership_status NOT NULL DEFAULT 'invited',
  invited_by   uuid REFERENCES users(id),
  joined_at    timestamptz,
  last_active_at timestamptz,
  /* AUDIT */,
  PRIMARY KEY (tenant_id, user_id),
  CHECK (status <> 'active' OR joined_at IS NOT NULL)
);
CREATE INDEX tenant_memberships_user_idx ON tenant_memberships (user_id) WHERE status = 'active';   -- "which schools can I open?"

CREATE TABLE membership_roles (
  tenant_id  uuid NOT NULL,
  user_id    uuid NOT NULL,
  role       user_role NOT NULL,                       -- owner, manager, office_staff, instructor, learner, guardian
  granted_at timestamptz NOT NULL DEFAULT now(),
  granted_by uuid REFERENCES users(id),
  PRIMARY KEY (tenant_id, user_id, role),
  FOREIGN KEY (tenant_id, user_id) REFERENCES tenant_memberships (tenant_id, user_id) ON DELETE CASCADE
);
-- Invariant (trigger): every tenant keeps at least one active 'owner' membership.

CREATE TABLE auth_sessions (                -- one row per refresh token (rotation chain = family_id)
  id,
  user_id            uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash text NOT NULL UNIQUE,  -- sha256 of the opaque token
  family_id          uuid NOT NULL,         -- reuse of a rotated token revokes the whole family
  user_agent text, ip inet,
  expires_at timestamptz NOT NULL,
  rotated_at timestamptz, revoked_at timestamptz, revoke_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auth_sessions_user_active_idx ON auth_sessions (user_id) WHERE revoked_at IS NULL;

CREATE TABLE otp_challenges (
  id,
  destination text NOT NULL,                -- E.164 phone or email
  purpose     otp_purpose NOT NULL,
  code_hash   text NOT NULL,
  attempts    smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  expires_at  timestamptz NOT NULL,
  consumed_at timestamptz,
  ip inet,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX otp_challenges_lookup_idx ON otp_challenges (destination, purpose, created_at DESC);

CREATE TABLE access_tokens (                -- invites, agreement-signing links, report share links
  /* TENANT */,
  id,
  purpose     token_purpose NOT NULL,
  token_hash  text NOT NULL UNIQUE,
  subject_id  uuid NOT NULL,                -- user / agreement / creator, depending on purpose
  payload     jsonb NOT NULL DEFAULT '{}',  -- e.g. {reportType, from, to}
  expires_at  timestamptz NOT NULL,
  max_uses    integer CHECK (max_uses > 0), -- NULL = unlimited until expiry
  use_count   integer NOT NULL DEFAULT 0,
  last_used_at timestamptz, revoked_at timestamptz,
  created_by  uuid REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE files (
  /* TENANT */,
  id,
  provider        storage_provider NOT NULL,
  bucket          text NOT NULL,
  object_key      text NOT NULL,
  original_name   text NOT NULL,
  mime_type       text NOT NULL CHECK (mime_type IN ('image/jpeg','image/png','image/webp','application/pdf')),
  size_bytes      bigint NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
  checksum_sha256 char(64) NOT NULL,
  uploaded_by     uuid REFERENCES users(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  UNIQUE (provider, bucket, object_key)
);

CREATE TABLE tenant_profile (               -- one row per school (replaces the old single-row school_profile)
  tenant_id     uuid PRIMARY KEY REFERENCES tenants(id),
  legal_name    text NOT NULL,
  display_name  text NOT NULL,
  gstin         varchar(15) CHECK (gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  state_code    char(2) NOT NULL,                         -- GST state code of the school ('27' = Maharashtra); drives CGST/SGST vs IGST
  address       text NOT NULL,
  city          text, pincode char(6),
  phone         varchar(16), email citext,
  timezone      text NOT NULL DEFAULT 'Asia/Kolkata',     -- IST for every Indian school; used by jobs and "tomorrow" logic
  brand_colour  char(7) CHECK (brand_colour ~ '^#[0-9A-Fa-f]{6}$'),
  logo_file_id  uuid REFERENCES files(id),
  invoice_prefix varchar(8) NOT NULL,                     -- e.g. 'FG' → FG/2026-27/INV/000123; unique per tenant
  updated_at    timestamptz NOT NULL DEFAULT now(), updated_by uuid REFERENCES users(id)
);

CREATE TABLE settings (                     -- per tenant; typed in code by a Zod registry; validated on write
  tenant_id   uuid NOT NULL REFERENCES tenants(id),
  key         text NOT NULL CHECK (key ~ '^[a-z_]+(\.[a-z_]+)+$'),
  value       jsonb NOT NULL,
  description text,
  updated_at  timestamptz NOT NULL DEFAULT now(), updated_by uuid REFERENCES users(id),
  PRIMARY KEY (tenant_id, key)
);
```

Settings keys and their defaults. The defaults live in code (`shared/src/settings-registry.ts`) and are **copied into each new tenant when it is provisioned** (§3A.6); every school can then change its own values. A missing row falls back to the code default.

| Key | Default | Used by |
|---|---|---|
| `booking.operating_hours` | `{"start":"06:00","end":"20:00"}` | availability |
| `booking.slot_step_minutes` | `15` | availability |
| `booking.cancellation_cutoff_hours` | `3` | late cancellation rule |
| `booking.min_notice_minutes` | `60` | self-service booking |
| `booking.max_advance_days` | `21` | self-service booking |
| `booking.pickup_buffer_minutes` | `15` | instructor/vehicle reservation padding |
| `billing.gst_rate_bps` | `1800` | invoices |
| `billing.sac_code` | `"999293"` (confirm with CA) | invoices |
| `billing.prices_include_gst` | `true` (confirmed; editable) | invoices |
| `billing.trial_lesson_price_paise` | `0` **[DEFAULT]** | trials |
| `licence.ll_to_dl_min_days` | `30` | DL test window |
| `licence.ll_validity_months` | `6` | LL expiry |
| `licence.dl_retest_min_days` | `7` | re-test after fail |
| `assessments.mock_test` | `{"questions":15,"pass_mark":9,"minutes":10}` | mock LL test |
| `assessments.ll_ready_rule` | `{"last_n":3,"min_pct":80}` | readiness |
| `reminders.vehicle_doc_days` | `[30,15,7,1]` | jobs |
| `reminders.licence_expiry_days` | `[30,15,7]` | jobs |
| `reminders.lesson_reminder_time` | `"18:00"` | jobs |
| `routing.vehicle_breakdown_user_ids` | `[]` (provisioning sets the owner) | breakdown alerts |
| `payroll.test_day_duty_paise` | `30000` **[DEFAULT]** | payroll |

#### 6.4.2 Instructors

```sql
CREATE TABLE instructors (
  /* TENANT */,
  id,
  user_id                     uuid NOT NULL UNIQUE REFERENCES users(id),
  employee_code               varchar(20) NOT NULL UNIQUE,
  gender                      gender NOT NULL,              -- needed for "woman instructor" requests
  driving_licence_number      varchar(20) NOT NULL,
  driving_licence_expires_on  date NOT NULL,
  instructor_certificate_no   varchar(30),
  employment_type             employment_type NOT NULL DEFAULT 'full_time',
  status                      instructor_status NOT NULL DEFAULT 'active',
  joined_on                   date NOT NULL,
  left_on                     date CHECK (left_on IS NULL OR left_on >= joined_on),
  bio                         text,
  /* AUDIT */, deleted_at timestamptz
);

CREATE TABLE instructor_vehicle_qualifications (
  /* TENANT */,
  instructor_id uuid NOT NULL REFERENCES instructors(id) ON DELETE CASCADE,
  vehicle_type  vehicle_type NOT NULL,
  PRIMARY KEY (instructor_id, vehicle_type)
);

CREATE TABLE instructor_pay_rates (
  /* TENANT */,
  id,
  instructor_id     uuid NOT NULL REFERENCES instructors(id),
  hourly_rate_paise bigint NOT NULL CHECK (hourly_rate_paise > 0),
  effective_from    date NOT NULL,
  effective_to      date CHECK (effective_to IS NULL OR effective_to >= effective_from),
  /* AUDIT */,
  EXCLUDE USING gist (instructor_id WITH =, daterange(effective_from, effective_to, '[]') WITH &&)
);

CREATE TABLE shift_templates (              -- seed: MORNING 06:00–13:00, EVENING 13:00–20:00
  /* TENANT */,
  id,
  code       varchar(20) NOT NULL UNIQUE,
  name       text NOT NULL,
  start_time time NOT NULL,
  end_time   time NOT NULL CHECK (end_time > start_time),
  is_active  boolean NOT NULL DEFAULT true
);

CREATE TABLE instructor_shift_assignments (  -- weekly roster with validity range
  /* TENANT */,
  id,
  instructor_id     uuid NOT NULL REFERENCES instructors(id),
  shift_template_id uuid NOT NULL REFERENCES shift_templates(id),
  weekday           smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),   -- ISO: 1 = Monday
  effective_from    date NOT NULL,
  effective_to      date CHECK (effective_to IS NULL OR effective_to >= effective_from),
  /* AUDIT */,
  EXCLUDE USING gist (instructor_id WITH =, weekday WITH =, shift_template_id WITH =,
                      daterange(effective_from, effective_to, '[]') WITH &&)
);

CREATE TABLE instructor_leaves (
  /* TENANT */,
  id,
  instructor_id uuid NOT NULL REFERENCES instructors(id),
  leave_type    leave_type NOT NULL,
  status        leave_status NOT NULL DEFAULT 'pending',
  starts_at     timestamptz NOT NULL,
  ends_at       timestamptz NOT NULL CHECK (ends_at > starts_at),
  reason        text,
  requested_by  uuid NOT NULL REFERENCES users(id),
  decided_by    uuid REFERENCES users(id),
  decided_at    timestamptz,
  /* AUDIT */,
  CHECK ((status IN ('approved','rejected')) = (decided_at IS NOT NULL))
);
CREATE INDEX instructor_leaves_instructor_time_idx ON instructor_leaves (instructor_id, starts_at);
```

#### 6.4.3 Fleet

```sql
CREATE TABLE vehicles (
  /* TENANT */,
  id,
  display_name         varchar(30) NOT NULL UNIQUE,         -- "Car 7", "Scooter 3", "Simulator 1"
  vehicle_type         vehicle_type NOT NULL,
  registration_number  varchar(12) CHECK (registration_number ~ '^[A-Z0-9]{6,12}$'),  -- normalised, no spaces
  make text, model text,
  manufacture_year     smallint CHECK (manufacture_year BETWEEN 1990 AND 2100),
  colour               text,
  fuel_type            fuel_type NOT NULL,
  transmission         transmission_type,
  is_dual_control      boolean NOT NULL DEFAULT false,
  status               vehicle_status NOT NULL DEFAULT 'active',
  odometer_km          integer NOT NULL DEFAULT 0 CHECK (odometer_km >= 0),
  purchased_on         date,
  purchase_price_paise bigint CHECK (purchase_price_paise >= 0),
  notes                text,
  /* AUDIT */, deleted_at timestamptz,
  CHECK (vehicle_type = 'simulator' OR registration_number IS NOT NULL),
  CHECK (vehicle_type <> 'car' OR is_dual_control)          -- training cars must be dual-control
);
CREATE UNIQUE INDEX vehicles_registration_uq ON vehicles (registration_number)
  WHERE deleted_at IS NULL AND registration_number IS NOT NULL;

CREATE TABLE vehicle_documents (            -- history kept; "current" = latest expires_on per type
  /* TENANT */,
  id,
  vehicle_id      uuid NOT NULL REFERENCES vehicles(id),
  document_type   vehicle_document_type NOT NULL,
  document_number varchar(50),
  issuer          text,
  issued_on       date,
  expires_on      date,
  cost_paise      bigint CHECK (cost_paise >= 0),           -- insurance premium, PUC fee, tax…
  file_id         uuid REFERENCES files(id),
  /* AUDIT */,
  CHECK (expires_on IS NULL OR issued_on IS NULL OR expires_on > issued_on)
);
CREATE INDEX vehicle_documents_expiry_idx ON vehicle_documents (expires_on);
CREATE INDEX vehicle_documents_vehicle_type_idx ON vehicle_documents (vehicle_id, document_type, expires_on DESC);

CREATE TABLE vehicle_incidents (            -- breakdowns, accidents, damage
  /* TENANT */,
  id,
  vehicle_id        uuid NOT NULL REFERENCES vehicles(id),
  incident_type     incident_type NOT NULL,
  severity          incident_severity NOT NULL DEFAULT 'medium',
  status            incident_status NOT NULL DEFAULT 'reported',
  reported_by       uuid NOT NULL REFERENCES users(id),
  reported_at       timestamptz NOT NULL DEFAULT now(),
  lesson_id         uuid REFERENCES lessons(id),            -- lesson in progress / about to start
  location_text     text,
  latitude          numeric(9,6) CHECK (latitude BETWEEN -90 AND 90),
  longitude         numeric(9,6) CHECK (longitude BETWEEN -180 AND 180),
  description       text NOT NULL,
  expected_back_at  timestamptz,
  acknowledged_by   uuid REFERENCES users(id), acknowledged_at timestamptz,
  resolved_at       timestamptz, resolution_notes text,
  /* AUDIT */,
  CHECK (resolved_at IS NULL OR resolved_at >= reported_at)
);
CREATE INDEX vehicle_incidents_vehicle_idx ON vehicle_incidents (vehicle_id, reported_at DESC);

CREATE TABLE vehicle_service_records (
  /* TENANT */,
  id,
  vehicle_id            uuid NOT NULL REFERENCES vehicles(id),
  service_type          service_type NOT NULL,
  status                service_status NOT NULL DEFAULT 'scheduled',
  incident_id           uuid REFERENCES vehicle_incidents(id),  -- repair caused by a breakdown
  scheduled_for         date,
  started_at            timestamptz,
  completed_at          timestamptz,
  odometer_km           integer CHECK (odometer_km >= 0),
  vendor_name           text,
  description           text,
  cost_paise            bigint NOT NULL DEFAULT 0 CHECK (cost_paise >= 0),
  bill_file_id          uuid REFERENCES files(id),
  next_due_on           date,
  next_due_odometer_km  integer CHECK (next_due_odometer_km >= 0),
  /* AUDIT */,
  CHECK (completed_at IS NULL OR started_at IS NULL OR completed_at >= started_at),
  CHECK (status <> 'completed' OR completed_at IS NOT NULL)
);
CREATE INDEX vehicle_service_due_idx ON vehicle_service_records (next_due_on) WHERE status = 'completed';

CREATE TABLE fuel_logs (
  /* TENANT */,
  id,
  vehicle_id      uuid NOT NULL REFERENCES vehicles(id),
  filled_at       timestamptz NOT NULL,
  quantity        numeric(8,2) NOT NULL CHECK (quantity > 0),
  unit            fuel_unit NOT NULL DEFAULT 'litre',
  cost_paise      bigint NOT NULL CHECK (cost_paise > 0),
  odometer_km     integer NOT NULL CHECK (odometer_km >= 0),
  payment_method  payment_method,
  filled_by       uuid NOT NULL REFERENCES users(id),
  receipt_file_id uuid REFERENCES files(id),
  /* AUDIT */
);
CREATE INDEX fuel_logs_vehicle_time_idx ON fuel_logs (vehicle_id, filled_at DESC);

CREATE TABLE vehicle_usage_logs (           -- non-lesson use (RTO trips, service runs) so fines can be traced
  /* TENANT */,
  id,
  vehicle_id        uuid NOT NULL REFERENCES vehicles(id),
  driver_user_id    uuid NOT NULL REFERENCES users(id),
  purpose           vehicle_usage_purpose NOT NULL,
  started_at        timestamptz NOT NULL,
  ended_at          timestamptz CHECK (ended_at IS NULL OR ended_at > started_at),
  start_odometer_km integer CHECK (start_odometer_km >= 0),
  end_odometer_km   integer CHECK (end_odometer_km >= start_odometer_km),
  notes             text,
  /* AUDIT */,
  EXCLUDE USING gist (vehicle_id WITH =, tstzrange(started_at, ended_at, '[)') WITH &&)
);

CREATE TABLE traffic_fines (
  /* TENANT */,
  id,
  vehicle_id               uuid NOT NULL REFERENCES vehicles(id),
  challan_number           varchar(40) NOT NULL UNIQUE,
  offence_type             traffic_offence_type NOT NULL,
  offence_at               timestamptz NOT NULL,
  location_text            text,
  amount_paise             bigint NOT NULL CHECK (amount_paise > 0),
  due_on                   date,
  status                   fine_status NOT NULL DEFAULT 'received',
  liability                fine_liability NOT NULL DEFAULT 'undetermined',
  -- tracing result (filled by FineTracingService; staff can override)
  lesson_id                uuid REFERENCES lessons(id),
  usage_log_id             uuid REFERENCES vehicle_usage_logs(id),
  attributed_instructor_id uuid REFERENCES instructors(id),
  attributed_learner_id    uuid REFERENCES learners(id),
  attributed_user_id       uuid REFERENCES users(id),      -- driver for non-lesson use
  paid_at                  timestamptz,
  recovery_invoice_line_id uuid REFERENCES invoice_lines(id),
  evidence_file_id         uuid REFERENCES files(id),
  notes                    text,
  /* AUDIT */,
  CHECK (status <> 'paid' OR paid_at IS NOT NULL)
);
CREATE INDEX traffic_fines_vehicle_time_idx ON traffic_fines (vehicle_id, offence_at);
```

#### 6.4.4 CRM, learners, guardians, documents

```sql
CREATE TABLE enquiries (
  /* TENANT */,
  id,
  code                        varchar(24) NOT NULL,           -- 'ENQ-000123' from next_tenant_code(tenant, 'ENQ'); UNIQUE (tenant_id, code)
  full_name                   text NOT NULL,
  phone                       varchar(16) NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  alt_phone                   varchar(16),
  email                       citext,
  source                      enquiry_source NOT NULL,
  status                      enquiry_status NOT NULL DEFAULT 'new',
  interested_course_id        uuid REFERENCES courses(id),
  vehicle_type_interest       vehicle_type CHECK (vehicle_type_interest <> 'simulator'),
  has_learner_licence         boolean,
  has_driving_licence         boolean,
  date_of_birth               date,
  preferred_time              time_preference,
  preferred_instructor_gender gender_preference NOT NULL DEFAULT 'any',
  pickup_required             boolean NOT NULL DEFAULT false,
  pickup_address_text         text,
  pickup_latitude             numeric(9,6), pickup_longitude numeric(9,6),
  enquirer_name               text,                          -- e.g. the father who walked in
  enquirer_relationship       guardian_relationship,
  assigned_to                 uuid REFERENCES users(id),
  next_follow_up_at           timestamptz,
  lost_reason                 enquiry_lost_reason,
  lost_notes                  text,
  learner_id                  uuid REFERENCES learners(id),  -- set once a trial/enrollment creates the learner
  converted_at                timestamptz,
  notes                       text,
  /* AUDIT */,
  CHECK ((status = 'lost') = (lost_reason IS NOT NULL)),
  CHECK ((status = 'converted') = (converted_at IS NOT NULL))
);
CREATE INDEX enquiries_status_followup_idx ON enquiries (status, next_follow_up_at);
CREATE INDEX enquiries_phone_trgm ON enquiries USING gin (phone gin_trgm_ops);
CREATE INDEX enquiries_name_trgm  ON enquiries USING gin (full_name gin_trgm_ops);

CREATE TABLE enquiry_activities (
  /* TENANT */,
  id,
  enquiry_id        uuid NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  activity_type     enquiry_activity_type NOT NULL,
  notes             text,
  from_status       enquiry_status, to_status enquiry_status,
  next_follow_up_at timestamptz,
  performed_by      uuid NOT NULL REFERENCES users(id),
  performed_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX enquiry_activities_enquiry_idx ON enquiry_activities (enquiry_id, performed_at DESC);

CREATE TABLE learners (
  /* TENANT */,
  id,
  code                        varchar(24) NOT NULL,           -- 'L-000123' from next_tenant_code(tenant, 'L'); UNIQUE (tenant_id, code)
  user_id                     uuid UNIQUE REFERENCES users(id),   -- NULL until invited to the app
  full_name                   text NOT NULL,
  date_of_birth               date,                                -- required before enrollment (age check in service)
  gender                      gender,
  phone                       varchar(16) NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),  -- not unique: siblings may share a parent's phone
  alt_phone                   varchar(16),
  email                       citext,
  preferred_language          preferred_language NOT NULL DEFAULT 'en',
  preferred_instructor_gender gender_preference NOT NULL DEFAULT 'any',
  preferred_transmission      transmission_type,
  emergency_contact_name      text,
  emergency_contact_phone     varchar(16),
  status                      learner_status NOT NULL DEFAULT 'prospect',
  source_enquiry_id           uuid REFERENCES enquiries(id),
  data_consent_at             timestamptz,                         -- DPDP consent
  marketing_consent           boolean NOT NULL DEFAULT false,
  notes                       text,
  /* AUDIT */, deleted_at timestamptz
);
CREATE INDEX learners_name_trgm  ON learners USING gin (full_name gin_trgm_ops) WHERE deleted_at IS NULL;
CREATE INDEX learners_phone_trgm ON learners USING gin (phone gin_trgm_ops)     WHERE deleted_at IS NULL;
CREATE INDEX learners_status_idx ON learners (status) WHERE deleted_at IS NULL;

CREATE TABLE learner_addresses (
  /* TENANT */,
  id,
  learner_id        uuid NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  label             address_label NOT NULL DEFAULT 'home',
  line1             text NOT NULL, line2 text, landmark text,
  locality          text, city text NOT NULL DEFAULT 'Pune', state text NOT NULL DEFAULT 'Maharashtra',
  pincode           char(6) NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  latitude          numeric(9,6), longitude numeric(9,6),
  is_default_pickup boolean NOT NULL DEFAULT false,
  /* AUDIT */
);
CREATE UNIQUE INDEX learner_addresses_one_default_uq ON learner_addresses (learner_id) WHERE is_default_pickup;

CREATE TABLE guardians (
  /* TENANT */,
  id,
  user_id   uuid UNIQUE REFERENCES users(id),
  full_name text NOT NULL,
  phone     varchar(16) NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{7,14}$'),
  email     citext,
  /* AUDIT */, deleted_at timestamptz
);
CREATE UNIQUE INDEX guardians_phone_uq ON guardians (phone) WHERE deleted_at IS NULL;

CREATE TABLE learner_guardians (
  /* TENANT */,
  learner_id         uuid NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  guardian_id        uuid NOT NULL REFERENCES guardians(id) ON DELETE CASCADE,
  relationship       guardian_relationship NOT NULL,
  is_primary_contact boolean NOT NULL DEFAULT false,
  is_payer           boolean NOT NULL DEFAULT false,
  can_view_progress  boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (learner_id, guardian_id)
);

CREATE TABLE learner_documents (
  /* TENANT */,
  id,
  learner_id             uuid NOT NULL REFERENCES learners(id),
  document_type          document_type NOT NULL,
  file_id                uuid NOT NULL REFERENCES files(id),
  document_number_masked varchar(20),     -- e.g. "XXXX-XXXX-1234"; full Aadhaar is NEVER stored
  issued_on date, expires_on date,
  status                 document_status NOT NULL DEFAULT 'pending_review',
  verified_by            uuid REFERENCES users(id),
  verified_at            timestamptz,
  rejection_reason       text,
  /* AUDIT */,
  CHECK ((status = 'rejected') = (rejection_reason IS NOT NULL)),
  CHECK (status <> 'verified' OR verified_at IS NOT NULL)
);
CREATE INDEX learner_documents_learner_idx ON learner_documents (learner_id, document_type);
```

#### 6.4.5 Courses and enrollments

```sql
CREATE TABLE courses (
  /* TENANT */,
  id,
  code                       varchar(30) NOT NULL UNIQUE,     -- TWO_WHEELER, CAR_LEARNER, CAR_LICENCE, REFRESHER
  name                       text NOT NULL,
  description                text,
  vehicle_type               vehicle_type NOT NULL CHECK (vehicle_type <> 'simulator'),
  licence_class              licence_class,                   -- NULL for refresher
  pricing_model              course_pricing_model NOT NULL,
  price_paise                bigint NOT NULL CHECK (price_paise >= 0),   -- package price or per-session price
  extra_lesson_price_paise   bigint CHECK (extra_lesson_price_paise >= 0),
  lesson_duration_minutes    smallint NOT NULL CHECK (lesson_duration_minutes IN (30,45,60,90)),
  validity_days              smallint CHECK (validity_days > 0),          -- course must be used within
  min_age_years              smallint NOT NULL DEFAULT 18 CHECK (min_age_years BETWEEN 16 AND 21),
  requires_driving_licence   boolean NOT NULL DEFAULT false,              -- refresher
  is_active                  boolean NOT NULL DEFAULT true,
  sort_order                 smallint NOT NULL DEFAULT 0,
  /* AUDIT */, deleted_at timestamptz,
  CHECK (pricing_model = 'per_session' OR extra_lesson_price_paise IS NOT NULL)
);

CREATE TABLE course_price_history (         -- owner/manager can change prices at any time; history kept
  /* TENANT */,
  id,
  course_id                uuid NOT NULL REFERENCES courses(id),
  price_paise              bigint NOT NULL CHECK (price_paise >= 0),
  extra_lesson_price_paise bigint CHECK (extra_lesson_price_paise >= 0),
  prices_include_gst       boolean NOT NULL,
  effective_from           timestamptz NOT NULL DEFAULT now(),
  change_reason            text,
  changed_by               uuid NOT NULL REFERENCES users(id),
  UNIQUE (course_id, effective_from)
);
-- The course row holds the current values; every change writes a history row in the same tx.
-- Existing enrollments keep their snapshot (list_price_paise, extra_lesson_price_paise),
-- so a price change applies to new enrollments only.

CREATE TABLE course_components (
  /* TENANT */,
  id,
  course_id        uuid NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  component_type   course_component_type NOT NULL,
  quantity         smallint CHECK (quantity > 0),            -- NULL for flags (home_pickup)
  duration_minutes smallint CHECK (duration_minutes > 0),
  UNIQUE (course_id, component_type)
);

CREATE TABLE enrollments (
  /* TENANT */,
  id,
  code                     varchar(24) NOT NULL,              -- 'E-000123' from next_tenant_code(tenant, 'E'); UNIQUE (tenant_id, code)
  learner_id               uuid NOT NULL REFERENCES learners(id),
  course_id                uuid NOT NULL REFERENCES courses(id),
  status                   enrollment_status NOT NULL DEFAULT 'draft',
  source_enquiry_id        uuid REFERENCES enquiries(id),
  trial_lesson_id          uuid REFERENCES lessons(id),
  primary_instructor_id    uuid REFERENCES instructors(id),   -- continuity
  primary_vehicle_id       uuid REFERENCES vehicles(id),      -- "the car they practised in"
  pickup_address_id        uuid REFERENCES learner_addresses(id),
  -- price snapshot (course price may change later)
  list_price_paise         bigint NOT NULL CHECK (list_price_paise >= 0),
  discount_paise           bigint NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  net_price_paise          bigint GENERATED ALWAYS AS (list_price_paise - discount_paise) STORED,
  extra_lesson_price_paise bigint CHECK (extra_lesson_price_paise >= 0),
  discount_reason          text,
  payment_plan             payment_plan NOT NULL DEFAULT 'split_50_50',
  enrolled_at              timestamptz,
  starts_on                date,
  valid_until              date,
  completed_at             timestamptz,
  cancelled_at             timestamptz, cancellation_reason text,
  version                  integer NOT NULL DEFAULT 1,
  /* AUDIT */,
  CHECK (discount_paise <= list_price_paise),
  CHECK (discount_paise = 0 OR discount_reason IS NOT NULL),
  CHECK (status = 'draft' OR enrolled_at IS NOT NULL),
  CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);
CREATE UNIQUE INDEX enrollments_one_open_per_course_uq ON enrollments (learner_id, course_id)
  WHERE status IN ('draft','active','on_hold');
CREATE INDEX enrollments_learner_idx ON enrollments (learner_id);

CREATE TABLE enrollment_entitlements (      -- snapshot of course_components at enrollment
  /* TENANT */,
  id,
  enrollment_id    uuid NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  component_type   course_component_type NOT NULL,
  quantity_total   smallint CHECK (quantity_total >= 0),
  duration_minutes smallint,
  UNIQUE (enrollment_id, component_type)
);

CREATE TABLE enrollment_agreements (
  /* TENANT */,
  id,
  enrollment_id         uuid NOT NULL UNIQUE REFERENCES enrollments(id),
  template_version      varchar(20) NOT NULL,
  content_sha256        char(64) NOT NULL,     -- hash of the exact text shown to the signer
  status                agreement_status NOT NULL DEFAULT 'pending',
  signer_name           text,
  signer_relation       signer_relation,
  guardian_id           uuid REFERENCES guardians(id),
  signature_file_id     uuid REFERENCES files(id),
  signed_pdf_file_id    uuid REFERENCES files(id),
  signed_at             timestamptz,
  signer_ip             inet,
  signer_user_agent     text,
  otp_verified          boolean NOT NULL DEFAULT false,
  /* AUDIT */,
  CHECK (status <> 'signed' OR (signed_at IS NOT NULL AND signature_file_id IS NOT NULL AND signer_name IS NOT NULL)),
  CHECK (signer_relation IS DISTINCT FROM 'guardian' OR guardian_id IS NOT NULL)
);

CREATE TABLE enrollment_installments (       -- "half on joining, rest before test"
  /* TENANT */,
  id,
  enrollment_id uuid NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  sequence_no   smallint NOT NULL CHECK (sequence_no > 0),
  label         text NOT NULL,
  due_trigger   installment_trigger NOT NULL,
  due_date      date,                          -- set when the trigger event is scheduled (e.g. DL test booked)
  amount_paise  bigint NOT NULL CHECK (amount_paise > 0),
  status        installment_status NOT NULL DEFAULT 'upcoming',
  invoice_id    uuid REFERENCES invoices(id),
  /* AUDIT */,
  UNIQUE (enrollment_id, sequence_no),
  CHECK (due_trigger <> 'fixed_date' OR due_date IS NOT NULL)
);
```

#### 6.4.6 Scheduling (the double-booking guarantee lives here)

```sql
CREATE TABLE lessons (
  /* TENANT */,
  id,
  lesson_type         lesson_type NOT NULL,
  status              lesson_status NOT NULL DEFAULT 'scheduled',
  learner_id          uuid NOT NULL REFERENCES learners(id),
  enrollment_id       uuid REFERENCES enrollments(id),           -- NULL only for trials
  enquiry_id          uuid REFERENCES enquiries(id),             -- trials
  rto_test_id         uuid REFERENCES rto_tests(id),             -- test-day lessons
  instructor_id       uuid NOT NULL REFERENCES instructors(id),
  vehicle_id          uuid NOT NULL REFERENCES vehicles(id),     -- simulator sessions use a 'simulator' vehicle
  starts_at           timestamptz NOT NULL,
  ends_at             timestamptz NOT NULL,
  during              tstzrange GENERATED ALWAYS AS (tstzrange(starts_at, ends_at, '[)')) STORED,
  pickup_required     boolean NOT NULL DEFAULT false,
  pickup_address_id   uuid REFERENCES learner_addresses(id),
  billing_status      lesson_billing_status NOT NULL,
  unit_price_paise    bigint CHECK (unit_price_paise >= 0),      -- snapshot for billable lessons
  consumption_waived  boolean NOT NULL DEFAULT false,            -- staff forgave a late cancellation
  booking_channel     booking_channel NOT NULL,
  booked_by           uuid REFERENCES users(id),
  cancelled_at        timestamptz,
  cancelled_by        uuid REFERENCES users(id),
  cancellation_actor  cancellation_actor,
  cancellation_reason cancellation_reason,
  cancellation_note   text,
  started_at          timestamptz,
  completed_at        timestamptz,
  start_odometer_km   integer CHECK (start_odometer_km >= 0),
  end_odometer_km     integer,
  version             integer NOT NULL DEFAULT 1,
  /* AUDIT */,
  CHECK (ends_at > starts_at AND ends_at - starts_at <= interval '3 hours'),
  CHECK ((lesson_type = 'trial') = (enrollment_id IS NULL)),
  CHECK ((lesson_type = 'test_day') = (rto_test_id IS NOT NULL)),
  CHECK (NOT pickup_required OR pickup_address_id IS NOT NULL),
  CHECK ((status IN ('cancelled','late_cancelled')) = (cancelled_at IS NOT NULL AND cancellation_actor IS NOT NULL)),
  CHECK (status <> 'late_cancelled' OR cancellation_actor IN ('learner','guardian')),  -- school-side cancels never count
  CHECK (status <> 'completed' OR completed_at IS NOT NULL),
  CHECK (billing_status <> 'billable' OR unit_price_paise IS NOT NULL),
  CHECK (end_odometer_km IS NULL OR end_odometer_km >= start_odometer_km)
);
CREATE INDEX lessons_learner_time_idx    ON lessons (learner_id, starts_at);
CREATE INDEX lessons_instructor_time_idx ON lessons (instructor_id, starts_at);
CREATE INDEX lessons_vehicle_time_idx    ON lessons (vehicle_id, starts_at);
CREATE INDEX lessons_enrollment_idx      ON lessons (enrollment_id) WHERE enrollment_id IS NOT NULL;
CREATE INDEX lessons_vehicle_during_gist ON lessons USING gist (vehicle_id, during);   -- fine tracing: "who had Car 7 at 08:42?"
CREATE INDEX lessons_upcoming_idx        ON lessons (starts_at) WHERE status = 'scheduled';

-- One row per (blocked resource, blocking thing). Every conflict check in the system resolves here.
CREATE TABLE resource_reservations (
  /* TENANT */,
  id,
  instructor_id       uuid REFERENCES instructors(id),
  vehicle_id          uuid REFERENCES vehicles(id),
  learner_id          uuid REFERENCES learners(id),
  during              tstzrange NOT NULL,
  source              reservation_source NOT NULL,
  lesson_id           uuid REFERENCES lessons(id) ON DELETE CASCADE,
  class_session_id    uuid REFERENCES class_sessions(id) ON DELETE CASCADE,
  instructor_leave_id uuid REFERENCES instructor_leaves(id) ON DELETE CASCADE,
  vehicle_service_id  uuid REFERENCES vehicle_service_records(id) ON DELETE CASCADE,
  vehicle_incident_id uuid REFERENCES vehicle_incidents(id) ON DELETE CASCADE,
  is_active           boolean NOT NULL DEFAULT true,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(instructor_id, vehicle_id, learner_id) = 1),
  CHECK (num_nonnulls(lesson_id, class_session_id, instructor_leave_id, vehicle_service_id, vehicle_incident_id) = 1),
  CHECK ((source = 'lesson')           = (lesson_id IS NOT NULL)),
  CHECK ((source = 'class_session')    = (class_session_id IS NOT NULL)),
  CHECK ((source = 'instructor_leave') = (instructor_leave_id IS NOT NULL)),
  CHECK ((source = 'vehicle_service')  = (vehicle_service_id IS NOT NULL)),
  CHECK ((source = 'vehicle_incident') = (vehicle_incident_id IS NOT NULL)),
  CHECK (NOT isempty(during) AND NOT lower_inf(during)),
  CHECK (NOT upper_inf(during) OR source IN ('instructor_leave','vehicle_service','vehicle_incident')), -- open-ended downtime allowed
  CONSTRAINT no_instructor_double_booking EXCLUDE USING gist (instructor_id WITH =, during WITH &&)
    WHERE (is_active AND instructor_id IS NOT NULL),
  CONSTRAINT no_vehicle_double_booking    EXCLUDE USING gist (vehicle_id WITH =, during WITH &&)
    WHERE (is_active AND vehicle_id IS NOT NULL),
  CONSTRAINT no_learner_double_booking    EXCLUDE USING gist (learner_id WITH =, during WITH &&)
    WHERE (is_active AND learner_id IS NOT NULL)
);
CREATE INDEX resource_reservations_lesson_idx ON resource_reservations (lesson_id) WHERE lesson_id IS NOT NULL;
CREATE INDEX resource_reservations_during_gist ON resource_reservations USING gist (during) WHERE is_active;

CREATE TABLE lesson_events (                 -- lesson history: who moved what, when, why
  /* TENANT */,
  id,
  lesson_id     uuid NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  event_type    lesson_event_type NOT NULL,
  actor_user_id uuid REFERENCES users(id),
  from_value    jsonb, to_value jsonb,
  reason        text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lesson_events_lesson_idx ON lesson_events (lesson_id, created_at);

CREATE TABLE class_sessions (                -- group classes: theory, road signs
  /* TENANT */,
  id,
  class_type    class_type NOT NULL,
  title         text NOT NULL,
  instructor_id uuid NOT NULL REFERENCES instructors(id),
  starts_at     timestamptz NOT NULL,
  ends_at       timestamptz NOT NULL CHECK (ends_at > starts_at),
  capacity      smallint NOT NULL CHECK (capacity BETWEEN 1 AND 60),
  location      text,
  status        class_session_status NOT NULL DEFAULT 'scheduled',
  /* AUDIT */
);

CREATE TABLE class_attendances (
  /* TENANT */,
  class_session_id uuid NOT NULL REFERENCES class_sessions(id) ON DELETE CASCADE,
  learner_id       uuid NOT NULL REFERENCES learners(id),
  enrollment_id    uuid NOT NULL REFERENCES enrollments(id),
  status           attendance_status NOT NULL DEFAULT 'registered',
  marked_by        uuid REFERENCES users(id),
  marked_at        timestamptz,
  PRIMARY KEY (class_session_id, learner_id)
);

CREATE TABLE disruptions (                   -- "instructor called in sick", "Car 7 won't start"
  /* TENANT */,
  id,
  disruption_type     disruption_type NOT NULL,
  status              disruption_status NOT NULL DEFAULT 'open',
  instructor_leave_id uuid REFERENCES instructor_leaves(id),
  vehicle_incident_id uuid REFERENCES vehicle_incidents(id),
  window_range        tstzrange NOT NULL,
  summary             text,
  resolved_at         timestamptz,
  /* AUDIT */,
  CHECK (num_nonnulls(instructor_leave_id, vehicle_incident_id) <= 1)
);

CREATE TABLE disruption_impacts (
  /* TENANT */,
  disruption_id uuid NOT NULL REFERENCES disruptions(id) ON DELETE CASCADE,
  lesson_id     uuid NOT NULL REFERENCES lessons(id),
  resolution    impact_resolution NOT NULL DEFAULT 'pending',
  suggestion    jsonb,                          -- proposed instructor/vehicle/time
  learner_notified_at timestamptz,
  resolved_by   uuid REFERENCES users(id),
  resolved_at   timestamptz,
  PRIMARY KEY (disruption_id, lesson_id)
);
```

> **Why a reservation table?** An exclusion constraint can't span two tables. Lessons, group classes, approved leave and vehicle downtime all write rows here, so one set of constraints guarantees: no instructor, vehicle or learner is ever double-booked, and nobody can be booked during approved leave or vehicle downtime, even under concurrent requests at 7 AM. SQLSTATE `23P01` maps to HTTP `409 SLOT_CONFLICT`.

#### 6.4.7 Progress and assessments

```sql
CREATE TABLE skills (                        -- tenant_id NULL = platform library (~12 car, ~8 scooter skills) visible to every school;
  id,                                          -- a school may add its own (tenant_id = its id). RLS: SELECT NULL or own; write own only.
  tenant_id        uuid REFERENCES tenants(id),
  code             varchar(40) NOT NULL UNIQUE,   -- car.hill_start, car.reverse_parking, scooter.balance…
  name             text NOT NULL,
  category         skill_category NOT NULL,
  vehicle_type     vehicle_type NOT NULL,
  is_core_for_test boolean NOT NULL DEFAULT false,
  sort_order       smallint NOT NULL DEFAULT 0,
  description      text,
  is_active        boolean NOT NULL DEFAULT true
);

CREATE TABLE lesson_reports (
  /* TENANT */,
  id,
  lesson_id                 uuid NOT NULL UNIQUE REFERENCES lessons(id),
  instructor_id             uuid NOT NULL REFERENCES instructors(id),
  client_generated_id       uuid NOT NULL UNIQUE,        -- idempotent offline sync
  summary                   text,
  overall_rating            smallint NOT NULL CHECK (overall_rating BETWEEN 1 AND 5),
  learner_confidence        smallint CHECK (learner_confidence BETWEEN 1 AND 5),
  focus_next_lesson         text,
  recommends_test_readiness boolean NOT NULL DEFAULT false,
  visible_to_learner        boolean NOT NULL DEFAULT true,
  submitted_at              timestamptz NOT NULL DEFAULT now(),
  /* AUDIT */
);

CREATE TABLE lesson_skill_assessments (
  /* TENANT */,
  lesson_report_id uuid NOT NULL REFERENCES lesson_reports(id) ON DELETE CASCADE,
  skill_id         uuid NOT NULL REFERENCES skills(id),
  level            skill_level NOT NULL,
  notes            text,
  PRIMARY KEY (lesson_report_id, skill_id)
);

CREATE TABLE questions (                     -- same pattern: platform question bank (NULL) + school-specific questions
  id,
  tenant_id     uuid REFERENCES tenants(id),
  category      question_category NOT NULL,
  language      preferred_language NOT NULL DEFAULT 'en',
  question_text text NOT NULL,
  image_file_id uuid REFERENCES files(id),     -- road-sign images
  explanation   text,
  difficulty    smallint NOT NULL DEFAULT 2 CHECK (difficulty BETWEEN 1 AND 3),
  is_active     boolean NOT NULL DEFAULT true,
  /* AUDIT */
);

CREATE TABLE question_options (
  id,
  tenant_id   uuid REFERENCES tenants(id),         -- copied from the question; NULL for platform questions
  question_id uuid NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  option_text text NOT NULL,
  is_correct  boolean NOT NULL DEFAULT false,
  sort_order  smallint NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX question_options_one_correct_uq ON question_options (question_id) WHERE is_correct;

CREATE TABLE practice_attempts (
  /* TENANT */,
  id,
  learner_id     uuid NOT NULL REFERENCES learners(id),
  mode           practice_mode NOT NULL,
  category       question_category,
  question_count smallint NOT NULL CHECK (question_count > 0),
  pass_mark      smallint CHECK (pass_mark BETWEEN 1 AND question_count),
  status         practice_attempt_status NOT NULL DEFAULT 'in_progress',
  started_at     timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz NOT NULL,
  submitted_at   timestamptz,
  score          smallint CHECK (score BETWEEN 0 AND question_count),
  passed         boolean,
  CHECK (mode <> 'category_practice' OR category IS NOT NULL),
  CHECK ((status = 'submitted') = (submitted_at IS NOT NULL AND score IS NOT NULL))
);
CREATE INDEX practice_attempts_learner_idx ON practice_attempts (learner_id, started_at DESC);

CREATE TABLE practice_attempt_answers (
  /* TENANT */,
  attempt_id         uuid NOT NULL REFERENCES practice_attempts(id) ON DELETE CASCADE,
  question_id        uuid NOT NULL REFERENCES questions(id),
  position           smallint NOT NULL,
  selected_option_id uuid REFERENCES question_options(id),
  is_correct         boolean,
  answered_at        timestamptz,
  PRIMARY KEY (attempt_id, question_id),
  UNIQUE (attempt_id, position)
);
```

#### 6.4.8 Licensing

```sql
CREATE TABLE licences (                      -- LLs and DLs, from us or held already (refresher learners)
  /* TENANT */,
  id,
  learner_id      uuid NOT NULL REFERENCES learners(id),
  kind            licence_kind NOT NULL,
  classes         licence_class[] NOT NULL CHECK (cardinality(classes) > 0),
  licence_number  varchar(30) NOT NULL,
  issued_on       date NOT NULL,
  expires_on      date NOT NULL CHECK (expires_on > issued_on),
  issuing_rto     text,
  status          licence_status NOT NULL DEFAULT 'active',
  source          licence_source NOT NULL,
  file_id         uuid REFERENCES files(id),
  /* AUDIT */,
  UNIQUE (kind, licence_number)
);
CREATE INDEX licences_expiry_active_idx ON licences (expires_on) WHERE status = 'active';

CREATE TABLE licence_journeys (              -- one per learner per licence class: documents → licence issued
  /* TENANT */,
  id,
  learner_id            uuid NOT NULL REFERENCES learners(id),
  enrollment_id         uuid REFERENCES enrollments(id),
  licence_class         licence_class NOT NULL,
  stage                 licence_stage NOT NULL DEFAULT 'documents_pending',
  ll_application_number varchar(40),
  dl_application_number varchar(40),
  learner_licence_id    uuid REFERENCES licences(id),
  driving_licence_id    uuid REFERENCES licences(id),
  assigned_staff_id     uuid REFERENCES users(id),
  stage_changed_at      timestamptz NOT NULL DEFAULT now(),
  notes                 text,
  /* AUDIT */,
  CHECK (stage NOT IN ('ll_issued','dl_test_booked','dl_test_failed','dl_test_passed','dl_issued') OR learner_licence_id IS NOT NULL),
  CHECK (stage <> 'dl_issued' OR driving_licence_id IS NOT NULL)
);
CREATE UNIQUE INDEX licence_journeys_open_uq ON licence_journeys (learner_id, licence_class)
  WHERE stage NOT IN ('dl_issued','withdrawn');
CREATE INDEX licence_journeys_stage_idx ON licence_journeys (stage);

CREATE TABLE licence_journey_events (
  /* TENANT */,
  id,
  journey_id uuid NOT NULL REFERENCES licence_journeys(id) ON DELETE CASCADE,
  from_stage licence_stage, to_stage licence_stage NOT NULL,
  note       text,
  changed_by uuid REFERENCES users(id),
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rto_tests (
  /* TENANT */,
  id,
  journey_id         uuid NOT NULL REFERENCES licence_journeys(id),
  test_type          rto_test_type NOT NULL,
  attempt_number     smallint NOT NULL CHECK (attempt_number >= 1),
  scheduled_at       timestamptz NOT NULL,
  rto_office         text NOT NULL DEFAULT 'RTO Pune',
  slot_reference     varchar(40),
  vehicle_id         uuid REFERENCES vehicles(id),          -- DL test: the practised car
  result             rto_test_result NOT NULL DEFAULT 'scheduled',
  result_recorded_at timestamptz,
  remarks            text,
  /* AUDIT */,
  UNIQUE (journey_id, test_type, attempt_number),
  CHECK ((result IN ('passed','failed','absent')) = (result_recorded_at IS NOT NULL)),
  CHECK (test_type <> 'dl_driving_test' OR vehicle_id IS NOT NULL)
);
CREATE INDEX rto_tests_scheduled_idx ON rto_tests (scheduled_at) WHERE result = 'scheduled';
-- TRIGGER enforce_dl_test_window (see §6.6)
```

#### 6.4.9 Billing (GST)

```sql
CREATE TABLE document_sequences (            -- gap-free numbering per tenant, per series, per financial year
  /* TENANT */,
  series         varchar(10) NOT NULL,        -- 'INV', 'RCT', 'CN' (statutory) and 'ENQ', 'L', 'E' (human codes, FY = 'ALL')
  financial_year char(7) NOT NULL,            -- '2026-27'
  last_value     integer NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, series, financial_year)
);
-- next number: UPDATE document_sequences SET last_value = last_value + 1 WHERE tenant_id = … AND series = … RETURNING last_value
-- (row lock, inside the issuing tx). Wrapped in the SQL function next_tenant_code(tenant_id, series, fy).

CREATE TABLE invoices (
  /* TENANT */,
  id,
  invoice_number           varchar(30),                    -- <invoice_prefix>/2026-27/INV/000123, assigned on issue; UNIQUE (tenant_id, invoice_number)
  financial_year           char(7),
  learner_id               uuid NOT NULL REFERENCES learners(id),
  enrollment_id            uuid REFERENCES enrollments(id),
  status                   invoice_status NOT NULL DEFAULT 'draft',
  bill_to_name             text NOT NULL,
  bill_to_phone            varchar(16),
  bill_to_address          text,
  bill_to_gstin            varchar(15),
  place_of_supply_state    char(2) NOT NULL,                 -- defaults to tenant_profile.state_code; learner's state if different
  issue_date               date,
  due_date                 date,
  taxable_value_paise      bigint NOT NULL DEFAULT 0 CHECK (taxable_value_paise >= 0),
  cgst_paise               bigint NOT NULL DEFAULT 0 CHECK (cgst_paise >= 0),
  sgst_paise               bigint NOT NULL DEFAULT 0 CHECK (sgst_paise >= 0),
  igst_paise               bigint NOT NULL DEFAULT 0 CHECK (igst_paise >= 0),
  non_taxable_paise        bigint NOT NULL DEFAULT 0 CHECK (non_taxable_paise >= 0),   -- government fees (pure agent)
  round_off_paise          bigint NOT NULL DEFAULT 0 CHECK (round_off_paise BETWEEN -99 AND 99),
  total_paise              bigint NOT NULL DEFAULT 0 CHECK (total_paise >= 0),
  amount_paid_paise        bigint NOT NULL DEFAULT 0 CHECK (amount_paid_paise >= 0),
  balance_paise            bigint GENERATED ALWAYS AS (total_paise - amount_paid_paise) STORED,
  pdf_file_id              uuid REFERENCES files(id),
  notes                    text,
  issued_at                timestamptz, issued_by uuid REFERENCES users(id),
  voided_at                timestamptz, void_reason text,
  version                  integer NOT NULL DEFAULT 1,
  /* AUDIT */,
  CHECK (total_paise = taxable_value_paise + cgst_paise + sgst_paise + igst_paise + non_taxable_paise + round_off_paise),
  CHECK (amount_paid_paise <= total_paise),
  CHECK (status = 'draft' OR (invoice_number IS NOT NULL AND issue_date IS NOT NULL AND issued_at IS NOT NULL)),
  CHECK ((status = 'void') = (voided_at IS NOT NULL)),
  CHECK (igst_paise = 0 OR (cgst_paise = 0 AND sgst_paise = 0))
);
CREATE INDEX invoices_learner_idx ON invoices (learner_id, issue_date DESC);
CREATE INDEX invoices_outstanding_idx ON invoices (due_date) WHERE status IN ('issued','partially_paid');
-- TRIGGER invoices_immutable_after_issue (see §6.6)

CREATE TABLE invoice_lines (
  /* TENANT */,
  id,
  invoice_id          uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  line_type           invoice_line_type NOT NULL,
  description         text NOT NULL,
  sac_code            varchar(8),
  quantity            numeric(10,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price_paise    bigint NOT NULL CHECK (unit_price_paise >= 0),
  discount_paise      bigint NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  tax_treatment       tax_treatment NOT NULL,
  gst_rate_bps        integer NOT NULL DEFAULT 0 CHECK (gst_rate_bps IN (0,500,1200,1800,2800)),
  taxable_value_paise bigint NOT NULL CHECK (taxable_value_paise >= 0),
  cgst_paise          bigint NOT NULL DEFAULT 0, sgst_paise bigint NOT NULL DEFAULT 0, igst_paise bigint NOT NULL DEFAULT 0,
  line_total_paise    bigint NOT NULL CHECK (line_total_paise >= 0),
  enrollment_id       uuid REFERENCES enrollments(id),
  lesson_id           uuid REFERENCES lessons(id),
  licence_journey_id  uuid REFERENCES licence_journeys(id),
  traffic_fine_id     uuid REFERENCES traffic_fines(id),
  sort_order          smallint NOT NULL DEFAULT 0,
  CHECK (tax_treatment = 'taxable' OR (gst_rate_bps = 0 AND cgst_paise = 0 AND sgst_paise = 0 AND igst_paise = 0)),
  CHECK (line_type <> 'government_fee' OR tax_treatment = 'pure_agent'),
  CHECK (line_total_paise = taxable_value_paise + cgst_paise + sgst_paise + igst_paise)
);
CREATE UNIQUE INDEX invoice_lines_lesson_uq ON invoice_lines (lesson_id) WHERE lesson_id IS NOT NULL;  -- a lesson is billed once

CREATE TABLE payments (
  /* TENANT */,
  id,
  receipt_number    varchar(30) NOT NULL,              -- <invoice_prefix>/2026-27/RCT/000045; UNIQUE (tenant_id, receipt_number)
  learner_id        uuid NOT NULL REFERENCES learners(id),
  payer_name        text NOT NULL,
  payer_guardian_id uuid REFERENCES guardians(id),
  method            payment_method NOT NULL,
  status            payment_status NOT NULL DEFAULT 'completed',
  amount_paise      bigint NOT NULL CHECK (amount_paise > 0),
  refunded_paise    bigint NOT NULL DEFAULT 0 CHECK (refunded_paise >= 0),
  received_at       timestamptz NOT NULL DEFAULT now(),
  reference         varchar(80),                        -- UPI ref, card last 4, cheque no
  gateway_payment_id varchar(80) UNIQUE,
  received_by       uuid REFERENCES users(id),
  idempotency_key   varchar(80) UNIQUE,
  notes             text,
  /* AUDIT */,
  CHECK (refunded_paise <= amount_paise),
  CHECK (method <> 'upi' OR status <> 'completed' OR reference IS NOT NULL)
);
CREATE INDEX payments_received_idx ON payments (received_at);
CREATE INDEX payments_learner_idx  ON payments (learner_id, received_at DESC);

CREATE TABLE payment_allocations (           -- one payment can settle several invoices and vice versa
  /* TENANT */,
  id,
  payment_id   uuid NOT NULL REFERENCES payments(id),
  invoice_id   uuid NOT NULL REFERENCES invoices(id),
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   uuid REFERENCES users(id),
  UNIQUE (payment_id, invoice_id)
);
-- service keeps invoices.amount_paid_paise/status in sync in the same tx; a deferred constraint trigger asserts
-- SUM(allocations by payment) <= payment.amount_paise - refunded_paise.

CREATE TABLE credit_notes (
  /* TENANT */,
  id,
  credit_note_number  varchar(30) NOT NULL UNIQUE,
  invoice_id          uuid NOT NULL REFERENCES invoices(id),
  reason              text NOT NULL,
  taxable_value_paise bigint NOT NULL CHECK (taxable_value_paise >= 0),
  cgst_paise bigint NOT NULL DEFAULT 0, sgst_paise bigint NOT NULL DEFAULT 0, igst_paise bigint NOT NULL DEFAULT 0,
  non_taxable_paise   bigint NOT NULL DEFAULT 0,
  total_paise         bigint NOT NULL CHECK (total_paise > 0),
  issued_at           timestamptz NOT NULL DEFAULT now(),
  issued_by           uuid REFERENCES users(id),
  pdf_file_id         uuid REFERENCES files(id)
);

CREATE TABLE refunds (
  /* TENANT */,
  id,
  payment_id     uuid NOT NULL REFERENCES payments(id),
  credit_note_id uuid REFERENCES credit_notes(id),
  amount_paise   bigint NOT NULL CHECK (amount_paise > 0),
  method         payment_method NOT NULL,
  reference      varchar(80),
  reason         text NOT NULL,
  refunded_at    timestamptz NOT NULL DEFAULT now(),
  processed_by   uuid REFERENCES users(id)
);
```

#### 6.4.10 Payroll

```sql
CREATE TABLE payroll_periods (
  /* TENANT */,
  id,
  period_start date NOT NULL,
  period_end   date NOT NULL CHECK (period_end >= period_start),
  status       payroll_period_status NOT NULL DEFAULT 'draft',
  finalized_at timestamptz, finalized_by uuid REFERENCES users(id),
  /* AUDIT */,
  EXCLUDE USING gist (tenant_id WITH =, daterange(period_start, period_end, '[]') WITH &&)
);

CREATE TABLE payroll_entries (
  /* TENANT */,
  id,
  period_id          uuid NOT NULL REFERENCES payroll_periods(id),
  instructor_id      uuid NOT NULL REFERENCES instructors(id),
  minutes_taught     integer NOT NULL DEFAULT 0 CHECK (minutes_taught >= 0),
  gross_paise        bigint NOT NULL DEFAULT 0,
  adjustments_paise  bigint NOT NULL DEFAULT 0,             -- bonus − deductions
  net_paise          bigint GENERATED ALWAYS AS (gross_paise + adjustments_paise) STORED,
  paid_at            timestamptz, payment_reference varchar(80),
  payslip_file_id    uuid REFERENCES files(id),
  /* AUDIT */,
  UNIQUE (period_id, instructor_id)
);

CREATE TABLE payroll_entry_lines (
  /* TENANT */,
  id,
  entry_id            uuid NOT NULL REFERENCES payroll_entries(id) ON DELETE CASCADE,
  line_type           payroll_line_type NOT NULL,
  lesson_id           uuid REFERENCES lessons(id),
  class_session_id    uuid REFERENCES class_sessions(id),
  minutes             integer CHECK (minutes >= 0),
  rate_per_hour_paise bigint CHECK (rate_per_hour_paise >= 0),
  amount_paise        bigint NOT NULL,                       -- negative for deductions
  description         text NOT NULL,
  CHECK (line_type <> 'lesson' OR lesson_id IS NOT NULL),
  CHECK (line_type <> 'class_session' OR class_session_id IS NOT NULL)
);
CREATE UNIQUE INDEX payroll_lines_lesson_uq ON payroll_entry_lines (lesson_id) WHERE lesson_id IS NOT NULL;   -- never pay a lesson twice
CREATE UNIQUE INDEX payroll_lines_class_uq  ON payroll_entry_lines (class_session_id) WHERE class_session_id IS NOT NULL;
```

#### 6.4.11 Notifications, reviews, platform

```sql
CREATE TABLE notifications (
  /* TENANT */,
  id,
  user_id             uuid REFERENCES users(id),             -- NULL → SMS/WhatsApp to a phone (learner without app)
  recipient_phone     varchar(16),
  channel             notification_channel NOT NULL,
  type                notification_type NOT NULL,
  title               text NOT NULL,
  body                text NOT NULL,
  data                jsonb NOT NULL DEFAULT '{}',           -- deep-link target, ids
  status              notification_status NOT NULL DEFAULT 'queued',
  dedupe_key          varchar(120) UNIQUE,                   -- 'lesson_reminder:<lessonId>:sms' → never sent twice
  scheduled_for       timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz, read_at timestamptz,
  provider_message_id varchar(120),
  failure_reason      text,
  attempts            smallint NOT NULL DEFAULT 0,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR recipient_phone IS NOT NULL)
);
CREATE INDEX notifications_inbox_idx ON notifications (user_id, created_at DESC) WHERE channel = 'in_app';
CREATE INDEX notifications_unread_idx ON notifications (user_id) WHERE channel = 'in_app' AND read_at IS NULL;

CREATE TABLE push_subscriptions (
  /* TENANT */,
  id,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint     text NOT NULL UNIQUE,
  p256dh       text NOT NULL,
  auth         text NOT NULL,
  user_agent   text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);

CREATE TABLE notification_preferences (
  /* TENANT */,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type    notification_type NOT NULL,
  channel notification_channel NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  PRIMARY KEY (user_id, type, channel)
);

CREATE TABLE reviews (
  /* TENANT */,
  id,
  learner_id    uuid NOT NULL REFERENCES learners(id),
  enrollment_id uuid NOT NULL UNIQUE REFERENCES enrollments(id),
  rating        smallint CHECK (rating BETWEEN 1 AND 5),
  comment       text,
  is_public     boolean NOT NULL DEFAULT false,
  requested_at  timestamptz NOT NULL DEFAULT now(),
  submitted_at  timestamptz,
  CHECK ((submitted_at IS NULL) = (rating IS NULL))
);

CREATE TABLE outbox_events (                 -- transactional outbox → pg-boss
  id           bigserial PRIMARY KEY,
  /* TENANT */,
  event_type   varchar(80) NOT NULL,         -- 'lesson.cancelled', 'vehicle.breakdown_reported', …
  aggregate_id uuid NOT NULL,
  payload      jsonb NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  attempts     smallint NOT NULL DEFAULT 0,
  last_error   text
);
CREATE INDEX outbox_unprocessed_idx ON outbox_events (id) WHERE processed_at IS NULL;

CREATE TABLE idempotency_keys (              -- for POST /lessons, /payments, /bookings
  /* TENANT */,
  key             varchar(80) NOT NULL,
  user_id         uuid NOT NULL REFERENCES users(id),
  method          varchar(8) NOT NULL,
  path            text NOT NULL,
  request_sha256  char(64) NOT NULL,
  response_status smallint,
  response_body   jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz NOT NULL,
  PRIMARY KEY (user_id, key)
);

CREATE TABLE audit_logs (                    -- tenant_id NULL = platform-level action (signup, suspend tenant)
  id            bigserial PRIMARY KEY,
  tenant_id     uuid REFERENCES tenants(id),
  actor_user_id uuid REFERENCES users(id),
  action        audit_action NOT NULL,
  entity_type   varchar(60) NOT NULL,
  entity_id     uuid,
  changes       jsonb,                       -- {field: [old, new]}; secrets redacted
  request_id    varchar(40),
  ip            inet,
  user_agent    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX audit_logs_actor_idx  ON audit_logs (actor_user_id, created_at DESC);
```

pg-boss creates and owns its own schema (`pgboss`).

### 6.5 Views (read models)

```sql
-- Course countdown: "12 of 20 used, 3 booked, 5 left"
CREATE VIEW v_enrollment_usage AS
SELECT ee.enrollment_id, ee.component_type, ee.quantity_total,
       count(l.id) FILTER (WHERE l.status IN ('completed','late_cancelled','no_show') AND NOT l.consumption_waived) AS consumed,
       count(l.id) FILTER (WHERE l.status IN ('scheduled','in_progress'))                                         AS booked,
       ee.quantity_total
         - count(l.id) FILTER (WHERE l.status IN ('completed','late_cancelled','no_show') AND NOT l.consumption_waived)
         - count(l.id) FILTER (WHERE l.status IN ('scheduled','in_progress'))                                     AS remaining
FROM enrollment_entitlements ee
LEFT JOIN lessons l
  ON l.enrollment_id = ee.enrollment_id
 AND l.billing_status = 'included'
 AND ( (ee.component_type = 'practical_lesson'  AND l.lesson_type IN ('practical'))
    OR (ee.component_type = 'simulator_session' AND l.lesson_type = 'simulator') )
WHERE ee.component_type IN ('practical_lesson','simulator_session')
GROUP BY ee.enrollment_id, ee.component_type, ee.quantity_total;

-- Progress at a glance: latest level per learner per skill
CREATE VIEW v_learner_skill_progress AS
SELECT DISTINCT ON (l.learner_id, a.skill_id)
       l.learner_id, a.skill_id, a.level, r.instructor_id, r.submitted_at AS assessed_at
FROM lesson_skill_assessments a
JOIN lesson_reports r ON r.id = a.lesson_report_id
JOIN lessons l        ON l.id = r.lesson_id
ORDER BY l.learner_id, a.skill_id, r.submitted_at DESC;
```

Other views (defined in the same custom migration):

| View | Purpose |
|---|---|
| `v_learner_balances` | Total invoiced, paid, outstanding per learner (dues list) |
| `v_dues_ageing` | Outstanding by 0–30 / 31–60 / 60+ days |
| `v_licence_pipeline` | Journey stage + LL issued/expiry + DL eligible-from date + next test per learner |
| `v_expiring_items` | Union of LL expiries, vehicle documents, services due (date or km), instructor DL expiry |
| `v_vehicle_costs_monthly` | Fuel + service + document costs + school-liable fines per vehicle per month; km driven; cost/km |
| `v_vehicle_breakdowns` | Breakdown count, downtime hours, last 90 days, per vehicle |
| `v_first_attempt_pass_rate` | DL/LL first attempts passed ÷ decided first attempts, by month and course |
| `v_enquiry_funnel` | Enquiries → trials → enrollments by source and month |
| `v_instructor_hours` | Taught minutes (completed + no-show + late-cancelled) vs. rostered minutes |
| `v_readiness` | LL readiness (last N mock tests) and DL readiness (core skills ≥ competent + instructor flag) |
| `v_tenant_usage` | Per school: active vehicles, active instructors, active learners vs plan limits and overrides (limit enforcement + platform dashboard) |

There is **no materialized view**: Postgres does not apply RLS to them, so they would leak across schools. `v_daily_revenue` and `v_daily_collections` are plain security-invoker views; if volume ever needs a rollup, use a table with RLS refreshed by a job.

### 6.6 Triggers and DB functions

| Trigger | Table | Rule |
|---|---|---|
| `set_updated_at` | all mutable tables | `updated_at = now()` on UPDATE |
| `invoices_immutable_after_issue` | `invoices` | Once `status <> 'draft'`, money columns and lines can't change; only status, `amount_paid_paise`, void fields. Corrections = credit note |
| `invoice_lines_lock` | `invoice_lines` | Reject INSERT/UPDATE/DELETE if parent invoice is not draft |
| `enforce_dl_test_window` | `rto_tests` | For `dl_driving_test`: the school-timezone date of `scheduled_at` must be ≥ LL `issued_on + licence.ll_to_dl_min_days` and ≤ LL `expires_on`; re-test ≥ previous failed attempt + `licence.dl_retest_min_days`. Raises `check_violation` with code hint `DL_TEST_WINDOW` |
| `payment_allocations_within_payment` | `payment_allocations` | Deferred constraint trigger: allocations ≤ payment amount − refunds |
| `lessons_version_bump` | `lessons`, `invoices`, `enrollments` | `version = version + 1` on UPDATE (optimistic locking with `If-Match`) |
| `tenant_id_immutable` | all tenant tables | Reject any UPDATE that changes `tenant_id` |
| `last_owner_guard` | `membership_roles` | A school must always keep at least one active `owner`; deleting/demoting the last one fails |

### 6.7 Indexing and performance notes

- Data volume is small (≈30k lessons/year). No partitioning needed; `audit_logs` and `notifications` can be partitioned by month later.
- Availability for one day loads all active reservations in the operating window with one GiST range query (`during && tstzrange(dayStart, dayEnd)`), then computes slots in memory.
- Fuzzy search: `similarity()` on trigram indexes across learners + enquiries, limited to 20 results, under 50 ms.
- Every FK has an index (lint check in CI on the migration SQL).
- RLS adds `tenant_id = …` to every query. Tenant-wide list and report indexes lead with `tenant_id` (e.g. `(tenant_id, status, next_follow_up_at)`); lookups by uuid FK stay as written because they are already selective. If a very large school ever matters, partition the biggest tables by `hash(tenant_id)` later; no schema change in the API.

### 6.8 Migrations and seed

- SQL-first: migrations are plain `.sql` files in `backend/src/db/migrations`; forward-only, one transaction per file, checksummed (a merged file can never be edited). After a migration run `pnpm db:pull` to refresh `schema.generated.ts`. `0001–0003` and `0005` were generated once from this plan's DDL by `src/db/tools/gen-schema-sql.ts`; `0004`, `0006`, `0007`, `0008` are hand-written. Database roles, extensions and the `app` schema are created by `pnpm db:bootstrap` (admin connection), not by a migration.
- Table order in §6.4 is grouped by domain, not by dependency. Circular references (`enquiries ↔ learners`, `enrollments ↔ lessons`, `traffic_fines ↔ invoice_lines`) are created without the FK first and added with `ALTER TABLE … ADD CONSTRAINT` at the end of the initial migration.
- `pnpm db:migrate`, `pnpm db:seed` (reference data), `pnpm db:seed:demo` (a realistic demo month), `pnpm db:reset` (dev only, refuses if `NODE_ENV=production`).
- **Platform seed:** 3 plans (`starter`, `growth`, `scale`), one platform admin, the shared skills library (~12 car, ~8 scooter skills) and the practice-question bank (about 100 questions: road signs with images, rules, safety).
- **FirstGear reference tenant** (created through `provisionTenant()`, so the seed also tests onboarding): slug `firstgear`, plan `scale`, 12 dual-control cars (`Car 1`–`Car 12`), 6 scooters, 2 simulators, 10 instructors (at least 3 women) with qualifications, rates and morning/evening rosters, and one user per role for login.
- **Demo seed:** a **second, small school** (`roadstar`, plan `starter`, 5 cars (the plan's vehicle cap), 2 instructors, a dozen learners) used to prove isolation and the plan-limit message; and for FirstGear about 150 learners across stages, 2 months of lessons with reports, enquiries from all sources, invoices and part-payments, licence journeys (some near expiry, some test-ready), vehicle documents near expiry, a service due, incidents, a fine to trace.

---

### 6.9 Multi-tenancy objects

Tenant conventions that apply to **every** DDL block in §6.4 (they are not repeated per table):

| Macro / rule | Meaning |
|---|---|
| `/* TENANT */` | `tenant_id uuid NOT NULL REFERENCES tenants(id)` as the first column |
| Unique key | Every `UNIQUE`, `UNIQUE INDEX` and partial unique index that is not marked global gets `tenant_id` as its **first** column (e.g. `UNIQUE (tenant_id, code)`, `employee_code`, `display_name`, `registration_number`, `invoice_number`, `challan_number`…) |
| Foreign key | Between tenant tables: composite `(tenant_id, x_id) → x (tenant_id, id)`; each tenant table also has `UNIQUE (tenant_id, id)` as the target |
| Exclusion constraints | Unchanged: ids are globally unique uuids, so `instructor_id WITH =` is already per school |
| RLS | Enabled and forced on every table with `tenant_id`; policy generated from one template (below) |
| `tenant_id` immutable | Trigger `tenant_id_immutable` rejects any UPDATE that changes it |
| Global tables (no `tenant_id`) | `tenants`, `plans`, `platform_admins`, `users`, `auth_sessions`, `otp_challenges` |
| Library tables (`tenant_id` nullable) | `skills`, `questions`, `question_options` |
| Tenant-nullable | `audit_logs` (platform actions have `NULL`) |

```sql
-- ── Platform tables ───────────────────────────────────────────────────────────
CREATE TYPE tenant_status      AS ENUM ('trialing','active','past_due','suspended','cancelled');
CREATE TYPE membership_status  AS ENUM ('invited','active','suspended','removed');

CREATE TABLE plans (
  id,
  code                 varchar(30) NOT NULL UNIQUE,          -- starter, growth, scale
  name                 text NOT NULL,
  monthly_price_paise  bigint CHECK (monthly_price_paise >= 0),   -- informational; billing is manual
  max_vehicles         integer CHECK (max_vehicles > 0),          -- NULL = unlimited
  max_instructors      integer CHECK (max_instructors > 0),
  max_active_learners  integer CHECK (max_active_learners > 0),
  features             jsonb NOT NULL DEFAULT '{}',               -- {"payroll":true,"guardian_portal":true,"report_sharing":true,"push_sms":true}
  is_public            boolean NOT NULL DEFAULT true,
  sort_order           smallint NOT NULL DEFAULT 0,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tenants (
  id,
  slug               varchar(30) NOT NULL UNIQUE
                       CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'
                              AND slug NOT IN ('api','t','platform','admin','auth','login','signup','app','www',
                                               'static','assets','docs','health','public')),
  name               text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 120),
  status             tenant_status NOT NULL DEFAULT 'trialing',
  plan_id            uuid NOT NULL REFERENCES plans(id),
  plan_overrides     jsonb NOT NULL DEFAULT '{}',               -- {"max_vehicles": 40, "features": {"payroll": true}}
  trial_ends_at      timestamptz,
  suspended_at       timestamptz, suspended_reason text,
  cancelled_at       timestamptz,
  country            char(2) NOT NULL DEFAULT 'IN',
  created_by_user_id uuid REFERENCES users(id),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'suspended' OR suspended_at IS NOT NULL),
  CHECK (status <> 'cancelled' OR cancelled_at IS NOT NULL),
  CHECK (status <> 'trialing'  OR trial_ends_at IS NOT NULL)
);
CREATE INDEX tenants_status_idx ON tenants (status);

CREATE TABLE platform_admins (
  user_id    uuid PRIMARY KEY REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES users(id)
);

-- ── Tenant context functions ──────────────────────────────────────────────────
CREATE FUNCTION app.current_tenant_id() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT NULLIF(current_setting('app.tenant_id', true), '')::uuid $$;
CREATE FUNCTION app.current_user_id() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT NULLIF(current_setting('app.user_id', true), '')::uuid $$;

-- ── RLS template (generated for every table that has tenant_id) ───────────────
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON lessons
  USING      (tenant_id = app.current_tenant_id())
  WITH CHECK (tenant_id = app.current_tenant_id());

-- Library tables: everyone reads platform rows + own; writes only own
CREATE POLICY library_read  ON skills FOR SELECT USING (tenant_id IS NULL OR tenant_id = app.current_tenant_id());
CREATE POLICY library_write ON skills FOR ALL    USING (tenant_id = app.current_tenant_id())
                                                 WITH CHECK (tenant_id = app.current_tenant_id());

-- Global tables get their own rules (0008_security.sql): the runtime role may READ the people of the current
-- school and the current school's own row, and nothing else.
CREATE POLICY members_of_current_tenant ON users FOR SELECT TO app_runtime
  USING (EXISTS (SELECT 1 FROM tenant_memberships m WHERE m.user_id = users.id
                 AND m.tenant_id = app.current_tenant_id() AND m.status <> 'removed'));
CREATE POLICY own_tenant ON tenants FOR SELECT TO app_runtime USING (id = app.current_tenant_id());
-- auth_sessions, otp_challenges, platform_admins: no privileges for app_runtime at all.
-- "Which schools can I open?" (before a school is chosen) is answered by modules/auth on app_platform.

-- audit_logs: tenants see only their own rows; platform rows (tenant_id NULL) are visible to app_platform only
CREATE POLICY tenant_isolation ON audit_logs USING (tenant_id = app.current_tenant_id())
                                             WITH CHECK (tenant_id = app.current_tenant_id());
```

**CI guard (migration lint):** a test reads `information_schema.columns` and fails the build if any table in schema `app` has a `tenant_id` column but no forced RLS policy, if any FK between two tenant tables is not composite, or if a new table is neither tenant-scoped nor on the explicit global/library allow-list.

**What `provisionTenant()` inserts** (details in §3A.6):

| Table | Rows |
|---|---|
| `tenants`, `tenant_profile` | 1 each |
| `tenant_memberships`, `membership_roles` | owner |
| `settings` | one per registry key (defaults) |
| `courses`, `course_components`, `course_price_history` | 4 starter courses |
| `shift_templates` | MORNING 06:00–13:00, EVENING 13:00–20:00 |
| `document_sequences` | none up front; created on first use |
| `audit_logs` | `tenant.provisioned` |

---

## 7. Core business rules and algorithms

> All rules below run **per tenant**: durations, cutoffs, GST rate and SAC, licence windows, retest gaps, reminder times and timezone come from that school's `settings`, `courses` and `tenant_profile`. The numbers shown (3 hours, 30 days, 18%, ₹450…) are the **defaults** copied into a school when it is provisioned.

### 7.1 Lesson state machine

```mermaid
stateDiagram-v2
  [*] --> scheduled
  scheduled --> scheduled: move (≥ cutoff, or staff override)
  scheduled --> in_progress: instructor starts
  scheduled --> cancelled: cancel ≥ 3 h before, or school-side cancel
  scheduled --> late_cancelled: learner cancels < 3 h before (counts)
  scheduled --> no_show: learner absent (counts)
  in_progress --> completed: instructor completes (+ report)
  completed --> [*]
  cancelled --> [*]
  late_cancelled --> [*]
  no_show --> [*]
```

### 7.2 Availability algorithm (`GET /scheduling/availability`)

Input: `enrollmentId` (or `lessonType` + learner for trial/refresher), `date` or range, `preferredInstructorGender`, `pickup` (bool), optional `instructorId` / `vehicleId`.

1. **Duration** from the course (`45` car, `30` scooter, `60` refresher; simulator from component).
2. **Candidate starts**: every `slot_step_minutes` in operating hours (school timezone) where `start + duration ≤ close`; drop starts before `now + min_notice` for self-service.
3. **Candidate instructors**: active, not deleted, qualified for the vehicle type, gender matches preference (if not `any`), roster covers `[start, end)` on that weekday (`instructor_shift_assignments` effective on that date).
4. **Candidate vehicles**: status `active`, matching type (and transmission preference).
5. Load all active `resource_reservations` for these instructors, vehicles and the learner in the window (one query).
6. A slot is **free** if the learner has no overlap and at least one (instructor, vehicle) pair has none. Instructor and vehicle are checked against the padded range `[start − pickup_buffer, end)` when pick-up is needed.
7. **Ranking** of pairs: enrollment's primary instructor, then primary vehicle (continuity), then least-loaded instructor that day.
8. Response: slots with `start`, `end`, suggested instructor (name, gender) and vehicle; alternatives count. Learners see instructor names and can filter "woman instructor".

### 7.3 Booking (`POST /lessons`, idempotent)

In one transaction:
1. `SELECT … FROM enrollments WHERE id = $1 FOR UPDATE` (serialises bookings for the same enrollment, so two phones can't both take the last credit).
2. Validate: enrollment `active` and within `valid_until`; lesson type allowed by the course; learner age rules; within `max_advance_days` (self-service).
3. Entitlement: if `remaining > 0` → `billing_status = 'included'`; else if the course allows extras → `billable` at `enrollments.extra_lesson_price_paise` (client must send `acceptExtraCharge: true`, otherwise `402 EXTRA_CHARGE_CONFIRMATION_REQUIRED` with the price); refresher → `billable` at course price; trial → `complimentary` or trial price.
4. Insert lesson; insert three reservations (instructor padded, vehicle padded, learner exact).
5. On `23P01` → rollback → `409 SLOT_CONFLICT` with the next 3 free alternatives.
6. Write `lesson_events(created)` and outbox `lesson.booked` → notification.

### 7.4 Cancel and move

- **Cancel by learner/guardian:** `now ≥ starts_at − cutoff` → `late_cancelled` (consumes the credit; billable extras still invoiced). Else `cancelled` (credit returns). Reservations set `is_active = false`.
- **Cancel by school** (instructor sick, vehicle down, weather): always `cancelled`, `cancellation_actor ∈ {staff, instructor, system}`; never consumes.
- **Move by learner:** allowed only if `now < starts_at − cutoff` and the new slot is free; done in place (update times + reservations, `lesson_events(rescheduled)`). Inside the cutoff the learner can only cancel (counts) **[DEFAULT]**; staff can override with a reason.
- **Waive:** staff can set `consumption_waived = true` on a late cancellation with a reason (audited).

### 7.5 Countdown and extras

- `consumed` = completed + late_cancelled + no_show (not waived) of `included` lessons; `booked` = scheduled + in progress; shown as "Lesson 12 of 20 · 3 booked · 5 left".
- When `remaining` hits 0, the booking UI shows "Extra lesson ₹450" and needs confirmation.
- A billable lesson is invoiced when consumed (completed / late-cancelled / no-show): an invoice line `extra_lesson` (or `refresher_lesson`) is added and the invoice issued; `billing_status → invoiced`.
- Enrollment auto-completes when all practical entitlements are consumed and the licence journey (if any) is closed.

### 7.6 Disruptions (7 AM rush, Car 7)

**Instructor absence:** staff records leave (or approves a request) → service finds that instructor's active lessons in the window → opens a `disruption` with impacts → for each lesson suggests another instructor (qualified, same gender if preferred, rostered, free), keeping the same vehicle where possible → staff resolves in bulk ("Apply all suggestions") or per lesson; unresolvable ones are cancelled school-side and the learner gets a "pick a new time" link → leave reservation inserted last (the exclusion constraint proves nothing was left behind).

**Vehicle breakdown:** instructor taps "Report breakdown" → incident + vehicle `out_of_service` + open-ended reservation on the vehicle (after moving lessons) → **instant** push + SMS to `routing.vehicle_breakdown_user_ids` and the affected learner ("Your 6:30 lesson car is delayed; replacement on the way" or "rescheduled") → suggestions: free vehicle of same type/transmission → bulk apply → learners notified. Resolving the incident closes the reservation at `resolved_at`.

### 7.7 Licence journey

```mermaid
stateDiagram-v2
  [*] --> documents_pending
  documents_pending --> documents_verified: ID, address proof, photo verified
  documents_verified --> ll_applied
  ll_applied --> ll_test_scheduled
  ll_test_scheduled --> ll_issued: passed (record LL no., issue date)
  ll_test_scheduled --> ll_test_failed
  ll_test_failed --> ll_test_scheduled: re-book
  ll_issued --> dl_test_booked: date ≥ LL + 30 days and ≤ LL expiry
  dl_test_booked --> dl_test_passed
  dl_test_booked --> dl_test_failed
  dl_test_failed --> dl_test_booked: extra lessons + new date
  dl_test_passed --> dl_issued: DL number recorded
  ll_issued --> ll_expired: LL expiry passed without DL
  dl_test_failed --> ll_expired
  ll_expired --> ll_applied: re-apply
  dl_issued --> [*]
```

- LL `expires_on = issued_on + ll_validity_months` (computed in service from settings).
- **DL eligible from** = `ll.issued_on + 30 days`, shown on the board; booking earlier is rejected by service and DB trigger.
- **Test-day vehicle:** `enrollments.primary_vehicle_id`, else the vehicle used most in the learner's completed lessons. Booking a DL test creates a `test_day` lesson (vehicle + instructor reserved for test slot + travel buffer). If that car is unavailable, warn and suggest the same model.
- Booking a DL test sets `due_date` on `before_dl_test` installments (test date − 2 days) → dues reminders.
- **Fail:** stage `dl_test_failed` → prompt staff: book N extra lessons (billable) and the next test date (≥ `dl_retest_min_days`).
- **Pass:** stage `dl_test_passed` → `review_request` notification + `reviews` row + upsell enquiry (`source = existing_learner`, e.g. Two-Wheeler → Car Learner) + `course_offer` notification.

### 7.8 GST invoicing

- School services: taxable at `billing.gst_rate_bps` (18%), SAC from settings; intra-state (place of supply = the school's `state_code`, e.g. 27 = Maharashtra) → CGST 9% + SGST 9%; inter-state (rare) → IGST 18%. The school's GSTIN, legal name, address and invoice prefix come from `tenant_profile`.
- **Government RTO fees**: `line_type = 'government_fee'`, `tax_treatment = 'pure_agent'`, no GST, shown in a separate "Government fees (at actuals)" section of the PDF, summed into `non_taxable_paise`.
- Course prices are editable by owner/manager (Settings → Courses), with history in `course_price_history`; enrollments snapshot the price, so changes affect new enrollments only.
- Integer maths only. Prices include GST (confirmed; switchable via `billing.prices_include_gst`): `taxable = round_half_up(gross × 10000 / (10000 + rate))`, `tax = gross − taxable`, `cgst = floor(tax / 2)`, `sgst = tax − cgst`. Invoice total rounded to the rupee with `round_off_paise`.
- Numbering: `<tenant.invoice_prefix>/<FY>/INV/<000001>` from `document_sequences` (one counter per tenant, series and financial year), assigned at issue, gap-free. Financial year from the tenant-timezone issue date (April–March).
- Enrollment issues one invoice for the course; installments track the schedule. Payments are allocated to invoices; `amount_paid_paise` and status update in the same transaction.
- Issued invoices are immutable (trigger). Corrections and refunds go through credit notes.
- The invoice PDF shows school GSTIN, invoice no./date, learner details, SAC, taxable value, CGST/SGST rate and amount, government fees apart, total in words, payments received and balance.

### 7.9 Payroll

- For a period, each instructor's paid minutes = completed + no-show + late-cancelled lessons they taught **[DEFAULT: instructor is paid when they turned up]** + attended class sessions + test-day duty (flat).
- Rate = `instructor_pay_rates` effective on the lesson date. Line per lesson (unique index stops double pay).
- Draft → review → finalise (locks lines) → mark paid; payslip PDF; instructor sees their own hours and pay.

### 7.10 Fine tracing

Given `vehicle_id` and `offence_at`: find a lesson on that vehicle where `during @> offence_at` (status not cancelled) → instructor + learner; else a `vehicle_usage_logs` row covering it → driver; else `undetermined` with the nearest lessons before/after shown. Staff confirms liability; recovery can be billed as an `fine_recovery` invoice line or a payroll `fine_recovery` deduction.

### 7.11 Owner metrics (definitions)

| Metric | Definition |
|---|---|
| Revenue (accrual) | Σ taxable value of issued invoice lines in the period, by line type / course (excludes GST and government fees) |
| Collections (cash) | Σ completed payments − refunds in the period, by method (cash / card / UPI / …) |
| Outstanding | Σ `balance_paise` of issued / partially-paid invoices; ageing buckets |
| Car running cost | Fuel + service/repairs + document costs (insurance, PUC, tax) + school-liable fines, per vehicle; ÷ km for cost/km |
| Breakdowns | Incidents of type `breakdown` per vehicle, last 30/90 days, downtime hours |
| First-try pass rate | First-attempt DL tests passed ÷ first-attempt DL tests with a result (also LL) |
| Enquiry conversion | Enquiries created in period with an enrollment ÷ enquiries created in period; also trial → enrollment |
| Instructor utilisation | Taught minutes ÷ rostered minutes |

---

## 8. API design

### 8.1 Conventions

- Base path **`/api/v1`**, JSON, `camelCase` fields in API (mapped from `snake_case` columns).
- **Three route families:** (1) global `/api/v1/auth/*` and `/api/v1/public/*` (signup, slug check); (2) platform `/api/v1/platform/*` (platform admins only); (3) **everything else is tenant-scoped under `/api/v1/t/:tenantSlug/…`**. The tenant middleware resolves the slug, checks tenant status, requires `token.tid` to match, and starts `withTenant`. An unknown school and a school you are not a member of both return `404` (no school enumeration).
- Extra error codes: `403 TENANT_SUSPENDED`, `403 PLAN_LIMIT_REACHED` (`{limit,current,plan}`), `403 FEATURE_NOT_IN_PLAN`, `409 SLUG_TAKEN`.
- Auth: `Authorization: Bearer <access JWT>`; refresh via httpOnly `SameSite=Strict` cookie on `/api/v1/auth/refresh`.
- Errors: `{ "error": { "code": "SLOT_CONFLICT", "message": "…", "details": {…}, "requestId": "…" } }`. Status: 400 validation, 401, 403, 404, 409 conflict, 412 version mismatch, 422 business rule, 429 rate limit.
- Lists: cursor pagination `?cursor=&limit=` → `{ data, nextCursor }`; filters as query params; `?sort=`.
- `Idempotency-Key` header required on `POST /lessons`, `POST /payments`, `POST /enrollments`.
- Optimistic locking: `If-Match: <version>` on lesson/invoice/enrollment updates.
- Money as integer paise; times as ISO-8601 UTC; dates as `YYYY-MM-DD` (business date in the school's timezone).
- OpenAPI at `/api/docs` generated from shared Zod schemas.

### 8.2 Endpoint map (summary)

> Rows for every module **except** *auth*, *tenants*, *platform* and *public* are relative to `/api/v1/t/:tenantSlug` (e.g. `GET /api/v1/t/firstgear/learners`). Token-based public links (agreement signing, shared reports) also live under the school prefix.

| Module | Endpoints |
|---|---|
| auth (global) | `POST /auth/login` (staff) · `POST /auth/otp/request` · `POST /auth/otp/verify` (returns memberships) · `POST /auth/select-tenant` (tenant-scoped token) · `POST /auth/refresh` · `POST /auth/logout` · `GET /auth/me` · `POST /auth/invites/accept` |
| public (global) | `GET /public/slug-available?slug=` · `POST /public/signup` (OTP-verified; creates school + owner via `provisionTenant`) · `GET /public/plans` |
| tenants (school) | `GET /me/tenant` (profile, plan, status, usage) · `PATCH /tenant-profile` · `GET /setup-checklist` · `GET /usage` |
| platform | `GET /platform/tenants?q=&status=` · `POST /platform/tenants` · `GET/PATCH /platform/tenants/:id` · `POST /platform/tenants/:id/suspend` · `…/reactivate` · `PUT /platform/tenants/:id/plan` (+ overrides, trial) · `GET/POST/PATCH /platform/plans` · `GET /platform/audit` |
| users | `GET/POST /users` · `PATCH /users/:id` · `PUT /users/:id/roles` |
| settings | `GET/PATCH /settings` · `GET/PATCH /school-profile` |
| files | `POST /files/presign` · `POST /files` (multipart, dev) · `GET /files/:id/url` |
| enquiries | `GET/POST /enquiries` · `GET/PATCH /enquiries/:id` · `POST /enquiries/:id/activities` · `POST /enquiries/:id/trial` · `POST /enquiries/:id/convert` · `POST /enquiries/:id/lost` |
| learners | `GET /learners?q=` · `POST /learners` · `GET/PATCH /learners/:id` · `GET /learners/:id/timeline` · `…/addresses` · `…/guardians` · `POST /learners/:id/invite` · `GET /search?q=` (global) |
| documents | `GET/POST /learners/:id/documents` · `POST /documents/:id/verify` · `POST /documents/:id/reject` |
| courses | `GET /courses` · `POST/PATCH /courses/:id` (admin) |
| enrollments | `POST /enrollments` · `GET/PATCH /enrollments/:id` · `GET /enrollments/:id/usage` · `POST /enrollments/:id/agreement/send` · `GET /agreements/sign/:token` · `POST /agreements/sign/:token` · `GET/PUT /enrollments/:id/installments` |
| instructors | `GET/POST /instructors` · `PATCH /instructors/:id` · `GET/PUT /instructors/:id/roster` · `GET/POST /leaves` · `POST /leaves/:id/approve` · `POST /leaves/:id/reject` |
| scheduling | `GET /scheduling/availability` · `GET /scheduling/day?date=` (grid) · `GET/POST /lessons` · `GET/PATCH /lessons/:id` · `POST /lessons/:id/move` · `POST /lessons/:id/cancel` · `POST /lessons/:id/start` · `POST /lessons/:id/complete` · `POST /lessons/:id/no-show` · `POST /lessons/:id/waive` · `GET/POST /class-sessions` · `PUT /class-sessions/:id/attendance` · `GET /disruptions` · `GET /disruptions/:id` · `POST /disruptions/:id/apply` |
| progress | `GET /skills` · `POST /lessons/:id/report` · `GET /learners/:id/progress` · `GET /learners/:id/reports` |
| assessments | `POST /practice-attempts` · `PUT /practice-attempts/:id/answers/:questionId` · `POST /practice-attempts/:id/submit` · `GET /learners/:id/readiness` · `GET /readiness` (board) · `CRUD /questions` (admin) |
| licensing | `GET /licence-journeys?stage=` · `POST /licence-journeys` · `POST /licence-journeys/:id/transition` · `POST /licences` · `GET/POST /licence-journeys/:id/tests` · `POST /rto-tests/:id/result` · `GET /licensing/expiring` |
| fleet | `CRUD /vehicles` · `…/:id/documents` · `…/:id/services` · `…/:id/fuel-logs` · `…/:id/usage-logs` · `POST /vehicles/:id/breakdown` · `GET/PATCH /incidents/:id` · `CRUD /fines` · `POST /fines/:id/trace` |
| billing | `GET/POST /invoices` · `GET /invoices/:id` · `POST /invoices/:id/issue` · `POST /invoices/:id/void` · `GET /invoices/:id/pdf` · `GET/POST /payments` · `POST /payments/:id/allocate` · `POST /credit-notes` · `POST /refunds` · `GET /dues` |
| payroll | `GET/POST /payroll/periods` · `POST /payroll/periods/:id/compute` · `POST /payroll/periods/:id/finalize` · `GET /payroll/me` |
| notifications | `GET /notifications` · `POST /notifications/:id/read` · `POST /push-subscriptions` · `GET/PUT /notification-preferences` · `GET /notifications/stream` (SSE, P2) |
| reviews | `GET /reviews` · `POST /reviews/:id` (learner submits) |
| reports | `GET /reports/dashboard?range=today|week|month|custom` · `GET /reports/:type` · `GET /reports/:type/export?format=csv|pdf` · `POST /reports/share` · `GET /public/reports/:token` |
| me (learner/guardian) | `GET /me/home` · `GET /me/lessons` · `GET /me/learners` (guardian) |
| ops | `GET /healthz` · `GET /readyz` |

---

## 9. Frontend and PWA design

### 9.1 Experiences by role

| Area | Screens |
|---|---|
| **Platform public** | Marketing/landing + **school signup** (`/signup`) · login (phone OTP / staff email) · **school picker** after login if the person has several memberships |
| **School public** (`/t/:slug/…`) | Course catalogue · Enquiry form `/enquire` (lands in enquiries with `source = website`) · Agreement signing page `/sign/:token` · Shared report view `/shared/:token`. All branded with the school's name, logo and colour |
| **Onboarding** (owner) | Setup checklist: school details and GSTIN → review starter courses and prices → add vehicles → add instructors and rosters → invite staff → share the enquiry link. Trial and plan-limit banners |
| **Platform admin** (`/platform`) | Schools table (status, plan, usage vs limits, trial end, last active) · school detail (suspend/reactivate, change plan, overrides, extend trial) · plans · platform audit log |
| **Learner (mobile)** | Home (next lesson, countdown ring, dues, licence status) · Book (calendar → slots → confirm, filter woman instructor, pick-up toggle) · My lessons (move/cancel with cutoff hints) · Progress (skill matrix, instructor notes) · Practice tests · Licence timeline · Documents · Bills and pay · Notifications |
| **Guardian (mobile)** | Learner switcher · Progress · Schedule · Bills and pay |
| **Instructor (mobile, offline)** | Today (timeline with pick-up addresses, call/navigate buttons) · Lesson screen (start → complete → report with skill chips) · Learner progress lookup · Report breakdown (one tap) · Fuel log · Leave request · My hours and pay |
| **Office (desktop)** | Global search (Ctrl/⌘ K) · Enquiry board (Kanban + list, overdue follow-ups) · Learner 360 (profile, timeline, enrollments, lessons, progress, documents, bills, licence) · Enrollment wizard · **Day scheduler** (rows = instructors or vehicles, columns = 6 AM–8 PM, drag to move, conflicts highlighted, absent instructors/vehicles greyed) · Disruption Center · Licence board (Kanban by stage + expiring tab) · Fleet (vehicle list with status/expiry badges, vehicle profile with tabs) · Fines · Billing (invoices, payments, dues) · Classes and attendance |
| **Manager/Owner** | Dashboard (today/week/month toggles, KPI tiles, charts) · Reports with export and share · Payroll · Settings (school, courses, prices, rules, rosters, users) |

### 9.2 UX principles

- Mobile-first for learner/instructor (360 px), desktop-first for office.
- Every rule shows up **before** the user acts: "Cancelling now counts as a used lesson (less than 3 h left)", "Extra lesson: ₹450", "DL test possible from 14 Jan".
- Status colour language shared across app (`StatusBadge`), money via `MoneyText` (₹1,23,456 Indian grouping), dates in the school's timezone.
- Empty, loading and error states for every list; optimistic updates for lesson reports and attendance.
- Accessibility: WCAG 2.1 AA, keyboard paths on desktop, large tap targets on mobile.
- i18n-ready (strings through `i18next`); English first **[DEFAULT]**.

### 9.3 PWA

| Capability | Implementation |
|---|---|
| Installable | Web manifest (name, icons 192/512/maskable, theme colour, `display: standalone`, screenshots) + custom install prompt (`beforeinstallprompt`; iOS "Add to Home Screen" hint) |
| Offline shell | Workbox precache of the app shell (`injectManifest` with our own `sw.ts`) |
| Offline data | Runtime caching: `NetworkFirst` for `/me/lessons`, `/scheduling/day` (instructor) and learner progress; `StaleWhileRevalidate` for courses, skills, questions |
| Offline writes | Dexie outbox for lesson reports, attendance, fuel logs; replay via Background Sync (Chromium) or on `online` event; idempotent through `client_generated_id` |
| Push | Web Push (VAPID); ask permission after a meaningful action (first booking), not on load; iOS 16.4+ needs the app installed first |
| Updates | "New version available — reload" toast (`registerSW` `onNeedRefresh`) |
| Device features | Camera capture for documents (`capture="environment"`, client-side compression), signature pad, `tel:` and maps deep links, Web Share API for reports |
| Multi-school | One origin for all schools. `manifest.start_url = "/"` redirects to the last-used school (stored locally) or the picker. Switching school or logging out clears TanStack Query and service-worker data caches; cache keys already contain the slug. Per-school brand colour is applied at runtime (theme-color meta); a per-school installable manifest is a P2 option |

---

## 10. Background jobs and notifications

pg-boss runs inside the backend process (separate worker process in prod). **Every cron job is a tenant fan-out:** a cheap scheduled job (on `app_platform`) lists `trialing`/`active`/`past_due` tenants and enqueues one job per school with `{tenantId}` and a `singletonKey` that includes it; the worker then runs inside `withTenant`. Suspended and cancelled schools are skipped. Times below are **in each school's own timezone** (`tenant_profile.timezone`, `Asia/Kolkata` for Indian schools), so the fan-out runs every 15 minutes and enqueues schools whose local time has just reached the target.

| Job | Schedule | Action |
|---|---|---|
| `outbox.dispatch` | continuous (every 2 s) | Publish `outbox_events` to pg-boss queues |
| `notifications.send` | queue | Send through channel adapter; retry with backoff; respect preferences; `dedupe_key` |
| `lessons.reminders` | daily 18:00 | Tomorrow's lessons → learner (push + SMS/WhatsApp), instructor daily schedule digest |
| `lessons.auto-no-show-check` | every 15 min | Lessons past end still `scheduled` → nudge instructor to close them |
| `fleet.document-expiry` | daily 07:00 | Docs expiring in 30/15/7/1 days → fleet contacts |
| `fleet.service-due` | daily 07:00 | Due by date or within 500 km → fleet contacts |
| `licensing.expiry` | daily 08:00 | LLs expiring in 30/15/7 days → learner + licence desk; LL past expiry → stage `ll_expired` |
| `licensing.dl-eligible` | daily 08:00 | LL reached +30 days → learner + staff: "book DL test" |
| `licensing.test-reminders` | daily 18:00 | RTO tests tomorrow → learner, instructor, assigned staff |
| `billing.dues` | daily 10:00 | Installments due/overdue → learner/guardian payer; status updates |
| `enquiries.follow-ups` | hourly | Follow-ups due → assigned staff |
| `reports.refresh` | daily 02:00 | Refresh revenue rollup table (only if the plain views become slow) |
| `maintenance.cleanup` | daily 03:00 | Expired OTPs, idempotency keys, revoked sessions |

Breakdown alerts skip the cron path: the `vehicle.breakdown_reported` event goes straight to high-priority push + SMS.

---

## 11. Security, privacy and compliance

- **Tenant isolation (highest-risk area):** three layers (request, application, database RLS) described in §3A.2. The tenant id comes only from the verified token + path, never from request bodies or queries. Runtime role cannot bypass RLS. Composite FKs stop cross-tenant references. A CI guard fails the build for any tenant table without forced RLS. Automated isolation tests cover every endpoint (§12.1). Platform-admin actions are separately audited and cannot read tenant business data.
- **Auth:** argon2id; JWT access 15 min (HS256, secret from env, rotated by `kid`), refresh 30 days rotating with reuse detection (whole family revoked); OTP 6 digits, 5 min, 5 attempts, rate-limited per phone and IP; dev-only console OTP driver.
- **Authorisation:** permission middleware + service-level ownership policies (learner = own; guardian = linked; instructor = own lessons for writes). Tests cover every `O`/`L` cell of §3.2.
- **Input:** Zod on every route (body, params, query); body size limits; file uploads: MIME sniffing (`file-type`), 10 MB limit, image re-encoding.
- **HTTP:** helmet, strict CORS allowlist, `SameSite=Strict` + `Secure` + `HttpOnly` refresh cookie scoped to the refresh path, rate limits on auth and public endpoints.
- **Data protection (India DPDP Act 2023):** each school is the data fiduciary for its learners and the platform acts as processor (terms and a data-processing addendum are needed before real customers; flagged in §15). Explicit consent at enrollment (`data_consent_at`); data minimisation (full Aadhaar never stored, only masked number + file); documents served by short-lived signed URLs (5 min); sensitive views logged (`view_sensitive`); retention policy noted for documents after course completion.
- **DB:** three roles (`app_migrator`, `app_runtime` with enforced RLS, `app_platform` restricted to platform code); `app` schema not exposed by Supabase API; secrets only in env; TLS to DB in prod; object-storage keys prefixed with the tenant id and checked on every presign.
- **Audit:** every create/update/status change on business tables recorded with actor and request ID; payments, invoices, waivers, overrides always audited.
- **Money integrity:** integer paise, immutable issued invoices, gap-free numbering, idempotent payment POSTs.

---

## 12. Quality: testing, observability, NFRs

### 12.1 Testing

| Level | Tooling | Must-cover |
|---|---|---|
| Unit | Vitest | Policies (late cancel, move rules), GST maths (inclusive/exclusive, rounding, CGST/SGST split), slot generation, licence date maths, payroll calc |
| Integration (API + real Postgres) | Vitest + Supertest + Testcontainers (or a disposable Supabase DB) | **Concurrent booking of the same slot → exactly one 201, rest 409**; booking during leave/downtime rejected by DB; countdown and extras; DL test window trigger; invoice immutability; allocation limits; RBAC matrix |
| **Tenant isolation** | Vitest + Supertest + real Postgres | (1) **Generated cross-tenant suite:** for every tenant endpoint, create data in school A, call as school B with A's ids → `404`/empty, never `200`/`403` leaking existence; (2) direct SQL as `app_runtime` with no tenant context → 0 rows, with tenant B context → 0 rows of A; (3) inserting a row with another school's FK fails; (4) token for A on path of B → `404`; (5) suspended school → `TENANT_SUSPENDED`; (6) plan limit and feature flags; (7) jobs and storage presign respect the tenant; (8) CI guard on RLS/composite FKs |
| Frontend | Vitest + Testing Library + MSW | Booking flow, lesson report form (offline queue), enrollment wizard |
| E2E | Playwright | The demo script (§16) as automated flows |

CI blocks merge on lint, typecheck, unit + integration tests, build.

### 12.2 Observability

pino JSON logs with `requestId`, user ID, route, latency; error handler logs stack once; `/healthz` (process) and `/readyz` (DB + pg-boss); job failures logged and visible on an admin "System" page (P2).

### 12.3 Non-functional targets

| Target | Value |
|---|---|
| API p95 | < 300 ms (availability < 500 ms for one day) |
| Lighthouse (mobile) | PWA installable, Performance ≥ 90, Accessibility ≥ 95 |
| First load (4G) | < 2.5 s LCP on learner home |
| Availability correctness | 0 double bookings under concurrent load test (k6 or Vitest parallel) |
| Time zone | All business dates in the tenant's timezone (IST for Indian schools); test suite runs with `TZ=UTC` and includes a school in another timezone to catch leaks |
| Tenant isolation | 0 cross-tenant reads or writes in the isolation suite; every new endpoint ships with its isolation case |
| Multi-tenant load | k6 smoke: 20 schools × 10 concurrent users; p95 unchanged vs single school (RLS overhead check) |

---

## 13. Phases and work split

**Format: 24 hours. Vertical slices, backend + DB first.** Each developer owns their modules end to end (DB → API → UI), but the whole team builds **all backend and DB first** (H0–H12) and **all frontend second** (H12–H21). The last 3 hours are hardening and the demo. Times are hours from the start of the round (H0).

**Multi-tenancy is built into Phase 0, not added later.** Retrofitting `tenant_id`, RLS and composite keys onto finished modules is the single most expensive mistake available here, so the tenancy plumbing exists before the first business module.

| | **Dev A — "People & Money"** | **Dev B — "Operations"** |
|---|---|---|
| Foundation owner | Monorepo, backend core, **tenancy core** (tenant middleware, `withTenant`, memberships, `provisionTenant`), auth, migration gatekeeper; later the FE API client, auth and tenant routing | DB constraints/triggers/views, **RLS generator + CI guard**, seeds; later the FE shell, design system and PWA |
| Modules | auth, tenants (profile, onboarding, plan limits), users, settings, files, enquiries, learners, documents, courses, enrollments (+ agreements, installments), licensing, billing, payroll, reviews, reports | instructors, fleet, scheduling (availability, booking, disruptions, classes), progress, assessments, notifications, jobs, **platform admin** |

### 13.1 Timeline at a glance

```
H0 ─ H1   Kickoff (both)                      plan walkthrough, repo, Supabase, freeze enums + tenancy rules
H1 ─ H5   Phase 0  Backend + DB + tenancy     ── GATE G0: migrate + seed on Supabase, RLS isolation test green, OTP login + school select via API
H5 ─ H10  Phase 1  Backend modules (P0)       ── GATE G1: every P0 endpoint in Swagger, critical + isolation tests green
H10 ─ H12 Phase 2  Backend P1 + jobs + platform ── GATE G2: backend feature-complete, API frozen (additive changes only)
H12 ─ H14 Phase 3  Frontend foundation        ── GATE G3: every role logs in under /t/:slug on the PWA and sees its home
H14 ─ H21 Phase 4  Frontend modules           ── GATE G4: demo script (§16) runs end to end in the browser
H21 ─ H24 Phase 5  Hardening + demo           ── H23 code freeze, H23–H24 rehearse twice
```

### 13.2 Ownership and contracts

- `CODEOWNERS` maps folders to owners; every PR is reviewed by the other dev (keep reviews under 15 minutes in a 24 h round; pair-review at gates instead of blocking on small PRs).
- **Contract first:** the owner adds the Zod schemas to `shared/src/schemas/*` before implementing an endpoint. Because the frontend starts at H12, the backend API is the contract; Swagger at `/api/docs` is the reference for both.
- Cross-module calls go through the owning module's `index.ts` service (e.g. licensing calls `scheduling.bookTestDayLesson()`).
- **Migrations have one gatekeeper (Dev A).** After G0, schema changes are small and announced; see §14.
- **Tenancy rules every PR must respect** (reviewed explicitly): no raw pool outside `db/client.ts`; every new table gets `/* TENANT */`, RLS and composite FKs (generator does it, CI checks it); every new list/get endpoint gets an isolation test case.
- **Claude Code accelerators:** generate the Drizzle schema, custom SQL and seed fixtures straight from §6; generate shared Zod schemas from the endpoint list in §8; scaffold module folders from the §5.3 template; generate the per-table RLS block from the table list.

### Kickoff — H0 to H1 (both, together)

- Walk through this plan; confirm module ownership.
- Create the hosted Supabase project; create the three DB roles (`app_migrator`, `app_runtime`, `app_platform`, §3A.2); share the connection strings in a password manager, not in chat or git.
- Freeze `shared/enums.ts` (from §6.3 and §6.9), tenancy conventions (§6.9), slug rules, API envelope and error codes (incl. `TENANT_SUSPENDED`, `PLAN_LIMIT_REACHED`, `FEATURE_NOT_IN_PLAN`).
- Pick the product name (Q15) so package names, UI title and manifest are right from the start.

### Phase 0 — Backend + DB + tenancy foundation · H1 to H5

| Dev A | Dev B |
|---|---|
| pnpm workspace, root scripts, ESLint (incl. boundary rules for `withPlatform`), Prettier, Husky, commitlint, CI workflow | Drizzle table schemas for **B's modules** (instructors, fleet, scheduling, progress, assessments, notifications) incl. `tenantRef()` composite-FK helper |
| `shared/`: enums, money (GST maths), time (tenant-timezone helpers), errors, settings registry, tenancy rules (slug, reserved words), common schemas | Custom SQL migration: exclusion constraints, generated `during` columns, triggers (§6.6), views (§6.5), `app.current_tenant_id()`, **RLS block for every tenant table**, library-table policies, `next_tenant_code()` |
| Backend skeleton: env, logger, request context (user + tenant), error handler (23P01 → 409), validation, OpenAPI | **CI guard** (§6.9): fails on a tenant table without forced RLS, a non-composite tenant FK, or an unclassified new table |
| Drizzle schemas for **A's modules + platform tables** (`tenants`, `plans`, `platform_admins`, memberships); generates and applies the single initial migration at ~H3.5, with the three roles | Reference seed: platform (plans, library skills, ~100 questions, platform admin) + `provisionTenant`-based seeds for **FirstGear** (12 cars, 6 scooters, 2 simulators, 10 instructors, rosters, rates, one user per role) |
| **Tenancy core:** `withTenant` / `withUser` / `withPlatform`, tenant-resolution middleware (`/t/:slug`, status checks, token `tid` match), `provisionTenant()` | `db:reset` / `db:seed` scripts; SQL smoke tests: overlapping reservation fails; query without tenant context returns 0 rows; cross-tenant FK insert fails |
| Auth: phone OTP (console driver), staff email + password, refresh rotation, **memberships + `select-tenant`**, `me`, RBAC middleware + permission map | Integration-test harness: per-test tenant factory (two schools by default), factories for learners, instructors, vehicles, enrollments; the generic **isolation test** helper |

#### Phase 0 — status: DONE

Built and verified (all by `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`; 38 DB tests, 23 API tests, 35 shared unit tests):

| Area | Delivered |
|---|---|
| Workspace | pnpm monorepo (`shared`, `backend`), ESLint with tenancy guard rails, Prettier, Husky + lint-staged + commitlint, CI workflow, CODEOWNERS, PR template, README, 3 ADRs |
| `shared` | All 85 enums, error catalogue, money + GST maths, tenant-timezone time helpers, settings registry, slug rules, plan defaults, permission matrix, common + auth Zod schemas |
| Database | 74 tables, 8 SQL migrations: enums, tables, composite FKs, functions, RLS + generic triggers, business triggers (invoice immutability, DL test window, payment allocations, last owner, per-school codes), 15 views, security grants. Roles/extensions via `db:bootstrap`. Drizzle schema introspected (`schema.generated.ts`) |
| Tenancy core | `withTenant` / `withPlatform`, tenant resolver (`/t/:slug`, token `tid`, live membership, suspension), runtime-role startup self-check, `provisionTenant()` |
| Auth | Phone OTP, staff email + password, refresh-token rotation with reuse detection, memberships, `select-tenant`, `/me`, permission middleware |
| API plumbing | env validation, error envelope + DB error mapping (23P01 → SLOT_CONFLICT …), request context, pino logs with `tenantId`, rate limits, helmet/CORS, health/ready, OpenAPI + Swagger UI |
| Seeds | Platform (3 plans, 21 skills, 33 questions, platform admin); FirstGear (12 cars, 6 scooters, 2 simulators, 10 instructors with rosters and rates, owner/manager/staff, a learner and guardian); Roadstar (starter plan, 5 cars). `db:local` runs everything on an embedded Postgres |

**Gate G0 result:** clean DB → bootstrap → migrate → seed works; `app_runtime` sees zero rows without tenant context; the schema guard test is green; OTP/staff login → school list → `select-tenant` → `GET /t/firstgear/me` works; Roadstar sees none of FirstGear's data.

**Deviations from the plan above** (all recorded in the ADRs): SQL-first migrations with an introspected Drizzle schema instead of `drizzle-kit generate`; no `FORCE RLS` (startup self-check instead); no materialized views; `users` readable by schools only for their own members; TypeScript pinned to 6.0; question bank has 33 questions (grow to ~100 in Phase 1); `pg-boss` arrives in Phase 2. Still to do inside Phase 0's scope: nothing blocking. Carried to Phase 1: public signup endpoint (the provisioning function exists), plan-limit enforcement, platform admin API (Phase 2), SSE.

**Gate G0 (H5), original criteria:** clean DB → migrate → seed on Supabase; `app_runtime` cannot read any row without tenant context; the RLS/FK CI guard is green; OTP login → school list → `select-tenant` → `GET /t/firstgear/me` works; a second seeded school sees none of FirstGear's data.

### Phase 1 — Backend modules, P0 · H5 to H10

| Dev A | Dev B |
|---|---|
| Public signup + `provisionTenant` endpoint, tenant profile, setup checklist data, **plan-limit enforcement** (vehicles/instructors/learners) | Instructors: profiles, qualifications, rosters, leave request/approve (+ leave reservations) |
| Enquiries: CRUD, sources, activities, follow-ups, lost/convert | Vehicles: CRUD, status, documents, services, fuel logs (calls the limit check) |
| Learners: profile, addresses, guardians, global fuzzy search, 360 timeline | Reservation service; availability API (§7.2) |
| Files + documents: tenant-prefixed keys, presigned/local upload, verify/reject | Booking, move, cancel with 3 h rule, countdown (`v_enrollment_usage`), extras confirmation, trial booking for enquiries |
| Courses: read + admin edit (price changes write price history; new enrollments only) | Disruptions: leave/breakdown → impacts → suggestions → bulk apply; breakdown report endpoint |
| Enrollments: convert from enquiry/trial, entitlements snapshot, installments; agreement signing token + signed PDF | Lesson start/complete/no-show; lesson reports + skill assessments; progress view |
| Billing: invoice on enrollment, GST engine (tenant GSTIN/state, inclusive pricing, pure-agent government fees, per-tenant numbering, immutability), payments + allocation, dues, invoice PDF | Practice tests (mock LL, category practice) + readiness; fines + tracing; in-app notifications + console SMS adapter |
| Licensing: journeys, transitions, LL/DL records, RTO tests, 30-day/6-month rules (from tenant settings), test-day lesson via scheduling, fail/pass follow-ups | |

#### Phase 1 — Dev A progress

**Done (slice 1, with the structure fixed first, ADR 0004):** controller layer and typed Drizzle repositories as the module template (`docs/MODULES.md`); `sql.raw`/`.unsafe` banned by lint; `tenantTx`, `audit`, typed `getSetting`; **self-serve signup** (phone code, school + starter courses + settings + owner in one transaction, owner signed in; a failed signup never burns the code); `GET /public/plans`, `GET /public/slug-available`; **school profile** (GSTIN must match state code, invoice prefix locks after the first invoice); **usage + plan limits** (`assertWithinPlanLimit` for Dev B and Dev A to call before creating vehicles, instructors, learners); **setup checklist**; **settings** (validated against the registry, audited); **courses** (CRUD, components, price history, archive/restore, GST breakdown from the school's own settings).

**Done (slice 2): enquiries and learners.**
- **Enquiries:** quick capture (name, phone, source); full details incl. licence status, preferences, pickup and the person enquiring; same-phone hints; owner defaults to whoever took the call; pipeline (new → contacted → follow-up → trial → converted, lost/reopen) enforced by one transition table; activities and follow-up dates; overdue / due-today filters and pipeline summary (counts, 30-day created vs converted); cursor-paged list with search; **create the prospect learner from an enquiry** (father enquiring for his son becomes guardian, payer and primary contact, PIN code in the pickup text becomes the pickup address); the school's **public enquiry form** (`GET /public/schools/:slug`, `POST /public/schools/:slug/enquiries`: honeypot, rate limit, unassigned website source).
- **Learners:** add (name + phone), search by typo-tolerant name / phone digits / code, cursor-paged list, edit (only what is sent), consent recorded once, status rules (activating counts against the plan limit), delete only without history; addresses (one default pickup, city/state default from the school); guardians (one parent linked to several children, one primary contact, payer, progress access); **logins**: invite a learner or a guardian by phone (a phone that already has an account is reused; siblings sharing a number are handled); `GET /me/learners` for the learner/parent app; scope rules (learner = own record, guardian = linked children, instructor = read-only); timeline with a registration point other modules use to add their events.
- **For other modules to call:** `markTrialScheduled` / `markTrialCompleted` / `markConverted` (enquiries), `activateLearner`, `createProspectFromEnquiry`, `registerTimelineSource`, `getLearnerBasics` (learners), `getTenantTimezone`, `getAddressDefaults`, `assertWithinPlanLimit` (tenants), `getSetting` (settings).

**Done (slice 3): files and documents.**
- **Upload:** staff, the learner, or a linked guardian sends the file as the raw request body (camera photo or PDF, up to 10 MB) with the details in the query string. The file type is decided from the file's own bytes (JPEG, PNG, WebP, PDF); a mismatch or a disguised file is refused (415); oversize is refused (413). A full ID number is never accepted: only the last 4 characters, and the server builds the masked form. Up to 30 documents per learner.
- **Review:** every upload waits for staff; verify, or reject with a reason the learner can read; a review queue (paged, filter by status); verified documents cannot be deleted (reject first); history of rejected uploads is kept; expiry dates are honoured (a verified document past its expiry reads as expired).
- **Requirements:** identity proof, address proof and passport photo are required, signature optional; one Aadhaar covers identity and address ("collected once"); `evaluateRequirements` is shared code the enrollment wizard and the licence journey reuse; `getDocumentRequirements` for other modules.
- **Storage:** one adapter, two drivers. `local` (development) and `s3` (S3, Cloudflare R2, MinIO, Supabase S3) with a dependency-free SigV4 presigner verified against Amazon's published test signature. Object keys are generated by us and always start with `tenants/<school id>/`. Downloads are short-lived signed links (5 minutes); the local driver serves them with `nosniff`, `no-store` and a sandboxing CSP; every download is written to the audit trail (`view_sensitive`).
- **Timeline:** uploads and decisions appear on the learner's timeline.
- **Also fixed:** `/me/learners` now follows the same "progress access" rule as the learner list and detail.

**Done (slice 4): enrollments and agreement signing (ADR 0006, migration 0009).**
- **Enrollment:** one open enrollment per learner per course; the draft **snapshots** the course (price, extra-lesson price, every lesson and class), so later course edits never change it; minimum age checked from the date of birth; discount needs a reason; payment plans full / 50-50 / custom, and a custom schedule must add up to the paisa; pay-as-you-go courses charge per lesson with no instalments; edit a draft (optimistic locking with `If-Match`), only instructor / vehicle / pickup once running.
- **Agreement:** text generated from the enrollment's own numbers and fingerprinted; the signer sends the fingerprint back, so they sign what they saw; signed three ways (SMS link + one-time code, in the learner's or parent's own app, at the desk); a minor needs a parent; the signed PDF is stored and attached to the learner as a verified document; changing the terms voids a pending form and its link; a new link replaces the old one.
- **Activation:** blocking readiness checks (form signed, course open, minimum age, plan limit) with a checklist endpoint; owner or manager may skip the form with a written reason; makes the learner active, converts the enquiry, sets start and valid-until dates, makes the first instalment due; hold, resume, cancel (waives unpaid instalments, voids the form and link) and complete; the course countdown (used, booked, left).
- **For other modules to call:** `getEnrollmentCore`, `onEnrollmentEvent` (enrollments), `getCourseSnapshot` (courses), `getSchoolIdentity`, `isWithinPlanLimit` (tenants), `getLearnerForEnrollment`, `assertLearnerAddress` (learners), `addSystemDocument`, `hasDocumentOfType` (documents), `requestPhoneOtp` / `consumePhoneOtp` (auth).
- **Found by the tests and fixed:** a draft could not be cancelled (database rule in 0002, relaxed by migration 0009); the shared date check accepted days that do not exist, such as 30 February.

**Done (slice 5): billing (ADR 0007, migration 0010).** Decisions: one invoice for the whole course; staff-recorded payments only.
- **Invoices:** raised and issued automatically when an enrollment starts (list price less discount, GST split into CGST + SGST or IGST by place of supply, rounded to the rupee with a visible round-off); the payment schedule is rescaled to match; drafts for anything else (extra lessons, licence services, fines) with government fees passed on as a pure agent with no GST; numbering `FG/2026-27/INV/000123` per school, gap-free; an issued invoice cannot be changed (database trigger), only credited or voided.
- **Payments:** cash, card, UPI, bank, cheque; spent on named invoices or the oldest first; overpayment refused; invoice rows locked so two payments cannot spend the same balance; `Idempotency-Key` makes retries safe; receipts `/RCT/`.
- **Credit notes and refunds:** owner or manager; GST of the credit follows the invoice; if the invoice was paid the excess goes back from the latest payments first; the invoice then reads balance = total - paid - credited.
- **Dues:** what is due now versus not yet due (instalments), ageing 0-30 / 31-60 / 60+ from the oldest unpaid due part, per-learner balance, the learner and parent can see their own.
- **PDFs** for invoices, receipts and credit notes, made on demand. Instalment status (`upcoming / due / paid / overdue`) follows the money.
- **For other modules to call:** `createIssuedInvoice`, `getDues`, `getLearnerBillingSummary` (billing), `markInstallmentsDue`, `getInstallmentsOf` (enrollments).
- **Found by the tests and fixed:** a text setting that looks like a number (the SAC code) was read back as a number; Drizzle's row-lock syntax is refused by Postgres when a join is involved.

**Done (slice 6): licensing.** Journeys per learner and class with the board (counts by stage), stage history, learner licence recorded (6-month validity from the school's setting, or an existing one), learner-licence tests, driving test booked with the 30-day wait, expiry and re-test gap enforced by the database (`DL_TEST_WINDOW`), the car taken from the enrollment or the one most used, the test-day lesson booked after the test (the test stands even if the lesson cannot be made), booking the test makes the "before the test" instalment fall due, results, driving licence recorded (replaces the learner licence), licence fee + government fee invoice, and `GET /licensing/expiring`. Tests: `test/api/licensing.test.ts`.

**Done (Phase 2, Dev A): dashboard, reports, payroll, demo story, job timer.** `GET /dashboard?period=today|week|month` (billed, GST, revenue by stream and course, collected by method, dues ageing, lessons, learners, enquiry conversion, car costs, breakdowns, first-attempt pass rate; owner and manager); `GET /reports/{revenue,payments,dues}` as data or CSV (formula-safe), and expiring share links for an accountant (plan feature `report_sharing`); payroll (periods that cannot overlap, pay worked out from lessons, classes and test-day duty at the rate of the day, bonuses and deductions kept on recalculation, finalise, mark paid, instructors see only their own; plan feature `payroll`); `pnpm db:seed:demo` builds a month of believable data through the real API; background jobs run on a timer inside the API process.

**Done (backend close-out): the last five items.**
- **School logo:** upload it as the request body (`POST /tenant-profile/logo`: JPEG, PNG or WebP up to 2 MB, checked by its bytes), remove it (`DELETE`), and a public address that redirects to a short-lived link (`GET /public/schools/:slug/logo`, also shown as `logoUrl` on the public school page and the profile). Found on the way: the profile update accepted any `logoFileId`, which would have let a school point its public logo at another file, such as a learner's ID card; the logo can now only be set by uploading it.
- **Payslip PDF:** `GET /payroll/entries/:id/payslip` (the office any time, an instructor only their own once the period is final; a draft is marked).
- **Report PDF:** `format=pdf` on every report and on a shared link (landscape table, repeated header, page numbers). The JSON of a shared report no longer carries the school's details.
- **API snapshot:** `docs/api/openapi.json` (164 paths), made with `pnpm openapi:snapshot`; a test fails when it is out of date. Licensing, payroll, reports and the logo are now described, and 13 endpoints that Dev B's modules had not described were added (vehicle documents, services, fuel and usage logs, incident and fine detail, lesson and class edits, question and attempt detail). Only the internal signed-download route is left out on purpose.
- **Question bank:** 105 questions (road signs and markings 28, traffic rules 28, road safety 20, vehicle basics 12, first aid and emergency 8, plus the originals), with the right answer spread evenly over the four places. The seed adds any question that is missing, so an older database picks up the new ones when `pnpm db:seed` is run. They should be checked against your state's RTO syllabus before launch.

**Known gaps, on purpose (see ADR 0005):** the S3 driver is verified by the signature test only (not against a live bucket yet); no server-side image re-encoding or EXIF stripping (the web app compresses photos in the browser, which removes metadata); no virus scanning; a failed upload can leave an orphan object that a cleanup job (Phase 2) should sweep.

**Next for Dev A, in dependency order:**

| # | Module | Needs | Notes |
|---|---|---|---|
| 3 | `enrollments` ✓ (+ entitlements snapshot, installments, signing link) | learners ✓, courses ✓, documents ✓ | Done: see slice 4. Billing listens with `onEnrollmentEvent('activated')` to raise the first invoice |
| 4 | `billing` ✓ (GST invoices, payments, allocation, dues, PDF) | enrollments ✓ | Done: see slice 5. Online payments (gateway adapter) and bounced cheques are not built |
| 5 | `licensing` (journeys, RTO tests, test-day lesson) | learners ✓, enrollments | The 30-day / 6-month rule is already enforced in the database |

**Hand-offs to agree with Dev B when each side lands:** trial booking from an enquiry (scheduling calls `markTrialScheduled` / `markTrialCompleted` and reads the learner via `getLearnerBasics`); scheduling reads enrollment entitlements; licensing asks scheduling for the test-day lesson; billable extra lessons become invoice lines. Dev B should call `assertWithinPlanLimit` for vehicles and instructors.

Critical integration tests written in this phase (not later): concurrent booking of one slot → one 201 and the rest 409; booking during leave rejected by DB; late cancel counts; extras billed; DL test before day 30 rejected; issued invoice can't change; **for every list/get/update/delete endpoint, school B gets 404/empty on school A's ids** (generated by the isolation helper); plan limit returns `PLAN_LIMIT_REACHED`.

**Gate G1 (H10):** every P0 endpoint visible and callable in Swagger; critical and isolation tests green; demo seed v1 loads.

#### Phase 1 (Dev B) — status: DONE

Implemented under `backend/src/modules/` with shared Zod schemas in `shared/src/schemas/`, OpenAPI registrations, routes mounted in `backend/src/app.ts`, and per-module test files (manual test run pending; `pnpm typecheck` passed prior to the `IN (${sql.join(...)})` array-query tweak and `billingStatus` eslint fix):

| Area | Delivered |
|---|---|
| `shared` schemas | `instructors`, `fleet`, `scheduling`, `progress`, `assessments`, `notifications`, `jobs`, `platform` Zod contracts exported from `shared/src/index.ts` |
| Core helpers | `audit` (`logAudit`), `events` (`emitOutboxEvent`), `tenancy/limits` (`assertPlanLimit`), `tenancy/settings` (tenant settings, timezone & ownership scope helpers), `http/pagination`, `http/idempotency`, `jobs/fanout` |
| `instructors` | Profiles, vehicle qualifications, pay rates, shift templates & rosters, plan-limit check, leave request/approve/reject/cancel with DB-level reservations or disruption creation + `__tests__/instructors.test.ts` |
| `fleet` | Vehicle CRUD (plan-limit check), documents, services, fuel logs, usage logs, one-tap breakdown report (vehicle `out_of_service`, disruption + suggestions, instant fleet-contact notifications), traffic fines & driver tracing + `__tests__/fleet.test.ts` |
| `scheduling` | Pure policies, availability engine (shift windows, pickup buffer, gender filter, continuity ranking), day grid, idempotent booking with DB exclusion constraints + `SLOT_CONFLICT` alternatives, move/cancel/late-cancel/waive, start/complete/no-show, group classes & attendance, disruption bulk/per-lesson apply + `__tests__/scheduling.test.ts` |
| `progress` | Skill catalogue (shared library + school-specific), idempotent offline-safe post-lesson reports (`clientGeneratedId`), learner skill matrix & report history + `__tests__/progress.test.ts` |
| `assessments` | Question bank CRUD (protects library rows, hides answers from learners), mock LL & category practice attempts, scoring, readiness board + `__tests__/assessments.test.ts` |
| `notifications` | In-app/SMS notification service with dedupe & user preferences, push-subscription storage, console SMS adapter, list/read endpoints + `__tests__/notifications.test.ts` |
| `jobs` | Tenant-scoped job runners (`outbox.dispatch`, `notifications.send`, `lessons.reminders`, `lessons.auto_no_show_check`, `fleet.document_expiry`, `fleet.service_due`, `licensing.expiry`, `licensing.dl_eligible`, `billing.dues`, `enquiries.follow_ups`, `maintenance.cleanup`), tenant fan-out (`listTenantsForJobs`), manual `GET/POST /jobs` trigger + `__tests__/jobs.test.ts` |
| `platform` | Platform-admin-only `/api/v1/platform/*` API: list/search schools with usage vs limits, provision school, rename/slug update, suspend/reactivate/set status, change plan/overrides/trial, plans CRUD, platform audit log + `__tests__/platform.test.ts` |

**Checked after the merge:** the merged tree builds and every test passes together. Three places where the two halves did not yet meet were fixed: a refresher lesson was priced from today's course price instead of the price agreed at enrollment; lessons marked "billable" (extra, refresher, paid trial) were never invoiced (they now are, when completed, and marked invoiced); a trial lesson never moved its enquiry (it now does, and never blocks the booking). Tests in `test/api/hand-offs.test.ts`.

**Still remaining for Dev B (Phase 2 polish, optional):** real Web Push (VAPID) delivery driver and an SSE notifications stream; also not built: the review request and next-course offer after a passed test (R4.6) and the "offer extra lessons" action after a failed one (R4.5). (The automatic scheduler is now an in-process timer: `JOBS_ENABLED`, see `src/jobs/scheduler.ts`; the outbox is dispatched by the `outbox.dispatch` job every minute.)

### Phase 2 — Backend P1 + jobs + platform admin · H10 to H12

| Dev A | Dev B |
|---|---|
| Owner dashboard queries (today/week/month, tenant timezone): revenue by stream/course/method, collections, dues ageing, car costs, breakdowns, first-try pass rate, conversion | **DONE:** **Platform admin API** (`/platform/*`): list/search schools with usage vs limits, create, suspend/reactivate, set status, change plan/overrides, extend trial |
| Reports: CSV export, share links (expiring token, tenant-bound) + public report endpoint | **PARTIAL:** tenant fan-out job runners + "run now" admin trigger done; automatic cron scheduler (`pg-boss` / `pg_cron`) and outbox queue publisher pending |
| Payroll: periods, compute from lessons/classes/test-day duty, finalise (feature-gated by plan) | **PARTIAL:** push-subscription endpoints & breakdown instant alert routing done; real Web Push (VAPID) sender pending |
| Story-driven demo seed (`db:seed:demo`): FirstGear (full) + a second small school (`starter` plan) | **DONE:** Class sessions + attendance; per-module test suites added |

**Gate G2 (H12):** backend feature-complete for P0 + P1 in scope; **API frozen** (only additive changes from here); OpenAPI snapshot committed to `docs/api/`.

### Phase 3 — Frontend foundation · H12 to H14

| Dev A | Dev B |
|---|---|
| API client (auth header, refresh-on-401, error envelope, **base path `/api/v1/t/:slug`**), TanStack Query setup with tenant-scoped keys, typed hooks from shared schemas | Vite + React + TS app, Tailwind + shadcn, theme tokens (tenant brand colour override) |
| Auth screens: phone OTP for learner/guardian, email + password for staff; **school picker**; route guards by role; tenant context provider (loads school profile, plan, status banners) | Layouts: Staff sidebar, Mobile bottom tabs, Public, Platform; role home routing under `/t/:slug` |
| Global search (Ctrl/⌘ K) component | Common components: DataTable, forms, date/time pickers, StatusBadge, MoneyText, Empty/Error states, ConfirmDialog, CameraCapture, SignaturePad |
| | PWA: manifest, icons, `sw.ts` precache + runtime caching, install prompt, update toast, cache wipe on school switch/logout |

**Gate G3 (H14):** every seeded role logs in on the installed PWA, picks its school if it has several, and lands on its home screen under `/t/:slug`.

> **Status: done.** Built as `frontend/` (React 19, Vite, Tailwind v4, TanStack Query, Zustand, `vite-plugin-pwa`). Sign-in, school picker, role guards, tenant context, search, layouts, PWA shell and the common components (including CameraCapture and SignaturePad) are in. Checked in the browser for owner, office staff with two schools, parent and unknown-school cases; lint, typecheck, unit tests and the production build pass.

### Phase 4 — Frontend modules · H14 to H21

| Dev A | Dev B |
|---|---|
| **Signup + onboarding wizard + setup checklist**; settings (school profile, courses and prices, rules) | Staff day scheduler (instructors/vehicles × 6 AM–8 PM, drag to move, greyed absences) |
| Enquiry board + enquiry form (also the public `/t/:slug/enquire` page) + trial booking dialog | Learner booking flow (mobile): slots, woman-instructor filter, pick-up, extras prompt, move/cancel with cutoff warnings |
| Learner 360 + documents (camera capture, verify) | Instructor app: Today, start/complete, lesson report with skill chips, breakdown button, fuel log |
| Enrollment wizard + mobile signing page | Disruption Center |
| Billing: invoices, record payment, dues list, invoice PDF view | Progress matrix (instructor/learner/guardian), practice test screens, readiness board |
| Licence board (Kanban + expiring tab) + test result actions | Fleet: vehicle list with badges, vehicle profile tabs, fines + trace; notification inbox + push opt-in |
| Owner dashboard + share link + public report view; plan/usage page with limit and trial banners; payroll screen (P1) | **Platform admin UI** (`/platform`): schools table, status/plan actions, usage bars |

**Gate G4 (H21):** the §16 demo script runs end to end in the browser on the demo seed, including signing up a new school and the isolation check.

> **Status: in progress.** Built and checked in the browser: Learner 360 with documents (camera capture, verify, reject), enquiries board and public enquiry page, enrollment wizard with signing at the desk and the SMS-link signing page, billing (dues, invoices with GST, record payment with receipt, credit note, void), day schedule with slot-based booking and lesson start/finish/cancel/no-show (also from the instructor's phone), licence board, vehicle and instructor lists.
>
> **Also built and checked in the browser:** school signup with the get-started checklist, courses and prices, school profile/rules/plan screens, lesson report with skill levels and the learner progress tab, practice tests, the learner and parent lessons and bills screens, reports (CSV, PDF, expiring public share page), payroll and the instructor's pay page, licence files (book tests, record results, licence details) and platform admin actions.
>
> **Instructor and vehicle forms:** built. `POST /instructors` now also accepts `person` (name, phone, optional email) instead of `userId`: the person gets a login to the school with the instructor role, after the plan limit is checked.
>
> **Vehicle profile pages:** built (papers, service, fuel, breakdowns, fines; breakdown and fuel from the instructor's lesson).
>
> **Disruption centre:** built. It also fixed a backend bug: cancelling an affected lesson with a typed reason returned 500, because the free text was written into a fixed-list column. The reason now goes in the note and the column is chosen from the kind of disruption.
>
> **Notification inbox:** built (bell with unread count, inbox with mark-as-read and deep links, per-message app/text preferences). The bell polls every minute; live push is not built.
>
> **Custom payment-plan editor:** built (new enrollment and "Change plan" on a draft, with a running total that must match the fee to the paisa).
>
> **Still to build for G4:** web push and live updates.

### Phase 5 — Hardening and demo · H21 to H24

- H21–H22: fix bugs found running the demo script; empty/error states on demo screens; mobile check on a real phone.
- H22–H23: deploy (backend + frontend), run seed on the demo DB, README (setup, architecture diagram, screenshots), Lighthouse PWA check.
- **H23: code freeze.** H23–H24: rehearse the demo twice; keep a screen recording as backup.

### 13.3 Scope for 24 hours

| Priority | Requirements | Rule |
|---|---|---|
| **P0 — must demo** | R1.1–R1.7, R2.1, R2.3, R2.4, R2.6–R2.9, R3.1, R3.2, R4.1, R4.2, R4.4, R5.1, R5.3–R5.5, R6.2, R6.3, R6.5 (basic); **SaaS: S1–S6** (§2) | Built in Phases 0–1 + 4; never cut. Isolation (S2) is never cut and never deferred |
| **P1 — planned** | R1.8, R2.2 bulk tools, R2.5, R3.3–R3.5, R4.3, R4.5, R4.6, R5.2, R5.6, R6.1, R6.4, R6.6; S7, S8 | Built in Phases 1–2 + 4; cut from the bottom if a gate slips |
| **P2 — stretch** | Offline outbox for lesson reports, class sessions UI, credit notes/refunds UI, SSE live updates, Marathi/Hindi, payment gateway, real SMS/WhatsApp provider, admin System page, subscription billing, custom domains/subdomains, impersonation, tenant data export UI | Only after G4 |

**Slip rule:** if a gate is missed by more than 1 hour, move the lowest P1 items of that phase to P2 and say so at the sync. Tables for P2 features still ship in the initial migration, so nothing needs a schema change later.

---

## 14. Collaboration workflow

- **Tenancy in review:** reviewers check the three tenancy rules from §13.2 on every PR (no raw pool, new tables get RLS + composite FKs, isolation test present).
- **Branches:** `main` is always deployable. Short-lived branches `feat/<module>-<thing>`, `fix/…`, `chore/…`. Squash merge.
- **Commits:** Conventional Commits (`feat(scheduling): add availability endpoint`).
- **PRs:** small (< 400 lines where possible), template with "what / why / how tested / screenshots", CI green, one approval.
- **Migrations:** pull `main` → generate → commit migration + schema in the same PR. If two PRs both add migrations, the second rebases, deletes its generated file, regenerates. Announce migration PRs in chat. Never edit a merged migration.
- **Syncs:** 10-minute sync at every gate (H4, H10, H12, H14, H21) plus a quick check-in at H7 and H17: done / next / blocked / contract changes. Decisions go to `docs/adr/` (5-line ADRs).
- **Definition of done:** shared schema updated, API + UI built, permission checks, tenant-isolation case (school B cannot see school A), happy-path + one failure-path test, loading/empty/error states, mobile checked (if a mobile screen), seed data updated, no console errors.
- **Questions:** anything this plan doesn't settle gets raised before it's built (rule from kickoff). Record the answer in §15 and the plan.

---

## 15. Open questions

Each has a **[DEFAULT]** we build with until answered.

| # | Question | Default |
|---|---|---|
| Q1 | ~~How long is the final round?~~ **Answered: 24 hours.** Still open: demo format (live, video, judges' checklist)? | Live demo following §16 |
| Q2 | ~~Work split?~~ **Answered: vertical slices, backend + DB first** (§13) | — |
| Q3 | ~~Learner/guardian login?~~ **Answered: phone OTP** (console driver in dev); staff use email + password | — |
| Q4 | ~~GST-inclusive prices?~~ **Answered: inclusive, and prices are editable** (`course_price_history`) | — |
| Q5 | Trial lesson: free or paid? Does it count as lesson 1 if they join? | Free, doesn't count |
| Q6 | Theory classes in Car Learner: how many, how long? Simulator session length? | 4 × 60-min theory, 4 × 30-min simulator |
| Q7 | Extra lesson price for scooter courses (₹450 is the car example)? | ₹450 for both, per-course configurable |
| Q8 | Are instructors paid for late-cancelled and no-show lessons? | Yes |
| Q9 | Can a learner move a lesson inside the 3-hour window? | No (only cancel, which counts); staff can override |
| Q10 | Real SMS/WhatsApp/payment gateway in the demo, or mocked? | Mocked adapters; UPI shown as QR + manual confirm |
| Q11 | ~~Single school or multi-branch?~~ **Answered: multi-tenant SaaS** (shared schema + RLS, path prefix, memberships, light SaaS layer). Still open: **branches inside one school** | One tenant = one school; branches out of scope |
| Q12 | Languages: English only, or Marathi/Hindi too? | English, i18n-ready |
| Q13 | Local Supabase via CLI (Docker) or a hosted Supabase project? Where do we deploy (Render/Railway/Fly + Vercel/Netlify, VPS)? | Hosted Supabase project for dev (shared by both devs); deploy target TBD |
| Q14 | Learners need an LL before on-road lessons. Enforce (block booking after N lessons without LL) or just warn? | Warn on staff screens |
| Q15 | **Product name** for the SaaS (UI title, package scope, manifest, landing page, emails)? | Working name "Driving School SaaS", package scope `@dsms`; rename is a find/replace |
| Q16 | Plan tiers: names, limits, prices, and which features are gated? | `starter` / `growth` / `scale` as in §3A.5; prices informational only |
| Q17 | Trial length and what happens at trial end with no payment? | 14 days; platform admin sets `past_due` / `suspended` manually |
| Q18 | Who may create a school: anyone (self-serve) or invite/approval by platform admin? | Self-serve with OTP + rate limit; platform admin can suspend |
| Q19 | Can the same phone be a learner at school A and an instructor at school B? Same person, different roles per school? | Yes (memberships); one global account per phone/email |
| Q20 | Terms of service, privacy policy and data-processing addendum for schools, and data export/deletion when a school leaves? | Placeholder pages; 30-day read-only export then purge (§3A.4) |
| Q21 | Should schools be able to use their own sender ID / WhatsApp number for notifications? | Platform default sender; per-tenant override stored in settings, unused in demo |

---

## 16. Demo script

1. **A new school signs up (SaaS):** On the public site, sign up "Roadstar Motor Training" with a phone OTP → school lands in the setup checklist with starter courses and prices already there → change one course price → copy the public enquiry link. Open the platform admin in another window: the new school appears as `trialing` on the `starter` plan.
2. **Enquiries (in FirstGear):** Log three enquiries (call: scooter student; WhatsApp: nervous office worker wanting a trial; walk-in: father enrolling his 18-year-old son). Show overdue follow-up badge.
3. **Trial → enrollment:** Book the office worker's trial (woman instructor, home pick-up). Complete it. Convert to Car + Licence: wizard is pre-filled, documents captured on phone camera, signing link opened on a phone and signed. Invoice issued (50% paid by UPI).
4. **7 AM rush:** Open Monday's day grid. Mark an instructor sick → Disruption Center suggests replacements → apply all → learners notified. Car at garage greyed out. On a phone, a learner books the last free 7:00 slot; a second phone tries the same slot at the same moment → "Just taken, here are 3 other times". Learner cancels a lesson 2 h ahead → warning → countdown shows it used. Book past the 20th lesson → "Extra lesson ₹450".
5. **Progress:** Instructor completes a lesson on their phone (offline mode on), rates reverse parking "needs practice", hill start "introduced"; goes online → syncs. Another instructor opens the learner → skill matrix. Guardian sees the same on their phone. Learner takes a mock LL test; readiness board updates.
6. **Licence:** Licence board: learner with LL issued 20 days ago → DL booking before day 30 refused with the eligible date; LL expiring in 10 days flagged. Book DL test → test-day lesson auto-reserves the practised car; second installment due date set. Record fail → extras + new date; record pass for another learner → review request + Car Learner offer.
7. **Car 7:** Instructor taps "Report breakdown" at 6:15 → manager gets push + SMS instantly → affected lessons moved to a free car → learners notified. Vehicle profile: insurance expiring next week (reminder), service due. Enter a red-light fine for 08:42 → traced to instructor and learner.
8. **Owner:** Dashboard this month: revenue by stream and course, cash/card/UPI split, who owes what, cost per car and breakdowns, first-try pass rate, enquiry conversion. GST invoice PDF with government fee shown apart. Run payroll for the month. Share the dashboard by link; open it in a private window.
9. **Isolation and plan limits:** Log in as FirstGear's owner: 150 learners. Switch school with the picker (one phone is a member of both) → Roadstar shows none of them. Paste a FirstGear learner URL into Roadstar → 404. In Roadstar (starter plan, 5-vehicle cap, 5 already) add a sixth vehicle → "Plan limit reached". In the platform admin: suspend Roadstar → its users see "School suspended"; reactivate.

---

## 17. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Scope is large for two people | P0/P1/P2 priorities (§13); demo script defines "done"; cut P2 first |
| Scheduling bugs (overlaps, time zones) | DB exclusion constraints as final guard; concurrency test in Phase 1; timezone helpers in `shared/time.ts`; CI runs in `TZ=UTC` |
| Migration conflicts | Single gatekeeper, rebase-and-regenerate rule |
| **Cross-tenant data leak** (worst-case failure of a SaaS) | Three layers (§3A.2): token/path match, `withTenant` only, forced RLS + composite FKs; CI guard; generated cross-tenant test suite; runtime role has no `BYPASSRLS`; `withPlatform` import restricted by lint |
| Tenancy plumbing slows the first hours | Generated: RLS block, composite FKs (`tenantRef()`), isolation tests come from helpers, not hand-written; Phase 0 is extended to 4 h on purpose |
| RLS or composite-FK pitfalls (missing `tenant_id` in a policy, `FOR ALL` policies OR-ing, pooler losing the setting) | `set_config(..., true)` inside the transaction only; a failing-closed default (`NULL` tenant → zero rows); SQL smoke tests at G0; library tables use explicit read vs write policies |
| Scope: SaaS layer on top of a 24 h build | SaaS is deliberately *light* (§3A.1): no payments, no impersonation, no custom domains; platform admin is one list screen + three actions |
| Shared-DB noisy neighbour (one large school) | Per-tenant rate limits on heavy routes; indexes lead with `tenant_id` where lists are tenant-wide; partitioning option noted in §6.7 |
| Supabase pooler quirks with pg-boss / prepared statements | Use direct/session connection (5432) |
| iOS push limitations | In-app inbox + SMS fallback; install hint |
| Demo data looks fake | Story-driven demo seed matching the scenes |
| Frontend starts at H12, so UI time is tight | API frozen at G2 and fully testable in Swagger; shared Zod schemas give typed hooks for free; shadcn components; P0 screens first in Phase 4; demo-only paths polished, admin CRUD kept plain |
| Backend bugs found only when UI is built | Critical integration tests written during Phase 1, not after; demo seed loaded and exercised through Swagger at G1 |
| GST details wrong | Settings-driven rates/SAC; confirm inclusive/exclusive (Q4); unit tests with worked examples |

---

## 18. Glossary

| Term | Meaning |
|---|---|
| LL | Learner's licence: needed before driving on roads; DL test possible 30 days after issue; valid 6 months |
| DL | Driving licence |
| RTO | Regional Transport Office: conducts LL (online) and DL (driving) tests |
| MCWOG / MCWG / LMV | Licence classes: motorcycle without gear (scooter) / with gear / light motor vehicle (car) |
| PUC | Pollution Under Control certificate (vehicle document with expiry) |
| GSTIN / SAC | GST registration number / Services Accounting Code on invoices |
| CGST / SGST / IGST | Central + State GST (intra-state) / Integrated GST (inter-state) |
| Pure agent | Government fees collected on the learner's behalf at actuals; excluded from GST value |
| Paise | 1/100 rupee; all money stored as integer paise |
| Entitlement | What an enrollment includes (e.g. 20 practical lessons), snapshotted at enrollment |
| Reservation | A row that blocks an instructor, vehicle or learner for a time range; basis of the no-double-booking guarantee |
| Disruption | An event (sick instructor, breakdown) that affects booked lessons and needs resolving |
| Tenant | One driving school using the platform; every business row belongs to exactly one |
| Membership | A user's link to a school, with roles granted inside it (`tenant_memberships`, `membership_roles`) |
| RLS | Row-Level Security: Postgres filters every query to rows whose `tenant_id` equals the current school |
| Platform admin | SaaS operator account (not a school role) that manages schools, plans and suspensions |
| Provisioning | Creating a school with its owner, profile, settings and starter templates in one transaction (`provisionTenant`) |
| Slug | The school's URL name in `/t/<slug>` |
