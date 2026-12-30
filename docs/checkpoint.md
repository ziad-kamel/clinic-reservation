# Checkpoint log

Every milestone that is done, newest at the bottom. Read this with [SRS.md](SRS.md), [decisions.md](decisions.md) and [plan.md](plan.md) before you continue the work. Each entry gives the date, the PR, what changed, and the next step. Update it on every milestone.

## 30 Nov 2026

### Phase 0, card 0.1: Monorepo scaffolding. Done (PR #2, merged)
- npm workspaces: `backend` (NestJS 11, Swagger, env validation, Jest), `frontend/patient` and `frontend/dashboard` (Next.js 16, Tailwind 4, shadcn/ui setup).
- Shared ESLint and Prettier config at the root; `npm run dev|build|test|lint|format`.
- Decisions D-124 to D-127.

### Supabase setup. Done (PR #3 merged, D-128)
- Dev project `clinic-reservation-dev` stays in Ireland (eu-west-1). Production goes to Frankfurt later (D-97).
- btree_gist and pgcrypto are installed. Sign-ups and the Data API are off.
- Buckets: `test-results` is private, 10 MB, allows PDF, JPEG and PNG (also WebP). `offer-images` is public, 2 MB, JPEG, PNG and WebP.

### Phase 0, card 0.2: Database connection and base schema. Done (PR #4 merged)
- Prisma 7 with the pg driver adapter. `DATABASE_URL` (pooled) for the app, `DIRECT_URL` (session) for migrate and seed. Config in `backend/prisma.config.ts`.
- Models: clinics, users (roles: super_admin, manager, doctor, staff, marketer), specialties, patient_types, patients. UUID ids, created_at and updated_at, clinic_id on every business table.
- Migrations: `20261130175029_base_schema` and `20261130235959_rls_and_extensions` (btree_gist, RLS on every public table, no policies).
- Seed: one clinic, one super-admin, five patient types at 0%, four sample specialties. Idempotent.
- `GET /health`: 200 when the database is up, 503 when it is down.
- Dev Supabase project (Ireland, eu-west-1): both migrations applied, seed data present, RLS on, security advisor clean (info only).

### Phase 0, card 0.3: Authentication and roles. Done (PR #5 merged, Trello complete)
- argon2id password hashing. `password_hash` on users and patients.
- `refresh_tokens` table (hashed, rotated on every use, RLS on). Reuse of a revoked token ends every session of that subject.
- Endpoints: `POST /auth/staff/login`, `POST /auth/patients/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`. Tokens go in HTTP-only cookies.
- Global `JwtAuthGuard` (closed by default, `@Public()` opens a route) and `RolesGuard` (`@Roles(...)`). `@CurrentUser()` gives the subject with its clinicId.
- Seed sets the super-admin password from `SEED_SUPERADMIN_PASSWORD`. Seed fix in PR #6 (clear failure messages, generates the client first).
- Decisions D-129 to D-133.
- Dev Supabase project verified: 3 migrations applied, super-admin present with a password hash, RLS on all 7 tables, security advisor shows only the expected "RLS enabled, no policies" info notes.

### Phase 0, card 0.4: Audit log module. Done (PR #8 merged, Trello complete)
- `audit_log` table, append-only: a trigger refuses UPDATE, DELETE and TRUNCATE. RLS on. No `updated_at` (decision D-134).
- `AuditService.record(actor, action, table, recordId)` and `recordView` for views of clinical records. Global module.
- Tested locally: the trigger refuses update, delete and truncate. 34 unit tests pass.
- Dev Supabase project: `audit_log` table present, RLS on, triggers confirmed, 0 rows.
- Security advisor WARN `function_search_path_mutable` on `audit_log_reject_change`. Fixed by migration `20261201000000_audit_log_fix_search_path` (`search_path = ''`). Applied locally and tested. **Not yet applied to the dev Supabase project**: ziad runs `npm run db:deploy -w @clinic/backend`, then the advisor WARN should be gone.

### Phase 0, card 0.5: Frontend shells, i18n and RTL. Done (PR #10 merged, Trello complete)
- next-intl in both apps. Locales `ar` (default) and `en`. Arabic sets `dir="rtl"`. Language switcher keeps the same page (D-135).
- Locale in the URL: `/ar/...` and `/en/...`. Next 16 request proxy (`src/proxy.ts`) chooses the locale.
- API client (`src/lib/api.ts` in each app): sends cookies, refreshes once on 401, then retries (D-131). Concurrent 401s share one refresh.
- Patient site: header, footer, login page (`/ar/login`). Uses `NEXT_PUBLIC_CLINIC_ID` (D-138).
- Dashboard: staff login (`/ar/login`). Shell checks `/auth/me`; signed out goes to login. Role menu filtered from `src/lib/roles.ts` (D-136). Route guard covers every path under the shell. Menu items are "coming soon" until their cards are built.
- Smoke test run against the local database: wrong passwords refused in Arabic, staff login, RTL/LTR switch, per-role menu, sign-out, refresh on a bad access token, and redirect to login with no refresh cookie.
- Decisions D-135 to D-138. Shared API client and i18n code is duplicated per app (D-137).

### Phase 0 complete: Foundation. Card 0.6 manual test passed (Trello complete)
- Ziad ran the apps on his machine: `npm install` and `npm run dev` start all three apps, Swagger opens at `localhost:4000/api/docs`, Prisma migrate and seed run against the Supabase dev project, the security advisor shows no RLS warnings, the super-admin logs in and a wrong password is refused, and Arabic flips the layout to RTL.
- Cards 0.1 to 0.6 are merged, with decisions D-124 to D-138 recorded.
- Open PRs at this point: PR #12 (generated Next.js `AGENTS.md` files). Assigned to ziad.

### Next step: Phase 1, clinic setup (waiting for ziad's approval)
- Phase 1 starts only after ziad approves it. Plan: `docs/plan.md`, section "Phase 1: Clinic setup".

### Phase 1, card 1.1: Account administration. Done (PR #13 merged, Trello complete)
- Endpoints under `/admin/accounts` (super-admin and manager only): list, create, edit name, disable, enable, reset password (D-139 to D-141).
- Rules in `backend/src/accounts/account-rules.ts`: super-admin manages managers, doctors, staff and marketers; manager manages doctors, staff and marketers; nobody manages super-admins.
- Creating a doctor also creates a `doctors` profile row (table in migration `20261201010000_doctors`, RLS on; D-142).
- Temporary passwords: random 12 characters, shown once, stored as argon2id (D-140). Disable and reset end the account's sessions (D-141).
- Emails are lowercase on creation and login (D-143).
- Dashboard: `/accounts` lists accounts, with a create form, disable and enable, and reset password. The password is shown once in a notice.
- Verified: lint, 40 backend unit tests, and an API test run against the local database (role rules, duplicate email, disable, enable, reset, profile row, audit rows). Browser test of the accounts screen (create, reset, disable, duplicate error).

### Phase 1, card 1.2: Specialties and patient types. Done (PR #14 merged, Trello complete)
- `/admin/specialties` and `/admin/patient-types`: list, create, update, delete. Super-admin and manager only (D-144).
- Patient type code is fixed after creation. Discount must be 0 to 100, at most two decimals (D-145).
- Delete is refused while doctors (specialty) or patients (patient type) use the item.
- Audit log now records `delete` as an action.
- Dashboard: `/specialties` and `/patient-types`, with create, inline edit and two-step delete. Built menu items link to them.
- Verified: lint, 63 backend unit tests (including discount and code validation), API run against the local database (create, update, delete, duplicates, discount limit, audit row), browser test (create, rename, delete, discount edit).

### Phase 1, card 1.3: Doctor profile. Done (PR #15 merged, Trello complete)
- `GET` and `PUT /doctor/profile` (doctor role only): the doctor sets visit price (above zero, two decimals) and slot length (5 to 120 minutes) (D-146).
- `PUT /admin/doctors/:userId/specialty` (super-admin and manager): sets or clears the doctor's specialty.
- The `doctors` table comes from card 1.1 (migration `20261201010000_doctors`, RLS on).
- Account list shows each doctor's specialty, with a "Set specialty" control.
- Dashboard: "My profile" for doctors, with price and slot length. Built menu items link to it.
- Verified: lint, 79 backend unit tests (including price and slot validation), API run against the local database (get, set, out-of-range refused, specialty set by super-admin, refused for doctor and manager on the doctor route), browser test (super-admin sets specialty, doctor saves price and slot, values persist after reload).

### Phase 1, card 1.4: Doctor schedule and time off. Done (PR #16 merged, Trello complete)
- Tables `doctor_schedules` and `doctor_time_off` (migration `20261201020000_doctor_schedule`, RLS on, CHECK constraints on weekday, minute window and time-off range). Applied to the local database. Dev Supabase needs `npm run db:deploy -w @clinic/backend` before ziad tests it.
- Endpoints (doctor role only): `GET` and `PUT /doctor/schedule` (weekly windows, replaced atomically), `GET`, `POST` and `DELETE /doctor/time-off/:id` (D-147 to D-150).
- Clinic-local time helper in `backend/src/doctors/timezone.ts` (Intl-based, no new dependency).
- Dashboard: "My schedule" (live for doctors) with the weekly hours editor and the days-off list (add whole day or part day, remove).
- Verified: lint, typecheck, 101 backend unit tests (timezone conversion including Cairo winter time, overlap and end-after-start rules, time-off range resolution, DTO bounds), `npm run build -w @clinic/dashboard`.
- Verified in card 1.5 (ziad's manual test): see the Phase 1 entry below. Both need the backend running with a seeded doctor on the local database, and the backend `.env` is not set up in this session. Ziad's manual test (card 1.5) covers them.

### Phase 1, card 1.5: Manual test. Done (ziad's test passed, no failures, Trello complete)
- Ziad set up a realistic clinic: a manager, two doctors, a staff user and a marketer, with specialties and patient types.
- Checked: the manager cannot create another manager; a patient type discount can be edited; a doctor can set price, slot length, weekly hours and a day off; a disabled account cannot log in.

## Phase 1 complete (clinic setup)
- Cards 1.1 to 1.5 are merged or tested: accounts (D-139 to D-143), specialties and patient types (D-144, D-145), doctor profile (D-146), doctor schedule and time off (D-147 to D-150), and the manual test.
- Decisions for Phase 1 are in `docs/decisions.md`. The next phase is Phase 2, patient booking, which starts only after ziad approves it.

## Phase 2: patient booking

### Phase 2, card 2.1: Patient registration and login. Done (PR #18 merged, Trello complete)
- `POST /auth/patients/register` (public): full name, Egyptian mobile, password of at least 8 characters, WhatsApp consent. Creates the patient with the clinic's "normal" type and signs them in (D-151 to D-153).
- Phone normalisation in `backend/src/auth/phone.ts` is shared by registration and login. Login accepts any spelling of the number.
- Duplicate phone in a clinic is refused with 409, including the race between two sign-ups.
- Patient site: `/register` in ar and en, with a link from the sign-in page.
- Verified: lint, typecheck, 123 backend unit tests (phone formats, duplicate refused, race refused, invalid phone refused, DTO rules), `npm run build -w @clinic/patient`.
- Not yet verified: a live register and sign-in against the local database, and a browser test (ziad's Phase 2 manual test covers them).

### Phase 2, card 2.2: Medical history profile. Done (PR #19 merged, Trello complete)
- `GET` and `PUT /me/medical-history` (patients only). Each save adds a version; the table refuses UPDATE, DELETE and TRUNCATE (migration `20261201030000_medical_history`, RLS on, D-154).
- Reads of the latest version and saves are audited (`view` and `create` on `medical_history_versions`).
- Patient site: "My medical history" at `/medical-history` in ar and en, with a sign-in prompt when there is no session.
- Verified: lint, typecheck, 131 backend unit tests (patient-only rule, version numbering, first save, audit on read and save, concurrent save refused, 2000-character limit), `npm run build -w @clinic/patient`.
- Not yet verified: a live save and reload (ziad's Phase 2 manual test covers it). The local database and the backend `.env` are not running in this session. Dev Supabase needs `npm run db:deploy -w @clinic/backend` to apply migration `20261201030000_medical_history`.

### Phase 2, card 2.3: Doctor list and availability. Done (PR #20 merged, Trello complete)
- Public endpoints: `GET /doctors` (optional specialty filter), `GET /doctors/:id/availability?date=` and `GET /doctors/:id/bookable-dates?month=`. The clinic is named in the query, as on the patient site (D-156).
- Slot rules in `backend/src/doctors/browse/availability.rules.ts`: weekly window split by slot length, minus time off, minus past slots, minus bookings (none until card 2.4). Clinic timezone throughout (D-155).
- Patient site: "Our doctors" at `/doctors` (specialty filter), and each doctor at `/doctors/[id]` with a month calendar that allows only days with free times, and the free times for the chosen day. Booking follows in card 2.4.
- Verified: lint, typecheck, backend unit tests (slot splitting in Cairo time, fit inside window, time off, past slots, bookings, no slot length, other weekdays, midnight window, month and leap-year days), `npm run build -w @clinic/patient`.
- Not yet verified: the three endpoints against a database (none is running in this session), and a browser test of the calendar. Ziad's Phase 2 manual test covers them.

### Phase 2, card 2.4: Booking with price snapshot and WhatsApp handoff. Done (PR #21 merged, Trello complete)
- `appointments` table (migration `20261201040000_appointments`, RLS on). Guards: status and price checks, and the no-overlap exclusion constraint for live bookings (D-157). Needs the `btree_gist` extension on dev Supabase.
- `GET /appointments/price-preview?doctorId=` and `POST /appointments` (patients only). Booking re-checks the slot under a doctor row lock, stores the snapshot prices, and returns the WhatsApp handoff link (D-157 to D-159).
- Shared pricing function in `backend/src/appointments/pricing.ts`, used by both the preview and the booking (D-158).
- Patient site: free times on the doctor page are now buttons. Picking one opens the booking panel, with the price breakdown, a complaint field, and confirm, which goes to WhatsApp.
- Verified: lint, typecheck, 159 backend unit tests (pricing and rounding, outside working hours refused, already-booked slot refused, race at the database refused, lock taken, snapshot values, WhatsApp link, patient-only, doctor not bookable), `npm run build -w @clinic/patient`.
- Not yet verified: a live booking against a database, and the exclusion constraint itself. Ziad's Phase 2 manual test covers both.

### Phase 2, card 2.5: My appointments and cancellation. Done (PR #22 merged, Trello complete)
- `GET /me/appointments` (patients only): own visits, with `canCancel`, the reason if not, and the cancel deadline. Times are in clinic time.
- `POST /appointments/:id/cancel`: cancels a pending or confirmed visit up to 2 hours before it starts (BR-5). Audited (D-160).
- Shared state machine in `backend/src/appointments/appointment-status.ts`, which the cancel check uses.
- Patient site: "My appointments" at `/appointments`, upcoming and past, with a two-step cancel.
- Verified: lint, typecheck, backend unit tests (1 hour before refused, 3 hours before allowed, the exact 2-hour boundary, finished visits refused, another patient's visit not found, lost race refused, staff refused, list deadline), `npm run build -w @clinic/patient`.
- Not yet verified: a live list and cancel against a database. Ziad's Phase 2 manual test covers them.


### Phase 2, card 2.6: Patient manual test fixes. Done (PR #23 and PR #24 merged, Trello complete)
- PR #23: patient navigation after sign-in and registration. Header nav for a signed-in patient (Doctors, My appointments, My medical history, Sign out), and home page cards.
- PR #24: the header re-reads the session on every page change and after sign-in, registration and sign-out, so Sign in no longer stays after login. The header shows the patient's name and "Patient" (مريض in Arabic). `GET /auth/me` now also returns `displayName`. PR #24 came from `claude/patient-header-session` by mistake (not the project branch), and was left as it was rather than force-pushed.
- Ziad's card 2.6 manual test passed on everything except the two header items, fixed in PR #24.
- Verified: typecheck, lint, `npm run build -w @clinic/patient`, backend auth unit tests (42 passing).
- Not yet verified: the header against a live backend (ziad's manual test covers it).

## Phase 2 complete (cards 2.1 to 2.6)
- Cards 2.1 to 2.5 merged (PRs #19 to #22 and the earlier Phase 2 PRs), each with its checkpoint. Card 2.6 is the manual test of the whole patient flow, and its two header fixes are in PRs #23 and #24.
- Still open for the dev database: `btree_gist` on the dev Supabase, and `npm run db:deploy -w @clinic/backend` to apply the migrations for cards 2.2 and 2.4.

### Security fix: search_path on the medical history trigger. Done (PR #25 merged, applied on dev)
- Supabase security advisor warning on `public.medical_history_reject_change` (mutable search_path, from card 2.2). Migration `20261201050000_medical_history_fix_search_path` pins it to `''`. The function body only raises an exception, so no table names need qualifying.
- Ziad approved the PR and ran `npm run db:deploy -w @clinic/backend` on dev. Security advisor re-checked: the search_path warning is gone; only the 13 info-level "RLS enabled, no policies" notices remain, expected because the backend enforces access.

## Current state (30 Nov 2026, end of session)
- Done: Phases 0 and 1; Phase 2 (cards 2.1 to 2.6), with card 2.6 ticked on Trello; the search_path fix (PR #25) applied on dev.
- Open for dev: nothing blocking. Earlier steps were run by ziad (btree_gist enabled, migrations deployed).
- Open for the repo: none. All PRs for this work are merged; the working branch matches main.
- Next step: wait for ziad's go-ahead to start Phase 3 (see docs/plan.md). Work one card per PR, assign ziad, tick Trello, and log each card here.

## Phase 3: staff desk

### Phase 3, card 3.1: Daily appointments board and status changes. Done (PR #27, Trello complete)
- `GET /staff/appointments?date=&status=` (staff only) and confirm, cancel and no-show endpoints (D-161, D-162). Confirm only before the visit starts, no-show only after it has started and only for confirmed visits.
- Dashboard "Bookings": day board grouped by doctor, and a pending list with quick confirm.
- Verified: typecheck, lint, backend unit tests, `npm run build -w @clinic/dashboard`. Not yet verified against a live database (ziad's Phase 3 manual test covers it).

### Phase 3, card 3.2: Patient search and patient type assignment. Done (merged in PR #27, Trello complete)
- `GET /staff/patients?q=`, `GET /staff/patients/:id`, `GET /staff/patient-types`, `PUT /staff/patients/:id/type` (D-163, D-164). Changing the type reprices open bookings only.
- Dashboard: "Patients" (search) and the patient page, with the type selector.
- Verified: typecheck, lint, 195 backend unit tests, dashboard build. Not yet verified against a live database.

### Phase 3, card 3.4: Test results upload. Done (PR #29 merged, Trello complete)
- Migration `20261201060000_test_results` (table `test_results`, RLS on, type and size checks). **ziad to run `npm run db:deploy -w @clinic/backend` on dev.**
- `POST /staff/test-results` (multipart: patientId, optional appointmentId, file), `GET /staff/patients/:id/test-results`, `GET /staff/test-results/:id/signed-url` (300 seconds, audited), `GET /staff/patients/:id/appointments` (for the visit picker). Staff only (D-167 to D-170).
- Dashboard: upload form and results list on the patient page.
- Verified: typecheck, lint, 212 backend unit tests, `nest build`, `npm run build -w @clinic/dashboard`. Not yet verified against Supabase Storage. Needs the `test-results` bucket and the two Supabase variables in `backend/.env`.
### Phase 3, card 3.3: Temporary password for patients. Done (PR #28 merged, Trello complete)
- `POST /staff/patients/:id/temporary-password` (staff only): 12-character password, hash stored, patient sessions ended, audit entry (D-166).
- Dashboard: "Temporary password" on the patient page, showing the password once.
- Verified: typecheck, lint, 198 backend unit tests, `npm run build -w @clinic/dashboard`. Not yet verified against a live database; ziad's Phase 3 manual test covers the patient login.

### Phase 3, card 3.5: Manual test: Phase 3. Done (ziad passed it on 1 Dec 2026, Trello complete)
- ziad ran the Phase 3 test on his machine: the desk board and status changes, patient search and type change, temporary password login, test result upload and open, and the no-complaint check. He reported "everything ran as expected".
- Supporting fix: PR #30 comments out the empty Supabase lines in `backend/.env.example`. An empty `SUPABASE_URL` fails startup validation (D-169).

## Phase 3 complete (cards 3.1 to 3.5)
- Merged: PR #27 (cards 3.1 and 3.2), PR #28 (card 3.3), PR #29 (card 3.4), PR #30 (env example fix).
- Dev database: `npm run db:deploy` reported no pending migrations, so `20261201060000_test_results` is applied.
- Next: Phase 4 (doctor workspace), from docs/plan.md. It starts when ziad says "go".

### Phase 4, card 4.2: Prescriptions with 24-hour lock. Done (PR open for review, Trello complete)
- Migration `20261201070000_prescriptions`: tables `prescriptions` (one per visit) and `prescription_items`, RLS on, and the lock triggers (D-175). **ziad to run `npm run db:deploy -w @clinic/backend` on dev.**
- Backend module `prescriptions`: `GET /doctor/appointments/:id/prescription`, `POST /doctor/appointments/:id/prescription`, `PUT /doctor/prescriptions/:id`, `GET /doctor/patients/:id/prescriptions`. Rules in D-176.
- Dashboard: editor at `/today/visits/[appointmentId]` (per-line kind toggle, reorder, add, remove) and the list at `/today/[patientId]/prescriptions`.
- Verified: backend typecheck, lint, 229 unit tests (window at 23h ok, 25h refused, other doctor refused, pending visit refused, one per visit). Dashboard typecheck, lint, `next build`. Migration applied in order to a scratch Postgres 16, and the triggers checked: line CHECK, edits inside the window allowed, prescription DELETE refused, old-row UPDATE and old-line INSERT refused.
- Not yet linked from the day list and record page (D-177). Those links come after PR #32 merges. Print is card 4.3.
## Phase 4: doctor workspace

### Phase 4, card 4.1: Today's patients and patient record. Done (PR #32 merged, Trello complete)
- `GET /doctor/appointments?date=` (doctor only, defaults to today in clinic time), `GET /doctor/patients/:id` (history, this doctor's visits with complaints), `GET /doctor/patients/:id/test-results`, `GET /doctor/test-results/:id/signed-url`. Access rule and audit in D-171 to D-174.
- Backend module `doctor-workspace` (rules, service, controller, specs). `StaffModule` now exports `TestResultsService`.
- Dashboard: "Today's patients" (day list with date picker) at `/today`, and the patient record at `/today/[patientId]` with tabs for history, visits and test results. Menu item for doctors only.
- Verified: backend typecheck, lint, 224 unit tests passing (includes the new doctor workspace specs), `next build` for the dashboard. Not yet verified against a live database.
- Prescriptions tab and prescription data come in card 4.2.

### Phase 4, card 4.4: Complete the visit. Done (PR open for review, Trello complete)
- `POST /doctor/appointments/:id/complete` (doctor only, D-180): confirmed visit, already started, the doctor's own visit. Uses `completeVisitBlock` in `appointments/appointment-status.ts`. Conditional update, audited.
- Day list and the prescription editor show "Complete visit" only when the server says it can be completed (`canComplete`).
- Verified: backend typecheck, lint and 14 doctor workspace tests (completion cases included) passing. Dashboard typecheck, lint, `next build`. No migration in this card.
- Not yet verified against the live database; ziad's Phase 4 manual test covers it.
### Phase 4, card 4.3: Prescription PDF, plus editor and record links. Done (PR open for review, Trello complete)
- Puppeteer 25.17.0 added to the backend. Its Chromium is downloaded by `npm install`, so **ziad to run `npm install` after merging.** No migration in this card, so no `db:deploy`.
- `GET /prescriptions/:id/pdf?locale=ar|en` (doctor with access, or the owning patient) and `GET /me/prescriptions` (patient). Rules in D-178 and D-179.
- Dashboard: "Print prescription" in the editor. Day list and record page now link to the editor and to the patient's prescriptions (D-177 links).
- Patient site: "My prescriptions" at `/prescriptions` with a PDF download per prescription; link in the header.
- Verified: backend typecheck, lint and 245 unit tests. Template checked by rendering an Arabic and an English sample with headless Chromium (output looked right). Dashboard and patient `next build` and lint.
- Not yet verified: a live print through the API with a real Supabase database and the Chromium that `npm install` downloads.


## Phase 4 complete (cards 4.1 to 4.5)

- Merged: PR #32 (card 4.1, day list and patient record), PR #33 (card 4.2, prescriptions with the 24-hour lock), PR #34 (card 4.3, prescription PDF and patient copy, plus the day-list and record links), PR #35 (card 4.4, complete the visit).
- Migration `20261201070000_prescriptions` applied on dev by ziad. Puppeteer's Chromium installed by `npm install`.
- Card 4.5, manual test: ziad passed all five steps on 1 Dec 2026 (Trello complete). He also reported a booking failure and a dimmed confirm button on the patient booking page as a new patient. He reported it fixed, without a code change on main. The cause was the shared session cookie clash, fixed in PR #37 (D-181). A 403 from the booking endpoints, which only accept patient sessions, showed as "We could not reach the server". PR for this card adds a clear 403 message and an explanation for the disabled Confirm button (D-182).
- Next: Phase 5 (ratings), from docs/plan.md. It starts when ziad says "go".

## Phase 5: ratings

### Phase 5, card 5.1: Rating popup and rating API. Done (PR open for review, Trello complete)
- Migration `20261201080000_ratings`: table `ratings` with unique `appointment_id`, stars check 1 to 5, database triggers that allow a rating only for the patient's completed visit and refuse any UPDATE or DELETE, RLS on. **ziad to run `npm run db:deploy -w @clinic/backend` on dev.**
- Backend module `ratings`: `GET /me/pending-ratings` (completed, unrated visits, oldest first) and `POST /ratings` (patient only). Rules in D-183.
- Patient site: rating popup mounted in the site layout, shown on each sign-in (D-184). Arabic and English text.
- Verified: backend typecheck, lint, 269 unit tests (includes 15 new rating specs). Patient app typecheck, lint, `next build`. Migration applied in order to a scratch Postgres 16 and the triggers and constraints checked: valid rating saved; duplicate, non-completed visit, other patient, out-of-range stars, UPDATE and DELETE all refused.
- Not yet verified against Supabase or in a browser. The manual test in card 5.3 covers the popup.

### Phase 5, card 5.2: Doctor ranking. Done (PR open for review, Trello complete)
- Migration `20261201090000_doctor_rating_stats`: view `doctor_rating_stats` (average stars and count per doctor). **ziad to run `npm run db:deploy -w @clinic/backend` on dev, after the card 5.1 migration.**
- `GET /doctors` now returns `averageStars` and `ratingCount` and sorts by rating (D-185, pure sort helper in `doctor-ranking.ts`).
- Patient site doctor list shows the average and count, or "no ratings yet".
- Verified: backend typecheck, lint and 54 doctor tests (5 new ranking specs). Patient app typecheck, lint, `next build`. View checked on scratch Postgres 16 (average 4.00, count 1).
- Not yet verified against Supabase; card 5.3 covers it.

## Phase 5 complete (cards 5.1 to 5.3)

- Merged: PR #39 (card 5.1, rating popup and rating API), PR #40 (card 5.2, doctor ranking).
- Migrations `20261201080000_ratings` and `20261201090000_doctor_rating_stats` need `npm run db:deploy` on dev. Ziad to confirm that ran.
- Card 5.3, manual test: all six steps reported as passed by ziad on 1 Dec 2026, relayed through the project coordinator. Trello complete.
- Next: Phase 6 (offers and marketer), from docs/plan.md. It starts when ziad says "go".

## Phase 6: offers and marketer

### Phase 6, card 6.1: Offers management for the marketer. Done (PR open for review, Trello complete)
- Migration `20261201100000_offers`: table `offers` (Arabic and English title and description, image path, discount 1 to 90, start, end, removed_at, created by), check constraints on the discount and the window, RLS on. **ziad to run `npm run db:deploy -w @clinic/backend` on dev.** Image bucket `offer-images` (public, 2 MB) is the one set up in Supabase earlier.
- Backend module `offers`: `GET`, `POST`, `PUT /:id`, `POST /:id/end`, `DELETE /:id` under `/marketer/offers`, marketer role only. Rules in D-186 to D-190 and `offer.rules.ts`.
- Dashboard: "Offers" screen at `/offers` (sections for active, upcoming, ended, removed; form with image preview; edit only before start; end and remove with confirm). Menu item is now for the marketer only.
- Verified: backend typecheck, lint, offer rules and service specs (22 tests in `src/offers`). Dashboard typecheck and lint. Migrations applied in order to a scratch Postgres 16 and the discount and window constraints checked.
- Not yet verified against Supabase or in a browser. Card 6.4 covers it.

### Phase 6, card 6.2: Public offers page. Done (PR open for review, Trello complete)
- Backend: `GET /offers/active?clinicId=` (public, D-191). Patient site: `/offers` page with the active offers in the visitor's language, "Book now" to the doctor list, and an Offers link in the header. Translations in en and ar.
- Verified: backend typecheck, lint and the offers specs (24 passing, includes 2 new listActive specs). Patient app typecheck, lint and `next build`.
- Not yet verified against Supabase or in a browser; card 6.4 covers it. This branch is stacked on card 6.1 (PR #42), so merge #42 first.

### Phase 6, card 6.3: Apply offers at booking. Done (PR open for review, Trello complete)
- Migration `20261201110000_appointment_offer`: `appointments.offer_id` (nullable, FK to `offers`). **ziad to run `npm run db:deploy -w @clinic/backend` on dev, after the card 6.1 migration.**
- Booking applies the biggest active offer inside the transaction (D-192), stores the snapshot, shows the offer in the price preview and in the WhatsApp message. The patient booking panel shows an "Offer" line in the price breakdown.
- Verified: backend typecheck, lint, full jest suite (306 tests; new specs cover the query window, the biggest-offer pick, the snapshot, the message, and the preview). Patient app typecheck, lint, `next build`. Migration applied on the scratch Postgres 16.
- Not yet verified against Supabase or in a browser; card 6.4 covers it. This branch is stacked on card 6.2 (PR #43), which is stacked on card 6.1 (PR #42): merge them in that order.

## Phase 6 cards merged (6.1 to 6.3)

- Merged: PR #42 (card 6.1, marketer offers), PR #43 (card 6.2, public offers page), PR #44 (card 6.3, offers at booking). All merged by ziad on 1 Dec 2026.
- Migrations `20261201100000_offers` and `20261201110000_appointment_offer` need `npm run db:deploy` on dev. Ziad to confirm that ran.
- Card 6.4, manual test (for ziad, as the marketer unless noted):
  1. Create an offer that starts in a few minutes, with an image and Arabic and English text. It appears in the marketer list as upcoming, and on `/offers` on the patient site once it starts.
  2. Create a second offer that overlaps it with a bigger percentage. A new booking gets the bigger one, and the price preview names it.
  3. Price breakdown: doctor price, patient-type discount and offer discount are shown, and the final price is right (for example 500 EGP, 10% type, 20% offer = 360 EGP).
  4. Remove the offer: it leaves `/offers` at once, and it moves to the removed section. The earlier booking keeps its discount and final price.
  5. As the marketer, try the other screens (bookings, patients, accounts). Nothing but Offers should open.
- Status: waiting for ziad's result on card 6.4.

### Phase 6, card 6.4: Manual test. Passed (ziad, 1 Dec 2026, 11:10 PM Cairo)
- Step 1, an offer starting in a few minutes appears on time: pass.
- Step 2, two overlapping offers, the booking gets the bigger one: pass.
- Step 3, price breakdown shows both discounts and the right final price: pass.
- Step 4, removing the offer takes it off the page at once, and the earlier booking keeps its discount: pass.
- Step 5, the marketer cannot open any screen except Offers: pass.
- Phase 6 is complete. Ziad to merge this PR.

### Phase 6 follow-ups (1 Dec 2026)
- "Add offer" failed with "That offer no longer exists." Fixed by PR #46 (the dashboard now shows the API's own message, and a 404 on save has its own text). Ziad restarted the API on main and confirmed that "Add offer" now works. The earlier 404 came from the API build he was running, not from the create path.
- Ziad confirmed the patient-type discount applies to lab tests and medicines too (D-194). The future target-type work in D-193 must include it.

## Phase 7: manager dashboard and reports

### Phase 7, card 7.1: Manager dashboard statistics. Done (PR open for review, Trello complete)
- No migration. Backend module `reports`: `GET /manager/dashboard?from=&to=` (super-admin and manager, D-198). Visits, distinct patients, visits by patient type with share, and the top rated doctor per specialty. Rules in D-195 to D-198 and `report-window.ts` and `dashboard-stats.ts`.
- Dashboard: "Reports" screen at `/reports` with from and to date pickers (default: first day of this month to today), stat cards, a bar per patient type, and a top doctor per specialty. Menu item is live for super-admin and manager.
- Verified: backend typecheck, lint, full jest suite (319 tests; 13 new for the range rules and the figures). Dashboard typecheck, lint and `next build`.
- Not yet checked in a browser or against Supabase; the manual test in card 7.5 covers the numbers.
- Next: card 7.2 (financial daily and monthly reports) is stacked on this branch, so merge this PR first.

### Phase 7, card 7.2: Financial, daily and monthly reports. Done (PR open for review, stacked on card 7.1)
- No migration. `GET /manager/reports/daily?date=` (every completed visit of the day, with its money and the day's totals) and `GET /manager/reports/monthly?month=` (one row per day of the month and the month's totals). Money is worked with the booking price function (D-199, `financial-report.ts`).
- Dashboard: "Daily report" and "Monthly report" pages with a day picker and a month picker, and tabs on every reports page.
- Verified: backend typecheck, lint, full jest suite (327 tests; new specs for the SRS worked example, rounding and cent totals, and the date helpers). Dashboard typecheck, lint and `next build`.
- Not yet checked in a browser or against Supabase; card 7.5 covers the numbers.

### Phase 7, card 7.3: Offers report. Done (PR open for review, stacked on card 7.2)
- No migration. `GET /manager/reports/offers?from=&to=`: per offer, the completed visits that used it, gross, type discount, offer discount and net. Offers with no visits in the range are left out. Removed offers still show (D-189). Rule in `offers-report.ts` (FR-M7).
- Dashboard: "Offers report" page at `/reports/offers` with a date range, and a tab on every reports page.
- Verified: backend typecheck, lint, full jest suite (329 tests; 2 new for the offers report). Dashboard typecheck, lint and `next build`.
- Not yet checked in a browser or against Supabase; card 7.5 covers the numbers.

### Phase 7, card 7.4: PDF and Excel export. Done (PR open for review, stacked on card 7.3)
- New dependency `exceljs` 4.4.0 (pinned exact, D-200). `PdfModule` gives one shared Chromium to prescriptions and reports.
- `GET /manager/reports/:type/export?format=pdf|xlsx&lang=` for daily, monthly and offers. The PDF and the Excel file are drawn from the same table as the screen (D-200). Export buttons are on each financial report page.
- Verified: backend typecheck, lint, full jest suite (new specs for the document, escaping and Excel readback). A real PDF was rendered with the local Chromium in Arabic, right-to-left, and checked by eye. Dashboard typecheck, lint and `next build`.
- Not yet checked in the browser against Supabase; card 7.5 covers the numbers. Production needs `PUPPETEER_EXECUTABLE_PATH` or the bundled Chromium, as prescriptions already do.

### Phase 7 fix: PDF export becomes a print view (D-201)
- The PDF button opens the report in a new window and starts the print dialog, so the user chooses Save as PDF. The HTML comes from `GET /manager/reports/:type/export?format=html`, the same HTML the server PDF uses. The server PDF stays in the API but the button does not call it. Excel is unchanged.
- Verified: backend typecheck, lint, full jest suite, with a spec that the print HTML is escaped and carries the same figures as the PDF. Dashboard typecheck, lint and `next build`. Not yet checked in a browser; ziad checks it in the manual test.

### Phase 7, card 7.5: Manual test. Passed (ziad, 1 Dec 2026, 11:58 PM Cairo)
- Ziad reported all steps pass: dashboard counts, a day's net equals the sum of its completed final prices, the offer discount shows separately from the type discount, and the exports match the screen in Arabic and English.
- Note: the PDF export was changed during testing. The PDF button now opens the print view and ziad saves as PDF (D-201). Excel is unchanged.
- Trello: card 7.5 complete.

## Phase 7 complete

- Merged: PR #49 (7.1 dashboard), #50 (7.2 daily and monthly), #51 (7.3 offers report), #52 (7.4 exports), #53 (PDF failure logging), #54 (PDF print view, D-201).
- Decisions: D-195 to D-201.
- No database migrations in Phase 7. Dependency added: exceljs 4.4.0 (exact). After pulling, run `npm install` at the repo root.
- Known limit: the server PDF (`format=pdf`) needs Chromium on the server. Ziad's machine could not produce it; the button uses the print view instead.
- Next: Phase 8 (WhatsApp Cloud API), starts once the clinic has a Meta Business account (plan 8.1, ziad).

## Phase 8 deferred (2 Dec 2026)

- Ziad decided to skip Phase 8 (WhatsApp Cloud API) for now, because the Meta Business account is not ready. A regular WhatsApp account cannot send automated reminders. Recorded in D-202. The backend keeps the wa.me handoff only: no automated reminders (FR-N1) and no WhatsApp password reset (FR-P13). `docs/plan.md` marks Phase 8 as deferred; its cards are unchanged.
- Phase 9 (hardening and go-live) is next. Ziad will say go before it starts.
- Phase 9 can run without Phase 8, with one exception. Card 9.1's rate limit on the reset endpoints waits for Phase 8.4. The rest of 9.1 (role and clinic audit, login and register rate limits, Helmet, cookie flags, npm audit) does not need Phase 8. Cards 9.2 to 9.4 do not need Phase 8 either. Card 9.5's go-live checklist has no reminder check in the plan, so it does not need Phase 8 either. The plan's Phase 9 row still says "All" and is not changed here.

## Phase 9: hardening and go-live

### Phase 9, card 9.1: Security review. Merged (PR #57)
- Role and clinic check audit: every controller reviewed, and the results are in `docs/security-review.md`. No gaps found. Patient-only routes are checked in their services.
- Rate limits: sign-in 10 a minute and registration 5 a minute per address (D-203). The reset limit waits for card 8.4, which is deferred (D-202).
- Helmet 8.3.0 is on. The content security policy is off for Swagger. `TRUST_PROXY_HOPS` is read for the hosting setup (9.3).
- Cookies: HTTP-only, Lax, and Secure in production. **Open for 9.3:** the apps and the API must share a site, or the cookies need `SameSite=None; Secure`. See the review.
- npm audit: 3 high in Prisma's config package (`effect`), accepted as D-203, so it is not clean yet. Ziad to confirm the acceptance. Also 2 moderate (exceljs's uuid, accepted).
- Verified: backend typecheck, lint, full jest suite (340 tests, 3 new for the login and register limits).

### Phase 9 decisions (2 Dec 2026, ziad)
- The npm audit risk in D-203 is accepted. Ziad said "do what is good", and this is the recommendation.
- Hosting stays local for now (D-204). Card 9.3 is deferred, and the cookie SameSite choice goes with it.
- Card 9.2 (production Supabase and backups) stays with ziad.
- Card 9.4 (seed data and performance) waits for ziad's go.

### Phase 9, card 9.4: Performance and acceptance check. In review (PR open)
- Seed: `npm run db:seed` (base data), then `SEED_SCALE_CONFIRM=yes npm run db:seed:scale -w @clinic/backend` (new). The scale seed refuses to run in production and does nothing when it has already run. It adds 50 doctors, 300 patients, 4,950 visits (2,916 completed, 955 ratings) across 30 days back and 14 days ahead, and one 10% offer. Run it only on a local or scratch database.
- Timings on a local build (API and Next built with `next build`, scratch Postgres, 50 doctors and 4,950 visits). API median under 20 ms for the patient and manager endpoints, and about 160 ms for the monthly report, the monthly Excel export and the monthly print view. Pages in headless Chromium, 390 px wide, median of three runs: doctors list 0.70 s, offers 0.69 s, dashboard today 0.70 s, reports statistics, daily, monthly and offers 0.67 to 0.75 s. All under the 2 second target (NFR-5).
- Acceptance criteria (SRS section 10). Covered by backend unit tests (340 passing): cancel 1 hour ahead refused and 3 hours ahead allowed; prescription correction allowed at 23 hours and refused at 25 hours; the SRS offer example (500 EGP, 10%, 20% gives 360, with 50 and 90 discounts); the biggest offer wins and is snapshotted; offers can be edited only before they start; the offer report keeps removed offers. Double booking is covered by the unique-index test. The daily and monthly figures match the exports, since both read the same table.
- Not covered by automated tests, left for the manual go-live run (card 9.5): the rating popup repeating, prescription print content, the Arabic right-to-left walkthrough on each screen, the offer appearing and disappearing at its start and end times, and the WhatsApp handoff message. Reminders and password reset are in Phase 8 (deferred, D-202).
- Known issue, not fixed here: on the dashboard at 390 px wide, the page is about 107 px wider than the screen on every page (not only the reports), so it scrolls sideways. The patient app does not show this. Staff use the dashboard on a computer, so it is noted for later.
- Local setup note: `npm run start:dev` with `tsx` does not convert a string `PORT` in `.env` (the class decorator metadata is not emitted, as far as I can tell). The compiled build (`npm run build`, then `node dist/main.js`) converts it correctly, so the production path is not affected.

## Phase 10 planned (2 Dec 2026)

- Ziad sent new requirements: consultations, queue numbers, payments and receipts, staff front desk, staff home page, and a patient landing page with an offer carousel and doctor search. All 16 questions are answered in the thread.
- Added Phase 10 (cards 10.1 to 10.10) to `docs/plan.md` and decisions D-205 to D-213 to `docs/decisions.md`.
- Ziad's actions before the related cards: create the `doctor-photos` bucket (card 10.2), and run `npm run db:deploy -w @clinic/backend` on dev after each migration (card 10.1 first).
- Risk noted in D-212: the phone number as the default password is guessable. The forced change at first login and the login rate limit reduce it.

### Phase 10, card 10.1: Data model. In review (PR open)
- Migration `20261202100000_phase10_data_model`: appointments get `kind` (appointment or consultation), `queue_date` and `queue_number` (unique per doctor per day); doctors get `consultation_price` and `photo_path`; patients get `must_change_password`; new table `payments` (one per appointment, RLS on).
- Queue rule `nextQueueNumber` in `backend/src/appointments/queue.rules.ts` with unit tests.
- **Ziad to run `npm run db:deploy -w @clinic/backend` on dev.**
- Pre-existing drift, not changed here: Prisma's schema differs from three earlier migrations (the offer foreign key on appointments, the `prescription_items` clinic foreign key, and the `test_results` appointment foreign key). `prisma migrate diff` shows them on the original schema too. Check before go-live.

### Phase 10, card 10.2: Doctor profile, consultation price and photo. In review (PR open)
- `PUT /doctor/profile` takes an optional `consultationPrice` (D-205). Omit to leave it unchanged, send null to clear it.
- `POST /doctor/profile/photo` takes a multipart field `photo`: JPEG, PNG or WebP, 2 MB at most, checked by its file signature. The photo goes to the public bucket `doctor-photos` (override with `STORAGE_BUCKET_DOCTOR_PHOTOS`). Each upload gets a new file name, so a browser never shows an old photo, and the old file is removed after the new one is saved.
- The profile returns `photoUrl` and `consultationPrice`. The storage path is not sent to the browser.
- Doctor profile screen: consultation price field and photo upload, in Arabic and English.
- Verified: backend 344 + new doctor specs (75 in `src/doctors`), typecheck, lint. Dashboard typecheck and lint.

### Phase 10, card 10.3: Consultation booking. In review (PR open)
- `POST /appointments` takes `kind` (appointment or consultation, default appointment). A consultation uses the doctor's consultation price (D-205), stores no complaint, and gets a queue number. An appointment still needs a complaint.
- `GET /appointments/price-preview` takes `kind` too, so the price shown matches the booking.
- Every booking gets a queue number for its visit day, in booking order, from the same locked transaction as the slot check (D-206). Queue numbers are returned on the booking.
- Patient booking panel: choose appointment or consultation, complaint only for appointments.
- Not in this card: the WhatsApp message still says "appointment" for both kinds, and staff booking of consultations comes with card 10.7.
- Verified: backend 372 tests passing, typecheck and lint. Patient app typecheck and lint.

### Phase 10: booking type and queue number on the doctor and staff screens. In review (PR open, stacked on PR #64)
- Ziad noticed that the doctor day list and the staff bookings list did not show whether a booking was an appointment or a consultation.
- The doctor's day list and the staff desk list now include `kind` and `queueNumber`. The doctor and staff screens show the type and the queue number. The complaint line shows only for appointments.
- Stacked on the card 10.3 branch, so merge PR #64 first. Verified: backend 372 tests passing, typecheck and lint. Dashboard typecheck and lint.

### Phase 10, card 10.4: Reports with consultations. In review (PR open)
- Daily and monthly reports split totals by kind (`byKind`): appointments and consultations (D-205). Each daily line has a Type column.
- Exports (PDF print view and Excel) add a Type column in the daily report and two subtotal rows (appointments and consultations) after the totals.
- Dashboard daily and monthly screens show both kinds, and the daily table has a Type column.
- Not changed: the offers report still counts all completed visits per offer, consultations included (D-205 allows offers on consultations). A per-kind split there can come later if ziad wants it.
- Verified: backend 374 tests passing, typecheck, lint. Dashboard typecheck and lint.

### Phase 10: patient My appointments shows type and queue number. Merged (PR #68)
- My appointments lists each visit's type (appointment or consultation) and its queue number. Ziad found that bookings were missing from this screen.
- After a booking, the booking panel shows the queue number and type. WhatsApp is now a "Continue on WhatsApp" link, not an automatic redirect.
- Ziad confirmed the fix in his manual test.
- Not in this change: the staff front-desk booking and its queue number come with card 10.7. The landing page comes with card 10.5.

### Phase 10, card 10.5: Patient landing page and offer carousel. In review (PR open)
- The home page is one landing layout for visitors and signed-in patients (D-209): a clinic card, the offer carousel, two search boxes, and all doctors as cards.
- Offer carousel shows active offers only, one at a time, rotating every 7 seconds and repeating (D-209 asks for 5 to 10 seconds). Dots let the patient jump to an offer.
- Doctor name box matches partial, case-insensitive text (D-210). The specialty box is a dropdown of the clinic's specialties (from the listed doctors), per ziad. Filtering happens in the browser over the doctor list.
- Doctor cards show photo (or initial), name, specialty, appointment price, consultation price, and a Book link.
- `GET /doctors` now returns `photoUrl` and `consultationPrice` for each doctor.
- Open: the clinic card's fixed phrase is a placeholder in both languages. Ziad has to send the wording (see the PR).
- Verified: backend 75 doctor tests passing, backend and patient typecheck, eslint on changed files.

### Phase 10, card 10.7: Staff front desk booking. In review (PR open)
- Staff home page: specialty buttons. Picking one opens a side panel: find a patient by name or phone, or add a new one; choose a doctor, a day and a free time (public availability); pick appointment or consultation; book.
- `POST /staff/bookings` books for a patient with the same price, slot and queue rules as the patient booking (D-205, D-206). A desk booking is confirmed at once (my choice: the desk has already taken the patient's details, so the visit needs no separate confirmation). The queue number is shown on screen.
- `POST /staff/patients` adds a patient. Their phone number is the first password (stored as a hash, in the local form 01...), with `must_change_password` set (D-212).
- `POST /auth/patients/password` lets a patient change their password. Patient sign-in returns `mustChangePassword`, and the patient site sends them to `/account/password` straight after sign-in.
- Not done: the patient site does not yet block other pages for a patient who signed in before the change. Only sign-in itself redirects.
- Verified: backend 378 tests passing, including the new booking spec. Backend and dashboard and patient typecheck, eslint on changed files.
### Phase 10, card 10.6: Staff home page. In review (PR open)
- `GET /staff/home/today` (staff role) returns today's figures for the clinic day (D-208): patients with a visit today (cancelled visits excluded, each patient once), money in (sum of payments recorded today) and money out (sum of change given today, D-207).
- The staff home page shows these three figures above the menu.
- Money in and money out stay at 0 until card 10.8 records payments. The figures are computed now so they work once payments exist.
- Verified: staff tests passing (including the new figures spec), backend and dashboard typecheck, eslint on changed files.

### Phase 10: all times on screen in 12-hour format with am/pm. In review (PR open)
- Every time shown in the dashboard and the patient site uses 12-hour format with am/pm (English and Arabic). Dates are unchanged.
- The WhatsApp message time and the report time column (PDF and Excel) use the same format.
- The receipt (card 10.8) will use the same format when it is built.
- Verified: backend 381 tests passing (report time expectation updated), backend, dashboard and patient typecheck, eslint on changed files.
### Phase 10, card 10.7 follow-up: desk booking shows only the doctor's working days. In review (PR open)
- The date box in the desk booking panel is a month grid. After a doctor is chosen, only the days that doctor works and has free time are clickable. Other days are dimmed (`GET /doctors/:id/bookable-dates`).
- Free times for the chosen day come from the doctor's availability, so only working times with free slots are offered.
- Not done: times outside the doctor's hours are not shown dimmed; they are not listed at all. A dimmed list of the full day would need the schedule windows from the API.

### Phase 10, card 10.8: Payment and receipt. In review (PR open)
- Staff record one payment per visit: `POST /staff/appointments/:id/payment`. It must cover the full price (D-207). Change is the amount paid minus the price, to the piastre. Allowed only before the visit starts, for a pending or confirmed visit, and once per visit.
- `GET /staff/appointments/:id/receipt` gives the receipt: clinic, time, queue number, patient, doctor, kind, price, patient discount, total, paid and change.
- The bookings screen shows "Record payment" only while the visit can still be paid. Saving shows the receipt, with a Print button. The receipt is one narrow layout for thermal and A4.
- The desk list reports `paid` and `actions.pay`. The staff home money in and money out now come from these payments.
- Not done: a separate offers-report split and a printed receipt on a fixed thermal printer model; Print uses the browser print dialog.
- Verified: backend 388 tests passing, including the new payment rules spec. Backend, dashboard typecheck, eslint on changed files.
### Phase 10: booked times dimmed on both booking screens. In review (PR open)
- `GET /doctors/:id/availability` lists every working slot of the day. Each has `free`: booked, blocked (time off) and already-started slots are `free: false`.
- The patient booking calendar and the front-desk booking both dim the `free: false` times and do not let them be chosen. Free times stay active.
- Fixed: the availability list did not count existing bookings as busy, so a booked time could still look free. Bookings now block their slot in the list too. The booking itself already refused a taken slot.
- Verified: backend tests passing (including the new grid spec), backend, dashboard and patient typecheck, eslint on changed files.
### Phase 10, card 10.10: manual test. Passed (2 Dec 2026)
- Ziad ran the Phase 10 manual test on his local setup and reported all pass.
- Phase 10 is complete: cards 10.1 to 10.10 are closed (10.9 closed because queue numbers were already in both apps).
- The checkpoint commit 8cf47ae on main stays as it is (Ziad's decision).
- Still on hold or deferred, unchanged: 9.2 production Supabase, 9.5 go-live rehearsal (on hold per Ziad), 9.3 hosting (deferred, D-204), Phase 8 WhatsApp Cloud API (deferred, D-202).
- Open follow-ups noted in earlier entries: block patients who signed in before the password change from other pages; show the doctor's full day dimmed; add clinic address and tax number to the receipt.

## Status at the end of 2 Dec 2026 (for tomorrow)

### PRs merged today
- #68: My appointments shows booking type and queue number.
- #69 to #71: landing page, offer carousel, search, specialty dropdown, and the landing phrase (wording chosen by Ziad).
- #72: staff home stats (patients, money in, money out).
- #73: staff front-desk booking with patient lookup, add patient, forced password change, specialty buttons.
- #74: patient search lists every matching patient.
- #75: desk date picker only allows the doctor's working days.
- #76: all times in 12-hour am/pm.
- #77: booked times dimmed on both booking screens.
- #78: card 10.8, payment and receipt (full price only, change shown).
- #79: offer carousel keeps a fixed-size card; the image fits inside its frame.
- #80: offer carousel card design refined (badge, title, description, end date).
- #81: Phase 10 manual test recorded as passed in this file.
- #82: a patient who must change their password is sent to that page before any other page.
- #83: the payment dialog and receipt show the doctor's price, each discount on its own line, and the total to pay.
- #84: booking screens show the whole working day; times outside working hours are dimmed and not selectable.
- #85: a bookable doctor card on the landing page opens that doctor's booking; signed-out visitors sign in or sign up and return to the same doctor.
- #86: the landing page action is a Book button (signed in), or "Sign in and book" (signed out).

Phase 10 is complete. Cards 10.1 to 10.10 are marked done on Trello.

### Still open (for tomorrow)
- Ziad's manual tests of PRs #79, #80, #82, #83, #84, #85 and #86. Ziad said "everything passes" in the thread, so record each result here once confirmed.
- Landing phrase: the current wording is "We have a cure for all your problems." (Arabic and English), from PR #71. Ziad chose it. It may conflict with Egyptian medical advertising rules, which was flagged earlier. Ziad to confirm the final wording.
- Clinic-wide 30% offer is running. Ziad chose to leave it running (it lowers the price for every patient). Decide later whether to end it.
- Known limit: after sign-in from a booking, the visitor lands on the doctor's page and picks the time again. The chosen time is not kept.
- Not done, by Ziad's decision: the clinic address and tax number on the receipt.
- Deferred or on hold, unchanged: Phase 8 WhatsApp Cloud API (D-202), 9.2 production Supabase, 9.3 hosting (D-204), 9.5 go-live rehearsal.
- Checkpoint commit 8cf47ae on main stays as it is (Ziad's decision).

## 3 Dec 2026

### Phase 11, card 11.1: patient type name in the booking summary. Merged (PR 90)
- The price preview returns `patientType` with the Arabic and English names. The booking summary shows "Your discount, Company (10%)", or the Arabic form, when the type has a discount (D-214).
- Verified: backend 395 tests passing, backend and patient typecheck, eslint on changed files.

### Phase 11, card 11.2: WhatsApp confirm button. Merged (PR 91)
- The handoff link is `https://api.whatsapp.com/send/` with `phone` (digits of `CLINIC_WHATSAPP_NUMBER`), `text` (encoded), `type=custom_url` and `app_absent=0` (D-215). Without the number there is no `phone`, so WhatsApp opens its chooser.
- The booking panel shows the link as a button. `CLINIC_WHATSAPP_NUMBER` is documented in `backend/.env.example`. Ziad sets the value in `backend/.env`.
- Verified: backend appointment tests passing, backend and patient typecheck, eslint on changed files, patient build.

### Phase 11, card 11.3: home navigation. Merged (PR 92)
- The staff dashboard heading "Clinic Reservation: staff" links to the home page (D-221).
- Home menu cards are link cards with a hover effect. Coming-soon items are disabled cards, not links (D-222).
- The doctor's Prescriptions entry points to Today, where each visit opens its prescriptions (D-223).
- Verified: dashboard typecheck, eslint on changed files, dashboard build.

### Phase 11, card 11.4: test result upload for doctors. Merged (PR 93)
- Upload moved to `POST /doctor/test-results`, doctor role only (D-224). Staff have no upload route any more, so a staff upload is refused (D-216). Staff keep the list and the signed-URL view.
- The upload checks, the visit link (optional) and the audit entry are unchanged.
- The doctor's patient record, Tests tab, has the upload form. The staff patient page shows the list and Open only.
- Verified: backend tests passing (new role spec), backend and dashboard typecheck, eslint on changed files, dashboard build.

### Phase 11, card 11.5: patients page paging. Merged (PR 94)
- `GET /staff/patients` takes `page` and `pageSize` (default 50 for the desk search, which keeps its reach; the patients page asks for 10) and `q` is now optional. It returns `items`, `total`, `page` and `pageSize`. Order is A to Z by full name, id as tie-breaker (D-217).
- The patients page lists 10 per page with Previous and Next (Arabic and English) and shows the list on open. Paging and search run on the server.
- Verified: backend tests passing (paging spec, 7 new), backend and dashboard typecheck, eslint on changed files, dashboard build.

### Phase 11, card 11.6: patient type filter. Merged (PR 95)
- `GET /staff/patients` takes an optional `patientTypeId`. It combines with the text search and with paging (D-218).
- One dropdown, "All types" by default, on the desk search and on the patients page. Changing it on the patients page goes back to page 1.
- Verified: backend tests passing (3 new filter tests), backend and dashboard typecheck, eslint on changed files, dashboard build.

### Phase 11, card 11.7: organization name rule (backend). Merged (PR 96, one migration)
- Migration `20261203100000_organization_name`: `patient_types.requires_organization_name` (true for company and business) and `patients.organization_name` (1 to 120 characters). Ziad runs `npm run db:deploy -w @clinic/backend` on dev (D-213). Not run yet.
- Patient types take the flag on create and update. Staff set-type takes `organizationName`. A type that requires a name refuses a blank one with 400, and any other type clears the stored name (D-219).
- Verified: backend tests passing (4 new), backend typecheck, eslint on changed files.
### Phase 11, card 11.8: organization name in staff screens. Merged (PR 97)
- The patient record shows the stored organization name. The set-type section asks for the name when the chosen type requires it, and Save stays disabled until it is filled (D-219).
- The patient types admin has a switch "Requires an organization name" on create and edit, and a column that shows it.
- Arabic and English labels added. The desk sees only the organization name, as with the rest of the patient identity (FR-S5).
- Depends on the migration in card 11.7 (not yet run on dev). Verified: backend tests passing, backend and dashboard typecheck, eslint on changed files, dashboard build.
- Not done: the manual check of the dialog and the admin screen (ziad).

### Phase 11, card 11.9: revenue by company in reports. Merged (PR 98)
- Each visit in the daily report shows its patient's organization name. The daily and monthly reports carry totals per company, with visits without one under "Without organization" (D-220).
- The screen shows a "Revenue by company" table. The Excel and PDF exports show the same totals as subtotal rows.
- Fixed in the same change: the daily report's appointment and consultation subtotal rows were one column out of line in the export. They now sit under the money columns.
- Verified: backend tests passing (grouping, totals, export), backend and dashboard typecheck, eslint on changed files, dashboard build.

### Phase 11 follow-up: organization visits in the monthly report. Merged (PR 99)
- Ziad's review of card 11.9: the monthly report had organization totals but no list of the patients behind them. The monthly report now lists every visit by a patient with an organization, with the patient name, organization, date, time, doctor and money, sorted by organization. The list is on the screen and in the Excel, HTML and PDF export. The organization totals stay as they were.
- Verified: backend tests passing (418), backend and dashboard typecheck, dashboard eslint on the changed screen, new report-document test.

### Phase 11, review batch 1, card 1: complete a visit any time today. Merged (PR 101)
- The doctor can complete a confirmed, paid visit on the clinic's today, before or after its booked time (D-223). The start-time rule is gone. Consultations follow the same rule.
- The day list and the visit editor use the same check, so the button shows only when the server allows it.
- Ziad merged PR 101 on 3 Dec 2026. Trello card marked complete.

### Phase 11, review batch 1, card 2: undo a completed visit the same day. Merged (PR 102)
- `POST /doctor/appointments/:id/undo-complete` moves a completed visit back to confirmed. Only on the clinic's today, and only while the patient has not rated the visit (D-224). The update is conditional, so a rating made at the same moment wins. Each undo is audited.
- Verified: doctor workspace, prescriptions, appointments and staff suites passing (165 tests), backend typecheck, eslint and prettier on changed files.

### Phase 11, review batch 1: cards 4 and 5 added on Trello (decided by Ziad)
- Card 4: staff can record payment after the start time, same clinic day, while confirmed (D-226).
- Card 5: staff can confirm a pending visit after its start time, same clinic day only (D-227).

### Phase 11, review batch 1, card 3: done and undo on the doctor day list. Merged (PR 103)
- The day list shows Paid or Not paid for each visit (yes or no only, no amounts, D-225). Complete and Undo buttons show only when the server allows the action.
- The visit editor shows Undo completion next to Complete visit, with the same rule.
- Arabic and English text added.
- Verified: doctor workspace, prescriptions, appointments and staff suites passing (160 tests), backend typecheck, dashboard typecheck, eslint on changed files.

### Phase 11, review batch 1, card 4: payment after the start time, same day. Merged (PR 104)
- Staff can record payment after the booked start time, on the clinic's same day, for a confirmed visit (D-226, which changes D-207). Before the start time nothing changes. A pending visit after its start time still needs confirming first (card 5).
- The desk's pay button uses the same server rule (`actions.pay`).
- Verified: staff and doctor suites passing (177 tests), backend typecheck, eslint on changed files.

### Phase 11, review batch 1, card 5: staff confirm a pending visit after its start time, same day. Merged (PR 105)
- Staff can confirm a pending visit after its booked start time, only on the clinic's same day (D-227, which changes D-161). A visit from an earlier day that is still pending cannot be confirmed.
- The desk's confirm button uses the same server rule (`actions.confirm`).
- Verified: staff and doctor suites passing (178 tests), backend typecheck, eslint on changed files.
- Batch 1 closed: PRs 101 to 105 merged, all five Trello cards complete. Ziad's manual test of the batch passed ("very good").

## 3 Dec 2026, end of day: current state

### Today's merged work
- PR 88: dev-only demo data seed for testing the whole system (`claude/dev-dummy-seed`).
- PR 89: decisions from Ziad's first review batch, logged as D-214 to D-222 (all dated 3 Dec).
- PRs 90 to 98: Phase 11 review batch cards 11.1 to 11.9 (see the entries above).
- PR 99: organization visits in the monthly report. PR 100: checkpoint for PR 99.
- PRs 101 to 105: doctor day batch from Ziad's review. Complete a visit any time today (101), undo the same day (102), day list paid flag and buttons (103), payment after the start time on the same day (104), confirm a pending visit after the start time on the same day (105).
- PR 106: checkpoint for the doctor batch (PRs 101 to 105 merged).
- Schema changes today: the organization name migration in PR 96 (`20261203100000_organization_name`). The doctor batch added no migrations.

### Decided today (for later work)
- Payment after the start time, same day, for a confirmed visit (D-226, built in PR 104). Staff confirm after the start time, same day (D-227, built in PR 105).
- Doctor undo on the same clinic day, only while the patient has not rated the visit (D-224, PR 102).
- Doctor completion needs a confirmed, paid visit on the clinic's today (D-223, PR 101).

### Open items
- Ziad's manual test of PRs 101 to 105 passed ("very good"). Trello cards for the doctor batch are complete.
- Manual tests for PRs 90 to 99 are not recorded here. Ziad to confirm each.
- Dev database: Ziad runs `npm run db:deploy` for the organization name migration (PR 96), if not already done (D-213).
- Lab role: test-result upload stays off until a lab role exists (D-216). To be discussed with Ziad.
- Still open from 2 Dec: landing phrase wording before go-live, the 30% clinic-wide offer (left running), and the dev Supabase region question (Frankfurt in the plan, Ireland in D-128).
- On hold, unchanged: Phase 8 WhatsApp Cloud API (D-202), 9.2 production Supabase, 9.3 hosting (D-204), 9.5 go-live rehearsal.


## 4 Dec 2026: lab phase started (Phase 12)

### Card 12.1: lab role and lab dashboard (this PR)
- Added the `lab` value to the `user_role` enum (migration `20261204120000_lab_role`). Ziad runs `npm run db:deploy` on dev before testing.
- Admins (super-admin and manager) create and manage lab accounts through the existing account screen (D-234).
- Only the lab role sees the Laboratory menu item and can open `/lab`. The page is a placeholder; the lab screens come in cards 12.2 to 12.12.
- Tests: `account-rules.spec.ts` covers the lab rules. No frontend test runner exists, so the dashboard route gate is checked by typecheck and by manual testing.

### Open items
- Card 12.1 waits for its PR to merge and for Ziad's manual test.
- Lab role discussion is no longer open: the lab decisions in the project chat are the working rules for Phase 12.

### Card 12.2: lab test booking at the front desk and on the main page (this PR)
- New tables `lab_tests`, `lab_bookings`, `lab_booking_items` (migration `20261204130000_lab_booking`, D-235, D-236). Ziad runs `npm run db:deploy` on dev, then `npm run db:seed:lab` for sample tests.
- Staff: "Lab tests" screen in the dashboard (staff role only). Find a patient, tick tests, see the price, book.
- Patient: a "Lab tests" panel on the main page. Guests see a sign-in link.
- Backend tests: 442 passing across the suite, lab pricing rules covered by `lab.rules.spec.ts`.

### Card 12.3: lab staff booked-tests list (this PR)
- Patient gender stored on `patients.gender`, and required at every lab booking. Booking keeps `lab_bookings.patient_gender` (migration `20261204140000_patient_gender`, D-237).
- Lab role: the Laboratory page lists every lab booking, with the patient's name, phone and gender, prices and the total. Opening a booking shows its tests (D-238).
- Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend` so the local Prisma client includes the new column.
- Card 12.3's checklist item "status" is not built: bookings have no status yet.

### Card 12.4: lab staff book for a stored patient or register a new one (this PR)
- Migration `20261204150000_lab_booking_source_lab` adds `lab` as a booking source (D-239).
- Lab page "Book lab tests" (`/lab/book`): find a patient by name or phone, or register a new one, tick tests, choose gender, book. The same form as the front desk, with the lab's own routes.
- Registration reuses the front desk rules (phone number as first password, default patient type).

### Card 12.5: receipt for lab bookings, with payment (this PR)
- Lab bookings are paid at the desk or on the lab screen: one payment per booking, full price only, change shown (D-240). Migration `20261204160000_lab_payment`. Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend`.
- Endpoints: `POST /staff/lab-bookings/:id/payment` and `GET /staff/lab-bookings/:id/receipt` (staff); `POST /lab/bookings/:id/payment` and `GET /lab/bookings/:id/receipt` (lab). The booked-tests list response includes `paid`; the list does not show it yet.
- Receipt dialog with two separate buttons, Record payment and Print receipt, on the desk after booking and on the lab's booking detail (D-241).
- Manager reports (daily and monthly): paid lab bookings are lab visits, counted in the totals, the kind breakdown (Lab), the company totals and the daily visits list (D-244). Today's money in on the staff home includes lab payments (D-242).
- Not in this card: the results gate (D-243) is card 12.6.
- Tests: `lab-payment.spec.ts` (payment rules, duplicate, race, not found, lab money sum). Backend suite 463 passing.

### Card 12.6: result entry and publishing (this PR)
- Migration `20261204170000_lab_results` adds `lab_results` (one value per test) and `lab_bookings.published_at` and `published_by_user_id` (D-245). Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend`.
- Lab role: `PUT /lab/bookings/:id/items/:itemId/result` saves one value, and `POST /lab/bookings/:id/publish` publishes the booking's results. The values are entered on their own page, `/lab/results/:id`, opened from the booked-tests list with an Enter results button. The button is disabled until the booking is paid (D-246).
- Entry needs a paid booking (D-243). Publishing needs every test filled in. Published values are locked.
- Patient: `GET /me/lab-results` returns published bookings only. The patient site has a My lab results page, linked from the nav.
- Tests: `lab-results.spec.ts` (save, empty, unpaid, locked, not on booking, publish checks, patient-only published list). Backend suite 476 passing.
- Not in this card: the printable result report (12.7), numeric ranges and units (12.12).

### Card 12.6 follow-up: paid flag and separate results page (this PR)
- The booked-tests list shows a Paid or Not paid flag and a Published flag on every booking card. The list response carries `paid` and `published`.
- Entering results moved to its own page. The Enter results button is disabled until the booking is paid (D-246).

### Card 12.6 follow-up 2: high, normal or low flag (this PR)
- Each test's result needs a flag, chosen from a dropdown next to the value (D-247). Migration `20261204180000_lab_result_flag`.
- Publishing needs every test to have a value and a flag. The patient sees the flag next to each value.

## Checkpoint: end of 4 Dec 2026

### Merged today (PRs 108 to 121)
- 108 to 110: doctors page uses the home cards, patients can rate without a visit (SRS note), offer types with "Book now" only on doctor visit offers.
- 111 to 116: lab phase cards 12.1 to 12.4 (lab role and dashboard, lab booking at the front desk and on the main page, lab booked-tests list and patient gender, lab staff booking for a stored or new patient, plus the phone error fix).
- 117 to 118: card 12.5, lab payment and receipt. Pay and print are two separate buttons. Lab visits count in manager reports (D-240, D-241, D-242, D-244).
- 119 to 121: card 12.6, result entry and publishing. Paid and published flags on every lab card, results on their own page, High, Normal or Low dropdown per test (D-243, D-245, D-246, D-247).

### Lab phase status
- Cards 12.1 to 12.6: complete. Ziad tested each one and confirmed it passes. Trello checklists ticked and cards marked complete.
- Card 12.7 (printable lab result report): plan posted, waiting for Ziad's go tomorrow. Nothing built yet.
- Card 12.7 scope change: the normal-range column is left out of 12.7 and added in card 12.12 with the male and female ranges (Ziad's choice, D-248 to be logged when 12.7 starts).
- Values entered before PR 121 have no flag. They must be re-entered before the booking can be published (told to Ziad).

### Open items
- Card 12.7: start only after Ziad says go.
- Cards 12.8 to 12.12 still to plan: lab test management page (12.8), past lab test reports (12.9), test panels and calculated tests (12.10), lab-to-lab test report (12.11), male and female normal ranges and chronic disease fields (12.12).
- Card 12.3 checklist: the "status" item was dropped (bookings have no status yet). Ziad may delete it on Trello by hand, since the Trello API cannot delete checklist items.
- Still open from earlier: landing phrase wording before go-live, the 30% clinic-wide offer (left running), dev Supabase region (Frankfurt in the plan, Ireland in D-128), Phase 8 WhatsApp deferred (D-202), 9.2 production Supabase, 9.3 hosting (D-204), 9.5 go-live rehearsal.

## 5 Dec 2026: card 12.7, printable lab results (PR 123)
- `GET /lab/bookings/:id/report.pdf` (lab role) and `GET /me/lab-results/:id/report.pdf` (patient), with `?locale=ar|en`. Both are inline PDFs with no caching.
- Staff: a published booking prints; an unpublished one is refused with 409 ("Publish the results before printing them."). A patient sees only their own published bookings; any other is 404.
- The report shows the clinic name, patient name, phone and gender, booked and published dates, and each test with its value and flag. The normal-range column is not on the report yet; it comes with card 12.12 (D-248).
- Dashboard: "Print results" button on the results page, disabled until published. Patient site: "Print" button on each published result on My lab results.
- Tests: `lab-report.spec.ts` (access rules for staff and patients, unpublished refused, escaping, no range column, Arabic layout). Backend suite 488 passing. Typecheck and lint pass on backend and both frontends.
- Ziad runs nothing new on his machine for this card. No migration.
- Sample PDF layout checked in headless Chromium (Arabic and English).

## 5 Dec 2026: card 12.8, lab test management (PR 124)
- Lab role page `/lab/tests`: add, change, remove and restore lab tests, with the English and Arabic name, price, unit, and a normal range for a male and for a female patient (D-249). Ziad asked for the ranges on this page, not in card 12.12.
- Endpoints (lab role): `GET lab/tests/manage`, `POST lab/tests`, `PUT lab/tests/:id`, `DELETE lab/tests/:id` (switches the test off), `POST lab/tests/:id/restore`.
- Removing a test never deletes it. Booked tests keep their own name and price, so past bookings and reports do not change.
- Migration `20261205120000_lab_test_management`. Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend`.
- Tests: `lab-tests.spec.ts` (add, duplicate names, blank names, change, another clinic, remove, restore, duplicate on restore, list order). Backend suite 498 passing.
- Card 12.12 still holds the chronic disease fields and the gender-matched normal range on reports, which the card 12.7 report does not show yet.

## 5 Dec 2026: card 12.9, past lab test reports (PR 125)
- Lab role page `/lab/reports`: search a patient by name or phone, see their published lab bookings, and print any of them again (D-250). Linked from the booked-tests page as Past reports.
- Endpoint (lab role): `GET lab/patients/:id/reports`, up to 50 published bookings, newest first. It uses the 12.7 report endpoint to print, so no new PDF code.
- Unpublished bookings are never listed. A patient from another clinic is not found.
- No migration. Ziad does not need to run any database command for this card.
- Tests: `lab-report.spec.ts` (published only, removed tests kept as booked, another clinic not found). Backend suite 501 passing.

## 5 Dec 2026: card 12.10, test panels and calculated tests (PR 126, follow-up PR 127)
- Lab tests are single, panels or calculated (D-251). Lab staff set this on the test management page: a panel takes its tests, a calculated test takes one fixed formula and its source tests.
- Booking a panel books its tests too, at no charge of their own. Booking a calculated test books its source tests, priced like any test.
- A calculated test's value is worked out from the source results and kept with the booking. Staff choose only its flag. It is refused until its sources have values, and it is worked out again whenever a source value is saved, until the results are published.
- A test that a calculated test uses cannot be removed until that calculated test changes.
- Migration `20261205130000_lab_panels_and_calculated`. Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend`.
- Tests: `lab-formulas.spec.ts` (each formula and its missing input), `lab-panel-booking.spec.ts` (panel at no charge, calculated with sources), calculated results and structure checks in the existing lab specs. Backend suite 526 passing.

## 5 Dec 2026: card 12.11, lab-to-lab tests and sheet (PR 128)
- A test the clinic lab cannot run is a lab-to-lab test (D-252). Front desk and lab staff add one from the booking form with the "Other" button: English name, Arabic name and price. It is saved to the test list and ticked for the booking.
- Booked lab-to-lab tests keep the mark. The lab-to-lab sheet (`/lab/outside`) lists them for a chosen day, grouped by test name, with a note per patient that saves on its own. It prints or saves as PDF in Arabic or English, to send with the blood.
- Migration `20261205140000_lab_to_lab_tests`. Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend`.
- Tests: `lab-outside.spec.ts` (grouping by test name and day, notes saved per patient, PDF template, panel refused as a lab-to-lab test).

## 5 Dec 2026: card 12.12, normal ranges by gender and chronic diseases (PR 129)
- The printed report shows the normal range for the patient's gender (D-253). Each booked test keeps the male and female range it had when it was booked.
- The lab keeps a list of chronic diseases (`/lab/chronic-diseases`). Removing one keeps it on past bookings. The booking form picks from the list, and the booking and results pages show them. They are not printed on the report.
- Migration `20261205150000_lab_chronic_diseases_and_ranges`. Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend`.
- Tests: `lab-chronic.spec.ts` (list names, removal and restore, booking keeps picked diseases and their ranges), and `lab-report.spec.ts` (range for the patient's gender only).

## 5 Dec 2026: card 12.13, offers on lab tests (PR 130)
- A lab offer covers one, several or all lab tests (D-254). The offer form shows a picker when the offer is for lab tests. Existing lab offers keep covering all lab tests.
- Each lab test takes the biggest offer that covers it. Lab-to-lab and calculated tests are covered. The patient-type discount stacks with the offer.
- Migration `20261205160000_offer_lab_tests`. Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend`.
- Tests: `lab-offer-scope.spec.ts` in the lab folder (which offer covers which test, and the price with a partial offer) and in the offers folder (the scope rules).

## Checkpoint: end of 5 Dec 2026

### Work done today (all merged to main)
- UI redesign, Trello phase 13 (PRs 131 to 145): the clinic palette, fonts and shared shadcn components (card 1), then one restyle PR per page group (cards 2 to 14, PRs 132 to 144). PR 145 merged the `ui-redesign` branch into main. Only classes changed: no new copy and no logic change.
- shadcn follow-up (PR 146): card, table and carousel components for the stat tiles, the reports and the offers carousel. No chart was added.
- Dashboard home menu as a grid of boxes (PR 147).
- Phone access to the dev servers on the home Wi-Fi (PRs 148 to 150), and the offers carousel card now grows on mobile (PR 150).
- Lab booking opens in a popup from the patient home page (PR 151).
- Floating contact button and footer on the patient app (PRs 152 to 154). The options are WhatsApp, Facebook and phone, set by `NEXT_PUBLIC_CLINIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_CLINIC_FACEBOOK_URL` and `NEXT_PUBLIC_CLINIC_PHONE`. An empty or invalid value hides that option. Arabic labels were added in PR 153 and are not yet confirmed by the clinic.
- Lab phase cards 12.7 to 12.13 (PRs 123 to 130), all merged on 5 Dec. Card 12.7 (printable results) was started on 5 Dec, so the 4 Dec note that it was waiting for Ziad's go is out of date.
  - 12.7 printable lab results report (PR 123, no migration).
  - 12.8 lab test management page (PR 124, migration `20261205120000_lab_test_management`).
  - 12.9 past lab test reports (PR 125, no migration).
  - 12.10 test panels and calculated tests (PR 126 with follow-up PR 127, migration `20261205130000_lab_panels_and_calculated`).
  - 12.11 lab-to-lab tests and the lab-to-lab sheet (PR 128, migration `20261205140000_lab_to_lab_tests`).
  - 12.12 normal ranges by gender and chronic disease fields (PR 129, migration `20261205150000_lab_chronic_diseases_and_ranges`).
  - 12.13 offers on lab tests (PR 130, migration `20261205160000_offer_lab_tests`).

### Dev steps for Ziad before testing
- Run `npm run db:deploy`, then `npm run db:generate -w @clinic/backend`, then restart the backend. This is needed for the migrations from PRs 124, 126, 128, 129 and 130.
- Restart the patient dev server after changing the contact environment values.

### Open items
- Arabic contact labels (تواصل معنا, واتساب, فيسبوك, الهاتف, اتصال): added in PR 153, Ziad to confirm the wording.
- Dashboard sidebar (fixed width, no small-screen layout, no active-page highlight) and the "Today's patients" list from the staff home design: Ziad to decide whether they get a card.
- Trello: phase 13 cards 2 to 14 are not marked done yet.
- Lab results entered before PR 121 have no high, normal or low flag. They must be re-entered before the booking is published.
- Landing phrase "We have a cure for all your problems" (EN) and "عندنا علاج لكل مشكلاتك" (AR): not decided. Check the wording against the Egypt medical advertising rules before go-live.
- The live 30% clinic-wide offer is still running as left on 4 Dec.
- Dev Supabase region: Frankfurt in the plan, Ireland in D-128. To confirm with Ziad.
- Confirm lab role access for admin: super-admin and manager (D-234).
- Regenerate the SRS PDF (docs/SRS.pdf is old).
- Phase 8 WhatsApp Cloud API stays deferred (D-202) until the Meta Business account exists.
- Phase 9.2 production Supabase, 9.3 hosting (D-204) and 9.5 go-live rehearsal stay on hold.
- Card 12.3 "status" checklist item was dropped on 4 Dec. Ziad may delete it on Trello by hand.

## 7 Dec 2026: patient home and doctor cards (UI polish)

No migrations today. The PRs merged to main on 7 Dec are listed below, all by Ziad.

### Work done today (all merged to main)
- PR 156: hero art, wider layout, doctor card days and prices, section headings, header mark, and the Arabic and English phrase option 2 in turquoise.
- PR 158: medical history save fix (error P2028, the database transaction start wait is longer).
- PR 159: the rating row is pinned to the bottom of each doctor card.
- PR 160: doctor card week chips show the times in a hover tooltip. On phones, a tap opens the week times. The mobile header is more compact.
- PR 162: a beating heart in the hero, with a light red-pink monitor trace. Mobile centering fixed. Reduced motion respected.
- PR 163: seven dummy doctors for testing (doctor5 to doctor11 at `@dev.clinic.local`, names "Dr. Demo ...", no photos). Separate seed script, `npm run db:seed:doctors -w @clinic/backend`.
- PR 164: shadcn skeleton loading states in both dashboards. Each loading area has its own skeleton shape, and a screen-reader label.

### Closed, not merged
- PR 157: folded into PR 156.
- PR 161: health tips carousel on the patient home hero. Dropped by Ziad. Branch `claude/health-tips-carousel` is still on GitHub, Ziad to delete it.

### Dev steps for Ziad
- Run `npm run db:deploy` if the dev database is behind. There are no new migrations today, but check after pulling.
- Run the dummy doctor seed once on the dev database, after `npm run db:seed`. On Windows: `$env:DEV_SEED_CONFIRM="yes"` on one line, then `npm run db:seed:doctors -w @clinic/backend` on the next. Claude does not run it against any database.

### Open for Ziad
- Header mark and the "Alex Clinic" name: merged before Ziad confirmed them.
- Browser tab title is still "Clinic Reservation".
- Currency unit for prices (the Arabic symbol or EGP).
- Doctor working days on the doctor's own page.
- "Our elite doctors" heading wording (new in PR 156).
- The lab card shows "Lab tests" twice (duplicate title).
- Staff dashboard width is still the old width.
- The landing phrase "We have a cure for all your problems" was replaced by the option 2 phrase in PR 156. Ziad has not confirmed the wording. Check it against the Egypt medical advertising rules before go-live.
- The 5 Dec open items still stand: Arabic contact labels (PR 153), dashboard sidebar and "Today's patients" list, Trello phase 13 cards 2 to 14, Dev Supabase region, lab role access for admin (D-234), SRS PDF regeneration, Phase 8 deferred (D-202), phase 9.2, 9.3 and 9.5 on hold.

## Checkpoint: end of 7 Dec 2026

- Merged today: PRs 156, 158, 159, 160, 162, 163, 164, 166. Closed unmerged: PRs 157 and 161.
- PR 166: the "confirm with WhatsApp" button after a booking opened the number's info page on phones. The handoff link is now `https://wa.me/<digits>?text=<message>` (D-255, replacing the `api.whatsapp.com` format of D-215). Ziad confirmed on his phone that the chat opens.
- No database migrations were added on 7 Dec.
- Next: wait for Ziad's answers on the open items above. Start the next card only after Ziad says go.

## 10 Dec 2026: card 14.1, money ledger and data model

- Money in and money out share one ledger table, `money_entries` (D-256). Money out has the reasons Ziad listed; "other" needs a written reason. Front-desk patient payments and lab payments stay in `payments` and `lab_payments`, and the reports will read them together with the ledger.
- Each visit gets its doctor fee when it becomes completed (`appointments.doctor_fee`, D-257), by a database trigger. The fee is copied from the booking price and never changes after that. Completed visits from before this migration were filled in from their booking price.
- A doctor paycheck is one ledger row per doctor per clinic day (D-258). Paying it locks the row (`is_locked`, `locked_at`, `locked_by_user_id`). A locked row cannot be changed or deleted.
- Migration `20261210100000_money_ledger`. Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend`. No screens or endpoints yet; those are the next cards.
- Checks: the migration was applied to an empty database and to a database with seeded visits (all 129 completed visits got their fee). Constraints and triggers were tested with SQL (valid rows accepted; blank "other" reason, wrong category for direction, a second paycheck for the same doctor and day, and changes or deletes of a locked paycheck refused). Backend type check and the 65 unit test suites pass.

## 10 Dec 2026: card 14.2, doctor paycheck calculation (PR 169)
- `GET /money/doctor-paychecks?date=YYYY-MM-DD` computes each doctor's paycheck for a clinic day from the completed visits and their saved fees (D-259). It is read only. Staff, managers and super-admins can call it; doctors cannot.
- The result also shows any paycheck already saved for that day (card 14.1), so staff can see who has been paid. Confirming and paying are cards 14.3 and 14.7.
- No migration. Ziad does not need to run anything on dev for this card.
- Checks: unit tests for the rules (`paychecks.rules.spec.ts`, 7 tests). On the seeded dev data, the endpoint's totals for 8 Dec matched a SQL sum of the saved fees per doctor. A saved paycheck shows on the day it was saved for. Backend type check and lint pass.

## 10 Dec 2026: card 14.3, money-out popup on the staff home page

- The staff home page has a "Record money out" button (D-260). The popup offers doctor paychecks (today's computed paychecks, each confirmed with its own button) and the ten money out reasons. Each entry takes an amount and an optional reason; "other" needs a written reason.
- `POST /money/out` records a money out for today, logged by the signed-in staff member and written to the audit log. `POST /money/doctor-paychecks/confirm` saves one doctor's paycheck for today from the server's own computation, once per doctor per day.
- Patient settlement is not in the popup, because its meaning is still open.
- Confirmed paychecks are not locked yet; that is card 14.7.
- No migration. Nothing to run on dev beyond the usual `npm run db:generate -w @clinic/backend` after pulling.
- Checks: rules tests (`money-out.rules.spec.ts`). The service was run against the seeded dev data: money out saved, "other" without a reason refused, a paycheck saved once and refused the second time, an unknown doctor refused, and the audit rows written. Dashboard `next build`, type check and lint pass. The popup has not been clicked through in a browser yet.

## 10 Dec 2026: card 14.4, money in and the cash position

- Money in is the amount paid on patient payments and lab payments, plus other income typed in from the staff home page (D-261). Money out is the change handed back on those payments, plus every money out entry, doctor paychecks included. The cash position shows both, and the net.
- `POST /money/in` records other income with a short reason. `GET /money/cash-position?date=` returns the position for a clinic day (default today).
- The home page "Money in" and "Money out" tiles still show the old figures (patient and lab payments, and change). Whether they should match the cash position is open.
- No migration.
- Checks: rules tests for the cash position (4 tests). The service ran against the seeded dev data: a blank reason was refused, other income saved, and today's patient payments and change matched a SQL sum. Dashboard build, type check and lint pass.

## 10 Dec 2026: card 14.5, the doctor's paychecks page

- A doctor has a "Paychecks" item in the menu (`/paychecks`). It lists the doctor's own saved paychecks, newest first, 20 a page, with visits and amount, and the total of the page (D-262).
- `GET /doctor/paychecks` (doctor role only) reads only rows whose related user is the signed-in doctor.
- No migration.
- Checks: on the seeded dev data, the endpoint returned one doctor's own paychecks, and the other doctor's paycheck was not in the result. Dashboard build, type check and lint pass. Backend tests pass.

## 10 Dec 2026: PR 172 follow-up, visits split by kind

- Each doctor paycheck saves its appointments and consultations counts (D-263). The doctor's page and the staff popup show the split; the total is unchanged.
- Migration `20261210120000_paycheck_visit_kinds`. It fills older paychecks from their day's visits. It switches off the lock trigger for that one fill, then on again, so already-paid paychecks get their counts too. Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend`.
- Checks: rules tests for the split. On a copy of the seeded dev data, the migration filled the locked and unlocked paychecks correctly, the lock trigger was back on afterwards, and the schema matches the database. Backend tests pass (68 suites, 583 tests). Dashboard build passes.


## 10 Dec 2026: card 14.6, manager dashboard paychecks and the money-out page

- The manager dashboard (Reports, statistics) has a "Doctor paychecks" card for the dashboard's date range (D-264). It shows date, doctor, appointments, consultations, amount, and whether the paycheck is locked or only saved.
- A new "Money out" item in the manager and super-admin menu opens `/money-out`. It shows the money out total for the chosen dates and each type's count and amount. Clicking a type lists each money out of that type (date, who, reason, amount), up to 500 rows, with the total of those rows.
- Endpoints `GET /manager/money/paychecks`, `GET /manager/money/out-totals`, `GET /manager/money/out-entries`. Read only. No migration, so nothing to run on dev beyond pulling.
- Checks: rules tests for the totals per type (`manager-money.rules.spec.ts`, 2 tests). Backend: 69 suites, 585 tests pass; type check and lint pass. Dashboard: type check, lint and `next build` pass. The pages have not been clicked through in a browser yet, and the endpoints were not called against a database in this session.

## 10 Dec 2026: card 14.7, locking and the double-payment guard

- Paying a doctor paycheck (the confirm step of the money-out popup) now locks it at once (D-265). The row carries `is_locked`, `locked_at` and `locked_by_user_id` from the staff member who paid. A locked paycheck cannot be changed or deleted (lock trigger from card 14.1).
- A second payment for the same doctor and day is refused with 409, by the service check and by the one-per-day index.
- The popup says "paid and locked" after a payment.
- Open for Ziad: a visit completed after its day's paycheck was paid is not in that paycheck, and it has no paycheck of its own because the rule is one per day. Needs a decision.
- No migration. Nothing to run on dev beyond pulling.
- Checks: unit test for the lock fields (`paycheck-lock.rules.spec.ts`). Backend money tests pass (4 suites, 10 tests); type check and lint pass. The popup has not been clicked through in a browser yet.

## 10 Dec 2026: late visits roll into the next day's paycheck (D-266)

- A visit completed after its day's doctor paycheck was paid is now paid in the next clinic day's paycheck. This answers the open question in card 14.7. The one-per-day rule and the second-payment block still hold.
- Each completed visit saves its completion time (`appointments.completed_at`). Migration `20261210140000_visit_completed_at` adds the column, fills it for completed visits from their last update, and updates the completion trigger to set it. Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend`.
- Checks: rule tests (`pay-day.rules.spec.ts`, 6 tests, including the month end and a chain of two rolled days). Backend suite: 71 suites, 592 tests pass; type check and lint pass. The migration ran on a copy of the seeded dev data: all 129 completed visits got a completion time, the trigger stayed enabled, and a test completion set the fee and the time (rolled back).

## 10 Dec 2026: card 14.8, money tests, SRS and decisions (end of Phase 14)

- The SRS covers money settlement: section 3.8 (FR-P1 to FR-P7), business rules BR-18 to BR-24, the money data, the money endpoints, acceptance criteria, and open items O-14 to O-16. O-17 is resolved (D-266). Decision D-267.
- Money rules are covered by unit tests: money out and reasons, cash position, manager money pages, paycheck calculation and fees, paycheck lock, and pay day.
- No migration and no code change in this card.
- The SRS PDF (`docs/SRS.pdf`) is still the old one. It needs regenerating before go-live.

### Ziad's manual test for Phase 14

Run `npm run db:deploy` and `npm run db:generate -w @clinic/backend` on dev, then restart the backend and dashboard. Use a day with completed visits for a doctor.

1. **Money in:** as staff, record other income with a reason. Check the cash position shows it under money in, and that a blank reason is refused.
2. **Money out:** record one of each kind of reason, and "other" without a reason (refused). Check the totals on the staff home tiles and the cash position.
3. **Pay a paycheck:** pay a doctor's paycheck from the popup. It should say "paid and locked". Pay the same doctor again: refused.
4. **Late visit:** complete another visit for that doctor on the same day. The paid paycheck should not change, and the visit should show in the next day's paycheck.
5. **Doctor:** sign in as that doctor. The Paychecks page shows only their own paychecks, with appointments and consultations.
6. **Manager:** sign in as the manager. On Reports, the "Doctor paychecks" card lists the paychecks for the date range. On "Money out", the totals per type match step 2, and clicking a type lists each entry with date, who, reason and amount.
7. **Arabic:** switch to Arabic and check the money screens are readable and right to left.

Send me anything that does not match.

## 10 Dec 2026: home tiles match the cash position; change stays out of manager totals (D-269, D-270)

- The staff home money tiles (money in and money out) now show the cash position figures for the day, so they match the cash panel. `GET /staff/home/today` takes its money figures from the same calculation. The patient count is unchanged.
- The manager's money-out totals stay as they are: change handed back is not included (D-269).
- Checks: backend suite passes (71 suites, 591 tests), type check and lint pass. The tiles have not been clicked through in a browser yet.
- For Ziad's manual test: on the staff home page, the Money in and Money out tiles should equal the Money in total and Money out total in the cash position panel for today.

## 10 Dec 2026: card 14.9, patient settlement money out

- Patient settlement is a money out reason (D-271): paying the patient the money left over for them. It is in the money-out popup with a typed amount and an optional reason. It counts in the staff home money out tile, the cash position, and the manager's money-out totals and list.
- Migration `20261210160000_patient_settlement` changes the money entries category check to allow the new reason. Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend`.
- Checks: the migration ran on a copy of the seeded dev data, and a test row with the new category was accepted (rolled back). Backend: 71 suites, 591 tests pass; type check and lint pass. Dashboard: type check and lint pass. The popup has not been clicked through in a browser yet.
- Ziad's manual test for this card: record a patient settlement from the popup with an amount, then check it in the staff home money out tile, the cash position, and on the manager's money-out page under "Patient settlement".

## 10 Dec 2026: Phase 14 closed (money settlement and money out)

- Cards 14.1 to 14.9 are done and merged: PRs 168 to 176. The phase's manual test passed ("test pass", 12:46). Card 14.9 (patient settlement) passed its test ("all pass", 12:58).
- Decisions for the phase are D-256 to D-271, including: late visits roll into the next clinic day's paycheck (D-266), patient settlement is a money out reason (D-268, D-271), the home money tiles match the cash position (D-270), and change handed back stays out of the manager's money-out totals (D-269).
- Migrations this phase: `20261210100000_money_ledger`, `20261210120000_paycheck_visit_kinds`, `20261210140000_visit_completed_at`, `20261210160000_patient_settlement`. On dev, `npm run db:deploy` and `npm run db:generate -w @clinic/backend` must have been run after pulling.
- Open items: none for the money phase. The SRS is version 1.3, and `docs/SRS.pdf` was regenerated for it.

## 14 Dec 2026: version 1.1 scope, docs and Trello cards (D-273 to D-288)

- Version 1.1 is for the patient and the call-center staff, with the manager and marketer. Main stays version 1. 1.1 work branches from `1.1` and merges into `1.1` (D-273).
- Hidden in 1.1 (kept, not deleted): doctor and lab dashboards by one switch (D-274); payment and money features (D-275); money statistics and money reports (D-276); the patient's medical history, prescriptions and lab results (D-277). The switch hides them in the app and at their page URLs only. API routes are not changed (D-286).
- In 1.1: the staff booking desk, made interactive but in the current layout and brand colours (D-278); manager visit statistics and staff account creation (D-279); marketer offers keep all three target types (D-285); pricing (doctor prices, type discounts, offer discounts).
- SRS is revision 1.4 with the new section 1.5 (scope table and acceptance). Ziad answered O-18, O-19, O-20 and O-21 on 14 Dec (D-284 to D-288). Offers keep all three target types, and the API is not switched off.
- Trello: list "Version 1.1" with cards V1.1-1 to V1.1-4, V1.1-5a to V1.1-5c (patient refinements from ziad, 14 Dec), V1.1-6 to V1.1-10, each with a checklist.
- No code changed in this docs PR. Code for the switch, the staff desk and payment removal starts after ziad approves the cards.
- Next step: ziad merges the docs PR into `1.1` and approves the cards. Then the first card (V1.1-1, the switch) starts.

## 14 Dec 2026: card V1.1-1, hide switch for the doctor and lab dashboards (D-274, D-289)

- One switch: `HIDE_1_1_FEATURES` in `frontend/dashboard/src/lib/version.ts` (true in 1.1). With it on, the doctor items (today, schedule, prescriptions, profile, paychecks) and the lab dashboard are removed from the menu and home tiles, and their pages refuse the role (redirect home). Items are marked `hiddenIn11` in `lib/roles.ts`. The staff lab booking screen stays visible (D-290, ziad). Code, tables and permissions are unchanged, and the API routes are unchanged (D-286).
- Set the switch to false to bring them back.
- Checks: type check and lint pass for the dashboard. A throwaway script (not committed) checked the menu and access for every role with the switch on and off. The dashboard has no test runner yet, so the switch tests are not in the repo.
- For Ziad's test (dev, `npm run dev -w @clinic/dashboard`): log in as a doctor, a lab user and a staff user. Doctor and lab should see no menu entries and no home tiles. Opening `/today` or `/lab` should send them home. Staff should still see Lab booking. Manager, marketer and staff bookings should be as before.

## 14 Dec 2026: card V1.1-2, payment and money hidden in the dashboard (D-291)

- The same switch (`HIDE_1_1_FEATURES`) hides: the pay button and payment popup on the staff bookings screen; the staff home money in and money out panel, with the cash position; the manager's money-out menu item and page; the record payment and print receipt buttons on the lab booking screen. The booking itself stays.
- The API is unchanged (D-286). Pricing is shown as before.
- Checks: dashboard type check and lint pass. The access checks for each role were run again with the switch on and off (throwaway script, not committed).
- For Ziad's test: on the staff bookings screen there should be no Pay button. On the staff home page there should be no money in or out buttons and no cash position. Money out should not be in the manager's menu. On the lab booking screen after booking, only the booked total should show, with no record payment or print receipt buttons.

## 14 Dec 2026: card V1.1-3, manager money statistics hidden (D-292)

- With the same switch: the doctor paychecks section on the manager statistics page is hidden; the daily and monthly money report pages (`/reports/daily`, `/reports/monthly`) are blocked by path and their tabs are removed. Visit statistics, top doctors, patient-type share and the offers report stay.
- Checks: dashboard type check and lint pass. The access checks were run again with the switch on and off (throwaway script, not committed).
- Ziad then chose to hide the whole manager Reports page in 1.1 (D-293). Visit statistics, top doctors and the offers report are hidden with it. `/en/reports` and its sub-pages send the manager home.
- For Ziad's test: log in as manager. The menu should show Accounts, Specialties, Patient types only. `/en/reports`, `/en/reports/offers`, `/en/reports/daily` and `/en/reports/monthly` should send you home. The marketer's offers are unchanged.

## 14 Dec 2026: card V1.1-4, patient clinical pages hidden (D-294)

- The patient app has its own copy of the switch (`frontend/patient/src/lib/version.ts`). Keep it equal to `HIDE_1_1_FEATURES` in the dashboard. With it on, the medical history, prescriptions and lab results links are removed from the patient menu, and their three pages return not found. The staff test result section on the patient page is hidden.
- The API is unchanged (D-286). Appointments, booking and ratings are unchanged.
- Checks: type check and lint pass for both frontends.
- For Ziad's test: log in as a patient. The menu should show Appointments and Sign out, with no medical history, prescriptions or lab results. Open `/en/medical-history`, `/en/prescriptions` and `/en/lab-results`: each should show a not found page. Log in as staff, open a patient's page: no test results section.

## 14 Dec 2026: card V1.1-5a, patient page transitions and hover effects (D-295)

- Patient app: each page fades in on a route change (`PageTransition` in the site layout, `page-enter` in `globals.css`). Buttons lift and press slightly on hover and press (`motion-safe`). The doctor list cards, the offers cards and the appointment cards lift slightly on hover.
- Reduced motion turns all of this off (CSS guard and `motion-safe:` variants).
- Checks: patient type check and lint pass. A production build was not run in this session.
- For Ziad's test: on the patient site, move between Doctors, Offers and Appointments: the page should fade in. Hover a doctor card, an offer card or a button: it should lift slightly. With the system's reduced motion setting on, nothing should move.

## 14 Dec 2026: Version 1.1, end of day

Merged into `1.1` today: V1.1-1 to V1.1-6 (PRs 182 to 190), and V1.1-7 staff desk motion (PR 191, merged at 18:36; last commit on its branch `2f2196b`). Ziad tested every 1.1 card on the 1.1 branch and said all done (D-300). Checks: dashboard type check and lint pass. No browser run and no `next build` were done here.

Entries for cards 5b, 5c, 6 and 7 were not in this log before. They are added here:
- Card 5b (PR 188): patient hero with a doctor figure, and a red beat on hover. The quick-link row was removed at ziad's request.
- Card 5c (PR 189): booking progress steps on the patient booking panel. Booking logic unchanged.
- Card 6 (PR 190): the staff desk on one page with the day board, confirm, cancel, no-show and change time (D-287). The pending list is merged into the day board. New endpoint `POST /staff/appointments/:id/reschedule`.
- Card 7 (PR 191): the dot field, cursor rings, pixel and wipe curtains, desk button motion, collapsible icon sidebar, title icons, specialty emojis, day table search, filters and 10-row paging, jumping dots while the table loads, and a hover scramble on the empty day message (D-296 to D-298, D-300).

Open at the end of the day:
- V1.1-8: the medicine item "Booking applies offers for doctor visit, lab and medicine as before" stays open (D-299). The app has no medicine booking yet. The V1.1-8 card shows complete in Trello while this item is open. Ziad to decide whether that flag stays.
- The Arabic labels for the day table filters and paging are Claude's draft. Ziad to check them.
- The day table fetches a day's bookings in one request capped at 500 rows (D-298).
- Trello card V1.1-7 is marked complete.

Next step: decide the V1.1-8 medicine item, then decide when 1.1 goes to main (ziad's call).

# 17 Dec 2026: main lab tests list (card B)

Card B, "Main lab tests list (lab staff)", on branch `claude/project-thread-01mqs4`, cut from `1.1`, PR base `1.1`. Decision D-302.

- Lab staff add or take off the main list from the lab tests page, one switch per test (`PUT /lab/tests/:id/main`). Removed tests cannot be added.
- `GET /main-lab-tests` (staff and marketer) returns the main list, sorted by English name, for the staff and marketer screens. No screen uses it yet: the Main lab tests page was removed after Ziad's correction (17 Dec).
- Migration `20261217100000_lab_main_tests` adds `lab_tests.is_main`, default false. Ziad runs `npm run db:deploy` and `npm run db:generate -w @clinic/backend`.
- Booking screens are not changed (cards C, D, E). Labels are Claude's draft, to check with Ziad.
- Checks: backend type check, lint and tests pass (596 tests). Dashboard type check and lint pass. No browser run and no `next build` here.

## 17 Dec 2026, card F: lab bookings day table on the front desk lab page (D-313)

- The front desk lab booking page (`/lab-booking`) lists the lab bookings of one day: date picker (default today), status filter, 10 rows a page. Columns: patient name, phone number, test, time, status, action.
- `GET /staff/lab-bookings?date=YYYY-MM-DD` and `POST /staff/lab-bookings/:id/confirm` (new). Online (patient) bookings start as "Waiting for confirmation" and the Confirm action confirms them. Desk and lab bookings are confirmed when made.
- Migration `20261217110000_lab_booking_confirm` adds `lab_bookings.confirmed_at` and `confirmed_by_user_id`, and marks existing bookings as confirmed. Ziad runs `npm run db:deploy` and `npm run db:generate -w @clinic/backend`.
- Checks: backend type check, lint and lab tests pass (123 tests in src/lab, including the new confirm and day list spec). Dashboard type check and lint pass. No browser run here.

# 20 Dec 2026: rating dialog position on the doctors page (PR 200)

- PR 200 (branch `claude/fix-rating-popup`, base `1.1`) merged into `1.1` by Ziad. On the patient doctors page the rating dialog could open mid-page and its dim backdrop covered only part of the page.
- Cause: the page fade-in in `frontend/patient/src/app/globals.css` used fill mode "both", so the page wrapper kept a transform after the fade. A transform makes the wrapper the containing block for fixed elements. The fill mode is now "backwards". The fade and slide look the same.

# 20 Dec 2026: Break page shell and game picker (card 130)

- PR 201 (branch `claude/break-page-shell`, cut from `1.1`, base `1.1`) merged into `1.1`. Trello card 130 marked complete.
- Adds a Break item to the staff sidebar for every staff role (menu key `break`, route `/break`). The page has a title, an intro line and one card per game: XO, Sudoku, Memory and 2048. The game cards are placeholders with a "Coming soon" tag and open nothing yet.
- Labels are in Arabic (default, right to left) and English. The Arabic game names are Claude's draft, to check with Ziad.
- Ziad asked for the game cards in a 2 by 2 grid. That change is the second commit on the branch.
- No animation library and no new motion. The patient site and the API are not touched.
- Checks: dashboard type check, lint and `next build` pass. No browser run was done here.

# 20 Dec 2026: XO game on the break page (card 131)

- Branch `claude/xo-game`, cut from `1.1`, PR into `1.1`. The XO card on the break page now opens `/break/xo`: tic-tac-toe against the computer (you are X and go first; the computer is O).
- Restart button, and win, loss and draw counts for this visit (they reset on reload). Arabic and English labels, Arabic default and right to left.
- Plain React, no libraries, no server calls, no animation. The computer answers after 0.4 seconds. Decisions D-314 and D-315.
- The computer makes and blocks forks, so a perfect player cannot force a win, but can win by chance when the computer picks a losing square. Ziad chose this level (D-317, replaces the fork weakness in D-314).
- Checks: dashboard type check, lint and `next build` pass. A 20,000-game simulation against a random player showed the computer never misses a win or a block, and every game ends. No browser run here.
- 20 Dec follow-up (Ziad): two-player mode on the same device, and a "Who starts" control (you or the computer in computer mode; X or O in two-player mode). Changing mode or starter starts a new game and clears the score (D-318).
- When the computer starts, the human can only draw. Ziad chose to leave it as is (D-319).

# 20 Dec 2026: Sudoku on the break page (card 132)

- Branch `claude/sudoku-game`, cut from `1.1`, PR into `1.1`. The Sudoku card on the break page now opens `/break/sudoku` instead of "Coming soon": easy and medium puzzles, a new-puzzle button, a check button and a hint button. Decisions D-320 to D-322. Ziad asked for wrong numbers to show as they are typed (D-322), so the first version's check-only marking changed before merge.
- Puzzles are made in the browser (plain JS, no libraries, no server calls, about 2 ms each in a test run). Easy has about 41 clues, medium about 31. Every puzzle was checked to have exactly one answer.
- Keyboard: type 1 to 9, Backspace or Delete clears, arrow keys move.
- Board redesign (Ziad, 20 Dec, same PR): larger squares, rounded frame, every other 3 by 3 box lightly tinted, a clearer selected square. Behaviour unchanged. No motion. Single player. No timer and no motion, so nothing runs while the tab is hidden.
- Arabic (default, right to left) and English labels. The Arabic labels are Claude's draft, to check with Ziad. The grid stays left to right in both languages.
- Checks: dashboard type check, lint and `next build` pass. Logic checked with a script (clue counts, uniqueness of 15 puzzles, valid solutions). The page was run in headless Chromium with the API stubbed: typing, arrows, check, hint, levels, solve, no console errors, English and Arabic screens.

# 20 Dec 2026: Memory cards, 2048, light-load rules and polish (cards 133 to 136)

- Memory cards (card 133, PR 205, branch `claude/memory-game`): flip and match on Easy (4 by 4) and Hard (6 by 6), with a move counter. No timer and no motion. Route `/break/memory`. Merged into `1.1`, Trello card complete.
- 2048 (card 134, PR 206, branch `claude/2048-game`): arrow keys and swipe. The best score is kept in the browser. Tiles change at once, no animation. Merged into `1.1`, Trello card complete.
- Light-load rules (card 135, PR 207, branch `claude/break-light-load`): the XO computer move pauses while the tab is hidden. The game links do not prefetch, so a game's code loads only when it is opened. Merged into `1.1`, Trello card complete. The card's first description claimed a browser performance profile that had not been run; the card was corrected on 20 Dec.
- Polish (card 136, PR 208, branch `claude/break-polish`): on phones the break tiles stack the icon above the name, and the Sudoku number pad fits the card. Merged into `1.1`, Trello card complete.

# 20 Dec 2026: Break page limited to the staff role (PR 209, D-323)

- PR 209 (branch `claude/break-staff-only`, base `1.1`) merged into `1.1` by Ziad. The Break item and its four games show for the staff role only. Manager, marketer, doctor, lab and super admin get no Break link, and the Break URLs send them home.
- The role check is in `frontend/dashboard/src/lib/roles.ts`. No backend change, since the games run in the browser.

# 20 Dec 2026: open items (closed)

- Done: the performance profile of the break games on a staff desk machine. Ziad ran it on 20 Dec 2026 and confirmed it is done. No figures are recorded here.
- Closed: the Arabic labels for the break page and the four games. Ziad says they need no changes.
- Closed: the staff sidebar on phones (fixed 256 px column on every staff page). Ziad says it is fine now. The shared shell was not changed.
- Closed: the two images Ziad sent earlier. They need nothing, so no action is taken.

# 21 Dec 2026: doctor time as a window (branch `claude/doctor-time-window`, D-326 to D-328)

- Ziad's request (20 Dec): when a doctor and a date are picked, the time shows only the doctor's working window ("9:00 PM to 10:00 PM"), not start times inside it (no 9:30). Applied to the patient doctor page booking and the staff new-appointment screen.
- Backend: `GET /doctors/:id/availability` also returns `windows` (one per working window, free while any slot in it is free). Booking takes the earliest free slot in the window when the window start is sent. The confirmation and WhatsApp message name the window. The double-booking rules and the exclusion constraint are unchanged. No schema change.
- Frontend: patient `doctor-calendar.tsx` and `booking-panel.tsx`, and staff `desk-booking.tsx`. Arabic and English labels are Claude's draft (Arabic to check). The reschedule panel still lists slots.
- Open for Ziad: D-328, the appointment lists still show the stored slot start.

# 21 Dec 2026: login cookies, doctor pages, contact buttons, tab logo and the free-plan deployment (PRs 212 to 215, 217)

- PR 212 (branch `claude/same-site-api-proxy`, merged into `1.1` by Ziad): the frontends serve the API through their own `/api` path in production (Next.js rewrites, used when `BACKEND_URL` is set at build). The login cookies are then same-site. The backend takes `API_PATH_PREFIX=/api` (it moves the refresh cookie path) and `TRUST_PROXY_HOPS=2` behind the proxy. Login, refresh and the current-user call were checked through the proxy locally. The login rate limit still needs a check after deploy.
- PR 213 (branch `claude/vercel-typescript-deps`, merged by Ziad): TypeScript and `@types/node` moved into the frontends' dependencies, so the Vercel build passes. Vercel has no production-branch setting here, so `1.1` was made the GitHub default branch (Ziad's choice) for Vercel to build it.
- PR 214 (branch `claude/project-thread-z2m50z`, merged into `1.1`): in version 1.1 doctor logins see the Schedule page.
- PR 215 (same branch, merged into `1.1`): the doctor pages are back in version 1.1 (Today, Schedule, Profile, Prescriptions, Paychecks), as D-325 records. The contact buttons are always shown. Lab stays hidden.
- PR 216 (doctor booking window, D-326 to D-328): see the 21 Dec entry above.
- PR 217 (branch `claude/tab-logo-icon`, merged into `1.1`): the clinic mark is the favicon and Apple icon for the patient app and the dashboard. The tab titles are unchanged.

## Deployment on the free plan (Trello cards 137 to 144, in progress)

- Ziad's answers on 20 Dec, with no decision number yet: the demo is non-commercial; only test patients until the Egypt legal check (PDPL 151/2020); waiting about a minute after a quiet period is fine; no domain; production Supabase in Frankfurt; every merge to `1.1` goes live; Ziad runs the migrations by hand.
- Production Supabase project created in Frankfurt on the Free plan. Whether the migrations and the seed have run on it is not confirmed.
- Backend host: Railway (see the 21 Dec section above). Render asked for a card even on its free plan, so it was not used.
- Patient site on Vercel is live from branch `1.1` (commit 6626769). The Book buttons do not show yet: a doctor card shows Book only after that doctor sets a visit price and a slot length on the Profile page. Staff cannot set these.
- The contact footer and the floating buttons did not show on production after `NEXT_PUBLIC_CLINIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_CLINIC_FACEBOOK_URL` and `NEXT_PUBLIC_CLINIC_PHONE` were added in Vercel. Next.js bakes these values in at build time, so a new build without the build cache is needed. The result of that build is not confirmed.
- Vercel environment values are entered without quote marks.

## Open for Ziad (21 Dec)

- Appointment lists show the real slot start, not the window (D-328).
- Arabic window labels are a draft (D-326).
- The second upload (a wide 329 by 58 image) is not used. Ask whether it should be the tab icon.
- The tab title "Clinic Reservation" is unchanged.
- Confirm on production: the migrations and seed ran, which backend host is used, that Book shows once a doctor sets a visit price and slot length, and that the contact footer shows after a fresh build.

# 21 Dec 2026 afternoon: contact icons, Railway backend, Vercel live, Trello sweep (PRs 219 and 220)

- PR 219 (branch `claude/patient-button-icon-only`, merged into `1.1` by Ziad): the patient contact buttons are icon-only.
- PR 220 (branch `claude/contact-brand-icons`, merged into `1.1` by Ziad): the patient contact buttons use the WhatsApp and Facebook brand icons.
- Backend host is Railway. This settles the "Backend host: not confirmed" line in the deployment section above. Settings: branch `1.1`, root directory `/`, watch paths `/backend/**`, build command `npm ci && npm run build -w @clinic/backend`, start command `npm run start:prod -w @clinic/backend`. Railway PR Environments are off. The Railway account is on a 30-day trial. Paid plan prices are not verified.
- Vercel: Ziad confirmed the dashboard is live (21 Dec, about 14:41 UTC). Vercel builds every branch unless an Ignored Build Step is set. The command was given to Ziad; whether he set it is not confirmed.
- Trello: the checklist sweep ticked 11 items on cards 12.1, 12.2, 12.7 and V1.1-7. The medicine item (V1.1-8) was ticked by mistake, so it was reverted and stays open. The card "Show doctor booking window" was added to the Version 1.1 list and marked complete. Deployment cards 137, 140, 141 and 144 are marked complete. Cards 138, 139, 142 and 143 are still open.
- Card 140 text still says Render and TRUST_PROXY_HOPS=1. The actual host is Railway and TRUST_PROXY_HOPS=2. The card was not changed; Ziad to say.
- No decision rows were added for Ziad's 20 Dec deployment answers (Ziad said no). Appointment lists keep the real slot start.

## Open for Ziad (21 Dec afternoon)

- Set or confirm the Ignored Build Step on Vercel.
- Railway: deploy health and migrations (card 138).
- Login test (card 139), smoke test (card 142), backup routine (card 143).
- Card 140 text: Railway and TRUST_PROXY_HOPS=2, or keep as is.

## 24 Dec 2026, cards 1 to 3 on dev-1.1

- Card 1, PR 224 (branch `claude/hero-picture-card-1`, merged): the clinic hero picture on the patient home page.
- Card 2, PR 223 (branch `claude/hide-booking-card-2`, merged): staff front desk and lab booking hidden in 1.1.
- PR 222 (branch `claude/front-desk-print-receipt`, merged into `dev-1.1`): the offer card picture on top in the home carousel. The print receipt work was reverted before merge.
- Card 3, PR 225 (branch `claude/marketer-offer-types-card-3`, merged): marketer offer types editor with the Book now toggle, the general type with a price, the booking popup for general offers, and the staff Other bookings page. Trello card 148 is ticked and complete. Decisions D-329 to D-333.
- Card 3 follow-up, PR 226 (same branch, merged): a doctor visit type takes a percent off or a fixed offer price (D-334). Percent offers come before fixed-price offers (D-335). Offers apply only to the doctors of their type's specialization (D-336). A fixed-price offer is the total for the visit and replaces the doctor price (D-337). Migration `20261224180000_offer_discount_amount` needs `npm run db:deploy` and `npm run db:generate -w @clinic/backend`.
- Open for Ziad: the currency shown on prices. Test the card 3 flows in the thread.

## 24 Dec 2026, card 4 on dev-1.1

- Card 4 (branch `claude/manager-patient-booking-status`, PR open against `dev-1.1`): a new manager tab, Patient bookings, with the counts of patient bookings per doctor and per specialization. Active and cancelled are separate counts. The tab can show all time, one day or one month, and filter by doctor and specialization (ziad asked for this in the thread, 24 Dec). Backend: `GET /manager/patient-bookings?from=&to=` (super admin and manager). Decisions D-338 to D-341.
- No migration and no Supabase change.
- The three open items from card 3 were decided by Ziad: keep the current state (a fixed price above the doctor's price is not refused, the currency display is unchanged, card 148's medicine item stays ticked as "toggle exists"). No code changes.

## 24 Dec 2026, fix: offer price override and visit-only offers

- Booking failed for a fixed offer above the doctor price (database check `appointments_price_check`). Fixed: migration `20261224190000_appointment_offer_price` relaxes the check. Needs `npm run db:deploy` on production.
- Offers apply to doctor visits only. A consultation takes no offer (D-342).
- Decision D-343 records that a fixed offer price overrides the visit price, even when higher.
- Known, not fixed here: the reports recompute a fixed-price visit's offer discount from the percent only, so the net in reports can differ from the amount paid.

## 24 Dec 2026, manager total covers all bookings

- The Patient bookings tab now also counts lab bookings and general offer bookings, and shows a total of every booking on the system (ziad, 24 Dec). Decision D-344.

## 26 Dec 2026, deployment check (Trello cards 137 to 144)

- Patient site (Vercel) builds from `1.1` to Production. Production branch is set to `1.1` in Environments, Production, Branch Tracking (set by Ziad, 20 Dec). GitHub shows the `1.1` commit 6626769 deployed to Production, which includes PR 215 (doctor pages back, contact options always open, D-325) and PR 216 (booking windows, D-326 to D-328).
- Staff dashboard is live at `clinic-reservation-staff.vercel.app`. Both frontends call the backend through `/api` on their own domain (PR 212).
- Book buttons on production: a doctor card shows Book only after that doctor sets a visit price and a slot length on the Profile page. Doctors can open Profile again after PR 215. Staff and managers cannot set them. This is a data setting, not a code fault. Not yet confirmed on production; the check needs the production database, which was not visible here.
- Contact buttons: PR 215 made them always open. PR 219 (icon only) and PR 220 (WhatsApp and Facebook brand icons) are merged into `1.1` and replace that look.
- Not yet confirmed: Railway placeholder values `PATIENT_APP_URL` and `DASHBOARD_APP_URL` (should be `https://clinic-reservation-flax.vercel.app` and `https://clinic-reservation-staff.vercel.app`); deletion of the extra Railway services and the old Render service; the manual backup routine (Supabase Free has no backups); the Supabase Security Advisor check.
- Open for Ziad: set the doctor's price and slot length on production (doc1 first); confirm the Railway placeholder values; delete the extra Railway services and the Render service.

## 24 Dec 2026, day summary (cards 1 to 4, PRs 222 to 234)

Cards and PRs, all into `dev-1.1` unless noted:
- Card 1, PR 224: clinic hero picture on the patient home (merged).
- Card 2, PR 223: staff front desk and lab booking hidden in 1.1 (merged).
- PR 222: offer card picture on top in the home carousel (merged).
- Card 3, PR 225: marketer offer types, general offers, Other bookings page (merged). Trello card 148 complete.
- PR 226: percent or fixed offer, specialization-only offers, fixed price for the visit (merged). Migration `20261224180000_offer_discount_amount`.
- PR 228: checkpoint entry for cards 1 to 3 (merged).
- Card 4, PR 229: manager Patient bookings tab, with day and month filters and doctor and specialization filters (merged). Trello card 149 complete.
- PR 231: a fixed offer price above the doctor price saves as the visit price, and consultations take no offer. Migration `20261224190000_appointment_offer_price`. Decisions D-342 and D-343 (merged).
- PR 233: the manager total covers lab bookings and general offer bookings too (merged). Decision D-344.
- Into `1.1`: PR 230 (the first batch), PR 232 (the offer fix), PR 234 (the manager total). Each merge deploys to production.

Production steps still with ziad:
- `npm run db:deploy` on the production database for `20261224190000_appointment_offer_price` (and the earlier migrations if not yet run). Then `npm run db:generate -w @clinic/backend`.

Decisions for the open items from card 3 (ziad, 24 Dec): keep the current state. A fixed price above the doctor price is allowed (D-343). The currency display is unchanged (D-345). Card 148's medicine item stays ticked as "toggle exists" (D-346).

Known, not fixed:
- Reports recompute a fixed-price visit's offer discount from the percent only, so report nets can differ from the amount paid.
- A fixed price above the doctor price shows a negative "offer discount" in the price breakdown. The stored final price is right.


25 Dec 2026: lab offer price per test (branch `claude/lab-offer-price-per-test`, base `dev-1.1`). The marketer's lab offer form has a toggle: a percent off each test, or a typed price per test as one bundle. Typed prices can be above the normal price. The patient card lists each test and the total, with the line "Offer {total}: {test} {price}, ...". Decisions D-347 to D-352 (D-348 bundle, D-349 no stacking with the patient-type discount, D-350 lower price wins on overlap, D-351 front desk keeps single picks, D-352 wording is a draft).
- Migration `20261225100000_lab_offer_price_per_test` adds `offers.lab_pricing` and `offer_lab_tests.price`. Ziad runs `npm run db:deploy` and `npm run db:generate -w @clinic/backend` (not run by Claude).
- Tests: backend 83 suites, 678 tests pass. New spec `backend/src/lab/lab-offer-price.spec.ts`. Frontend type-check and lint clean. Not run in a browser.
- Known, not fixed: reports recompute a lab test's offer discount from the percent only, so a typed-price line reports its net as the normal price. Same known issue as fixed-price visits. Money is hidden in 1.1 (D-275, D-276).
- 26 Dec 2026, same PR: a guest can book a lab offer from the offer card with name, phone and gender (D-353). The booking shows on the staff Other bookings page with its tests. It is not a lab booking yet. Migration `20261226100000_guest_lab_offer_booking` (gender on offer bookings, table `offer_booking_lab_tests`). Ziad runs `npm run db:deploy` and `npm run db:generate -w @clinic/backend`.
- 26 Dec 2026, guest doctor offer booking (D-355): a guest books a doctor offer from the offer card with name, phone, gender, doctor, day and window. Saved as a guest request for staff to confirm on Other bookings. Migration `20261226120000_guest_doctor_offer_booking`. Ziad runs `npm run db:deploy` and `npm run db:generate -w @clinic/backend`.

26 Dec 2026: patient home hero text is editable by the manager (branch `claude/hero-text-26-dec`, base `dev-1.1`). New manager page "Hero text" (menu, manager only) edits the large heading in Arabic and English and its colour. The heading is one stored value per language; words between *stars* keep the accent colour as before. Empty values keep the built-in text and colour. Migration `20261226140000_clinic_hero_text` adds three nullable columns on `clinics`. Decisions D-356 to D-360. Ziad runs `npm run db:deploy` and `npm run db:generate -w @clinic/backend` (not run by Claude). Tests: backend 87 suites, 704 tests pass. Frontend type-check and lint clean.
26 Dec 2026, same PR: the super admin can also change the clinic picture and the hero text, like the manager (D-361). Routes and menu accept both roles. Route paths keep the `/manager/...` prefix.
26 Dec 2026, same PR: the patient greeting moved from the hero to the top bar, before the account name (D-362).
26 Dec 2026, same PR: the greeting is removed from the top bar as well (D-363). It no longer shows on the patient home or in the top bar.

26 Dec 2026: super admin full edit control, step 1 (D-365). The super admin can create, edit, end and remove offers and offer types, as the marketer does. Backend roles on both controllers and the two menu items now accept the super admin. Route paths unchanged. Map of what the manager and super admin can edit is in the thread, not in the repo.
26 Dec 2026: super admin full edit control, step 2 (D-366, D-367). The super admin edits each doctor's visit price, consultation price, slot length, working hours and time off from a new Doctor settings page. The doctor's own screens are unchanged; the new admin routes call the same service code with the chosen doctor. Photo stays with the doctor.

# 26 Dec 2026 evening: logged-in-only offers, super admin edits, merges into 1.1 (PRs 238 to 243)

- PR 238 (branch `claude/project-thread-xe7x6u`, merged into `dev-1.1`): an offer can be "Logged-in users only" (off by default). Guests see the offer card with "Log in to book" in place of Book. The guest booking endpoints refuse these offers. Signed-in booking is unchanged. Decision D-364. Migration `20261226130000_offer_logged_in_only`. The dashboard offers list does not show the flag yet. The Arabic labels are a draft.
- PR 241 (branch `claude/project-thread-5d2oh4`, merged into `dev-1.1`): the manager edits the patient hero text and colour (D-356 to D-360). The greeting moved from the hero to the top bar, then was removed from the top bar too (D-362, D-363). Migration `20261226140000_clinic_hero_text`.
- PR 242 (branch `claude/project-thread-2wgzqx`, merged into `dev-1.1`): the super admin has full edit control. Offers and offer types (D-365). Each doctor's visit price, consultation price, slot length, working hours and time off, on a new Doctor settings page (D-366, D-367). The clinic picture and hero text, as the manager has them (D-361). Fix (commit `22f1520`): a false error after the super admin saves doctor hours. No migration in this PR.
- PR 243 (`dev-1.1` into `1.1`, merge commit `c7dabb0`): brings PRs 241 and 242 into `1.1`. PR 240 (`dev-1.1` into `1.1`, merge `e5d75ea`) was merged earlier on 26 Dec.
- Production migrations: `npm run db:deploy` and `npm run db:generate -w @clinic/backend` still need Ziad's terminal, with the production strings set there only. This covers every migration from 25 and 26 Dec, starting with `20261225100000_lab_offer_price_per_test`, and any 24 Dec migration not yet run. Claude did not run them.
- Open for Ziad: whether the super admin should also manage lab tests and chronic diseases (the lab dashboard is hidden in 1.1). The SRS role table and FR-O5 (offers edited only before they start) are not changed yet, because the super admin role changed in this work. Say if the SRS should move to 1.5, with the PDF regenerated.
- Open for Ziad: the Arabic labels for the Doctor settings page (D-367) and the logged-in-only option (D-364) are drafts.

27 Dec 2026: running offers can be edited in part, for the marketer and the super admin (D-368). Name, description, image and end date change while the offer runs. Discount, price, type, target, lab tests, logged-in-only and start stay fixed. Upcoming offers keep full edit. The offers page shows Edit for running offers too.

27 Dec 2026: replacing an offer picture no longer fails. Each upload gets a new file name (D-369), since the store does not overwrite.

27 Dec 2026: ended offers have a Relaunch button for the marketer and the super admin (D-370). It opens the edit form with the data filled and the dates blank, and saves new dates to the same offer.

27 Dec 2026: deleted offers are hidden from the marketer on the offers page and still shown to the super admin (D-371).

## 27 Dec 2026, role home pages menu buttons (PR 245)

- PR 245 (branch `claude/project-thread-7tikqw`, base `dev-1.1`): the home page of the super admin, manager, lab, marketer and doctor roles shows one button per sidebar item, with the same icon and label. Staff keep their bookings home. The buttons come from the same menu list as the sidebar, so the 1.1 hidden items stay hidden. Doctor shows both "Today's patients" and "Prescriptions", which open the same page, as the sidebar does. No migration, no decision row (a display change only).
- Next step: ziad tests the five roles on the branch and merges PR 245.

## 30 Dec 2026, chef-admin role, accounts, password, view-as, break games (PR 247)
- Role `chef_admin`: one account, added by hand in the database. Migration `20261230120000_chef_admin_role` adds the enum value. D-372.
- The chef-admin has every super-admin right in the role guards and menus (16 `@Roles` lists, plus the specialties routes, which an earlier edit had missed).
- Accounts: the chef-admin lists, creates, edits, enables, disables and resets passwords for manager, doctor, staff, marketer, lab and super-admin accounts. It cannot manage another chef-admin, change its own role, or disable itself. Super-admins still cannot manage super-admins. D-373 (changes D-139 for the chef-admin only) and D-376 (chef-admin manages super-admins too).
- Every staff role changes its own password on the new "Change password" page (`POST /auth/staff/password`). No database change. D-374.
- View-as: a chef-admin picks a role in the header. The browser sends `X-View-As-Role`, and the JWT guard runs the request as that role. Only a chef-admin token can use it. Audit rows keep the real user id. D-375.
- Break games: the chef-admin turns XO, Sudoku, Memory and 2048 on or off on the "Break games" page. Off games are hidden from the staff break page, and their pages show a note. Migration `20261230150000_break_games_off` adds `clinics.break_games_off` (text list, empty by default). D-377.
- Tests: backend 89 suites, 721 tests pass. Backend and dashboard typecheck and ESLint pass on the changed files.
- Database after merge (dev, then production, with that database's strings set in the terminal only): `npm run db:deploy`, then `npm run db:generate -w @clinic/backend`. Then add the chef-admin row by hand (steps given in the thread). Earlier production migrations from 24 to 27 Dec still need to be confirmed.
- Test steps are in the thread and PR 247 is open into `dev-1.1`. Not merged.

## 30 Dec 2026, free consultation (D-378)

- A doctor can set the consultation price to 0, a free consultation. The visit price still must be above 0. Backend DTO `UpdateDoctorProfileDto.consultationPrice` uses `@Min(0)`. Dashboard profile form accepts 0 (negative or empty is refused; the field minimum is 0). Arabic and English hint and error text updated; the Arabic wording is a draft to check with ziad.
- Migration `20261230160000_allow_zero_consultation` changes `appointments_price_check`: a consultation may have a price of 0, a visit still must be above 0, and the final price is never negative.
- Paychecks, reports and the offer math handle a 0 fee with no code change. Tests added: DTO (0 accepted for consultation, visit price 0 still refused), pricing (0 fee with type and percent offers), report money (0 visit).
- Tests: backend 89 suites, 726 tests pass. Backend and dashboard type-check and ESLint pass on the changed files.
- Database: ziad runs `npm run db:deploy` and `npm run db:generate -w @clinic/backend` on dev, then on production, with the strings set in his terminal only. Claude did not run any database command.
- Known, not fixed: a fixed-price offer on a free consultation shows a negative "offer discount" in the breakdown, the same as a fixed price above any doctor price (D-343). The stored final price is right.
