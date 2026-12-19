# Demo pass: what works and what is missing

A walk through the nine steps of the demo script (PLAN.md §16) on 19 Dec 2026, against the local database with the demo seed.
"Browser" means I clicked through it in the web app. "API" means I called the API directly, because the web app has no screen for it yet.

## Step by step

| #   | Step                                             | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | New school signs up                              | **Works (browser).** Signup with phone code, get-started checklist, default courses, trial banner, school appears as `trialing` / `starter` in the platform admin. Changing a course price works and keeps a price history. **Missing:** a "copy the public enquiry link" button.                                                                                                                                                                                                                                                                      |
| 2   | Log enquiries, overdue badge                     | **Works (browser).** Board, add, log contact, mark lost. **Gap:** the Add enquiry form has no follow-up date, so an overdue badge only appears after "Log a contact" sets one.                                                                                                                                                                                                                                                                                                                                                                         |
| 3   | Trial, convert, enroll, documents, sign, invoice | **Works, with gaps.** Enquiry to learner, camera documents with verify, enrollment, signing at the desk and from the phone link (browser), invoice and a part payment recorded with a receipt (cash tried; UPI asks for the transaction id). The trial lesson moves the enquiry to "trial scheduled" then "trial completed" by itself (API). **Gaps:** a trial cannot be booked from the screens (see list); the enrollment form is not pre-filled with the course the enquirer asked about; a licence course does not start a licence file by itself. |
| 4   | Morning rush                                     | **Works (browser; the leave screen was added after the pass).** Sick leave approved, disruption opens, suggestion applied, learners notified (browser for the disruption). Two people booking the same slot at once: one gets it, the other gets `SLOT_CONFLICT` with alternative times (API). Late cancel and the extra lesson charge are covered by backend tests. **Gaps:** the "Just taken" message does not offer the other times; no warning before an extra lesson is charged.                                                                  |
| 5   | Progress                                         | **Works (browser).** Lesson report with skill levels updates the skill matrix and shows on the learner's Progress tab; mock tests; readiness figures. **Gaps:** no offline mode for the report; learners and parents have no progress screen; no readiness board.                                                                                                                                                                                                                                                                                      |
| 6   | Licence                                          | **Works (API and browser).** Booking a driving test before day 30 is refused with the earliest date. The licence file (book test, record result, licence details) is built; I opened it but did not submit its forms. **Gaps:** no "expiring soon" list; no review request or course offer after a pass.                                                                                                                                                                                                                                               |
| 7   | Car 7 breakdown, papers, fine                    | **Works (browser and API).** Report from the car's page (the same dialog is on the instructor's lesson, not tried), car goes out of service, lessons flagged and re-planned, papers show expiry warnings. A red-light fine at 06:12 traced to the right instructor and learner (API). **Gaps:** no "trace" button on a fine; no push message (the in-app message and the bell work).                                                                                                                                                                   |
| 8   | Owner                                            | **Works.** Dashboard, GST invoice PDF, payroll, CSV/PDF reports, expiring share link with its own public page. **Gap:** the dashboard itself cannot be shared by link (reports can).                                                                                                                                                                                                                                                                                                                                                                   |
| 9   | Isolation, plan limit, suspend                   | **Works (browser and API).** A school's learner id opened from another school gives "not found"; a sixth car on the starter plan is refused (the banner already says the limit is reached); suspending a school shows "is suspended" and the picker marks it; reactivating restores it.                                                                                                                                                                                                                                                                |

## Gap list, most useful first

1. ~~**No way to book a trial lesson from the screens.**~~ Fixed. The booking form needs an enrollment, and a trial has none. Needs a "Book trial" on the enquiry and on a prospect learner.
2. ~~**Home pick-up fails.**~~ Fixed. Ticking "Pick the learner up from home" sends no address, and the server answers "pickupAddressId is required". Needs an address choice (or add) in the booking form.
3. ~~**No leave screen.**~~ Fixed. Marking an instructor sick, and approving or rejecting leave, only works through the API. The Disruptions page is ready for what it creates.
4. **No "Start a licence file" button.** Licence files only exist if created through the API or seed, so the licence board stays empty for a new school.
5. **Fines cannot be traced from the screen.** The server does it; the Fines tab has no button.
6. **Slot-conflict message.** The learner sees "That time was just taken" but not the alternative times the server sends back.
7. **Extra-lesson price is not shown before booking.** The form accepts the charge silently and tells the user afterwards.
8. **Learner and parent progress screen** (skills, notes, readiness).
9. **Expiring licences list** on the licence board.
10. **Public enquiry link:** a copy button in Settings or Enquiries.
11. **Dashboard share link.**
12. **Review request and next-course offer after a pass; "offer extra lessons" after a fail** (not built in the backend either).
13. **Offline lesson reports, web push, live updates** (planned as stretch).

## Bugs found and fixed during the pass

- **Progress tab crashed the page** for any learner with a lesson report (it read a date field that does not exist). Fixed, and the date helpers now show nothing instead of throwing on a bad value, so one bad date can no longer blank a screen. Tests added.

## Fixed after the pass

- **"Opening your school" forever on first load** (seen after working in another school). Cause: the old school's cached data was cleared after the new session had already started loading, which wiped the new school's first requests. The cache is now cleared first, and the first sign-in uses the school named in the address. Reproduced three times before, fine three times after; tests added.
- **Trial lessons can be booked from the screens**: "Book a trial" on an enquiry (makes the learner first if needed) and "Book a lesson" on a learner's page. A trial needs no course: pick car or scooter, how long, and a woman or man instructor.
- **Home pick-up works**: the booking form asks which saved address to use, or adds one on the spot.
- **Leave screen** (new "Leave" page, and a "Leave" tab for instructors): the office can mark someone away (approved at once, and it says how many lessons now need a new plan, with a link to Disruptions), approve or reject requests, and cancel leave; instructors can ask for time off. The schedule's "On leave" note now shows the instructor's name.

## Bugs found, not fixed

- A learner's Progress tab lists skills for every vehicle type until the learner has an enrolled course.

## Small things found

- The "On leave" note on the schedule always reads "An instructor": the page reads `instructorName` but the server sends `instructor_name`.
- The shared report page shows raw ageing words such as `not_due`.
- The Add enquiry form cannot set a follow-up date or who looks after it.
- The enrollment form does not pre-select the course from the enquiry.
- The same toast can show twice after "Accept all suggestions".

## Test data left in the local database

Demo-pass records: a trial lesson and completed report for Anita Deshmukh (learner L-000009, with a signed draft enrollment E-000008 for Car + Licence), a sick leave for Deepak Bhosale on 21 Dec with its disruption applied, fines on Car 1 and Car 10, and a payroll period for December. Rebuild clean demo data with `pnpm db:local --fresh`.

## Fixed after the end-to-end browser pass

1. **Learner details can now be edited** (Edit button on a learner: date of birth, email, other phone, language, emergency contact, notes), with add/change/remove for pick-up addresses and parents.
2. **Logins from the screens:** "Give a login" for a learner and for each parent (sign in by phone and a code).
3. **Same phone number is no longer silent:** adding an enquiry or learner shows which learner(s) already use it, and "Make a learner" / "Book a trial" asks whether it is the same person (attach to the existing learner) or a different one (a sibling).
4. **Form errors say what is wrong** ("PIN code: use a 6-digit PIN code.") instead of "The request is not valid."
5. **A lesson cannot be started more than 30 minutes before its time, nor marked no-show before it begins.** Payroll only pays for lessons that were really taught. Tests set a fixed clock (`backend/src/core/clock.ts`, refused in production).
6. **Lessons can be moved** (Move button on a scheduled lesson: pick another day and time, same instructor and car by default).
7. **Instructors see only the learners they teach** (a lesson with them), and no invoice or payment events in a learner's timeline.

Also: dates in the billing and enrollment tests use the school's calendar day (India), not UTC, so they no longer fail between 18:30 and midnight UTC.
