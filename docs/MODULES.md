# Adding a module (checklist)

Worked examples: [`modules/courses`](../backend/src/modules/courses) (full CRUD), [`modules/settings`](../backend/src/modules/settings) (small), [`modules/tenants`](../backend/src/modules/tenants) (public + school routes). Rules and reasons: [ADR 0004](adr/0004-module-structure-and-data-access.md).

```
backend/src/modules/<name>/
  <name>.routes.ts       URL → requirePermission → validate(zod) → controller
  <name>.controller.ts   req/res only; opens the transaction with tenantTx()
  <name>.service.ts      rules, composes repositories, audit()
  <name>.repository.ts   Drizzle queries over '@/db/tables'; always filter by tenantId
  <name>.openapi.ts      registerXOpenApi(): docs generated from the shared schemas
  index.ts               the ONLY thing other modules may import
shared/src/schemas/<name>.ts   request + response Zod schemas (write these first)
backend/test/api/<name>.test.ts
```

## Steps

1. **Contract.** Add the Zod schemas in `shared/src/schemas/<name>.ts` and export them from `shared/src/index.ts`. Updates are `.partial()` with **no defaults** (an omitted field must never be reset).
2. **Table changes?** Write a new SQL migration (never edit a merged one), `pnpm db:migrate`, then `pnpm db:pull`. New tenant table = `tenant_id`, RLS policy, composite foreign keys (the schema-guard test fails otherwise).
3. **Repository** (`Tx` in, rows out). Use the builder; add `eq(table.tenantId, tenantId)` to every query.
4. **Service** `(tx, actor, input)`: rules, `audit(tx, …)`, map rows to the response shape (dates as ISO strings, money as integer paise).
5. **Controller** `tenantTx(req, (tx, actor) => service.x(tx, actor, req.valid.body))`.
6. **Routes**: `requirePermission('<resource>:<action>')`, `validate({ params, query, body })`. Add the permission to `shared/src/auth/permissions.ts` if it is new. Gate a paid feature with `requireFeature('payroll')`.
7. **Mount** in `app.ts` (`tenantRouter()`), register OpenAPI there too.
8. **Limits:** creating vehicles / instructors / learners? Call `assertWithinPlanLimit(tx, actor.tenantId, 'vehicles')` first.
9. **Tests**, minimum: happy path, validation failure, permission (who is refused), and **school B cannot see or change school A's record** (404, same as a missing id).

## Quick reference

| Need                                                | Use                                                                                                                                                                |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| a school-scoped transaction                         | `tenantTx(req, …)` (controllers) / `withTenant(id, …)` (jobs, tests)                                                                                               |
| who is calling                                      | the `Actor` argument                                                                                                                                               |
| a setting (cutoff hours, GST rate, …)               | `getSetting(tx, tenantId, 'booking.cancellation_cutoff_hours')` from `@/modules/settings`                                                                          |
| an error the client should see                      | `throw new AppError('SLOT_CONFLICT', { details })` (codes in `shared/src/errors.ts`)                                                                               |
| optimistic locking                                  | `ifMatchVersion(req)` + compare with the row's `version`                                                                                                           |
| a paged list                                        | `decodeCursor` / `cursorCondition` / `pageOf` from `@/core/http/pagination` (keyset, microsecond-safe)                                                             |
| "today" or "tomorrow" in the school's timezone      | `getTenantTimezone(tx, tenantId)` + `businessDate`, `dayRange` from `@dsms/shared`                                                                                 |
| add history to a learner's timeline                 | `registerTimelineSource(fn)` from `@/modules/learners` (see `registerEnquiryTimeline`)                                                                             |
| let another module drive a state change             | export a small service function from your `index.ts` (see `markTrialScheduled`), validated against the same transition table as the API                            |
| store an uploaded file                              | `storeUpload(tx, actor, { bytes, declaredType, fileName, folder })` from `@/modules/files` (validates, keys it under the school, registers it)                     |
| open a stored file                                  | `createDownloadLink(tx, actor, fileId)` (5-minute link); audit sensitive ones with `view_sensitive`                                                                |
| which documents is a learner missing                | `getDocumentRequirements(tx, tenantId, learnerId)` from `@/modules/documents`                                                                                      |
| store a file when there is no signed-in user        | `storeUpload(tx, { tenantId, userId? }, …)`: the first argument is the school and (optionally) the person, not an actor                                            |
| what an enrollment gives (lessons, price)           | `getEnrollmentCore(tx, tenantId, id)` from `@/modules/enrollments`: status, extra-lesson price, instructor, vehicle, pickup, `entitlements`                        |
| react when an enrollment starts or ends             | `onEnrollmentEvent(handler)` from `@/modules/enrollments`: `activated`, `held`, `resumed`, `completed`, `cancelled`, inside the same transaction                   |
| the course as it is today (for a snapshot)          | `getCourseSnapshot(tx, tenantId, courseId)` from `@/modules/courses` (null if archived)                                                                            |
| a one-time code to a phone, for any purpose         | `requestPhoneOtp` / `consumePhoneOtp` from `@/modules/auth` (rate limited per phone, wrong guesses counted)                                                        |
| bill a learner (extra lessons, licence fees, fines) | `createIssuedInvoice(tx, actor, { learnerId, enrollmentId?, lines })` from `@/modules/billing`: GST, rounding, numbering and government-fee lines are done for you |
| make an instalment fall due (test booked)           | `markInstallmentsDue(tx, tenantId, enrollmentId, 'before_dl_test', userId)` from `@/modules/enrollments`                                                           |
| what a learner owes and since when                  | `getDues(tx, actor, { learnerId, limit })` / `getLearnerBillingSummary(tx, actor, learnerId)` from `@/modules/billing`                                             |
| "may this person see this learner?"                 | `assertLearnerVisible(tx, actor, learnerId)` from `@/modules/learners` (404 if not)                                                                                |
| the audit trail                                     | `audit(tx, { action, entityType, entityId, changes })`, `diff(before, after)`                                                                                      |
