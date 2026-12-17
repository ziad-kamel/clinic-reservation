# Decisions Log

Every business and technical decision for the clinic reservation system. Add new decisions at the bottom of the right section with the next number. Do not delete a decision; if it changes, mark it "Superseded by D-xx" and add the new one.

**Decided by:**
- **ziad**: the project owner decided it.
- **Claude**: ziad delegated the decision ("anything I can't answer, Claude decides what's best").

The SRS ([SRS.md](SRS.md)) references these decisions by requirement ID.

## Product and scope

| ID | Date | Decision | Decided by | SRS |
|---|---|---|---|---|
| D-01 | 30 Nov 2026 | One clinic with most medical specialties for now. Later sold to multiple clinics as a product, so every business table carries `clinic_id` from day one | ziad | 1.2, NFR-9 |
| D-02 | 30 Nov 2026 | Scope is reservations and scheduling only. No billing, insurance, or online payments | ziad | 1.2 |
| D-03 | 30 Nov 2026 | Planning load: about 50 doctors and about 2,500 patients a month (about 80 bookings per day) | ziad | 1.4 |
| D-04 | 30 Nov 2026 | Arabic and English interfaces, with right-to-left layout for Arabic | ziad | NFR-7 |
| D-05 | 30 Nov 2026 | Web app only; no native mobile apps | ziad | 1.2 |
| D-06 | 30 Nov 2026 | Final documentation is delivered as both PDF and Markdown | ziad | |
| D-07 | 30 Nov 2026 | Clinic time zone Africa/Cairo; all times stored in UTC. Prices in EGP | Claude | 1.4 |

## Patients and booking

| ID | Date | Decision | Decided by | SRS |
|---|---|---|---|---|
| D-10 | 30 Nov 2026 | Patients self-register through a public link with phone number and password | ziad | FR-P1 |
| D-11 | 30 Nov 2026 | Phone numbers are not verified (no one-time code) in this version | ziad | FR-P1, R-1 |
| D-12 | 30 Nov 2026 | Forgotten password: reset link sent by WhatsApp, valid 15 minutes, single use | ziad | FR-P13 |
| D-13 | 30 Nov 2026 | Until the WhatsApp Cloud API is live, staff set a temporary password for a patient instead | Claude | FR-S7 |
| D-14 | 30 Nov 2026 | Patient types: normal, subscribed, company, discount, business. One type per patient | ziad | BR-1 |
| D-15 | 30 Nov 2026 | Patient-type discount is a percentage off the doctor's price | ziad | BR-2 |
| D-16 | 30 Nov 2026 | Staff assign the patient type at registration or booking | ziad | FR-S6 |
| D-17 | 30 Nov 2026 | When staff change a patient's type, open (Pending and Confirmed) bookings are recalculated; final ones keep their snapshot | Claude | FR-S6 |
| D-18 | 30 Nov 2026 | Patients choose doctor, date and slot; only the doctor's working dates and slots are offered, and the API rejects anything else | ziad | FR-P3, FR-P4 |
| D-19 | 30 Nov 2026 | Booking is saved as Pending, then the patient is handed off to the clinic's WhatsApp chat with a prefilled message | ziad | FR-P5 |
| D-20 | 30 Nov 2026 | A booking is confirmed when the patient replies in WhatsApp; staff mark it Confirmed manually | ziad | FR-S3 |
| D-21 | 30 Nov 2026 | Patients can cancel up to 2 hours before the appointment; after that only staff can | ziad | BR-5 |
| D-22 | 30 Nov 2026 | Patient has a saved medical history profile plus a free-text complaint per visit | ziad | FR-P6, FR-P7 |
| D-23 | 30 Nov 2026 | Medical history is versioned (each update is a new row); nothing is deleted | Claude | FR-P6 |
| D-24 | 30 Nov 2026 | Patients can see their own past prescriptions | ziad | FR-P9 |
| D-25 | 30 Nov 2026 | Price, type discount and offer discount are snapshotted on the appointment at booking time | Claude (price), ziad (offer) | BR-9 |
| D-26 | 30 Nov 2026 | Staff mark no-shows, after the appointment time | Claude | FR-S4 |
| D-27 | 30 Nov 2026 | The WhatsApp prefilled message includes patient name, doctor, date, time and final price | Claude | FR-P5 |

## Ratings

| ID | Date | Decision | Decided by | SRS |
|---|---|---|---|---|
| D-30 | 30 Nov 2026 | Patients rate the doctor 1 to 5 stars in a popup after a completed visit; it repeats on every login until rated, with no expiry | ziad | FR-P11 |
| D-31 | 30 Nov 2026 | Doctor list ordered by raw average rating; rating count is the tie-break | ziad (average), Claude (tie-break) | BR-8 |
| D-32 | 30 Nov 2026 | Ratings cannot be edited after submission; doctors cannot see their own ratings | Claude | FR-P12, FR-D9 |

## Doctors, prescriptions and staff

| ID | Date | Decision | Decided by | SRS |
|---|---|---|---|---|
| D-40 | 30 Nov 2026 | Super-admin and manager create doctor and staff accounts | ziad | FR-A1 |
| D-41 | 30 Nov 2026 | Each doctor sets own price, slot length, working schedule and time off (full days or hours) | ziad | FR-D8 |
| D-42 | 30 Nov 2026 | Doctor sees booked patients, their history, tests, and all past prescriptions from any doctor in the clinic | ziad | FR-D3, BR-12 |
| D-43 | 30 Nov 2026 | Each medicine line is structured fields or free text, chosen with a toggle | ziad | FR-D4 |
| D-44 | 30 Nov 2026 | Prescriptions are editable by the author for 24 hours, then locked; never deleted | ziad | FR-D7, BR-10 |
| D-45 | 30 Nov 2026 | Prescriptions print as PDF with clinic name, doctor, patient, date and medicines. No letterhead design | ziad | FR-D5 |
| D-46 | 30 Nov 2026 | Staff upload test results | ziad | FR-S1 |
| D-47 | 30 Nov 2026 | Staff have no access to clinical content (history, complaints, prescriptions) | Claude | FR-S5 |
| D-48 | 30 Nov 2026 | Only the super-admin creates manager accounts | Claude | FR-A1 |

## Manager reports

| ID | Date | Decision | Decided by | SRS |
|---|---|---|---|---|
| D-50 | 30 Nov 2026 | Dashboard: visit counts, top doctor per specialty, patient-type statistics | ziad | FR-M1 to FR-M3 |
| D-51 | 30 Nov 2026 | Financial report counts completed visits only, using the price snapshot minus discounts | ziad | FR-M4, BR-9 |
| D-52 | 30 Nov 2026 | Daily and monthly reports; export to PDF and Excel | ziad | FR-M5, FR-M6 |
| D-53 | 30 Nov 2026 | Reports show the offer discount separately from the patient-type discount | ziad | FR-M4 |
| D-54 | 30 Nov 2026 | Add an offers report (visits and discount per offer) | Claude | FR-M7 |

## Offers

| ID | Date | Decision | Decided by | SRS |
|---|---|---|---|---|
| D-60 | 30 Nov 2026 | A public offers page, and a Marketer role with its own dashboard to add and remove offers | ziad | 3.7 |
| D-61 | 30 Nov 2026 | Offers have a start and end time and are hidden automatically after the end | ziad | FR-O3, FR-O4 |
| D-62 | 30 Nov 2026 | Offers are clinic-wide, with an image and Arabic and English text | ziad | FR-O1, FR-O2 |
| D-63 | 30 Nov 2026 | An offer is a percentage off the booking price | ziad | FR-O1 |
| D-64 | 30 Nov 2026 | Offer stacks with the patient-type discount, one after the other: price × (1 − type%) × (1 − offer%) | ziad | BR-14 |
| D-65 | 30 Nov 2026 | Offer % is snapshotted at booking | ziad | FR-O7 |
| D-66 | 30 Nov 2026 | When several offers are active, only the biggest applies | ziad | FR-O6, BR-15 |
| D-67 | 30 Nov 2026 | The offer is chosen by booking time, not appointment time | Claude | BR-16 |
| D-68 | 30 Nov 2026 | Equal-percentage tie: the offer that ends first is credited | Claude | BR-15 |
| D-69 | 30 Nov 2026 | Offer percentage range 1 to 90. Marketer can edit only before start; after start can end early or remove. Removal is a soft delete so reports keep the record | Claude | FR-O1, FR-O5 |
| D-70 | 30 Nov 2026 | Final price is rounded to 2 decimals once, at the end | Claude | BR-14 |
| D-71 | 30 Nov 2026 | Offer images go in a public Storage bucket (marketing content); JPEG, PNG or WebP up to 2 MB | Claude | 7.6 |
| D-72 | 30 Nov 2026 | Marketer accounts are created by super-admin or manager | Claude | FR-A1 |

## WhatsApp and notifications

| ID | Date | Decision | Decided by | SRS |
|---|---|---|---|---|
| D-80 | 30 Nov 2026 | WhatsApp reminders 24 hours and 2 hours before, for confirmed bookings only | ziad (timing), Claude (confirmed only) | FR-N1 |
| D-81 | 30 Nov 2026 | No WhatsApp Business / Cloud API account yet. Plan for it later; the wa.me handoff works without it | ziad | 7.11 |
| D-82 | 30 Nov 2026 | Reminders and WhatsApp password reset are built in a late phase, behind a provider interface that can be mocked | Claude | 7.11 |
| D-83 | 30 Nov 2026 | If a booking is confirmed less than 24 hours ahead, the 24-hour reminder is skipped | Claude | FR-N3 |

## Technical

| ID | Date | Decision | Decided by | SRS |
|---|---|---|---|---|
| D-90 | 30 Nov 2026 | One repository with `/frontend` and `/backend` folders; npm | ziad | 7.1 |
| D-91 | 30 Nov 2026 | Backend: NestJS + Prisma, migrations from code, Swagger API docs | ziad | 7.1 |
| D-92 | 30 Nov 2026 | Frontend: two Next.js apps (patient site and staff dashboard), Tailwind + shadcn/ui | ziad | 7.1 |
| D-93 | 30 Nov 2026 | No design; visual reference https://alexclinics.com/#home | ziad | 2.4 |
| D-94 | 30 Nov 2026 | Unit tests only, plus manual testing by ziad after each phase | ziad | NFR-10 |
| D-95 | 30 Nov 2026 | Local environment only for now | ziad | 7.12 |
| D-96 | 30 Nov 2026 | Database and file storage: Supabase (Postgres + Storage). ziad sets it up manually; Claude does not create Supabase resources | ziad | 7.13 |
| D-97 | 30 Nov 2026 | Supabase region: Frankfurt (eu-central-1) recommended. Egypt PDPL 151/2020 may require a permit for health data abroad; legal check before go-live | Claude (recommendation) | 7.13 |
| D-98 | 30 Nov 2026 | Hosting: local now; Vercel later for the Next.js apps. The NestJS backend needs an always-on host for the reminder cron (Railway, Render or Fly.io; chosen at go-live) | ziad (Vercel), Claude (always-on host) | 7.12 |
| D-99 | 30 Nov 2026 | Only the backend talks to Supabase. RLS is enabled on every table with no policies, blocking the Data API | Claude | 7.3 |
| D-100 | 30 Nov 2026 | Double booking prevented by a Postgres exclusion constraint (btree_gist) plus a row lock in the booking transaction | Claude | 7.4 |
| D-101 | 30 Nov 2026 | Prescription lock and no-delete rules enforced by database triggers as well as the API | Claude | 7.7 |
| D-102 | 30 Nov 2026 | Auth: JWT access token (15 min) and rotating refresh token (30 days) in an HTTP-only cookie; passwords hashed with argon2 | Claude | 7.3 |
| D-103 | 30 Nov 2026 | i18n with next-intl; folders `/frontend/patient` and `/frontend/dashboard`; npm workspaces | Claude | 7.1 |
| D-104 | 30 Nov 2026 | PDFs rendered from HTML with headless Chromium (Puppeteer) for correct Arabic; Excel with exceljs | Claude | 7.1 |
| D-105 | 30 Nov 2026 | Scheduler: @nestjs/schedule cron in the backend, every minute | Claude | 7.2 |
| D-106 | 30 Nov 2026 | Uptime target: 99.5% monthly for the patient site and API, during clinic working hours | Claude | NFR-6 |
| D-107 | 30 Nov 2026 | Backups: Supabase Pro daily backups (7 days), plus a nightly pg_dump outside Supabase kept 30 days, with monthly copies kept 12 months; restore tested before go-live and quarterly | Claude | NFR-8 |
| D-108 | 30 Nov 2026 | Append-only audit log of every create, change and view of clinical data | Claude | NFR-3 |

## Ways of working

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-120 | 30 Nov 2026 | Claude asks technical questions; anything ziad can't answer, Claude decides and records it here | ziad |
| D-121 | 30 Nov 2026 | Work feature by feature, one pull request per feature; ziad tests manually after each phase | ziad |
| D-122 | 30 Nov 2026 | Progress tracked on the Trello board "Clinic Reservation System": one list per phase, one card per feature with description and checklist | ziad |
| D-123 | 30 Nov 2026 | Every decision, business and technical, goes into this file | ziad |

## Phase 0 scaffolding

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-124 | 30 Nov 2026 | Backend uses NestJS 11 (CommonJS). NestJS 12 ships ES modules only, which does not fit the CommonJS Jest setup. Revisit when the toolchain supports it | Claude |
| D-125 | 30 Nov 2026 | Backend unit tests use Jest with ts-jest, as in the plan. The Nest CLI template's default Vitest setup is not used | Claude |
| D-126 | 30 Nov 2026 | shadcn/ui: components.json and `src/components/ui` committed in each app. The Button was written to shadcn's layout because the component registry was unreachable from the build environment; later components can be added with `npx shadcn add` | Claude |
| D-127 | 30 Nov 2026 | Frontends use Next.js 16 (App Router) and Tailwind CSS 4 through the PostCSS plugin. Experimental Next.js template options are removed. One shared ESLint config at the root; Prettier uses single quotes | Claude |

## Supabase

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-128 | 30 Nov 2026 | The development Supabase project stays in Ireland (eu-west-1). It holds test data only. The production project will be in Frankfurt (eu-central-1) per D-97, and the PDPL check applies before real data goes there | ziad |

## Authentication (card 0.3)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-129 | 30 Nov 2026 | Login names the clinic in the request body (`clinicId`) for now. Emails and phones are unique within a clinic, so this stays correct when more clinics are added. Revisit when the patient site and dashboard choose a clinic from their own URL or config | Claude |
| D-130 | 30 Nov 2026 | Refresh tokens are random opaque strings. Only their SHA-256 hash is stored, and each use revokes the old token and issues a new one. Presenting an already-revoked token ends every session of that user or patient. `JWT_REFRESH_SECRET` is not needed and is removed | Claude |
| D-131 | 30 Nov 2026 | Access token: JWT, 15 minutes, in an HTTP-only cookie at path `/`. Refresh token: HTTP-only cookie at path `/auth`, 30 days. Both are SameSite=Lax and Secure in production. A Bearer header is also accepted for API clients | Claude |
| D-132 | 30 Nov 2026 | Every route needs a valid access token unless marked `@Public()`. Routes marked `@Roles(...)` accept only staff with a listed role. Staff accounts are checked at refresh time, so a disabled account loses access within 15 minutes | Claude |
| D-133 | 30 Nov 2026 | Passwords are hashed with argon2id. The seeded super-admin password comes from `SEED_SUPERADMIN_PASSWORD` (at least 12 characters) | Claude |

## Audit log (card 0.4)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-134 | 30 Nov 2026 | The audit log is append-only, enforced by a database trigger that refuses UPDATE, DELETE and TRUNCATE, even for the backend's role. Its table has `created_at` only, with no `updated_at`, because rows never change. Views of clinical records are logged by calling `AuditService.recordView` in the service that returns the record. A global interceptor is deferred until the first clinical endpoints exist (Phase 2 onward) | Claude |

## Frontend shells, i18n and RTL (card 0.5)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-135 | 30 Nov 2026 | The default locale is Arabic (`ar`), with English second. Each app keeps the locale in the URL (`/ar/...`, `/en/...`) and sets `dir="rtl"` for Arabic. The language switcher keeps the same page. next-intl also reads the browser language, so an English-language browser opens `/en`. Arabic uses system fonts (Segoe UI, Tahoma, Noto Sans Arabic), and a web font can be added before go-live | Claude |
| D-136 | 30 Nov 2026 | Role checks in the frontend (menu and route guard) are for usability only. The backend `@Roles()` guard enforces access. The menu table in `frontend/dashboard/src/lib/roles.ts` must match the backend rules whenever a role's access changes | Claude |
| D-137 | 30 Nov 2026 | Each frontend keeps its own small API client and i18n setup, with no shared package yet. Move them into a shared package when a third copy is needed | Claude |
| D-138 | 30 Nov 2026 | The clinic ID comes from `NEXT_PUBLIC_CLINIC_ID` for now, because login needs it and the system serves one clinic. It is not a secret. Per-clinic URLs come when multiple clinics are sold | Claude |

## Phase 1: clinic setup (card 1.1)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-139 | 30 Nov 2026 | Account rules. Only the super-admin creates, edits, disables or resets a manager. A manager manages doctor, staff and marketer accounts. Nobody creates or changes a super-admin through the API. A role is fixed at creation. The display name can be edited, and the email is the login | Claude |
| D-140 | 30 Nov 2026 | New and reset accounts get a random 12-character temporary password. It is shown once in the response and stored only as an argon2id hash. Staff set their own password through the WhatsApp reset once it is live, the same way patients do (D-13) | Claude |
| D-141 | 30 Nov 2026 | Disabling an account blocks sign-in and ends its sessions at once. Re-enabling restores sign-in, but the old sessions stay ended. A password reset also ends sessions. Nobody can disable their own account | Claude |
| D-142 | 30 Nov 2026 | Every doctor has a `doctors` profile row, created with the account. Price, slot length and specialty stay empty until card 1.3. The table is created in card 1.1 so that account creation follows its own rule | Claude |
| D-143 | 30 Nov 2026 | Emails are stored and matched in lowercase, with surrounding spaces removed. This applies to account creation and to login | Claude |

## Phase 1: clinic setup (card 1.2)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-144 | 30 Nov 2026 | Specialties and patient types are managed by the super-admin and the manager (the menu already lists them for both). A specialty or patient type that is still in use (by doctors or patients) can't be deleted; the user is asked to move those first | Claude |
| D-145 | 30 Nov 2026 | A patient type's code is fixed after creation, because reports use it. Its discount is a percentage from 0 to 100, with at most two decimals, stored as Decimal(5,2). Names are required in Arabic and English | Claude |

## Phase 1: clinic setup (card 1.3)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-146 | 30 Nov 2026 | A doctor sets their own visit price and slot length (FR-D8, D-41). Price must be above zero, with at most two decimals. Slot length is a whole number of minutes from 5 to 120. A super-admin or manager sets the specialty, and a doctor can't change it (FR-A2). Phase 2 requires both price and slot length before a doctor can take bookings | Claude |

## Phase 1: clinic setup (card 1.4)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-147 | 30 Nov 2026 | A doctor's weekly hours are stored as windows in `doctor_schedules`: weekday 0 (Sunday) to 6 (Saturday), start and end as minutes from the clinic's local midnight (0 to 1440). Clinic time comes from `clinics.timezone`, and conversion to UTC uses Intl, so no date library is added | Claude |
| D-148 | 30 Nov 2026 | `PUT /doctor/schedule` replaces the whole weekly schedule in one transaction. Each window must end after it starts, and windows on the same weekday must not overlap (touching is allowed). An empty list clears the schedule | Claude |
| D-149 | 30 Nov 2026 | Time off is stored as a UTC range in `doctor_time_off`. A whole-day absence runs from local midnight to the next local midnight. A partial-day absence gives start and end minutes on one date, and the end must be after the start. The list shows only time off that has not ended yet. Phase 2 will check these ranges when it builds availability | Claude |
| D-150 | 30 Nov 2026 | In the dashboard, a window that ends at 00:00 means midnight (minute 1440), since a time input cannot show 24:00. Time off and schedules use the same convention | Claude |

## Phase 2: patient booking (card 2.1)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-151 | 30 Nov 2026 | Patient phone numbers are Egyptian mobiles: 01 followed by 0, 1, 2 or 5, then 8 digits. Any spelling (01…, +201…, 201…, 00201…) is accepted and stored as +201XXXXXXXXX. Login uses the same normalisation, so a patient can sign in with any spelling. Phone numbers are not verified in this phase | Claude |
| D-152 | 30 Nov 2026 | A patient who signs up chooses a password of 8 to 200 characters. This is shorter than the 12-character temporary password for staff, because a patient can reset it by WhatsApp link later (FR-P2) | Claude |
| D-153 | 30 Nov 2026 | Registration gives the patient the clinic's default type ("normal") and signs them in straight away. The WhatsApp consent checkbox is optional and stored as given. A phone number can be registered once per clinic, and a race between two sign-ups is also refused as a conflict | Claude |

## Phase 2: patient booking (card 2.2)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-154 | 30 Nov 2026 | A patient's medical history is stored as versions in `medical_history_versions`: five text sections (allergies, chronic conditions, current medicines, past surgeries, other notes), up to 2000 characters each. Each save adds the next version number. The table refuses UPDATE, DELETE and TRUNCATE by trigger, the same guard as the audit log, so no earlier version can be changed or removed (FR-P6). Only patients use `/me/medical-history`. Reading the latest version and saving a new one are both written to the audit log | Claude |

## Phase 2: patient booking (card 2.3)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-155 | 30 Nov 2026 | A day's free slots come from the doctor's weekly schedule, cut into slots of the doctor's slot length (each slot must fit inside its window). Time off removes the slots it overlaps, and slots that have already started are removed. Existing bookings also remove their slots, but bookings only exist from card 2.4, so card 2.3 passes none. Days are worked out in clinic time (D-147). A doctor with no price or slot length has no bookable slots (D-146) | Claude |
| D-156 | 30 Nov 2026 | Browsing the doctor list, free times and bookable dates is public, like the clinic's own site, so the clinic is named in the query (`clinicId`). Only doctors whose account is active are listed. The specialty filter's choices come from the doctors who are listed, so there is no separate endpoint. The rating order is added in Phase 5 | Claude |

## Phase 2: patient booking (card 2.4)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-157 | 30 Nov 2026 | A booking is saved as `pending` with snapshot prices. Booking locks the doctor's row, then re-checks the slot against the weekly schedule, time off and existing bookings. A database exclusion constraint (`appointments_no_overlap`, using `btree_gist`) refuses two live bookings for one doctor that overlap, so a race that slips past the check is still refused. Cancelled bookings do not block a slot. Statuses: pending, confirmed, completed, cancelled, no_show | Claude |
| D-158 | 30 Nov 2026 | The visit price is `price x (1 - type%) x (1 - offer%)`, each step rounded to the cent, with percentages worked in basis points. Offers apply in Phase 6, so the offer column is nullable until then. The complaint is required (2 to 1000 characters) and is stored with the booking. A patient books only with a signed-in patient session | Claude |
| D-159 | 30 Nov 2026 | The WhatsApp handoff is a `wa.me` link carrying the patient's name, the doctor, the date, the time and the price. It does not carry the complaint, so medical detail stays out of the URL. The message is in Arabic or English, following the site's language. The clinic's number comes from `CLINIC_WHATSAPP_NUMBER` when it is set; without it, the link opens WhatsApp's own chooser, until the WhatsApp Business account exists. Link format superseded by D-215 | Claude |

## Phase 2: patient booking (card 2.5)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-160 | 30 Nov 2026 | Appointment statuses follow one state machine (`appointment-status.ts`). A pending or confirmed visit can be cancelled by the patient up to 2 hours before it starts (BR-5); the deadline is inclusive at exactly 2 hours. Completed, cancelled and missed visits cannot be cancelled. The cancel itself is a conditional update, so a change made at the same moment is refused. The list shows upcoming and past visits in clinic time, and says when cancelling closes | Claude |


## Phase 3: staff desk (card 3.1)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-161 | 1 Dec 2026 | Staff act on bookings with the same state machine as the patient side, plus two desk rules. A pending visit can be confirmed only before its start time (changed by D-227). A no-show can be marked only on a confirmed visit, and only after its start time. Staff can cancel a pending or confirmed visit at any time, and the 2-hour patient rule does not apply to staff. A pending visit whose time has passed can only be cancelled | Claude |
| D-162 | 1 Dec 2026 | The desk's booking list (`GET /staff/appointments`) returns time, status, doctor, patient name and phone, and the final price, and never the complaint or any clinical data (FR-S5). Each row says which actions are allowed now, so the screen only offers those. Each action is a conditional update, so a change made at the same moment is refused. The list is limited to 500 rows | Claude |

## Phase 3: staff desk (card 3.2)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-163 | 1 Dec 2026 | Search finds a patient by name (case-insensitive) or by phone. A phone search uses the last digits of the number, so 01…, +201…, 201… and 00201… all find the same patient. Phone search needs at least 4 digits, and anything with letters is treated as a name. The desk sees identity, phone, consent and patient type only (FR-S5). Results are limited to 50 | Claude |
| D-164 | 1 Dec 2026 | Changing a patient's type reprices only the open bookings (pending and confirmed): the type discount is recalculated from the doctor's price snapshot, and any offer already snapshotted on the booking stays (D-17, D-158). Completed, cancelled and missed bookings keep their prices. The change and the repricing run in one transaction, and the change is audited once against the patient | Claude |

## Phase 3: staff desk (card 3.4)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-167 | 1 Dec 2026 | Test results are PDF, JPEG or PNG files up to 10 MB. The type is taken from the file's first bytes, so a renamed or mislabelled file is refused. The table also checks the type and size (migration `20261201060000_test_results`, RLS on). Rows are not deleted by the app | Claude |
| D-168 | 1 Dec 2026 | Files go to the private `test-results` bucket with the server-side secret key, under `clinic/patient/random-id.ext`, so the stored name reveals no patient details. If the row cannot be written, the stored file is removed again. Opening a result creates a signed link valid for 300 seconds and writes a `view` audit entry. Staff only (FR-S1) | Claude |
| D-169 | 1 Dec 2026 | `SUPABASE_URL` and `SUPABASE_SECRET_KEY` are optional at startup, so the backend still boots without them. Any test-result call without them returns 503 with a plain message. `STORAGE_BUCKET_TEST_RESULTS` defaults to `test-results`. The bucket itself is created by ziad, as in `docs/supabase-setup.md` | Claude |
| D-170 | 1 Dec 2026 | A test result can be linked to one of the patient's visits. The visit list for the picker shows date, doctor and status only, never the complaint. Staff see a patient's test-result list, file names, dates and links, and no medical history | Claude |
## Phase 3: staff desk (card 3.3)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-165 | 1 Dec 2026 | Each Phase 3 card gets its own branch from `main` and its own pull request, as the plan says (ziad's choice on 1 Dec 2026). Cards are not stacked. Card 3.2 landed on main inside PR #27, which also carried card 3.1, so the later cards start from main as it stands | ziad |
| D-166 | 1 Dec 2026 | `POST /staff/patients/:id/temporary-password` (staff only) sets a 12-character temporary password. The password is shown once in the response and stored only as an argon2 hash. The patient's sessions end at once (`endSessions`), and one audit entry is written. The patient signs in with it on the patient site, as with any password. The patient is not forced to change it yet; that waits for the WhatsApp reset in Phase 8 | Claude |

## Phase 4: doctor workspace (card 4.2)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-175 | 1 Dec 2026 | The 24-hour lock runs from the moment the prescription was written. The database enforces it (migration `20261201070000_prescriptions`): a prescription row cannot be updated or deleted after 24 hours and is never deleted; its lines can be added, changed or removed only inside that window. Lines are replaced as a set on an edit, so their DELETE is allowed inside the window only. The app checks the same rule first, so the user sees a plain message | Claude |
| D-176 | 1 Dec 2026 | One prescription per visit. A doctor can write one only for their own confirmed or completed visit (not pending, cancelled or no-show), and only the author can change it. Any doctor with a visit with the patient can read the patient's prescriptions. Each line is a structured medicine (name, dose, how often, how long) or free text, never both; a prescription has 1 to 30 lines | Claude |
| D-177 | 1 Dec 2026 | Card 4.2 is built from `main` as a separate module (`backend/src/prescriptions`) and new dashboard pages, so it does not depend on card 4.1 (PR #32, not yet merged). The links from the day list and the record page to the editor and to the prescriptions list are added once PR #32 is merged | Claude |

## Phase 4: doctor workspace (card 4.1)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-171 | 1 Dec 2026 | A doctor sees a patient's record only when the patient has a visit with that doctor that is not cancelled (pending, confirmed, completed or no-show). Any other patient, or a test result of one, is answered as not found, so the response does not reveal that the patient exists | Claude |
| D-172 | 1 Dec 2026 | `GET /doctor/appointments` lists the signed-in doctor's visits for one clinic-local day, defaulting to today. Cancelled visits are left out. The day list carries time, status, complaint and patient name, and never the price or phone (FR-D2). The screen's date picker covers upcoming days | Claude |
| D-173 | 1 Dec 2026 | Every record view is audited: the patient (`patients`) and the latest history version (`medical_history_versions`). Opening a test result uses the existing staff signed link, which is also audited (300 seconds). Prescriptions join the record in card 4.2 | Claude |
| D-174 | 1 Dec 2026 | Test results for the doctor reuse the desk's `TestResultsService` and file store. `StaffModule` exports that service, and the doctor module checks access before calling it | Claude |

## Phase 4: doctor workspace (card 4.4)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-180 | 1 Dec 2026 | A doctor marks one of their own confirmed visits completed (`POST /doctor/appointments/:id/complete`). The visit must have started (the same timing as a no-show mark) and must still be confirmed; the start-time rule is replaced by D-223; the update is conditional on that, so two clicks cannot both win. Completion does not lock the prescription: the author's 24-hour window (D-175) is separate. The day list and the editor show the button only when the server says the visit can be completed | Claude |
| D-181 | 1 Dec 2026 | Patient and staff sessions use separate cookies: `patient_access_token` / `patient_refresh_token` and `staff_access_token` / `staff_refresh_token`. Cookies are scoped to the host and ignore the port, so the old shared `access_token` / `refresh_token` made each sign-in log the other app out. Each frontend sends `X-Session-Type: patient` or `staff` on every request. The guard reads only the cookie of that type, and refresh and logout act on it too. A request with no or an unknown session type gets no cookie session. Users signed in before this change must sign in again once after deploy. | Claude |
| D-182 | 1 Dec 2026 | On the patient booking panel, a 403 from the price preview or the booking request means the browser holds a session of another kind (only patients can book). The panel now says so and asks the patient to sign out and sign in again, instead of showing "We could not reach the server". While the price is loading, the disabled Confirm button now says why it is disabled. The booking rules are unchanged | Claude |
## Phase 4: doctor workspace (card 4.3)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-178 | 1 Dec 2026 | Prescriptions print as A4 PDFs made by headless Chromium through Puppeteer 25.17.0 (pinned, at least two weeks old). One browser is started on first use and reused. `PUPPETEER_EXECUTABLE_PATH` points at an existing Chrome, and `PDF_NO_SANDBOX=true` is for servers that cannot run Chromium's sandbox. The HTML template escapes every value and sets Arabic to right-to-left with the Cairo font | Claude |
| D-179 | 1 Dec 2026 | `GET /prescriptions/:id/pdf` is open to the owning patient and to a doctor with a visit with that patient. Anyone else gets not found. Every print is audited. The patient's own list is `GET /me/prescriptions` (no clinical data beyond the prescription itself: date, doctor, specialty and lines). Printing defaults to Arabic and takes `?locale=en` | Claude |


## Phase 5: ratings (card 5.1)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-183 | 1 Dec 2026 | A rating is one row per completed visit (`ratings`, unique on `appointment_id`), 1 to 5 stars. Only the patient who attended the visit can rate it, and only a completed visit (checked in the API and by a database trigger). Ratings are never updated or deleted (a trigger refuses both). Every rating is audited. No doctor route returns ratings (FR-D9) | Claude |
| D-184 | 1 Dec 2026 | The rating popup opens when the patient session starts (page load or sign-in), not on every page change. "Later" hides it until the next sign-in or page load, so nothing is stored in the browser. Unrated visits are asked oldest first, one at a time. A 409 (already rated, for example from another tab) moves on without an error | Claude |
| D-185 | 1 Dec 2026 | Doctor lists are ordered by average stars (highest first), then by rating count, then by name. Doctors with no ratings come after every rated doctor. Stats come from the view `doctor_rating_stats` (average and count per doctor, security invoker like other tables). The list shows the average to one decimal and the count, or "no ratings yet". Doctors have no route that returns their own ratings (FR-D9) | Claude |

## Phase 6: offers (card 6.1)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-186 | 1 Dec 2026 | Offers belong to the marketer role only: `/marketer/offers` is guarded with `@Roles('marketer')`, and the dashboard menu item is for the marketer alone (the SRS roles table names only the marketer). Super-admin has no offers screen. An offer is active when `starts_at <= now < ends_at` and it is not removed (FR-O3). The table `offers` has row-level security on and no policies, like the other tables (D-99) | Claude |
| D-187 | 1 Dec 2026 | Creating an offer needs Arabic and English titles (2 to 120 characters), Arabic and English descriptions (1 to 500), a discount, a start, an end and one image. The end must be after the start and in the future. The start may be in the past, so an offer can begin at once. Image: JPEG, PNG or WebP up to 2 MB, typed by its leading bytes (D-71) | Claude |
| D-188 | 1 Dec 2026 | An offer can be edited only before its start, and never once removed (FR-O5). The update is conditional on `starts_at > now`, so an offer that starts during the save is refused. Ending early sets `ends_at` to now and works only on a running offer. A new image on edit replaces the old file after the save succeeds | Claude |
| D-189 | 1 Dec 2026 | Removing an offer is a soft delete (`removed_at`) and works on any offer not already removed. It hides the offer at once. The row stays for the offers report (FR-M7). Audited as a delete. Bookings keep their snapshot (FR-O7) | Claude |
| D-190 | 1 Dec 2026 | The discount is 1 to 90 percent with at most two decimals (`DECIMAL(5,2)`, checked in the code and in the table). Images go to the public `offer-images` bucket at `<clinic>/<offer>.<ext>`, and the app builds the public URL from `SUPABASE_URL`. `STORAGE_BUCKET_OFFER_IMAGES` overrides the bucket name | Claude |

## Phase 6: public offers page (card 6.2)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-191 | 1 Dec 2026 | `GET /offers/active?clinicId=` is public, like the doctor list (D-155). It returns offers with `starts_at <= now < ends_at` and not removed, biggest discount first (then the one ending first). It returns only public fields (text, image URL, discount, end time), never the storage path or the creator. Ended and removed offers drop out on the next request, so no job is needed (FR-O4). The patient site has an Offers page at `/offers` with a "Book now" button to `/doctors`, and an Offers link in the header for everyone | Claude |

## Phase 6: offers at booking (card 6.3)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-192 | 1 Dec 2026 | At booking, the offers running at that moment are read inside the booking transaction, under the doctor lock. The biggest percentage applies (BR-15), and on a tie the one that ends first (D-68). The price is `price x (1 - type%) x (1 - offer%)`, rounded per step (D-158). The booking stores `offer_id` (new nullable column, FK to `offers`), `offer_discount_percent` and `final_price`. Removing or ending the offer later does not change the booking (FR-O7). The price preview shows the same offer, and the WhatsApp message names it in the patient's language. Only the offer's own text and percentage are shown; the complaint stays out of the message (D-159) | Claude |

## Phase 6: offers, future target types

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-193 | 1 Dec 2026 | Offers will later cover more than doctor appointments: lab blood tests (own discounts) and medicines the clinic sells. All of them show on the patient Offers page. Not built now. The plan that keeps the current model unchanged: add a `target_type` column to `offers` (`appointment`, `lab_test`, `medicine`), default `appointment`, as an additive migration. Each target keeps its own offer reference and discount snapshot on its own table, not a shared polymorphic `offer_id`. The booking pick (D-192) filters on `target_type`, so an appointment never takes a lab or medicine offer. The public list returns `targetType` so the page can group or label them. Until the first non-appointment offer exists, nothing changes in the code | Claude |

**Blockers and flags in the current design (to fix before the first non-appointment offer, not before):**
1. `activeOffers` and `pickBiggestOffer` (D-192) take every active offer in the clinic. Once a lab or medicine offer exists, a booking could take it. The `target_type` filter must land in the same PR as the first non-appointment offer. This is the one real blocker.
2. `appointments.offer_id` is a foreign key to `offers`. That is right for appointments. Lab and medicine rows need their own columns and foreign keys. Do not reuse `offer_id` polymorphically, because it cannot be enforced.
3. `priceBreakdown` takes `doctorPrice`. The maths is generic, so renaming the input to a base price is a small change, not a rewrite.
4. The offers report (FR-M7) counts appointments only. It will need grouping by target type.
5. Whether the patient-type discount applies to lab tests and medicines is not decided. Ask ziad before building those.
6. FR-O2 ("clinic-wide") means all doctors for appointment offers. It needs wording once other target types exist.

## Phase 6: patient-type discount on other target types (decision update to D-193)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-194 | 1 Dec 2026 | The patient-type discount also applies to lab tests and medicines, not only to doctor appointments. This answers the open question in D-193 (item 5). The same stacking rule applies: price x (1 - type%) x (1 - offer%), rounded per step (D-158, BR-14). Before the first lab or medicine price is built, the price helper takes a generic base price, and the booking or sale stores the type discount and the offer discount as snapshots on its own table | ziad |

## Phase 7: manager dashboard and reports

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-195 | 1 Dec 2026 | Manager reports are computed in TypeScript from the snapshots stored on completed appointments (`backend/src/reports`), not in SQL views or functions as SRS 7.9 first says. This needs no migration to deploy, and the screen and the exports can read the same result (7.4). A date range is a clinic-local day range (the clinic timezone, Africa/Cairo) converted to UTC, inclusive, at most 366 days | Claude |
| D-196 | 1 Dec 2026 | The dashboard counts completed visits only (FR-M1, BR-9). Visits are the completed appointments in the range. Patients are the distinct patients among those visits. A visit becomes a count once staff or the doctor marks it completed | Claude |
| D-197 | 1 Dec 2026 | Patient-type statistics use the patient's current type, because an appointment stores only the type discount percent, not the type. Share is the type's visits over all visits in the range, rounded to two decimals. Known limit: if a patient changes type, their past visits move to the new type | Claude |
| D-198 | 1 Dec 2026 | The top doctor per specialty uses all-time ratings (BR-8, the `doctor_rating_stats` view), not the chosen range, because a rating is not tied to a visit date in the report. A doctor with no ratings is not shown, and a specialty with none rated shows "no rated doctor yet". Super-admin and manager can open the reports, as the menu already lists (D-136) | Claude |
| D-199 | 1 Dec 2026 | Financial reports (FR-M4, FR-M5, BR-9). Gross is the price snapshot. The type discount and offer discount come from the price function (D-158) with the snapshot percentages, and net is the price the function gives, which equals the booking's stored final price. The daily report (`GET /manager/reports/daily?date=`) lists every completed visit of the day. The monthly report (`GET /manager/reports/monthly?month=`) gives one row per day of the month, with zero days shown, and the month's totals. Totals add in whole cents. Visits with no offer have an offer discount of zero. Super-admin and manager, as in D-198 | Claude |
| D-200 | 1 Dec 2026 | Report exports (FR-M6). Every report is first built as one plain table (`backend/src/reports/export`). The PDF and the Excel file are both drawn from that table, which comes from the same service call as the screen, so the figures match. The PDF uses the shared headless Chromium (`PdfModule`, also used by prescriptions) and is Arabic right-to-left in Arabic. The Excel file uses exceljs 4.4.0 (pinned exact, D-104), with a right-to-left sheet in Arabic. The file language follows the dashboard language. Export is at `GET /manager/reports/:type/export?format=pdf|xlsx&lang=` for daily, monthly and offers. The statistics page is not exported, because it is not a financial report | Claude |
| D-201 | 1 Dec 2026 | The PDF button opens a print view. The API returns the report's HTML (`format=html`, the same HTML the server PDF is made from), the dashboard opens it in a new window, and the print dialog lets the user choose Save as PDF. This avoids the server Chromium, which failed on the manager's machine (PR #53 logs the cause). The server PDF (`format=pdf`) stays in the API but the button does not use it. Excel is unchanged | ziad |
| D-202 | 2 Dec 2026 | Phase 8 (WhatsApp Cloud API) is deferred until the clinic has a Meta Business account and approved templates. A regular WhatsApp account cannot send automated reminders. Until then the backend keeps only the wa.me handoff (FR-P5), with no automated reminders (FR-N1) and no WhatsApp password reset (FR-P13). Phase 9 can run without Phase 8, except the rate limit on the reset endpoints (9.1), which waits for Phase 8.4 | ziad |
| D-203 | 2 Dec 2026 | Security review (card 9.1, `docs/security-review.md`). Sign-in is limited to 10 attempts a minute per address, and registration to 5 (`@nestjs/throttler` 6.8.0, exact). The password reset limit waits for card 8.4 (D-202). Helmet 8.3.0 is on, with the content security policy off because Swagger needs inline scripts. `TRUST_PROXY_HOPS` sets the proxy count and is set at hosting (9.3). Accepted risk for now: 3 high advisories in Prisma's config package (`effect` ReDoS). The fixed `effect` cannot be forced past Prisma's exact pin, and `npm audit fix` would downgrade Prisma. This code runs only in the Prisma CLI, not in request handling. Re-check at each Prisma release. Also accepted: 1 moderate in exceljs's uuid, not used with buffers. The SameSite cookie choice depends on the final domains (9.3) | Claude |
| D-204 | 2 Dec 2026 | Ziad accepts the npm audit risk in D-203 (Prisma's config package, `effect`), as the risk stands. Hosting stays local for now. Card 9.3 (backend host, production env vars, custom domains, uptime monitor) waits until ziad decides to host. The cookie SameSite choice (D-203) waits with it. Card 9.2 (production Supabase and backups) stays with ziad | ziad |

## Phase 10: consultations, queue, payments, landing (2 Dec 2026, ziad's requirements)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-205 | 2 Dec 2026 | A consultation is a second booking kind on the same appointment table (`kind` = appointment or consultation). It uses the doctor's normal slot length. Its price is a separate field on the doctor profile (`consultation_price`), stored as the price snapshot on the booking, like an appointment. The patient-type discount and offers apply to it. A consultation asks for no complaint and no medical history. Consultations are their own line in the financial reports and exports. | Ziad |
| D-206 | 2 Dec 2026 | Queue number: each booking gets a number per doctor per clinic-local day, in booking-time order, starting at 1 each day. It is given at booking, online or at the front desk, and stored on the appointment. It is shown on the patient's booking and printed on the receipt. | Ziad |
| D-207 | 2 Dec 2026 | Payments: staff record one payment per appointment, and it must cover the full price (no partial payments). Change is the amount paid minus the price, shown to the staff. Money in is the sum of recorded payments. Money out is the change handed back. The pay button appears only before the appointment starts (changed by D-226). Receipts use one general layout that works on thermal and A4 printers. | Ziad |
| D-208 | 2 Dec 2026 | The staff home page shows today's patient count, money in and money out for the clinic-local day. | Ziad |
| D-209 | 2 Dec 2026 | Patient landing page: when logged out, an app bar with Browse doctors, Offers and Login. Below it a clinic card with a fixed phrase, the offer cards, two search boxes (doctor name, specialty), and all doctors as cards with photo, name, specialty, appointment price and consultation price, and a Book button. The logged-in home uses the same layout. Offer cards show only active offers and rotate every 5 to 10 seconds. | Ziad |
| D-210 | 2 Dec 2026 | Search matches partial text on the doctor's name and on the specialty name, ignoring case. | Ziad |
| D-211 | 2 Dec 2026 | Doctors upload their own photo from the doctor profile. Photos go in a public Supabase Storage bucket `doctor-photos` (2 MB, JPEG, PNG, WebP). Ziad creates the bucket by hand (Claude does not create Supabase resources, D-96). | Ziad |
| D-212 | 2 Dec 2026 | Staff booking from the front desk: pick a specialty, then a side panel opens to find or enter the patient by phone and name. An existing patient fills in automatically. A new patient is created with the phone number as the default password, and must change it on first login. Risk: phone numbers can be guessed. The forced change and the login rate limit (D-203) reduce it. | Ziad (accepted; risk noted by Claude) |
| D-213 | 2 Dec 2026 | Each card that changes the database has one migration, which ziad runs with `npm run db:deploy -w @clinic/backend` on dev. Claude does not run migrations on any Supabase project. | Claude, per D-96 |

## Review batch 1: ziad's comments on the whole system (3 Dec 2026)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-214 | 3 Dec 2026 | The patient site booking summary names the patient type with its discount, for example "Your discount, Company (10%)", in Arabic or English to match the site. | Claude (ziad did not object to the plan) |
| D-215 | 3 Dec 2026 | The WhatsApp handoff opens `https://api.whatsapp.com/send/` with the clinic number in `phone` (digits only), the message in `text` (encoded), `type=custom_url` and `app_absent=0`. It is shown as a button. The number comes from `CLINIC_WHATSAPP_NUMBER` in `backend/.env`. This replaces the `wa.me` format in D-159. | Ziad (number and env var), Claude (button) |
| D-216 | 3 Dec 2026 | Staff can no longer upload test results. Staff can still view them. Upload moves to a lab role, to be discussed with ziad later, so until that role exists no role can upload. | Ziad |
| D-217 | 3 Dec 2026 | The staff patients page lists 10 patients per page, sorted A to Z by name, with paging and search. Paging and search run on the server. | Ziad (10 per page and A to Z), Claude (server paging) |
| D-218 | 3 Dec 2026 | The patient type filter is one dropdown with "All types" as the default. It appears on the staff main page search and on the patients page. | Ziad |
| D-219 | 3 Dec 2026 | A patient type can require an organization name. Company and business require it now. The rule is general, so a future type can require it by setting the flag. The name is stored per patient, and staff must enter it when they set such a type. | Ziad (types, per patient, required), Claude (general flag) |
| D-220 | 3 Dec 2026 | Financial reports include revenue by company: each visit shows the organization name it came from, and the report totals per company. | Ziad |
| D-221 | 3 Dec 2026 | The staff dashboard heading "Clinic Reservation: staff" links to the home page. The patient site already has this link, so only gaps there are filled. | Ziad |
| D-222 | 3 Dec 2026 | The home page menu cards in the staff dashboard are link cards with a hover effect. Coming-soon items stay unclickable. | Ziad |
| D-223 | 3 Dec 2026 | A doctor can mark a visit completed at any time on the clinic's today, before or after its booked time. The visit must be confirmed and paid (D-207). The start-time rule in D-180 is replaced. Consultations follow the same rule (D-205). The rule is in `completeVisitBlock`, shared by the day list, the editor and the endpoint. | Ziad |
| D-224 | 3 Dec 2026 | A doctor can undo a completed visit (back to confirmed). Only on the clinic's today, and only while the patient has not rated the visit, because ratings cannot change (D-183). Each undo is audited. Built as `POST /doctor/appointments/:id/undo-complete`. | Ziad (undo), Claude (today and unrated only) |
| D-225 | 3 Dec 2026 | The doctor day list shows a yes or no paid flag and whether undo is allowed, with no amounts (FR-D2). Built with card 3: the day list and the visit editor show Complete and Undo only when the server allows them. | Claude |
| D-226 | 3 Dec 2026 | Staff can record a payment after the visit's booked start time, on the same clinic day, while the visit is still confirmed. This changes D-207. Built with card 4: after the start time, payment needs a confirmed visit on its day, so a pending visit must be confirmed first (see D-227). | Ziad |
| D-227 | 3 Dec 2026 | Staff can confirm a pending visit after its start time, on the same clinic day only. This changes D-161. Built with card 5. | Ziad |

## Doctors page and ratings without a visit (4 Dec 2026)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-228 | 4 Dec 2026 | A logged-in patient can rate a doctor without a visit with that doctor. The rating is 1 to 5 stars, given once per patient and doctor, and it cannot be changed or deleted. It counts in the doctor's average and count like a visit rating. The doctor must be active and in the clinic. This replaces the rule that a rating needs a completed visit (BR-7, FR-P12, D-183) for this case only: visit ratings and the visit popup stay as they are. Built as `POST /ratings` with `doctorId` instead of `appointmentId` (exactly one of the two), migration `20261204100000_direct_ratings`. The rating table now stores the doctor on every rating. | Ziad (rating without a booking), Claude (one per doctor, the checks, the database rules) |
| D-229 | 4 Dec 2026 | The doctors page shows the same doctor cards as the home page: photo, name, specialty, prices, Book, and the search by name and by specialty (D-209, D-210). Each card shows the doctor's rating (average and count) at its foot, with a Rate button for signed-in patients (D-228) and a sign-in link for visitors. The home page uses the same cards. | Ziad (same cards and search), Claude (rating at the foot of the card) |
| D-230 | 4 Dec 2026 | Ziad's answers on PR 108: a patient gives one rating per doctor without a visit (D-228 stays as built). The rating stays at the foot of the doctor card, as built (D-229). The SRS is updated so BR-7 and FR-P12 say a doctor rating needs no visit (`docs/SRS.md`). The SRS PDF is not regenerated in this change. | Ziad |

## Offer types (4 Dec 2026)

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-231 | 4 Dec 2026 | An offer has a type: a doctor visit (`appointment`), a lab test (`lab_test`) or a medicine (`medicine`). The marketer chooses it when adding the offer and can change it only before the offer starts, like the other fields. Every existing offer is an appointment offer (the column default, migration `20261204110000_offer_target_type`). The public list returns `targetType`. This is the first step of D-193. A form without a type is saved as a doctor visit offer. | Ziad (three types), Claude (default and storage) |
| D-232 | 4 Dec 2026 | On the patient site every offer card shows its details: title, description, discount, end time and type. Only a doctor visit offer has a Book now button, which goes to the doctors page. Lab and medicine offers have no button. This applies to the home offers carousel and the Offers page. | Ziad |
| D-233 | 4 Dec 2026 | Booking and the price preview take only doctor visit offers (`target_type = appointment`), so a lab or medicine offer never changes a visit price. This clears blocker 1 in D-193. Lab and medicine offers have no price effect until their sales are built (D-193, D-194). | Claude |
| D-234 | 4 Dec 2026 | Lab role (card 12.1). A lab account is a staff account with the `lab` role. An admin creates it: super-admin and manager, through the same account screen as the other staff roles. Only the lab role opens the lab dashboard (`/lab`); no other role sees it in the menu or can open it. Lab accounts can be created and managed by the same rules as doctor, staff and marketer. Claude decided who counts as admin, since Ziad did not specify. | Claude (admin = super-admin and manager; lab role in the account screen), Ziad (lab accounts created by an admin, only lab sees the lab dashboard) |
| D-235 | 4 Dec 2026 | Lab tests are a clinic catalog (`lab_tests`): name in Arabic and English, a price per test, and an active flag. The lab test page (card 12.8) manages it. Until that page exists, sample tests come from `npm run db:seed:lab` on the dev database only. | Claude (catalog shape, price per test) |
| D-236 | 4 Dec 2026 | A lab booking has no doctor and no time slot. It holds one or more tests (at most 20), is saved at once, and is booked by the front desk (`desk`) or by the patient (`patient`). Each test keeps its name and prices as they were at booking. Its price is `price x (1 - type%) x (1 - offer%)`, rounded per step, with the biggest lab offer running at that moment (BR-15). The patient-type discount and lab offers both apply (D-194). Visit offers never apply (D-233). Lab items keep their own offer foreign key (D-193). | Claude (booking shape and snapshots), Ziad (offers and patient-type discount apply to lab tests, D-194) |
| D-237 | 4 Dec 2026 | A patient's gender (male or female) is stored on the patient record. Gender is required at every lab booking, at the front desk and on the main page, and the booking keeps the gender it was given with. Card 12.12 no longer asks for gender at booking. | Ziad (add now, required), Claude (keep it on the booking too) |
| D-238 | 4 Dec 2026 | The lab's booked-tests list (lab role only) shows every lab booking, newest first, 20 a page. Each row shows the patient's name, phone and gender, the number of tests, the total, and where it was booked. Opening a row shows each test with its price and the total. Lab staff see prices. | Ziad (name, phone, gender; show prices) |
| D-239 | 4 Dec 2026 | Lab staff can book tests for a stored patient, or register a new patient first and then book, from the lab's own "Book lab tests" page. Registration follows the front desk rules: the phone number is the first password, the patient type is the default one, and the patient must change the password on first sign-in. A booking made by lab staff has source `lab`. Gender is required, as at every lab booking. | Ziad (lab staff book for stored or new patients, from the lab screen) |
| D-240 | 4 Dec 2026 | A lab booking is paid at the front desk or on the lab screen, as a visit is (D-207). One payment per lab booking, covering the full final price; change is the amount paid minus the price. A booking made on the main page stays unpaid until staff record the payment. Table `lab_payments` (migration `20261204160000_lab_payment`). | Ziad (lab and front-desk bookings settle payment, like doctor visits), Claude (one table, one payment per booking) |
| D-241 | 4 Dec 2026 | The lab receipt lists each test with its price, the patient-type discount and the offer discount, the final price of each test, and the total. Both the desk and the lab print it from a dialog with Paid, amount and change once paid. The receipt reads the booking's stored snapshots, so it matches the booking. | Ziad (receipt with prices and discounts, card 12.5), Claude (dialog in the same style as the visit receipt) |
| D-242 | 4 Dec 2026 | Lab payments count as money in on the day they are paid. Today's money in on the staff home includes them. The report part of this decision is replaced by D-244. | Ziad (lab money in the clinic total and in manager reports), Claude (paid-day counting, same as D-207 money in) |
| D-243 | 4 Dec 2026 | A lab test's results cannot be entered until its booking is paid. Built with the results card (12.6). | Ziad (confirmed with the card 12.6 plan) |
| D-244 | 4 Dec 2026 | Paid lab bookings are lab visits in the manager's daily and monthly reports (FR-M4, FR-M5). They count in the visit totals, in the kind breakdown as Lab, in the company totals, and in the daily visits list, with the doctor's name left blank. Monthly organization visits include them too. The export documents show a Lab row when there are lab visits. Replaces the report part of D-242. | Ziad (record lab patients as clinic visits, shown as lab visits next to doctor visits) |
| D-245 | 4 Dec 2026 | Lab results (card 12.6). The lab enters one value per test, saved on its own. A value is text, 1 to 500 characters after trimming. Entry needs a paid booking (D-243). Publishing needs every test to have a value and a paid booking, and sets the booking's published time once. A published booking's values are locked. The patient sees a booking's results only once it is published. Numeric ranges and units come with card 12.12. | Ziad (values locked after publish, patient sees results only after all are published) |
| D-246 | 4 Dec 2026 | The booked-tests list shows each booking's payment state (Paid or Not paid) and whether its results are published. Entering results happens on its own page, opened from an Enter results button on the booking card. The button is disabled until the booking is paid (D-243). | Ziad (paid flag on every card; results on a separate page; button inactive until paid) |
| D-247 | 4 Dec 2026 | Each test's result has a flag, high, normal or low, chosen from a dropdown next to the value. Saving needs a value and a flag. Publishing needs every test to have both. The patient sees the flag next to each value. Migration `20261204180000_lab_result_flag`. | Ziad (dropdown with high, normal or low) |
| D-248 | 4 Dec 2026 | Printable lab results (card 12.7). One A4 PDF per published booking, in Arabic or English as the screen language, with the clinic name, patient name, phone and gender, the booked and published dates, and each test with its value and flag. The report leaves out the normal-range column: ranges, male and female, come with card 12.12. Lab staff print from the results page (disabled until published). A patient prints only their own published bookings; any other booking is not found. The same Chromium PDF pipeline as prescriptions (card 4.3). | Ziad (normal-range column added in card 12.12, plan approved with go on 5 Dec) |
| D-249 | 5 Dec 2026 | Lab test management (card 12.8). Lab staff add, change, remove and restore tests, with the English and Arabic name, price, unit and normal range for a male and for a female patient. Removing a test switches it off: it is no longer offered for new bookings, and every booking and printed report keeps the name and price it was booked with. English names of active tests are unique in a clinic, ignoring case, and a removed test is checked again when restored. Columns `unit`, `normal_range_male`, `normal_range_female` on `lab_tests` (migration `20261205120000_lab_test_management`). Ranges are entered here, as Ziad asked on 5 Dec, instead of in card 12.12. | Ziad (remove keeps past bookings and reports; ranges made on this page) |
| D-251 | 5 Dec 2026 | Test panels and calculated tests (card 12.10). A test is single, a panel (several tests under it) or calculated. A panel has its own price. Booking a panel books its tests too, at no charge of their own, and each needs a value entered. A calculated test has one formula from a fixed list (sum, difference, ratio, average, anion gap, LDL), and takes its values from fixed source tests, in order. Booking a calculated test also books its source tests, priced like any test. Its value is worked out from the source results, kept with the booking, and not typed; the flag is chosen by staff. Sum and average take two source tests, anion gap and LDL take three, difference and ratio take two. A test that a calculated test uses cannot be removed, and cannot become a panel or calculated test, until that calculated test changes. Booked items keep their kind and formula. Tables `lab_panel_items`, `lab_formula_inputs`; migration `20261205130000_lab_panels_and_calculated`. | Ziad (go on the card 12.10 plan with the recommended choices) |
| D-250 | 5 Dec 2026 | Past lab test reports (card 12.9). Lab staff find a patient by name or phone and see the patient's published lab bookings, newest first, up to 50. Each one prints again from the card 12.7 report, so a reprint matches the first print. Unpublished bookings are never listed. Tests removed later (D-249) still show with the name and price they were booked with. No new table or migration. | Ziad (go on the card 12.9 plan) |
| D-252 | 5 Dec 2026 | Lab-to-lab tests and the lab-to-lab sheet (card 12.11). A test the clinic lab cannot run is a lab-to-lab test. Front desk and lab staff add one with the "Other" button on the booking form, with an English name, an Arabic name and a price; it is saved to the test list as a single test. Each booked lab-to-lab test keeps that mark. The sheet lists the lab-to-lab tests booked on a chosen day (clinic time zone), grouped by test name, with the patients in booking order. Lab staff keep one note per patient per test, and print or save the sheet as PDF to send with the blood. Price of a lab-to-lab test is typed when it is saved, like any other test (recommended in the plan; Ziad said go). Migration `20261205140000_lab_to_lab_tests`. | Ziad (go on the card 12.11 plan with the recommended price rule) |
| D-253 | 5 Dec 2026 | Normal ranges by gender and chronic disease fields (card 12.12). Each test has a male and a female normal range (card 12.8). A booked test keeps the ranges it had when it was booked. The printed report shows the range for the patient's gender; a patient with no gender gets a dash. The chronic disease list is managed by the lab. Removing one keeps it on past bookings. The booking form picks chronic diseases from the list, and each booking keeps the names it was picked with. Chronic diseases are shown to lab staff on the booking and results pages only, and are not printed on the report (recommended in the plan). Migration `20261205150000_lab_chronic_diseases_and_ranges`. | Ziad (go on the card 12.12 plan with the recommended no-print rule) |
| D-254 | 5 Dec 2026 | Offers on lab tests (card 12.13). A lab offer covers one, several or all lab tests, as the offer says. Existing lab offers keep covering all lab tests. A lab offer covers lab-to-lab and calculated tests too. Each lab test gets the biggest offer that covers it, one offer per test, as before. The patient-type discount stacks with the offer, as it does now. A panel's price is charged, and the tests inside it are booked free, so an offer on a panel takes its discount off the panel price (recommended; Ziad said go on the plan with this rule). Table `offer_lab_tests`; migration `20261205160000_offer_lab_tests`. | Ziad (answers to the card 12.13 questions, then go on the plan) |
| D-255 | 7 Dec 2026 | The WhatsApp handoff link goes back to the `wa.me` click-to-chat format: `https://wa.me/<digits>?text=<message>`, with the clinic number from `CLINIC_WHATSAPP_NUMBER`. Without the number it is `https://wa.me/?text=<message>`. Reason: on phones the `api.whatsapp.com/send` link (D-215) opened the number's info page instead of the chat in the WhatsApp app. This replaces the link format of D-215; the message, the button and the rest of D-215 stay. | Ziad (bug report), Claude (format) |
| D-256 | 10 Dec 2026 | Money ledger (card 14.1). One table, `money_entries`, holds money in and money out entries: direction (in or out), category, date (clinic day), amount, reason, the staff member who logged it (`created_by_user_id`), and a related user (the doctor for a paycheck, the staff member for a salary or advance). Money out categories: doctor paycheck, clinic essentials, utilities, rent, staff salary or advance, medicine or medical supplies, lab supplies or outside lab fees, equipment repair, refund to patient, taxes/insurance/licences, other (written reason required). Money in: other income, typed in here. Front-desk patient payments (`payments`) and lab payments (`lab_payments`) stay in their own tables and the reports read them together with the ledger, so no payment is recorded twice. Patient settlement is not a category yet, because its meaning is still open. Unlocked entries can be corrected or removed; the app audits each change. Migration `20261210100000_money_ledger`. | ziad (money in and out, reasons, reason for other), Claude (one table, reports read payments and lab payments, created_by and related user, category names) |
| D-257 | 10 Dec 2026 | The doctor's fee is saved on each visit (`appointments.doctor_fee`). It is copied from the visit's booking price (`price_snapshot`, the doctor's price before the patient's discounts) when the visit becomes completed, by a database trigger, so every completion path saves it. It is set once and cannot change after that, so a later change of the doctor's price does not change an old paycheck. Completed visits from before this migration are filled from their booking price. A doctor is always paid the full price; the patient's type discount and offers do not change it. Only completed visits count toward a paycheck. Migration `20261210100000_money_ledger`. | ziad (full price, only completed visits, price saved on the visit), Claude (copy from the booking price and not the doctor's live price at completion; trigger) |
| D-258 | 10 Dec 2026 | Doctor paychecks (card 14.1). The system computes a paycheck from the completed visits of one doctor on one clinic day, at the doctor's fee for each visit (D-257). Staff only confirms it. A paycheck is a `money_entries` row with category `doctor_paycheck`, the doctor, the number of visits (`visit_count`) and the amount. There is at most one paycheck per doctor per clinic day, so it cannot be paid twice. Paying locks it: `is_locked`, `locked_at` and `locked_by_user_id` are set together, and only doctor paychecks can be locked. A locked row cannot be changed or deleted (a database trigger). A visit completed after its day's paycheck is locked is not in that paycheck; the app must show this and decide how to pay it, which is open. Migration `20261210100000_money_ledger`. | ziad (paid paychecks are locked, system computes, staff confirms), Claude (one per doctor per day, lock rules) |
| D-259 | 10 Dec 2026 | Doctor paycheck calculation (card 14.2). `GET /money/doctor-paychecks?date=` (staff, manager, super-admin; doctors never) computes each doctor's paycheck for one clinic day from the completed visits that start on that day (clinic time, as in the daily report). The paycheck is the sum of each visit's saved fee (`doctor_fee`, D-257), so the full price, with no discounts. Each doctor row shows the visit count, the total, any visit with no saved fee (not counted, and expected to be zero), and the saved paycheck for that day if one exists (D-258). It is read only: confirming and paying are the next cards (14.3, 14.7). Module `paychecks`; rules in `paychecks.rules.ts`. | Ziad (system computes, staff confirms), Claude (endpoint, roles, which visits make up a day) |
| D-260 | 10 Dec 2026 | Money out popup on the staff home page (card 14.3). A "Record money out" button opens a popup. Staff pick either a doctor paycheck or one of the ten money out reasons (D-256). A doctor paycheck lists today's computed paychecks (card 14.2), and each one is confirmed with its own button. The server works the amount out again and saves it as a `doctor_paycheck` row, one per doctor per day (D-258). A money out reason takes an amount in pounds (at most two decimals) and an optional reason; "other" needs a written reason. Every entry is dated today in clinic time, logged by the staff member who is signed in, and written to the audit log. Endpoints `POST /money/out` and `POST /money/doctor-paychecks/confirm`, staff role only. Patient settlement is left out until its meaning is defined. A confirmed paycheck is not locked yet: locking and the double-payment guard are card 14.7 (the one-paycheck-per-day index already stops a second one). The home page "Money out" figure still counts only the change handed back (D-207); whether it should include these entries is open. | Ziad (popup, types, reasons, staff member, date), Claude (confirm flow, validation, leaving out patient settlement) |
| D-261 | 10 Dec 2026 | Money in and the cash position (card 14.4). Money in is the amount paid on patient payments and lab payments (recorded at the desk, as before) plus other income typed in with "Record money in" on the staff home page. Other income needs a short reason saying where it came from (Claude's choice, so the money in has a source). Money out is the change handed back on those payments and lab payments, plus every money out entry (doctor paychecks and expenses). Net is money in minus money out. Patient and lab payments count on the day they were recorded, as the home page does; money entries count on their clinic day. `POST /money/in` and `GET /money/cash-position?date=` (staff; managers and super-admins can read the position, for card 14.6). The home page "Money in" and "Money out" tiles keep their current figures (patient and lab payments, and change), so they can differ from the cash position; whether the tiles should match is open for Ziad. | Ziad (money in from front desk, lab and other income; cash position visible), Claude (reason for other income, which day each figure counts on, tiles left as they are) |
| D-262 | 10 Dec 2026 | The doctor's paychecks page (card 14.5). A doctor sees their own saved paychecks, newest first, 20 a page: date, visits covered and amount, with the total of the page. `GET /doctor/paychecks?page=&pageSize=` (doctor role only). Only rows whose related user is the signed-in doctor are read, so no other doctor's pay is returned. The page is in the doctor's menu as "Paychecks" (`/paychecks`). No migration. | Ziad (separate page listing all past paychecks), Claude (paging, the page total, only own rows) |
| D-263 | 10 Dec 2026 | Doctor paychecks show the visits as appointments and consultations (PR 172). Each paycheck saves how many of its visits were appointments and how many were consultations (`money_entries.appointment_visits`, `consultation_visits`), when it is confirmed. The total is still the sum of the fees. Older paychecks are filled in from the completed visits of their clinic day by migration `20261210120000_paycheck_visit_kinds`. That migration switches off the lock trigger for that one fill, so paid paychecks can get their counts, and switches it back on at once. The doctor's paychecks page and the staff popup show the split. | ziad (visits shown as appointments and consultations), Claude (saved on the paycheck, backfill rule and the trigger switch for that fill) |
| D-264 | 10 Dec 2026 | Manager money pages (card 14.6). The manager dashboard (Reports, statistics tab) has a "Doctor paychecks" card that lists the paychecks saved in the dashboard's date range, with doctor, appointments, consultations, amount and whether each is locked or only saved. The "Money out" page (`/money-out`, in the manager and super-admin menu) shows the total money out for the chosen dates and one row per type (doctor paychecks first, then the ten reasons, in the popup's order), with count and amount. Clicking a type lists each money out of that type: date, who recorded it, reason and amount, newest first, up to 500 rows. The totals always cover the whole range. The money-out page counts money out entries only, so the change handed back is not included (that stays in the cash position, D-261). The page starts on today's dates. Endpoints `GET /manager/money/paychecks`, `GET /manager/money/out-totals`, `GET /manager/money/out-entries`, read only, super-admin and manager roles. No migration. | Ziad (manager dashboard shows paychecks; money-out page with totals per type and a click-through table), Claude (range defaults, 500-row limit, change handed back left out of the money-out totals, the status wording) |
| D-265 | 10 Dec 2026 | Paying a doctor paycheck locks it, and a second payment is refused (card 14.7). Paying is the confirm step of the money-out popup (D-260), so the paycheck is inserted already locked (`is_locked`, `locked_at`, `locked_by_user_id` set together, from the staff member who paid). The one-per-doctor-per-day index (D-258) and the service check return 409 for a second payment, and a locked row cannot be changed or deleted (the lock trigger). Money out of type doctor paycheck still cannot be recorded through the generic money-out endpoint. Open for Ziad: a visit completed after its day's paycheck was paid is not in that paycheck and has no paycheck of its own, because one per day is the rule. This card does not change that; it needs a decision (for example a second paycheck for the same day for the late visits only). | Ziad (paid means locked, a second payment is blocked), Claude (lock set in the same insert, popup wording, late visits left as an open question) |
| D-266 | 10 Dec 2026 | A visit completed after its day's doctor paycheck was paid rolls into the next clinic day's paycheck (follow-up to card 14.7, Ziad's choice). A visit is paid on the day it starts, unless that day's paycheck was already paid before the visit was completed; then it moves to the next day, and so on. The doctor keeps one paycheck per day, so the one-per-day rule and the second-payment block (D-265) still hold. Each visit saves its completion time (`appointments.completed_at`), set once by the completion trigger (migration `20261210140000_visit_completed_at`). Visits completed before the migration take their last update time. The paycheck looks back up to 7 days for visits that roll forward. Ziad runs `npm run db:deploy` on dev, then `npm run db:generate -w @clinic/backend`. | Ziad (late visits rolled into the next day's paycheck), Claude (completion time saved on the visit, backfill rule, 7-day look-back) |
| D-267 | 10 Dec 2026 | The SRS covers money settlement (card 14.8): functional requirements FR-P1 to FR-P7 (section 3.8), business rules BR-18 to BR-24, the money_entries table and the completion fields on visits, the money endpoints, acceptance criteria for money, and open items O-14 to O-16. O-17 (late visits) is resolved by D-266. Money tests cover the rules: money out and reasons, cash position, manager money pages, paycheck calculation and fees, paycheck lock, and pay day. The SRS PDF is not regenerated in this card. | Ziad (the phase's manual test before go-live), Claude (which rules and open items to record) |
| D-268 | 10 Dec 2026 | Patient settlement is paying the patient the money left over for them, such as a balance or an overpayment (Ziad's answer to O-14). It is not in the money-out popup yet. Whether it becomes its own money-out reason or a card in Phase 14 is still open for Ziad. | Ziad (meaning of patient settlement), Claude (recording it as open until Ziad decides on a card) |
| D-269 | 10 Dec 2026 | Change handed back stays out of the manager's money-out totals (O-16 resolved). Those totals cover money out entries only, because change is money the patient gets back, not a cost to the clinic. The cash position still counts change as money out, so the two can differ by the change. | Ziad (asked for the recommended answer), Claude (recommendation) |
| D-270 | 10 Dec 2026 | The staff home money tiles show the cash position figures for the day: money in is patient, lab and other income, and money out is change plus every money out entry, including doctor paychecks (O-15 resolved). `GET /staff/home/today` now takes its money figures from the same calculation as `GET /money/cash-position`. The patient count is unchanged. No migration. | Ziad (asked for the recommended answer), Claude (single source for the figures) |
| D-271 | 10 Dec 2026 | Patient settlement is a money out reason (card 14.9): paying the patient the money left over for them, such as a balance or an overpayment (D-268). It appears in the money-out popup on the staff dashboard with a typed amount and an optional reason. It counts in the staff home money out tile and the cash position, and in the manager's money-out totals and list. The amount is typed by staff, because patient balances are not tracked. "Refund to patient" stays as it is. Doctor paychecks and lab are not changed. Migration `20261210160000_patient_settlement` adds the category to the money entries check. | Ziad (yes to the patient settlement card, and the meaning in D-268), Claude (optional reason, typed amount, separate from refund to patient) |
| D-272 | 12 Dec 2026 | The amount paid and the change are removed from the payment flow (Ziad, 12 Dec 2026). The front desk no longer types the amount paid for a visit or a lab booking, and the change is not calculated. The payment dialogs show the amount due, the receipt shows the amount due, and paying records the full price as paid with change 0. The payment endpoints for visits and lab bookings take no amount. Columns `amount_paid` and `change_given` stay, so no migration; new payments always store `change_given` 0, and older payments keep their recorded change. Lab bookings follow the same rule as visits, which Ziad asked for as "all the related flow" (the lab part was Claude's reading, confirm with Ziad if he wants lab kept as it was). Ziad wrote that a money-out flow already covers change handed back. | Ziad (remove the amount paid and change, show the amount due on the receipt), Claude (keep the columns, lab included, change row left in the cash position) |

## Version 1.1 scope (14 Dec 2026)

Version 1.1 is for two users: the patient, and the call-center staff with the manager and marketer. Everything that is not part of those is hidden in this version, not deleted, so it can come back later. Decisions D-273 to D-283 were given by ziad in his answers on 14 Dec 2026, or are Claude's reading where he left a choice open (marked in the decision). Open points are in [SRS.md](SRS.md) section 9 (O-18 to O-21).

| ID | Date | Decision | Decided by |
|---|---|---|---|
| D-273 | 14 Dec 2026 | Version 1.1 is for two users: the patient, and the call-center staff with the manager and marketer. Main stays version 1 and is not changed. Work for 1.1 branches from `1.1`, and its PRs merge into `1.1` (ziad merges) | ziad |
| D-274 | 14 Dec 2026 | The doctor and lab dashboards are hidden in 1.1 by one switch. The switch removes their navigation entries and blocks their URLs. Code, database tables and permissions stay as they are, so they can come back later | ziad (hidden in 1.1), Claude (one switch, nothing deleted) |
| D-275 | 14 Dec 2026 | Payment is hidden in 1.1: the money ledger, money out, doctor paychecks and the doctor's paycheck page, patient settlement, money in, payment status, the pay button and popup, amount paid and change, the receipt, the cash position, and the money tiles on the staff home page. Pricing stays: doctor prices, patient-type discounts and offer discounts. Logic, tables and endpoints are kept (D-272 still applies to them) | ziad (remove payment items, keep pricing), Claude (hide, not delete) |
| D-276 | 14 Dec 2026 | Statistics that show money are hidden in 1.1: the manager's financial report (FR-M4), the daily and monthly money reports (FR-M5) and their PDF and Excel exports (FR-M6). Visit statistics stay: patients visited (FR-M1), top-rated doctor per specialty (FR-M2), visits by patient type (FR-M3), and the offers report (FR-M7), since offer discounts are pricing. Claude reads "stats" in ziad's answer as money statistics; ziad confirmed visit statistics stay (D-284) | ziad (remove payment and stats), Claude (reading of "stats") |
| D-277 | 14 Dec 2026 | The patient dashboard hides the medical history (FR-P6), prescriptions (FR-P9) and lab results. Their code is kept. Booking, appointments, cancellation, ratings, the offers and the patient refinements placeholder stay as they are | ziad |
| D-278 | 14 Dec 2026 | The staff dashboard is the call-center booking desk in 1.1. It keeps the current layout and brand colours, and it is one page with few steps: see today's and upcoming bookings, confirm bookings with patients, change a booking's time, and book a new appointment. Interactivity is added (buttons, animated backgrounds, motion on changes) so it does not feel static. Staff still cannot see clinical content (FR-S5). ziad confirmed that changing a booking's time is in scope (D-287) | ziad (scope and style), Claude (layout and step count) |
| D-279 | 14 Dec 2026 | The manager keeps its own dashboard view in 1.1, and creates the staff accounts (the call-center staff have the staff role). The marketer keeps the offers work, because offers drive the patient offers. FR-A1 does not change for 1.1 | ziad |
| D-280 | 14 Dec 2026 | Superseded by D-285. In 1.1, offers apply to doctor visits only. Offers with the lab or medicine target type are hidden from the marketer's form and from booking, and their data is kept. The lab part is hidden with the lab dashboard (D-274); ziad to confirm (O-21) | Claude |
| D-281 | 14 Dec 2026 | Placeholder part superseded by D-288. The 1.1 work is one Trello list, "Version 1.1", on the Clinic Reservation System board, with one card per task and a checklist on each card. The Patient refinements card is a placeholder until ziad sends the list. Code changes start only after ziad approves the cards | ziad (cards), Claude (card split) |
| D-282 | 14 Dec 2026 | The SRS is revision 1.4 for the 1.1 scope. Hidden sections are marked "Hidden in 1.1" and are kept, not deleted. The plan lists the 1.1 cards in its own section | Claude |
| D-283 | 14 Dec 2026 | Superseded by D-286. The same switch also turns off the API routes of the hidden features (payment, money statistics, the doctor and lab dashboard endpoints, and the medical history, prescriptions and lab results reads on the patient side). A hidden feature cannot be used by calling the API directly. Nothing is deleted and the routes come back when the switch is off. Claude's reading of "hide": ziad to confirm if he wants the API open | Claude |
| D-284 | 14 Dec 2026 | Superseded by D-293. Visit statistics stay for the manager in 1.1 (FR-M1 to FR-M3). Only money statistics are hidden (D-276). Ziad confirmed this (O-18) | ziad |
| D-285 | 14 Dec 2026 | Offers keep all three target types in 1.1: doctor visit, lab and medicine. Nothing in the offers feature is hidden. The marketer's form, booking and offers list stay as they are (supersedes D-280). Ziad: "the offers stays as it is on lab test or medicine or doctors" (O-21) | ziad |
| D-286 | 14 Dec 2026 | The hide switch does not change the API. Hidden features (payment, money, money statistics, patient medical history, prescriptions and lab results, and the doctor and lab dashboards) are hidden in the app and at their page URLs only. API routes stay as they are (supersedes D-283). Consequence: a hidden feature's API can still be called directly, so the switch hides features in the app; it is not a security control. Ziad answered no to switching the API off (O-21) | ziad |
| D-287 | 14 Dec 2026 | Changing the time of an existing booking is in scope for the staff booking desk (V1.1-6). Ziad confirmed Claude's reading (O-19). The list is named "Version 1.1" (ziad confirmed) | ziad |
| D-288 | 14 Dec 2026 | Patient refinements: ziad's list arrived on 14 Dec. It is three cards, one per item: page transitions and hover effects (V1.1-5a), a more visual hero and home section (V1.1-5b), and booking flow with clearer progress (V1.1-5c). Nothing else is added (supersedes the placeholder part of D-281, O-20) | ziad |
| D-289 | 14 Dec 2026 | Superseded by D-290. The staff lab booking screen (`/lab-booking`, front-desk lab tests) is hidden in 1.1 with the lab area, because lab tests and their payment are part of the hidden lab work. Claude's reading of "lab dashboard" in D-274, to confirm with ziad when V1.1-1 is tested. The 1.1 switch is `HIDE_1_1_FEATURES` in `frontend/dashboard/src/lib/version.ts` (card V1.1-1) | Claude |
| D-290 | 14 Dec 2026 | The staff lab booking screen (`/lab-booking`) stays in 1.1 (supersedes D-289). Ziad: "keep the Lab booking". The doctor and lab dashboards stay hidden (D-274) | ziad |
| D-291 | 14 Dec 2026 | Card V1.1-2 hides payment and money in the dashboard with the same switch (`HIDE_1_1_FEATURES`). Hidden: the pay button and payment popup on the staff bookings screen, the money in and money out panel with the cash position on the staff home page, the manager's money-out menu item and page (money out is part of payment, D-275), and the doctor paycheck page (already hidden by V1.1-1). On the lab booking screen, the record payment and print receipt buttons are hidden and the booking stays (D-290). Patient-side pricing and the staff home patient count stay. The API is unchanged (D-286). Manager money statistics are card V1.1-3 | Claude (how to hide, based on D-275) |
| D-292 | 14 Dec 2026 | Card V1.1-3 hides the money statistics for the manager in the dashboard, with the same switch. Hidden: the doctor paychecks section on the manager statistics page (`/reports`), and the daily and monthly money report pages (`/reports/daily`, `/reports/monthly`), with their tabs and PDF and Excel exports. Pages are blocked by path, because the money reports have no menu entry of their own. Visit statistics, top doctors, patient-type share and the offers report (`/reports/offers`) stay (D-276, D-284). API unchanged (D-286) | Claude (how to hide, based on D-276) |
| D-293 | 14 Dec 2026 | The whole manager Reports page is hidden in 1.1 (ziad, "remove the reports", chosen on the decision card). That covers visit statistics (FR-M1 to FR-M3), top doctors, the patient-type share and the offers report (FR-M7) for the manager. It supersedes D-284, and the offers report part of D-276. The marketer's offers work (D-279) is not changed. The daily and monthly money reports stay hidden (D-276, D-292). API unchanged (D-286) | ziad |
| D-294 | 14 Dec 2026 | Card V1.1-4 hides the patient's medical history, prescriptions and lab results with a switch in the patient app (`frontend/patient/src/lib/version.ts`, same value as the dashboard switch). The menu links are removed and the three pages return not found. The staff test result section on the patient page is hidden too (Claude's reading, D-277). Booking, appointments and ratings stay. The patient's lab test booking stays (Claude's reading; lab offers stay per D-285). API unchanged (D-286) | Claude (how to hide, based on D-277) |
| D-295 | 14 Dec 2026 | Card V1.1-5a (ziad's patient refinements, 14 Dec): the patient pages fade in on each route change, and buttons and cards lift slightly on hover. The motion is turned off when the user asks for reduced motion (CSS and `motion-safe`). Colours and layout stay as they are. No API or logic change | ziad (the list), Claude (how) |
| D-296 | 14 Dec 2026 | Card V1.1-7 (staff desk motion, PR 191, merged into 1.1 on 14 Dec at 18:36): the dot field on the dashboard background (kept, ziad: "ok i like it"), three cursor multi-follow rings on top of it, a pixel curtain between pages, a wipe curtain that opens the front desk booking panel, and a lift and press on the desk buttons. All motion is off under reduced motion. The motion.dev examples Curtains, Scramble text and Jumping dots are Motion+ and paid, so Claude wrote their look by hand with the motion library. The GSAP, ripple, spotlight and loading overlay rounds were tried and are not in 1.1 (the overlay was removed by ziad) | ziad (the choices), Claude (how) |
| D-297 | 14 Dec 2026 | The staff sidebar is the only menu. The "Your menu" cards on the staff home are removed. The sidebar collapses to icons with a button at its top, and each menu item and each staff page title has an icon. Specialty buttons have an emoji picked from the English name | ziad |
| D-298 | 14 Dec 2026 | The Day board table on the staff home has search (patient name, doctor name, phone digits), status and doctor filters, and 10 rows per page. Filtering and paging run in the browser on the day's list from `GET /staff/appointments`, which the server caps at 500 rows per day with no offset. Server-side paging is not built. Claude's recommendation for a single clinic day; ziad has not confirmed it | Claude (ziad asked the question on 14 Dec) |
| D-299 | 14 Dec 2026 | The offer target "medicine" stays as an option in the offers form. The app has no medicine booking yet, so the V1.1-8 check "Booking applies offers for doctor visit, lab and medicine as before" stays open until a medicine booking exists. Ziad: "leave it as it is" | ziad |
| D-300 | 14 Dec 2026 | Ziad tested the Version 1.1 cards on the 1.1 branch on 14 Dec and said all done. Claude ticked the last open Trello items: V1.1-2 (the price item) and V1.1-6 (six items). V1.1-1, V1.1-3, V1.1-4, V1.1-5a, V1.1-5b, V1.1-5c and V1.1-10 were already fully ticked. V1.1-8 keeps its medicine item open (D-299). 1.1 is not merged into main; that is ziad's call | ziad |
| D-301 | 17 Dec 2026 | The specialty emoji is stored with the specialty. It is an optional field: the manager or super-admin types one emoji in the add-specialty form, and can edit or clear it in the list. The front desk shows it beside the name, and a specialty with no emoji shows a stethoscope (🩺). The emoji is picked by the stored value, not by the English name, so a new specialty gets its own emoji. Existing rows get the emoji the desk used before (migration 20261217090000). This replaces the English-name picking in D-297. Ziad: "optional, a typing field" (17 Dec). Claude's choice, not asked: only managers and super-admins set it, since they already own the specialties screen | ziad (field), Claude (access) |
| D-302 | 17 Dec 2026 | The main lab tests list (card B). Lab staff pick the tests that go on the main list from the lab tests page, with one switch per test: "Add to main list" or "Take off main list". Any active test can be on the list (single, panel or calculated); panels and calculated tests keep their own rules, and the booking screens do not change yet (cards C to E). The list shows each test's name and price, sorted by English name. A removed test is hidden from the list, but keeps its flag, so restoring it puts it back. Staff (front desk) and marketers can read the list from `GET /main-lab-tests` (roles staff and marketer). The first version added a Main lab tests page for them; Ziad said that was not meant (17 Dec), so the page was removed. Where the staff and marketer screens use the list is open (see the decision card in the thread). The flag is `lab_tests.is_main`, default false (migration 20261217100000_lab_main_tests), so existing tests start off the list. The Arabic and English labels are Claude's draft. Ziad: "the main tests is picked by the lab staff ... that will appear for the staff and marketer to work on" and "panels and formula tests stay as they are" (17 Dec). Claude's choice: any test kind may be picked, and the flag is kept when a test is removed. | Ziad (lab staff pick, staff and marketers see it, name and price), Claude (any test kind, flag kept on removal, labels draft) |
| D-303 | 17 Dec 2026 | The lab role is visible in 1.1. The laboratory menu item is no longer hidden by the 1.1 switch, so lab staff can open the lab page and manage the lab tests and the main list. Only the lab menu item changes; the doctor dashboard and other hidden parts stay hidden. Ziad: "Lab role is hidden in 1.1, make it visible so it can manage the tests" (17 Dec). | Ziad (lab role visible in 1.1), Claude (only the lab menu item, the rest stays hidden) |
| D-304 | 17 Dec 2026 | Card C: the front-desk lab booking picks tests from the main list only. The booking page shows the picked tests and a "Pick tests" button. The button opens a drawer that lists only the main tests (`GET /main-lab-tests`) with a checkbox each, and ticks feed the same selection the price preview uses. The lab role's booking page keeps its full test list. "Other" (lab-to-lab) tests still work from the desk, and the test it adds is shown with the picked tests. Ziad: "a button in the lab booking page that opens the drawer and picks the tests, from the main tests list only" (17 Dec), and "go" for C then D. Claude's choice: the picked tests are shown from the full list so an "Other" test still shows, and labels are a draft. | Ziad (drawer, main tests only), Claude (picked list from full list, labels draft) |
| D-305 | 17 Dec 2026 | The chronic diseases picker is removed from the lab booking form (both the front desk and the lab booking screen, which share the form). The lab's chronic diseases page and its API stay as they are, and the booking API still accepts chronic disease ids (optional, unchanged). Ziad: "remove the Chronic diseases part" (17 Dec), then "Booking page only" on the decision card. | Ziad (remove from the booking page only), Claude (the shared form, so both booking screens) |
| D-306 | 17 Dec 2026 | Card D: the marketer's lab offer picker shows only the main lab tests. `GET /marketer/offers/lab-tests` returns the active tests with `is_main` set, so the "Which lab tests" list shows the main list only. The "All lab tests" option still means every lab test, unchanged. The offer save check (active tests only) is unchanged, so an API call with another test id still works, as with the other 1.1 APIs. Ziad: the marketer picker should show the tests in the main list (17 Dec). Claude's choice: filter on the server, and the empty message now says main list. | Ziad (picker shows the main list), Claude (server-side filter, "All lab tests" kept, copy changed) |
| D-307 | 17 Dec 2026 | Card C follow-up: the Pick tests drawer shows each main test's price after offers and the patient type, once a patient is chosen. The original price is struck through, with the price after discount directly below it. A test with no offer shows its one price. Before a patient is chosen, the drawer shows the original prices only, since the offer and patient-type prices need a patient. The total at the end of the page is unchanged. Ziad: "display the original price, and if it has an offer, the original with a line on it and below it the price after discount" (17 Dec). | Ziad (strike-through and price below), Claude (prices need a patient; shows original before one is chosen) |
| D-308 | 17 Dec 2026 | Two fixes from Ziad's review of cards C and D. (1) The main tests drawer shows the offer price before a patient is chosen: `GET /main-lab-tests` returns each test with the offer that covers it (`offerDiscountPercent`) and the price after that offer (`finalPrice`), with no patient-type discount. With a patient chosen, the drawer uses the patient's own price, as in D-307. (2) A new offer's "All lab tests" is unticked by default, so a lab offer covers only the tests it names unless the marketer ticks all tests. Ziad: "the offer is done on all the tests and that is not correct, it should be on the test that have the offer only" (17 Dec). Scoping already worked on the server (offer tests in `lab.rules`); the default made new offers cover all tests. Existing offers keep their saved scope. | Ziad (offer on its own tests; price shown before a patient), Claude (default change, offer-only price from the list endpoint) |
| D-309 | 17 Dec 2026 | Card E: the patient's lab booking tile is removed from the home page. Lab test booking is now only from a lab offer card. Each lab offer card lists its main lab tests with the old price struck through and the price after the offer, and a Book button. The button opens a confirmation popup with each test, the price for the signed-in patient (patient-type discount included, from the booking preview), the gender (required), and Confirm, which books those tests. Each main test appears under the one offer that applies to it (the biggest), and a lab offer with no main test shows no Book button. `GET /offers/active` returns the `tests` for lab offers; the API for patient lab booking is unchanged. Ziad's card: "remove lab test booking from the patient dashboard, only book a lab test from an offer card" (17 Dec) and "book that offer with a confirmation popup showing the price". Claude's choice: the Book button books the offer's own tests, not a free pick; guests see the sign-in link in the popup. | Ziad (book from offer card, popup with price, main tests only), Claude (per-test assignment to the biggest offer, gender in the popup) |
| D-310 | 17 Dec 2026 | The home page offer carousel shows at most two boxes. The offers are split across them: 4 offers give 2 per box, 2 give 1 per box, 3 give 2 and 1, and 1 fills one box. The carousel rotates between the boxes as before, with the same dots and arrows. Each offer keeps its prices and Book button. Ziad: "the offers displayed as two boxes of the carousel, 4 offers split 2 and 2, 2 offers 1 and 1, 1 offer in one box" (17 Dec). Claude's choice: a two-slide carousel rather than two boxes side by side. Open: whether the phone layout should differ. | Ziad (two boxes split as he described), Claude (rotating two-slide carousel, phone layout not yet decided) |
