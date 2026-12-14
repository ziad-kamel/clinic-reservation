# Development Plan

How the clinic reservation system gets built, phase by phase. Each card below is one feature and one pull request. At the end of each phase, ziad tests the phase by hand using its manual test card, and the next phase starts once it passes.

The same phases and cards are on the Trello board **Clinic Reservation System**: one list per phase, one card per feature, with the checklist below.

## How we work

- **One feature, one PR.** Branch per card, small reviewable PRs. Each PR updates Swagger and adds unit tests for its business logic.
- **Manual test per phase.** The last card of each phase is a test script for ziad.
- **Decisions** go in [decisions.md](decisions.md); requirement IDs (FR-, BR-, NFR-) refer to [SRS.md](SRS.md).
- **Local only.** Everything runs locally against the Supabase dev project ([supabase-setup.md](supabase-setup.md)).
- **Version 1.1.** Work for 1.1 branches from `1.1`, and its PRs merge into `1.1` (D-273). The 1.1 cards are in the section at the end of this file, and on the Trello list "Version 1.1".
- **WhatsApp API last.** Anything that needs a Meta account (reminders, reset links) is in Phase 8. The wa.me handoff needs no account and ships in Phase 2.

## Repository layout

```
clinic-reservation/
  package.json        npm workspaces: backend, frontend/patient, frontend/dashboard
  backend/            NestJS + Prisma (port 4000, Swagger at /api/docs)
  frontend/
    patient/          Next.js patient site (port 3000)
    dashboard/        Next.js staff dashboard (port 3001)
  docs/
```

## Phase overview

| Phase | Goal | Depends on |
|---|---|---|
| 0 | Foundation: repo, database, auth, app shells | Supabase dev project ready |
| 1 | Clinic setup: accounts, specialties, patient types, doctor schedules | 0 |
| 2 | Patient booking: register, book, WhatsApp handoff, cancel | 1 |
| 3 | Staff desk: confirm bookings, patient types, test results | 2 |
| 4 | Doctor workspace: patient record, prescriptions, PDF, complete visit | 3 |
| 5 | Ratings and doctor ranking | 4 |
| 6 | Offers and the Marketer role | 2 |
| 7 | Manager dashboard and reports | 4, 5, 6 |
| 8 | WhatsApp Cloud API: reminders and password reset. **Deferred** (D-202) | Meta account and approved templates |
| 9 | Hardening and go-live preparation | All |
| 10 | Consultations, queue numbers, payments, staff front desk, landing page (ziad, 2 Dec 2026) | 3, 6, 7 |

---

## Phase 0: Foundation

### 0.1 Monorepo scaffolding
**Description:** Create the npm workspaces repo with the NestJS backend and the two Next.js apps, shared lint and formatting, and a README with run instructions. No features yet.
- [x] Root package.json with npm workspaces (backend, frontend/patient, frontend/dashboard)
- [x] NestJS app in /backend (TypeScript strict, config module, global validation pipe with class-validator)
- [x] Swagger at /api/docs
- [x] Next.js App Router apps in /frontend/patient and /frontend/dashboard (TypeScript)
- [x] Tailwind CSS and shadcn/ui in both apps
- [x] ESLint and Prettier shared config; Jest set up in backend
- [x] .env.example in each app; .env files git-ignored
- [x] Root scripts: dev (all three), build, test, lint
- [x] README: prerequisites, setup, how to run

### 0.2 Database connection and base schema
**Description:** Connect Prisma to Supabase and create the base tables every feature needs. Turn on RLS for all tables.
- [x] Prisma with DATABASE_URL (pooled) and DIRECT_URL (session) per supabase-setup.md
- [x] Models: clinics, users (roles incl. marketer), patients, patient_types, specialties
- [x] UUID ids, created_at/updated_at, clinic_id on every business table
- [x] Raw SQL migration: CREATE EXTENSION btree_gist; ENABLE ROW LEVEL SECURITY on all tables
- [x] Seed script: one clinic, super-admin user, five patient types, sample specialties
- [x] Prisma service module in NestJS
- [x] Health endpoint GET /health checks DB

### 0.3 Authentication and roles
**Description:** Login for clinic users and patients with JWT access tokens and rotating refresh tokens in HTTP-only cookies. Role and clinic guards used by every later endpoint.
- [x] argon2 password hashing
- [x] POST /auth/staff/login, /auth/patients/login, /auth/refresh, /auth/logout
- [x] refresh_tokens table, rotation and revocation
- [x] JWT guard, @Roles() decorator and RolesGuard, clinic scoping from the token
- [x] CORS for the two frontend origins with credentials
- [x] Unit tests: token rotation, role guard, disabled user cannot log in

### 0.4 Audit log module
**Description:** Append-only audit log used by every clinical feature from Phase 2 on.
- [x] audit_log table and AuditService.record(actor, action, table, recordId)
- [x] DB trigger rejects UPDATE and DELETE on audit_log
- [x] Interceptor or helper to log views of clinical records
- [x] Unit tests for AuditService

### 0.5 Frontend shells, i18n and RTL
**Description:** Both apps get layout, Arabic/English switching with RTL, an API client, and login pages. The dashboard shows a menu per role.
- [ ] next-intl with ar and en; dir="rtl" for Arabic; language switcher
- [ ] Arabic-friendly font; shadcn components work in RTL
- [ ] API client with credentials and token refresh on 401
- [ ] Patient site: header, footer, login page (layout inspired by alexclinics.com)
- [ ] Dashboard: login page, sidebar menu filtered by role, empty home per role
- [ ] Route protection by role in the dashboard

### 0.6 Manual test: Phase 0
**Description:** ziad checks that the foundation runs on his machine.
- [ ] npm install and npm run dev start all three apps
- [ ] Swagger opens at localhost:4000/api/docs
- [ ] Prisma migrate and seed run against the Supabase dev project
- [ ] Security Advisor shows no RLS warnings
- [ ] Super-admin logs in to the dashboard; wrong password is refused
- [ ] Switching to Arabic flips the layout to right-to-left

---

## Phase 1: Clinic setup

### 1.1 Account administration
**Description:** Super-admin and manager create, disable and reset passwords for doctor, staff and marketer accounts. Only super-admin creates managers. (FR-A1)
- [ ] POST/GET/PUT /admin/accounts; disable and reset password endpoints
- [ ] Rule: manager accounts only by super-admin
- [ ] Creating a doctor account also creates the doctor profile
- [ ] Dashboard screens: account list, create form, disable, reset password
- [ ] Unit tests for permission rules

### 1.2 Specialties and patient types
**Description:** Super-admin manages specialties and patient types with discount percentages, in Arabic and English. (FR-A2)
- [ ] CRUD endpoints for specialties and patient types
- [ ] Validation: discount 0 to 100
- [ ] Dashboard screens for both lists
- [ ] Unit tests for validation

### 1.3 Doctor profile: specialty, price, slot length
**Description:** Each doctor sets their price and slot length; super-admin or manager sets the specialty. (FR-D8)
- [ ] doctors table (user_id, specialty_id, price, slot_minutes)
- [ ] PUT /doctor/profile for the doctor; admin edit for specialty
- [ ] Dashboard "My profile" screen for doctors
- [ ] Validation: price > 0, slot length 5 to 120 minutes

### 1.4 Doctor schedule and time off
**Description:** Doctors set weekly working hours and time off (full days or hour ranges). These drive availability in Phase 2. (FR-D8)
- [ ] doctor_schedules and doctor_time_off tables
- [ ] Endpoints for weekly schedule and time off
- [ ] Validation: no overlapping schedule windows on the same weekday; end after start
- [ ] Dashboard weekly schedule editor and time-off list
- [ ] Unit tests for validation

### 1.5 Manual test: Phase 1
**Description:** ziad sets up a realistic clinic.
- [ ] Create a manager, two doctors, a staff user and a marketer
- [ ] Manager cannot create another manager
- [ ] Add specialties; edit a patient type discount
- [ ] Log in as a doctor; set price, slot length, weekly hours and a day off
- [ ] Disabled account cannot log in

---

## Phase 2: Patient booking

### 2.1 Patient registration and login
**Description:** Public registration with name, phone and password; patient login. Default patient type is normal. (FR-P1, FR-P2)
- [ ] POST /auth/patients/register; phone unique per clinic; phone format check (Egyptian mobile)
- [ ] Consent checkbox for WhatsApp messages
- [ ] Patient site register and login pages in ar/en
- [ ] Unit tests: duplicate phone refused

### 2.2 Medical history profile
**Description:** Patients keep a medical history profile; each save is a new version that is never deleted. (FR-P6)
- [ ] medical_history_versions table; GET/PUT /me/medical-history
- [ ] DB trigger blocks DELETE
- [ ] Audit entries for create and view
- [ ] Patient site "My medical history" page

### 2.3 Doctor list and availability
**Description:** Patients browse doctors by specialty and see only working dates and free slots. (FR-P3, FR-P10, 7.5)
- [ ] GET /doctors with specialty filter (rating order added in Phase 5)
- [ ] GET /doctors/:id/availability?date= (schedule minus time off minus bookings, past slots removed)
- [ ] Endpoint for a month's bookable dates for the calendar
- [ ] Patient site doctor list, doctor page, date picker with disabled non-working days, slot list
- [ ] Unit tests for slot calculation incl. time off and Cairo time zone

### 2.4 Booking with price snapshot and WhatsApp handoff
**Description:** Patient books a slot with a complaint. The booking is saved Pending with price and type-discount snapshots, then the patient is sent to WhatsApp with a prefilled message. Double booking is impossible. (FR-P4, FR-P5, FR-P7, FR-P14, 7.4)
- [ ] appointments table with status, complaint and price snapshot fields (offer fields nullable, used in Phase 6)
- [ ] Exclusion constraint on (doctor_id, time range) where status is not cancelled
- [ ] Booking transaction: lock doctor row, re-check schedule and time off, insert
- [ ] Shared pricing function and GET /appointments/price-preview
- [ ] wa.me link with patient name, doctor, date, time, final price (Arabic or English)
- [ ] Patient site: complaint field, price breakdown, confirm, redirect to WhatsApp
- [ ] Unit tests: pricing, outside-schedule rejected, concurrent booking rejected

### 2.5 My appointments and cancellation
**Description:** Patients see their appointments and cancel up to 2 hours before. (FR-P8, FR-P9, BR-5)
- [ ] GET /me/appointments; POST /appointments/:id/cancel
- [ ] 2-hour rule and status transition rules (BR-6) in one state machine helper
- [ ] Patient site list of upcoming and past appointments with cancel button
- [ ] Unit tests: cancel at 1h refused, at 3h allowed

### 2.6 Manual test: Phase 2
**Description:** ziad books like a real patient.
- [ ] Register a new patient in Arabic and in English
- [ ] Days off and non-working days are not selectable
- [ ] Book a slot; WhatsApp opens with the right message
- [ ] Try to book the same slot from a second patient: refused
- [ ] Cancel 3+ hours before works; booking inside 2 hours cannot be cancelled
- [ ] Update medical history twice; both versions exist

---

## Phase 3: Staff desk

### 3.1 Daily appointments board and status changes
**Description:** Staff see the day's appointments for all doctors and a Pending list; they confirm, cancel, or mark no-show. (FR-S2 to FR-S4, BR-6)
- [ ] GET /staff/appointments?date=&status=
- [ ] Confirm, cancel, no-show endpoints using the state machine; no-show only after start time
- [ ] Dashboard board grouped by doctor; Pending list with quick confirm
- [ ] Staff cannot see complaint or clinical data (FR-S5)
- [ ] Unit tests for transitions

### 3.2 Patient search and patient type assignment
**Description:** Staff find a patient by phone or name and assign the patient type; open bookings are recalculated. (FR-S6, D-17)
- [ ] Patient search endpoint
- [ ] PUT /staff/patients/:id/type with recalculation of Pending and Confirmed bookings
- [ ] Dashboard patient search and type selector
- [ ] Unit tests: recalculation keeps final bookings unchanged

### 3.3 Temporary password for patients
**Description:** Until WhatsApp reset exists, staff set a temporary password for a patient. (FR-S7)
- [ ] POST /staff/patients/:id/temporary-password; revokes the patient's refresh tokens
- [ ] Audit entry
- [ ] Dashboard button on the patient screen

### 3.4 Test results upload
**Description:** Staff upload test result files for a patient, optionally linked to an appointment. Files go to the private bucket and are opened through signed URLs. (FR-S1)
- [ ] Supabase Storage client in backend (secret key)
- [ ] POST /staff/test-results (PDF, JPEG, PNG, 10 MB max)
- [ ] Signed URL endpoint (5 minutes) with access check
- [ ] test_results table; audit entries
- [ ] Dashboard upload form on the patient screen

### 3.5 Manual test: Phase 3
**Description:** ziad runs a morning at the front desk.
- [ ] Confirm a Pending booking; cancel another; mark a past one as no-show
- [ ] Change a patient's type and see the open booking price change
- [ ] Set a temporary password and log in with it on the patient site
- [ ] Upload a PDF test result and open it
- [ ] Staff screens show no complaint or history text

---

## Phase 4: Doctor workspace

### 4.1 Today's patients and patient record
**Description:** The doctor sees today's and upcoming bookings, and for a patient: history, complaint, tests, and all past prescriptions in the clinic. (FR-D2, FR-D3)
- [x] GET /doctor/appointments?date=; GET /doctor/patients/:id
- [x] Access rule: only patients with an appointment with this doctor
- [x] Audit entries for every record view
- [x] Dashboard: day list, patient record page with tabs

### 4.2 Prescriptions with 24-hour lock
**Description:** Doctor writes a prescription per visit; each line is structured or free text. Author can edit for 24 hours, then it locks. Never deleted. (FR-D4, FR-D7, BR-10, BR-11)
- [x] prescriptions and prescription_items tables
- [x] Create and update endpoints; author and 24-hour checks
- [x] DB trigger: reject UPDATE after 24h and every DELETE
- [x] Dashboard prescription editor with per-line toggle, reorder lines
- [x] Unit tests: edit at 23h ok, at 25h refused, other doctor refused

### 4.3 Prescription PDF
**Description:** Printable prescription with clinic name, doctor and specialty, patient, date and medicines. Works in Arabic. (FR-D5)
- [x] HTML template and Puppeteer rendering service (reused for reports)
- [x] GET /prescriptions/:id/pdf for the doctor and the owning patient
- [x] Print button in dashboard; download in patient site "My prescriptions"
- [x] GET /me/prescriptions

### 4.4 Complete the visit
**Description:** Doctor marks a Confirmed appointment Completed, which finalises the visit record. (FR-D6)
- [x] POST /doctor/appointments/:id/complete using the state machine
- [x] Dashboard complete button on the visit
- [x] Unit tests

### 4.5 Manual test: Phase 4
**Description:** ziad runs a consultation as a doctor.
- [ ] Open a booked patient; see history, complaint, tests and past prescriptions
- [ ] Write a prescription with one structured and one free-text line; print it
- [ ] Edit it right away; check it cannot be edited after 24h (ask Claude for a test shortcut)
- [ ] Complete the visit; the patient sees the prescription on the patient site
- [ ] A different doctor cannot edit it

---

## Phase 5: Ratings

### 5.1 Rating popup and rating API
**Description:** After a completed visit, the patient sees a rating popup on every login until they rate 1 to 5 stars. One rating per visit, no edits. (FR-P11, FR-P12, BR-7)
- [ ] ratings table with unique appointment_id
- [ ] GET /me/pending-ratings; POST /ratings
- [ ] Patient site popup after login
- [ ] Unit tests: only completed, only own, only once

### 5.2 Doctor ranking
**Description:** Doctor lists are ordered by average stars, then rating count. Doctors cannot see their own ratings. (FR-P10, BR-8)
- [ ] DB view doctor_rating_stats (avg, count)
- [ ] GET /doctors ordered by the view
- [ ] Show average and count on the patient site doctor list

### 5.3 Manual test: Phase 5
**Description:** ziad checks ratings end to end.
- [ ] After completing a visit, the popup shows on the patient's next login
- [ ] Closing it without rating: it shows again next login
- [ ] After rating, it stops; doctor order on the list changes

---

## Phase 6: Offers and Marketer

### 6.1 Offers management for the marketer
**Description:** Marketer dashboard to create, edit (before start), end early, and remove offers, with image and Arabic and English text. (FR-O1, FR-O5, FR-O8)
- [ ] offers table (titles, descriptions ar/en, image_path, discount_percent, starts_at, ends_at, removed_at)
- [ ] /marketer/offers endpoints; marketer role guard; removal is a soft delete
- [ ] Image upload to public offer-images bucket (JPEG/PNG/WebP, 2 MB)
- [ ] Validation: 1 to 90 percent, end after start, no edit after start
- [ ] Dashboard offers list (upcoming, active, ended, removed) and form with image preview
- [ ] Unit tests for validation and edit rules

### 6.2 Public offers page
**Description:** Anyone can see active offers in their language; ended or removed offers disappear on their own. (FR-O3, FR-O4)
- [ ] GET /offers/active (starts_at <= now < ends_at and not removed)
- [ ] Patient site offers page and a link in the header
- [ ] "Book now" button leads to the doctor list

### 6.3 Apply offers at booking
**Description:** At booking, the biggest active offer applies and stacks after the patient-type discount. Offer and % are snapshotted. (FR-O6, FR-O7, BR-14 to BR-16)
- [ ] Pricing function: price x (1 - type%) x (1 - offer%), round once to 2 decimals
- [ ] Biggest offer wins; tie goes to the one ending first
- [ ] Store offer_id, offer_discount_percent, final_price on the appointment
- [ ] Price preview and WhatsApp message show the offer
- [ ] Unit tests: 500 EGP, 10% type, 20% offer = 360 EGP; 10% vs 25% picks 25%; booking keeps offer after removal

### 6.4 Manual test: Phase 6
**Description:** ziad runs a promotion as the marketer.
- [ ] Marketer creates an offer starting in a few minutes; it appears on time
- [ ] Two overlapping offers: a booking gets the bigger one
- [ ] Price breakdown shows both discounts and the right final price
- [ ] Remove the offer: it disappears; the earlier booking keeps its discount
- [ ] Marketer cannot open any non-offer screen

---

## Phase 7: Manager dashboard and reports

### 7.1 Manager dashboard statistics
**Description:** Visit counts by day, month or range; top doctor per specialty; patient-type statistics. (FR-M1 to FR-M3)
- [ ] SQL views for visits and patient-type shares
- [ ] GET /manager/dashboard?from=&to=
- [ ] Dashboard cards and simple charts

### 7.2 Financial, daily and monthly reports
**Description:** Completed visits only: gross, type discount, offer discount, net, by day, month and total. (FR-M4, FR-M5, BR-9)
- [ ] SQL functions for daily and monthly reports from snapshots
- [ ] GET /manager/reports/daily and /monthly
- [ ] Dashboard report pages with date and month pickers
- [ ] Unit tests: figures match the pricing function

### 7.3 Offers report
**Description:** Per offer: completed visits that used it and the total offer discount. (FR-M7)
- [ ] GET /manager/reports/offers
- [ ] Dashboard offers report page

### 7.4 PDF and Excel export
**Description:** Every report exports to PDF and Excel from the same query result. (FR-M6)
- [ ] exceljs export; Puppeteer PDF export reusing the template service
- [ ] GET /manager/reports/:type/export?format=pdf|xlsx
- [ ] Export buttons on each report

### 7.5 Manual test: Phase 7
**Description:** ziad checks the numbers.
- [ ] Dashboard counts match the bookings you made
- [ ] A day's net equals the sum of that day's completed final prices
- [ ] Offer discount shows separately from type discount
- [ ] PDF and Excel exports match the screen, in Arabic and English

---

## Phase 8: WhatsApp Cloud API (deferred, D-202)

**Deferred.** Not started. Resume when the clinic has a Meta Business account and approved templates.

Starts once the clinic has a Meta Business account, a WhatsApp Business phone number, and approved templates. Until then the backend uses a mock provider that logs messages.

### 8.1 Meta account and templates (ziad)
**Description:** Business setup needed before any WhatsApp API code can be tested. Claude provides the template texts.
- [ ] Meta Business account verified
- [ ] WhatsApp Business phone number added (not the one used in the WhatsApp app, or migrate it)
- [ ] Permanent access token and phone number ID
- [ ] Templates submitted and approved: reminder_24h, reminder_2h, password_reset (ar and en)

### 8.2 WhatsApp provider and notifications queue
**Description:** Provider interface with mock and Cloud API implementations; notifications table; cron every minute with retries.
- [ ] WhatsAppProvider interface; MockProvider and CloudApiProvider
- [ ] notifications table; @nestjs/schedule cron; retry_count and last_error
- [ ] Unit tests with the mock provider

### 8.3 Appointment reminders
**Description:** Reminders 24h and 2h before confirmed appointments; skipped if not confirmed or if the time has passed. (FR-N1, FR-N3)
- [ ] Schedule notifications on confirm; cancel them on cancel or no-show
- [ ] Skip the 24h reminder when confirmed less than 24h ahead
- [ ] Unit tests for scheduling rules

### 8.4 Password reset by WhatsApp
**Description:** Patient requests a reset link by phone; link valid 15 minutes, single use. (FR-P13)
- [ ] password_reset_tokens table (hashed tokens)
- [ ] Request and confirm endpoints; rate limit requests
- [ ] Patient site "Forgot password" and "Set new password" pages
- [ ] Unit tests: expired and reused tokens refused

### 8.5 Manual test: Phase 8
**Description:** ziad tests real WhatsApp messages on his own phone.
- [ ] Confirm a booking 25 hours ahead; both reminders arrive on time
- [ ] Unconfirmed booking gets no reminder
- [ ] Reset link works once and fails after 15 minutes

---

## Phase 9: Hardening and go-live preparation

### 9.1 Security review
**Description:** Review every endpoint for role and clinic checks, rate limits, and headers.
- [ ] Role and clinic check audit across all controllers
- [ ] Rate limiting on login, register and reset
- [ ] Helmet security headers; cookie flags for production
- [ ] npm audit clean of high issues

### 9.2 Production Supabase and backups
**Description:** Production project, Pro plan, nightly pg_dump outside Supabase, restore test. (NFR-8)
- [ ] ziad creates the production project per supabase-setup.md
- [ ] Nightly pg_dump job, 30 days kept, monthly copies 12 months
- [ ] Test restore documented
- [ ] PDPL legal answer recorded in decisions.md (O-13)

### 9.3 Hosting (deferred, D-204: hosting stays local for now)
**Description:** Deploy the two Next.js apps to Vercel and the NestJS backend to an always-on host. (7.12)
- [ ] Choose backend host (Railway, Render or Fly.io, EU region) and record it in decisions.md
- [ ] Production env vars; Puppeteer works on the host
- [ ] Custom domains and HTTPS
- [ ] Uptime monitor for the 99.5% target (NFR-6)

### 9.4 Performance and final acceptance
**Description:** Check the SRS acceptance criteria and load targets.
- [ ] Seed realistic data (50 doctors, a month of bookings)
- [ ] Pages under 2 seconds (NFR-5)
- [ ] Walk through every SRS acceptance criterion

### 9.5 Manual test: go-live rehearsal
**Description:** ziad runs a full day on the production setup with test data before real patients.
- [ ] Book, confirm, consult, prescribe, rate, report
- [ ] Restore from backup into a scratch project

## Phase 10: consultations, queue, payments, landing page (D-205 to D-213)

Requested by ziad on 2 Dec 2026. Each card is one PR, assigned to ziad.

### 10.1 Data model for consultations, queue and payments
**Description:** One migration: `kind` on appointments, `queue_number` per doctor per day, `consultation_price` and `photo_path` on doctors, `must_change_password` on patients, and a `payments` table. (D-205, D-206, D-207, D-211, D-212)
- [ ] Migration and Prisma schema
- [ ] Unique queue number per doctor per clinic-local day
- [ ] Unit tests for the queue number rule
- [ ] ziad runs `npm run db:deploy -w @clinic/backend` on dev

### 10.2 Doctor profile: consultation price and photo
**Description:** Doctor sets the consultation price and uploads a photo. (D-205, D-211)
- [ ] Consultation price field in the doctor profile API and screen
- [ ] Photo upload to the `doctor-photos` bucket (ziad creates the bucket first)
- [ ] Validation: price in range, photo type and 2 MB limit

### 10.3 Consultation booking
**Description:** Patients and staff book a consultation with the same flow as an appointment, at the consultation price, with no complaint and no medical history. (D-205, D-206)
- [ ] API: booking with kind = consultation
- [ ] Patient booking screen: choose appointment or consultation
- [ ] Type discount and offers apply to the consultation price
- [ ] Queue number returned on booking

### 10.4 Financial reports with consultations
**Description:** Consultations are their own line in the daily, monthly and offers reports and in exports. (D-205)
- [ ] Report lines split by kind
- [ ] Export and print view show the same split

### 10.5 Patient landing page and offer carousel
**Description:** Logged-out and logged-in home share one layout. (D-209)
- [ ] App bar: Browse doctors, Offers, Login when logged out
- [ ] Clinic card with the fixed phrase
- [ ] Offer carousel: active offers only, rotates every 5 to 10 seconds, repeats
- [ ] Two search boxes (name, specialty) with partial matching (D-210)
- [ ] Doctor cards: photo, name, specialty, appointment and consultation prices, Book button
- [ ] Arabic RTL and English layouts

### 10.6 Staff home page
**Description:** Patients today, money in and money out for today. (D-207, D-208)
- [ ] Dashboard statistics endpoint and page

### 10.7 Staff front desk booking
**Description:** Pick a specialty, search or enter the patient in a side panel, then book. (D-212)
- [ ] Specialty buttons on the staff home page
- [ ] Side panel: find by phone or name, auto-fill, or create a new patient with the phone number as the default password and `must_change_password` set
- [ ] Forced password change on first patient login

### 10.8 Payment and receipt
**Description:** Staff record the full payment before the appointment and print a receipt. (D-207, D-206)
- [ ] Pay button, shown only before the appointment starts
- [ ] Popup: amount paid, remaining, change
- [ ] Save and print: patient and doctor names, date, amount paid, remaining, queue number
- [ ] One receipt layout for thermal and A4 printers

### 10.9 Queue numbers in the apps
**Description:** Patient and doctor see the queue number. (D-206)
- [ ] Patient booking list shows the queue number
- [ ] Doctor workspace lists visits in queue order

### 10.10 Manual test: Phase 10
**Description:** ziad tests the phase by hand on dev.
- [ ] Consultation booking and price, online and at the front desk
- [ ] Queue numbers restart each day
- [ ] Payment, change and receipt printing
- [ ] Landing page, search and offer carousel

## Version 1.1 (14 Dec 2026, D-273 to D-283)

Version 1.1 is for the patient and the call-center staff, with the manager and marketer (D-273). Doctor and lab dashboards, payment and money features, money statistics, and the patient's medical history, prescriptions and lab results are hidden by one switch, not deleted (D-274, D-275, D-276, D-277, D-283). The scope is in [SRS.md](SRS.md) section 1.5. Each card below is one PR into branch `1.1`. The cards are on the Trello list "Version 1.1", with a checklist on each card. No code changes start until ziad approves the cards (D-281).

### V1.1-1 Hide switch: doctor and lab dashboards
**Description:** One switch hides the doctor and lab dashboards in 1.1. (D-274, D-283)
- [ ] One switch for the 1.1 hidden features
- [ ] Doctor and lab entries removed from navigation when the switch is on
- [ ] Doctor and lab URLs blocked when the switch is on
- [ ] Code, tables and permissions unchanged
- [ ] Tests for the switch on and off

### V1.1-2 Hide payment and money features
**Description:** Payment and money are hidden, pricing stays. (D-275, D-283)
- [ ] Staff: no pay button, popup, amount paid, change or receipt
- [ ] Staff home: money tiles and cash position hidden
- [ ] Staff: money out and money in hidden
- [ ] Doctor paycheck page hidden
- [ ] Payment, money and paycheck routes return not found when the switch is on
- [ ] Doctor price, patient-type discount and offer discount still shown

### V1.1-3 Hide money statistics in manager dashboard and reports
**Description:** The manager keeps visit statistics and the offers report. (D-276)
- [ ] Money figures removed from the manager dashboard
- [ ] Financial, daily and monthly money reports hidden, with their PDF and Excel exports
- [ ] Visit statistics, top doctors, patient-type share and offers report stay

### V1.1-4 Hide patient medical history, prescriptions and lab results
**Description:** The patient dashboard hides clinical parts. (D-277, D-283)
- [ ] Medical history, prescriptions and lab results removed from the patient dashboard
- [ ] Those patient routes return not found when the switch is on
- [ ] Staff test result upload hidden (Claude's reading, D-277)
- [ ] Appointments and ratings unchanged

### V1.1-5a Patient refinements: page transitions and hover effects
**Description:** Smoother page transitions, and hover effects on buttons and cards in the patient app. (ziad, 14 Dec 2026)
- [ ] Page transitions between patient pages
- [ ] Hover effects on buttons
- [ ] Hover effects on cards
- [ ] Reduced motion respected

### V1.1-5b Patient refinements: more visual hero and home section
**Description:** A more visual hero and home section in the patient app. (ziad, 14 Dec 2026)
- [ ] Visual hero design agreed with ziad before code (any medical or advertising wording checked with ziad first)
- [ ] Home section layout updated
- [ ] Arabic RTL and English layouts checked

### V1.1-5c Patient refinements: booking flow with clearer progress
**Description:** The booking steps show clearer progress. (ziad, 14 Dec 2026)
- [ ] Progress indicator with the current step
- [ ] Step labels in Arabic and English
- [ ] Booking logic unchanged

### V1.1-6 Staff booking desk: one page, few steps
**Description:** The call-center staff manage bookings and times on one page. (D-278)
- [ ] One page: today's and upcoming bookings
- [ ] Confirm, cancel and no-show from the same page
- [ ] Change a booking's time (O-19)
- [ ] Book a new appointment in three steps or fewer
- [ ] Current layout and brand colours kept
- [ ] Staff still cannot see clinical content (FR-S5)

### V1.1-7 Staff desk interactivity
**Description:** Buttons, backgrounds and motion so the desk does not feel static. (D-278)
- [ ] Button states: hover, press, loading, done
- [ ] Animated background and motion when a booking changes status
- [ ] Smooth transitions between the list and the booking panel
- [ ] Reduced motion respected
- [ ] Arabic RTL and English layouts checked

### V1.1-8 Offers: doctor visit offers only
**Description:** Lab and medicine offer types hidden in 1.1. (D-280)
- [ ] Marketer form hides the lab and medicine target types
- [ ] Booking applies only doctor visit offers
- [ ] Existing lab and medicine offers keep their data and are hidden from the marketer's list

### V1.1-9 Manager and marketer check
**Description:** The two roles keep their work in 1.1. (D-279)
- [ ] Manager keeps its view and creates staff accounts (FR-A1)
- [ ] Marketer keeps the offers dashboard and actions
- [ ] No hidden item reachable from manager or marketer navigation

### V1.1-10 Manual test: version 1.1
**Description:** ziad tests 1.1 by hand on dev.
- [ ] Patient: book, see appointments, rate; no history, prescriptions or lab results
- [ ] Staff: book, confirm, change a time; no money or pay button; desk is interactive
- [ ] Manager: visit statistics and staff account creation; no money reports
- [ ] Marketer: create a doctor visit offer; no lab or medicine type
- [ ] Switch off: doctor, lab and money features come back
