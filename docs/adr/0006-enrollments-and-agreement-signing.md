# ADR 0006: Enrollments and agreement signing

Status: accepted. Context: Phase 1, Dev A, slice 4.

## What an enrollment is

A learner joining one course. It is a **draft** until the school activates it, then **active**, and can be put **on hold**, **completed** or **cancelled**. One open enrollment (draft, active or on hold) per learner per course is enforced by a partial unique index; the service checks first so the answer is a clear message instead of a database error.

## Snapshot, not reference

When a draft is created we copy, from the course as it is at that moment: the price, the extra-lesson price and every component (lessons, classes, simulator sessions…) into `enrollment_entitlements`. Later edits to the course never touch an existing enrollment. The payment schedule (`enrollment_installments`) is built from the plan and must add up to the amount payable to the paisa; the last instalment absorbs rounding.

Pay-as-you-go courses charge nothing up front: the course price becomes the per-lesson price (`extra_lesson_price_paise`) and there are no instalments.

Validity is the one thing we cannot freeze, because the table has no column for it: `valid_until` is worked out at activation from the course's validity days as they are then. The agreement text says "within N days of the start date" with the N the signer saw.

## Activation

Activation is one transaction. Blocking checks: the agreement is signed, the course is still open, the learner meets the minimum age, the school's plan has room. Missing documents are advice only: the paperwork is needed by test day, not on day one. Then: the learner becomes active (this is where the plan limit is counted), start and valid-until dates are set, the "on enrollment" instalment falls due, the enquiry the learner came from is converted (quietly skipped if it was already closed), and listeners registered with `onEnrollmentEvent` run in the same transaction (billing will create the first invoice there; scheduling will cancel bookings on cancellation).

An owner or manager may activate without a signed form, with a written reason (a form signed on paper). That choice is audited. Office staff cannot.

## The agreement

Text is generated from the enrollment's own numbers by a pure function (`agreement-template.ts`), so what is shown is exactly what is stored. The result is fingerprinted (SHA-256 over a canonical form, including who is signing). **The signer sends the fingerprint back with the signature**: if anything changed while they were reading, the signature is refused with 409 and they must read the new text. A signature is therefore always on text the signer actually saw.

Three ways to sign, one function behind them (`performSign`):

| Way         | Who                                            | Proof recorded                                                                    |
| ----------- | ---------------------------------------------- | --------------------------------------------------------------------------------- |
| Link (SMS)  | the learner or a named parent, no sign-in      | a one-time code sent to the signer's phone; `otp_verified = true`, IP and browser |
| In the app  | the person the form is addressed to, signed in | their own login; any other family member is refused                               |
| At the desk | staff, with the person present                 | `otp_verified = false`, and the staff member is on the audit trail                |

A learner under 18 cannot sign for themselves; the school names a linked parent or guardian.

The signing link is 256 bits of randomness, stored only as a hash, valid 7 days, for one agreement only, and always used under its own school's address (`/public/schools/:slug/agreements/:token`). A new link revokes the old one; changing the price, plan, discount or start date voids a pending form and its link (the office sends a new one); cancelling the enrollment does too. After signing the link still opens, but only to say "signed": the text is no longer served, the PDF is the record. Per-IP rate limits apply to every public call, and one-time codes are limited per phone.

On signing we store the signature image and a PDF of the agreement with the signature and a block saying how and when it was signed (school's time zone), and attach the PDF to the learner as a verified `signed_enrollment_form` document (nobody needs to review a document we produced). PDF text uses "Rs." because the built-in PDF font has no rupee sign.

## What we did not do

- The agreement wording is a sensible default, **not legal advice**. A school should have its terms reviewed; the template is versioned (`AGREEMENT_TEMPLATE_VERSION`) so old signed agreements keep their own version.
- No e-signature provider (Aadhaar eSign, DocuSign). A drawn signature plus an SMS code is a lightweight acceptance record, which suits a driving-school enrolment form; a school that needs more can add a provider behind the same function.
- The signed PDF is generated and stored inside the signing transaction. A failure after storing the files can leave orphan objects, which the Phase 2 cleanup job (ADR 0005) sweeps.
- The signing link is texted from inside the transaction; if the transaction later rolls back the link will not exist. The staff response always includes the link, so the office can share it by hand.

## Migration 0009

Cancelling a draft failed: 0002 had `CHECK (status = 'draft' OR enrolled_at IS NOT NULL)`, so a draft turned `cancelled` (which never started, so has no `enrolled_at`) was rejected by the database. 0009 relaxes it to allow `draft` and `cancelled` without `enrolled_at`. It is a new file because 0002 is already applied on shared databases and applied migrations are checksummed.

## Also changed along the way

- `dateSchema` now refuses days that do not exist (`2030-02-30`). It used to check only the shape, so such a date passed the API and failed inside Postgres.
- `auth` exposes `requestPhoneOtp` / `consumePhoneOtp` (the signup code is now one use of them).
- `storeUpload` takes `{ tenantId, userId? }` instead of an actor, because the public signing link has no signed-in user.
