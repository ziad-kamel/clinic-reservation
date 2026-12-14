# Software Requirements and Technical Specification: Clinic Reservation and Management System

Version 1.4 | 14 December 2026

| Version | Date | Changes |
|---|---|---|
| 1.0 (Draft) | 30 Nov 2026 | First draft from the requirements Q&A |
| 1.1 | 30 Nov 2026 | Added the Offers module and the Marketer role. Resolved prescription print header, hosting, Supabase region, uptime target and backup retention. Added the technical stack decisions. Updated data model, API, business rules and acceptance criteria. Every decision is logged in [decisions.md](decisions.md) |
| 1.2 | 10 Dec 2026 | Added the money settlement module: doctor paychecks, money out and money in, the cash position and the manager money pages (section 3.8). Added business rules BR-18 to BR-24, the money data and endpoints, acceptance criteria, and open items O-14 to O-16. Resolved O-17 (late visits roll into the next day's paycheck). Every decision is logged in [decisions.md](decisions.md) |
| 1.3 | 10 Dec 2026 | Added patient settlement as a money out reason: paying a patient the money left over for them, such as a balance or an overpayment (FR-P3, O-14, D-271). Every decision is logged in [decisions.md](decisions.md) |
| 1.4 | 14 Dec 2026 | Added the version 1.1 scope (new section 1.5): version 1.1 is for the patient and the call-center staff with the manager and marketer. Doctor and lab dashboards, payment and money features, money statistics, and the patient's medical history, prescriptions and lab results are hidden, not deleted (D-273 to D-283). Marked each affected section "Hidden in 1.1" or "1.1". Added open items O-18 to O-21 | Every decision is logged in [decisions.md](decisions.md) |

## 1. Introduction

### 1.1 Purpose

This document defines the requirements and the technical design for a web-based clinic reservation and management system. It is the single reference for what the system must do, how it is built, and which decisions are still open. It was produced from requirements elicitation answers given by the project owner on 30 November 2026. The reasoning behind each decision, and who made it, is recorded in [decisions.md](decisions.md).

### 1.2 Scope

The system serves one clinic with most medical specialties in its first release. It is designed so that it can later be sold to multiple clinics as a product, without a redesign of the data model.

The list below describes the full product. Version 1.1 delivers part of it; section 1.5 says which parts are in 1.1 and which are hidden.

The system covers:

- Online patient registration, login, and appointment booking
- Patient medical history and per-visit complaints
- A doctor workspace for consultations, test results, prescriptions, and printing
- Post-visit doctor ratings that determine the order of doctors shown to patients
- Promotional offers, managed by a marketer and shown on a public offers page, that discount bookings
- A manager dashboard with statistics, financial reports, and daily and monthly reports
- WhatsApp handoff for booking confirmation, and WhatsApp reminders and password reset

The system does not cover billing, insurance claims, online payment processing, laboratory systems, or native mobile applications.

### 1.3 Definitions

| Term | Meaning |
|---|---|
| Patient | A person who registers in the system and books appointments |
| Doctor | A clinician who works at the clinic and has a login to the doctor workspace |
| Staff | Receptionists and clinic employees who manage appointments and upload test results |
| Manager | The clinic manager, who has access to the dashboard and reports |
| Marketer | A clinic employee who creates and removes promotional offers |
| Super-admin | The product owner's administrator account, which can create accounts and manage the clinic setup |
| Appointment | A booking of one doctor, on one date, in one time slot, for one patient |
| Slot | A time window within a doctor's working hours, with a length set by that doctor |
| Patient type | A category (normal, subscribed, company, discount, business) that determines a percentage discount |
| Offer | A time-limited, clinic-wide promotion with an image, Arabic and English text, and a percentage discount |
| Prescription | The medicines a doctor orders for a patient during a visit |
| WhatsApp handoff | Opening WhatsApp with the clinic's chat and a prefilled appointment message (a wa.me link) |

### 1.4 Assumptions for This Version

- Patients use real phone numbers, which are also the channel for WhatsApp reminders.
- The clinic has a WhatsApp number for the chat. A WhatsApp Business Platform (Cloud API) account with Meta does not exist yet; features that need it are built in a late phase (see section 7.11).
- Patients consent to receive WhatsApp messages from the clinic when they register.
- The planning figures are about 50 doctors and about 2,500 patients per month, which is roughly 80 bookings per working day.
- All times are shown in the clinic's time zone (Africa/Cairo) and stored in UTC.
- Prices are in Egyptian pounds (EGP).

### 1.5 Version 1.1 Scope

Version 1.1 is the release for two users: the patient, and the call-center staff with the manager and marketer (D-273). The rest of this document describes the full product. Parts that are not in 1.1 are marked "Hidden in 1.1". They are kept in code, database and permissions, so they can come back in a later version.

| Area | In 1.1 | Hidden in 1.1 |
|---|---|---|
| Patient portal (3.1) | Registration, login, booking, appointments, cancellation, ratings, offers, price breakdown. Refinements: three cards from ziad's list (V1.1-5a to 5c, D-288) | Medical history (FR-P6), prescriptions (FR-P9), lab results |
| Doctor workspace (3.2) | Nothing | Whole dashboard (D-274) |
| Laboratory | Nothing | Whole dashboard (D-274) |
| Staff (3.3) | Booking desk: today's and upcoming bookings, confirm, cancel, no-show, change of time, new booking, patient types, temporary password (D-278) | Test result upload (FR-S1, Claude's reading, see D-277) and all money features |
| Manager (3.4) | Creating staff accounts (D-279) | The Reports page: visit statistics (FR-M1 to FR-M3), top doctors, offers report (FR-M7), D-293. Financial report, money reports and their exports (FR-M4 to FR-M6, D-276) |
| Marketer (3.7) | Offers: create, edit before start, end, remove, for doctor visit, lab and medicine target types (D-285) | Nothing |
| Money (3.8) | Nothing | Doctor paychecks, money out, money in, cash position, receipts, payment status, patient settlement (D-275) |
| Pricing (5, 7.6) | Doctor prices, patient-type discounts, offer discounts | Nothing |

**How hiding works in 1.1.** One switch hides the doctor and laboratory dashboards, the money features, the money statistics, and the patient's medical history, prescriptions and lab results. With the switch on, the navigation entries are removed and the page URLs are blocked (D-274). The API routes are not changed, so the switch hides features in the app only and is not a security control (D-286). Nothing is deleted, and turning the switch off brings the features back as they were.

**Acceptance for 1.1.** With the switch on, the patient and staff flows in the table work end to end, no hidden item appears in any navigation, and each hidden page URL returns not found. With the switch off, the full product works as it did before 1.1.

## 2. Overall Description

### 2.1 Product Perspective

The system is a standalone web application with these parts:

- A **patient site** (Next.js) for registration, booking, offers, and the patient's own records.
- A **staff dashboard** (Next.js) used by doctors, staff, managers, marketers, and the super-admin, each seeing only the screens for their role.
- A **NestJS backend** that exposes the REST API and holds all business logic and scheduled jobs.
- **Supabase**: PostgreSQL for data, and Storage for test results and offer images.

WhatsApp is used in two ways: as a handoff link opened from the browser (no Meta account needed), and through the WhatsApp Business Cloud API for scheduled reminders and password reset links (needs a Meta account, planned for a later phase).

### 2.2 User Classes

| User class | Authentication | Main responsibilities |
|---|---|---|
| Patient | Phone number and password, self-registered | Book, view own appointments and prescriptions, cancel, rate doctors, view offers |
| Doctor | Account created by super-admin or manager | View booked patients, read history and tests, write and print prescriptions, complete visits, set own schedule and price |
| Staff | Account created by super-admin or manager | Manage the day's appointments, confirm bookings, upload test results, assign patient types |
| Manager | Account created by super-admin | View statistics, financial and periodic reports, export reports, create accounts |
| Marketer | Account created by super-admin or manager | Create, edit before start, end, and remove offers |
| Super-admin | Product owner account | Create accounts, manage clinic setup, specialties, and patient types |
| Visitor | None | View the public offers page and the doctor list |

Version 1.1: the Doctor role has no dashboard in this version, and the laboratory role has none either. Both are hidden by one switch (D-274). Their accounts, permissions and data are kept. The active user classes in 1.1 are Patient, Staff, Manager and Marketer (super-admin stays for account setup).

### 2.3 Operating Environment

The application runs in current versions of Chrome, Edge, Safari, and Firefox, on desktop and mobile browsers. The interface is available in Arabic and English, with right-to-left layout for Arabic.

Development runs on a local machine against a Supabase project. Production hosting is decided in section 7.12.

### 2.4 Design Constraints

- Patient records contain health data and must be protected accordingly.
- Clinical records (prescriptions and medical history) cannot be deleted or silently changed.
- The database is Supabase PostgreSQL. The recommended region is Frankfurt (eu-central-1); see section 7.13 for the Egyptian data protection note.
- Every record is scoped to a clinic from the start, so the system can support multiple clinics later.
- There is no visual design. The interface uses Tailwind CSS and shadcn/ui, with https://alexclinics.com/#home as the visual reference.

## 3. Functional Requirements

Requirements are numbered for traceability. Items marked "(assumed)" were not stated directly and were decided by Claude where the owner delegated; see decisions.md.

### 3.1 Patient Portal

- **FR-P1** Patients register through a public link using a phone number and a password. Phone numbers are not verified by a code in this version (see risk R-1).
- **FR-P2** Registered patients log in with their phone number and password.
- **FR-P3** A patient chooses a doctor, a date, and a time slot. The system shows only dates and slots when the doctor is working.
- **FR-P4** The system rejects any date or time outside the doctor's working schedule or time off, even if submitted directly to the API.
- **FR-P5** When a booking is saved, it is stored with the status Pending. The patient is then sent to WhatsApp, opened on the clinic's chat with a prefilled message containing the appointment details (patient name, doctor, date, time, and final price), ready to send.
- **FR-P6** Each patient has a saved medical history, which they can create and update. This history is separate from the visit record. Each update is kept as a new version; earlier versions are never deleted. **Hidden in 1.1** (D-277).
- **FR-P7** For each appointment, the patient enters a free-text complaint describing the reason for the visit. This text is shown to the doctor during the consultation.
- **FR-P8** Patients can cancel an appointment up to 2 hours before its start time.
- **FR-P9** Patients can view their own appointments and their own past prescriptions. In 1.1 the prescriptions part is hidden (D-277); appointments stay.
- **FR-P10** Patients can see the list of doctors ordered by average rating, from highest to lowest, when choosing a doctor.
- **FR-P11** After a completed appointment, the patient sees a popup on the first login after completion, showing the doctor they visited and a 1 to 5 star rating control. The popup keeps appearing on later logins until the patient rates the visit. There is no expiry.
- **FR-P12** Each completed appointment can be rated once. A signed-in patient can also rate a doctor without a visit, once per doctor (D-228). Ratings cannot be edited after submission. (assumed)
- **FR-P13** A patient who forgets the password requests a reset link, which is sent by WhatsApp. The link expires after 15 minutes and can be used once. Until the WhatsApp Cloud API is live, staff reset a patient's password from the staff dashboard instead (see FR-S7).
- **FR-P14** Before confirming a booking, the patient sees the price breakdown: doctor price, patient-type discount, offer discount (if any), and final price.

### 3.2 Doctor Workspace (hidden in 1.1, D-274)

- **FR-D1** Doctors log in with credentials created by the super-admin or manager.
- **FR-D2** The doctor sees the patients who booked appointments with them for today and for upcoming dates.
- **FR-D3** For a selected patient, the doctor can view the patient's medical history, the visit complaint, uploaded test results, and all past prescriptions issued by any doctor in the clinic.
- **FR-D4** During a consultation, the doctor creates a prescription for the currently selected patient. Each medicine line can be entered as structured fields (name, dose, frequency, duration) or as free text, selected with a toggle on that line.
- **FR-D5** The doctor can print the prescription as a PDF. The header shows the clinic name, the doctor's name and specialty, the patient's name, and the date, followed by the medicines in order. There is no letterhead design.
- **FR-D6** The doctor marks the appointment as Completed. When the appointment is completed, the prescription is saved with the patient's record.
- **FR-D7** A saved prescription can be corrected by the doctor who wrote it for 24 hours after saving. After 24 hours, it is locked.
- **FR-D8** Each doctor sets their own working days and hours, slot length, appointment price, and time off (full days or hour ranges).
- **FR-D9** Doctors cannot view or change their own ratings. (assumed)

### 3.3 Staff (1.1: booking desk, D-278)

- **FR-S1** Staff upload test results for a patient, and can link a result to an appointment. Hidden in 1.1 with the lab results it feeds (D-277, Claude's reading).
- **FR-S2** Staff view the day's appointments for all doctors, with a separate list of Pending bookings.
- **FR-S3** Staff mark a Pending booking as Confirmed after the patient has confirmed by replying in WhatsApp.
- **FR-S4** Staff can mark a booking as Cancelled, or as No-show after the appointment time.
- **FR-S5** Staff cannot view or edit clinical content (medical history, complaints, or prescriptions). (assumed)
- **FR-S6** Staff assign each patient's patient type at registration or booking. When staff change a patient's type, the type discount of that patient's Pending and Confirmed appointments is recalculated; Completed, Cancelled, and No-show appointments keep their snapshot.
- **FR-S7** Staff can set a temporary password for a patient who has forgotten theirs, until WhatsApp password reset is live.

### 3.4 Manager Dashboard and Reports

- **FR-M1** The dashboard shows the number of patients who visited the clinic for a chosen day, month, or date range.
- **FR-M2** The dashboard shows the top-rated doctor in each specialization, ranked by average rating.
- **FR-M3** The dashboard shows patient statistics by patient type: number of visits for each type and each type's share of total visits.
- **FR-M4** The financial report covers completed visits only. For each day, each month, and in total, it shows: gross amount (sum of price snapshots), patient-type discount amount, offer discount amount, and net amount. Hidden in 1.1 (D-276).
- **FR-M5** The manager can generate a detailed daily report and a detailed monthly report with the same measures as above. Hidden in 1.1 (D-276).
- **FR-M6** Every report can be exported as PDF and as Excel. Hidden in 1.1 for the money reports (D-276); the visit statistics and offers report stay.
- **FR-M7** An offers report shows, for each offer, the number of completed visits that used it and the total offer discount given.

### 3.5 Account Administration

- **FR-A1** The super-admin and the manager can create, disable, and reset passwords for doctor, staff, and marketer accounts. Only the super-admin creates manager accounts.
- **FR-A2** The super-admin can define the clinic's specialties and patient types with their discount percentages.

### 3.6 Notifications

- **FR-N1** The system sends a WhatsApp reminder to the patient 24 hours before a confirmed appointment and another 2 hours before it. Reminders are not sent for unconfirmed bookings.
- **FR-N2** Reminders and password reset links use WhatsApp message templates approved by Meta.
- **FR-N3** A reminder that is due when the booking is confirmed (for example, a booking confirmed 10 hours ahead) is skipped for the 24-hour reminder and sent only for the 2-hour reminder.

### 3.7 Offers

- **FR-O1** A marketer creates an offer with: Arabic title, English title, Arabic description, English description, one image, a discount percentage (1 to 90), a start date-time, and an end date-time.
- **FR-O2** Offers are clinic-wide: they apply to every doctor and every specialty.
- **FR-O3** A public offers page, open without login, shows all active offers in the visitor's language. An offer is active when the current time is between its start and end and it has not been removed.
- **FR-O4** Offers are hidden automatically after their end time. No manual action is needed.
- **FR-O5** A marketer can edit an offer only before it starts. After it starts, the marketer can end it early or remove it. Removing an offer hides it immediately; the record is kept for reports.
- **FR-O6** When a patient books, the system applies the active offer with the biggest percentage at the moment of booking. Only one offer applies to a booking.
- **FR-O7** The applied offer and its percentage are stored on the appointment at booking time. Later changes to the offer (ending, removal) do not change existing bookings.
- **FR-O8** The marketer sees a dashboard listing upcoming, active, ended, and removed offers. In 1.1, offers keep all three target types: doctor visit, lab and medicine (D-285).

### 3.8 Money: Paychecks, Money Out and Money In (hidden in 1.1, D-275)

- **FR-P1** The system works out each doctor's paycheck for a clinic day from the completed visits and the fee saved on each visit (BR-18 to BR-21). Staff pay it; the amount is never typed in.
- **FR-P2** Staff pay a doctor's paycheck from the money-out popup on the staff dashboard. Paying it locks it. A locked paycheck cannot be changed, deleted, or paid again (BR-22).
- **FR-P3** Staff record money out under one of the eleven reasons: clinic essentials, utilities, rent, staff salaries or advances, medicine or medical supplies, lab supplies or outside lab fees, equipment repair, refund to patient, patient settlement (the money left over for the patient, such as a balance or an overpayment), taxes, insurance or licences, and other. Each entry logs the date, the staff member, the type, the reason and the amount. "Other" needs a written reason.
- **FR-P4** Staff record other income with a reason. Patient and lab payments taken at the desk count as money in as well.
- **FR-P5** Staff see the cash position for a day: money in, money out, and the net.
- **FR-P6** A doctor sees their own past paychecks, 20 a page, with the appointments and consultations each one covers and its amount. No other doctor's pay is shown.
- **FR-P7** The manager sees doctor paychecks for the dashboard's date range, and a money-out page with totals per type. Clicking a type lists each money out of that type: date, who recorded it, reason and amount.

## 4. Non-Functional Requirements

- **NFR-1 Security.** All traffic uses HTTPS outside local development. Passwords are stored only as salted hashes (argon2). Every API endpoint checks the user's role and clinic.
- **NFR-2 Privacy.** A patient's clinical data is visible only to that patient, to doctors of the same clinic, and to the super-admin for support purposes. (assumed)
- **NFR-3 Audit.** Every creation, change, and view of clinical data is written to an append-only audit log with the user, the time, and the record affected.
- **NFR-4 Immutability.** Prescriptions and medical history records cannot be deleted. Prescriptions become read-only 24 hours after saving.
- **NFR-5 Performance.** Pages load within 2 seconds on a typical connection at the planning load of about 80 bookings per day. The design supports a five-fold increase without structural change.
- **NFR-6 Availability.** The target is 99.5% monthly uptime for the patient site and the API, measured during clinic working hours. This allows about 3.5 hours of downtime a month. Planned maintenance happens outside working hours and is not counted.
- **NFR-7 Localization.** All user interface text is available in Arabic and English. Arabic pages use right-to-left layout. Dates and numbers follow the selected language.
- **NFR-8 Backup.** In production, the database uses Supabase daily backups (Pro plan, 7 days retained). In addition, a nightly logical backup (pg_dump) is stored outside Supabase and retained for 30 days, with the first backup of each month kept for 12 months. A restore is tested once before go-live and then every quarter. Test result files are included in the monthly copy.
- **NFR-9 Multi-clinic readiness.** Every business table includes a clinic identifier, and every query filters by it.
- **NFR-10 Maintainability.** The API is documented with Swagger (OpenAPI), generated from the NestJS code. Business logic has unit tests; each phase is tested manually by the owner.

## 5. Business Rules

- **BR-1** Each patient belongs to exactly one patient type.
- **BR-2** A patient type's discount is a percentage off the doctor's price.
- **BR-3** Each doctor sets their own appointment price.
- **BR-4** An appointment must fall within the doctor's working hours and cannot overlap another non-cancelled appointment with the same doctor.
- **BR-5** Patients can cancel up to 2 hours before the start time. After that, only staff can cancel.
- **BR-6** Appointment statuses and allowed changes:
  - Pending to Confirmed (staff, before the start time, or after it on the same clinic day; D-227)
  - Pending or Confirmed to Cancelled (patient before the deadline, or staff)
  - Confirmed to Completed (doctor, on the clinic's today, once paid; D-223)
  - Completed back to Confirmed (doctor, same clinic day, only if the patient has not rated; D-224)
  - Confirmed to No-show (staff, after the appointment time)
  - Completed, Cancelled, and No-show are final
- **BR-7** A rating of a visit is allowed only after the appointment is Completed. Each appointment can be rated once. A rating of a doctor needs no visit: a signed-in patient can rate an active doctor of the clinic once (D-228).
- **BR-8** A doctor's ranking is the raw average of all star ratings received, with rating count as tie-break. A new doctor with one 5-star rating ranks above an established doctor with a lower average (accepted trade-off; see R-2).
- **BR-9** The financial report counts Completed appointments only. It uses the price, type discount, and offer discount snapshots stored on the appointment, so later price or offer changes do not alter past revenue.
- **BR-10** A prescription can be corrected by its author within 24 hours of saving. After that it is locked.
- **BR-11** Medical history, complaints, and prescriptions cannot be deleted by any user.
- **BR-12** Any doctor in the clinic and the patient can view a patient's past prescriptions.
- **BR-13** Medicines can be entered as structured or free text. Only structured entries count in drug statistics (accepted limit; see R-4).
- **BR-14** Final price = doctor price × (1 − type% ÷ 100) × (1 − offer% ÷ 100). The type discount is applied first, then the offer discount to the result. The final price is rounded to 2 decimal places.
  - Example: price 500 EGP, type 10%, offer 20%: 500 × 0.90 = 450, then 450 × 0.80 = 360 EGP. Type discount amount 50, offer discount amount 90.
- **BR-15** When several offers are active at booking time, only the one with the biggest percentage applies. If two have the same percentage, the one that ends first applies (both give the same price; this only fixes which offer is credited in reports).
- **BR-16** The offer is chosen at the moment of booking, not at the appointment time. An offer that starts after the booking does not apply to it, and an offer that ends before the visit still applies to it.
- **BR-17** Offer end time must be after start time. Offers can overlap in time.
- **BR-18** A visit's doctor fee is saved when the visit is completed and does not change afterwards. The doctor is always paid the full saved fee; offers and patient discounts do not reduce it (D-257).
- **BR-19** A doctor's paycheck counts Completed visits only. A paycheck cannot be paid while one of its visits has no saved fee (D-259).
- **BR-20** Each doctor has one paycheck per clinic day (D-258).
- **BR-21** A visit is paid on the clinic day it starts, unless that day's paycheck was paid before the visit was completed. Then it moves to the next clinic day, and so on (D-266).
- **BR-22** Paying a paycheck locks it. A second payment for the same doctor and day is refused, and a locked paycheck cannot be changed or deleted (D-265).
- **BR-23** Doctor paychecks are paid only through the paycheck payment step, not as a generic money out (D-260).
- **BR-24** Money in is patient payments, lab payments and other income. Money out is change handed back, doctor paychecks and the other money-out reasons. The manager's money-out totals cover money-out entries only, so change handed back is left out there (D-261, D-264).

## 6. Data Model

All tables have `id` (UUID), `created_at`, and `updated_at`. Times are `timestamptz` stored in UTC. Money is `numeric(10,2)`. Percentages are `numeric(5,2)`.

| Entity | Key fields | Notes |
|---|---|---|
| clinics | id, name_ar, name_en, whatsapp_number, timezone | One row for now; scopes all data |
| users | id, clinic_id, role, name, phone, password_hash, is_active | Roles: doctor, staff, manager, marketer, super_admin |
| patients | id, clinic_id, name, phone, password_hash, patient_type_id | Phone is unique within the clinic |
| medical_history_versions | id, clinic_id, patient_id, content, created_by, created_at | Append-only; latest row is the current history |
| patient_types | id, clinic_id, name_ar, name_en, discount_percent | Five seeded types |
| specialties | id, clinic_id, name_ar, name_en | |
| doctors | id, user_id, clinic_id, specialty_id, price, slot_minutes | One doctor profile per doctor user |
| doctor_schedules | id, doctor_id, weekday, start_time, end_time | Weekly working hours |
| doctor_time_off | id, doctor_id, starts_at, ends_at | Full days or hour ranges |
| offers | id, clinic_id, title_ar, title_en, description_ar, description_en, image_path, discount_percent, starts_at, ends_at, removed_at, created_by | Active when now is in [starts_at, ends_at) and removed_at is null |
| appointments | id, clinic_id, doctor_id, patient_id, starts_at, ends_at, status, complaint, price_snapshot, type_discount_percent, offer_id (nullable), offer_discount_percent, final_price, doctor_fee, completed_at | Status values listed in BR-6. Snapshots per BR-9 and BR-14. doctor_fee and completed_at are set when the visit is completed (BR-18, D-266) |
| test_results | id, clinic_id, patient_id, appointment_id, file_path, uploaded_by, uploaded_at | Files in the private Storage bucket |
| prescriptions | id, clinic_id, appointment_id, patient_id, doctor_id, created_at, locked_at | Read-only after 24 hours |
| prescription_items | id, prescription_id, position, entry_type, name, dose, frequency, duration, free_text | entry_type is structured or free_text |
| ratings | id, clinic_id, patient_id, doctor_id, appointment_id (nullable, unique), stars (1 to 5), created_at | One per appointment; or, with no appointment, one per patient and doctor (D-228) |
| refresh_tokens | id, subject_type, subject_id, token_hash, expires_at, revoked_at | For session renewal and logout |
| password_reset_tokens | id, patient_id, token_hash, expires_at, used_at | 15 minutes, single use |
| notifications | id, clinic_id, appointment_id, kind (reminder_24h, reminder_2h, password_reset), scheduled_for, sent_at, status, retry_count, last_error | Drives WhatsApp messages |
| money_entries | id, clinic_id, direction (in or out), category, entry_date, amount, reason, related_user_id, visit_count, appointment_visits, consultation_visits, created_by_user_id, is_locked, locked_at, locked_by_user_id | Doctor paychecks are category doctor_paycheck, one per doctor per day. A locked row cannot be changed or deleted (D-256, D-258, D-263, D-265) |
| audit_log | id, clinic_id, actor_type, actor_id, action, table_name, record_id, at | Append-only |

Discount amounts in reports are derived from the snapshots: type discount amount = price_snapshot × type% ÷ 100; offer discount amount = (price_snapshot − type discount amount) × offer% ÷ 100.

## 7. Technical Specification

### 7.1 Stack and Repository Layout

| Area | Choice |
|---|---|
| Repository | One repository with `/backend` and `/frontend`. Package manager: npm (workspaces) |
| Backend | NestJS (TypeScript), REST API, Swagger docs at `/api/docs` |
| Database access | Prisma ORM; schema and migrations live in code (`prisma migrate`). Raw SQL migrations for the exclusion constraint, triggers, views, and RLS |
| Frontend | Two Next.js apps (App Router, TypeScript): `/frontend/patient` (patient site) and `/frontend/dashboard` (staff dashboard for doctors, staff, manager, marketer, super-admin) |
| UI | Tailwind CSS and shadcn/ui; next-intl for Arabic and English with RTL |
| Database and files | Supabase PostgreSQL and Supabase Storage |
| Scheduler | @nestjs/schedule cron job inside the backend |
| PDF | Server-side HTML-to-PDF with headless Chromium (Puppeteer), so Arabic text and RTL render correctly |
| Excel | exceljs |
| Tests | Unit tests only (Jest) for backend business logic; manual testing by the owner after each phase |
| Environments | Local only for now |

```
clinic-reservation/
  backend/            NestJS API, Prisma schema and migrations
  frontend/
    patient/          Next.js patient site
    dashboard/        Next.js staff dashboard
  docs/               SRS, decisions, plan, Supabase setup
```

### 7.2 Architecture

- **Backend modules:** auth, clinics, accounts, patients, medical-history, doctors, schedules, availability, appointments, prescriptions, ratings, test-results, offers, notifications, reports, audit.
- **Database:** Only the NestJS backend connects to the database, through Prisma. Browsers never connect to the database or to Supabase directly.
- **File storage:** Test results are in a private bucket and served through short-lived signed URLs issued by the backend after an access check. Offer images are in a public bucket, since they are marketing content.
- **Scheduler:** A NestJS cron job reads the notifications table every minute and sends due messages. Retries use a status field and a retry count.
- **WhatsApp:** Handoff links use the wa.me format and work without a Meta account. Reminders and reset links use the WhatsApp Business Cloud API with approved templates.

### 7.3 Authentication and Authorization

- NestJS issues short-lived access tokens (JWT, 15 minutes) after password login, and refresh tokens (30 days, rotated on use) stored in HTTP-only cookies.
- Patients and clinic users log in through separate endpoints and apps.
- Password reset: the backend issues a single-use reset token valid for 15 minutes and sends the link through an approved WhatsApp template (FR-P13). Until then, staff set a temporary password (FR-S7).
- Role-based guards check the role and clinic of the caller on every endpoint.
- Patients see only their own records. Doctors see records of patients who have an appointment with them, plus the prescription history described in BR-12. Marketers see only offers.
- Supabase Row Level Security is enabled on every table with no policies, so the Supabase Data API cannot read any table. The backend connects as the database owner and is not affected.

### 7.4 Preventing Double Booking

- The database enforces no overlapping appointments for the same doctor using a PostgreSQL exclusion constraint on the time range (with the btree_gist extension), filtered to statuses other than Cancelled.
- Booking runs in a transaction that locks the doctor's row, so two patients cannot book the same slot at the same moment.
- The API checks that the slot is inside the doctor's schedule and outside time off before inserting. Both checks run inside the transaction.

### 7.5 Availability Calculation

- Available slots for a date are computed as: working window from doctor_schedules, minus doctor_time_off, minus existing non-cancelled appointments, split into slots of the doctor's slot_minutes. Past slots are excluded.
- Dates with no working window are not returned, so the patient interface never offers them.

### 7.6 Pricing and Offers

- At booking, inside the booking transaction, the backend reads the doctor's price, the patient type's discount, and the active offers. It picks the offer with the biggest percentage (BR-15), computes the final price (BR-14), and stores all snapshots on the appointment.
- A pricing function is shared by the booking endpoint and the price preview endpoint, so the patient sees exactly what is stored.
- Active offers are selected with `starts_at <= now() < ends_at AND removed_at IS NULL`. No job is needed to hide ended offers.
- When staff change a patient's type, the backend recalculates `type_discount_percent` and `final_price` of that patient's Pending and Confirmed appointments, keeping the offer snapshot (FR-S6).
- Offer images are uploaded through the backend to the public `offer-images` bucket; JPEG, PNG or WebP, at most 2 MB.

### 7.7 Prescription Immutability

- Each prescription stores created_at. Edits are allowed when the current time is less than created_at plus 24 hours and the caller is the author.
- A PostgreSQL trigger rejects any UPDATE on a prescription row once it is older than 24 hours, and rejects every DELETE on prescriptions, prescription_items, medical_history_versions, and audit_log.
- The API returns a clear message when an edit is refused.

### 7.8 Ratings and Ranking

- A database view computes each doctor's average stars and rating count from the ratings table. Visit ratings and doctor ratings (no visit) both count (D-228).
- Doctor lists are ordered by average stars descending, then by rating count descending as a tie-break.
- After login, the patient site asks the API for completed appointments with no rating, and shows the popup until a rating is saved.

### 7.9 Reports

- Daily and monthly reports are computed by SQL views and functions over completed appointments.
- Per visit: gross = price_snapshot; type discount = gross × type% ÷ 100; offer discount = (gross − type discount) × offer% ÷ 100; net = final_price.
- Exports: PDF generated on the server, and Excel generated with exceljs. Both are produced from the same query result to keep figures identical.

### 7.10 Prescription Printing and Audit

- Prescriptions are rendered on the server as PDF with a plain header: clinic name, doctor's name and specialty, patient's name, and date, then the medicines in order. Reprinting regenerates the PDF from the stored (or locked) data.
- The backend writes an audit entry for each create, update, and view of clinical records. Application logs are kept separately and contain no health data.

### 7.11 WhatsApp Integration Phasing

- **Available now:** wa.me handoff links (FR-P5).
- **Later, once the clinic has a Meta Business account, a WhatsApp Business phone number, and approved templates:** reminders (FR-N1) and password reset links (FR-P13). The notifications table and the sending service are built behind an interface, so the provider can be swapped or mocked in development.

### 7.12 Hosting

- **Now:** everything runs locally against a Supabase project.
- **Later:** the two Next.js apps go to Vercel. The NestJS backend needs an always-on host, because the reminder cron job runs every minute and Vercel functions are not always-on. Candidates are Railway, Render, or Fly.io in an EU region near the database. The final choice is made in the go-live phase.

### 7.13 Supabase Region and Data Protection

- Recommended region: Frankfurt (eu-central-1), the closest Supabase region to Egypt with good latency.
- Egypt's Personal Data Protection Law (Law 151 of 2020) treats health data as sensitive and restricts transferring personal data outside Egypt without a licence or permit from the Personal Data Protection Centre. Before real patient data is stored, the clinic should get legal advice on whether a permit is needed for hosting in Frankfurt. This is a go-live blocker, not a development blocker; development uses test data only.
- The step-by-step Supabase setup is in [supabase-setup.md](supabase-setup.md).

### 7.14 Key API Endpoints

In version 1.1, the hide switch does not change the API routes. Hidden features are hidden in the app and at their page URLs only (D-286).

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | /auth/patients/register | Public | Register a patient |
| POST | /auth/patients/login | Public | Patient login |
| POST | /auth/staff/login | Public | Clinic user login |
| POST | /auth/refresh | All | Renew the access token |
| POST | /auth/logout | All | Revoke the refresh token |
| POST | /auth/patients/password-reset/request | Public | Send a reset link by WhatsApp (late phase) |
| POST | /auth/patients/password-reset/confirm | Public | Set a new password with the reset token (late phase) |
| GET | /doctors | Public, Patient | List doctors ordered by rating |
| GET | /doctors/:id/availability?date= | Patient | Available slots for a date |
| GET | /offers/active | Public | Active offers for the offers page |
| GET | /appointments/price-preview?doctorId= | Patient | Price breakdown with type and offer discounts |
| POST | /appointments | Patient | Book an appointment (returns the WhatsApp handoff link) |
| POST | /appointments/:id/cancel | Patient | Cancel before the deadline |
| GET | /me/appointments | Patient | Own appointments |
| GET | /me/prescriptions | Patient | Own prescriptions |
| GET, PUT | /me/medical-history | Patient | Read or update own medical history |
| GET | /me/pending-ratings | Patient | Completed visits not yet rated |
| POST | /ratings | Patient | Rate a completed appointment (`appointmentId`) or a doctor without a visit (`doctorId`, D-228). Send exactly one |
| GET | /doctor/appointments?date= | Doctor | Booked patients for a date |
| GET | /doctor/patients/:id | Doctor | Patient history, complaints, tests, prescriptions |
| POST, PUT | /doctor/appointments/:id/prescription | Doctor | Create or correct a prescription |
| POST | /doctor/appointments/:id/complete | Doctor | Mark completed |
| PUT | /doctor/profile, /doctor/schedule, /doctor/time-off | Doctor | Price, slot length, schedule, time off |
| GET | /prescriptions/:id/pdf | Doctor, Patient | Printable prescription |
| GET | /staff/appointments?date=&status= | Staff | Day's appointments and pending list |
| POST | /staff/appointments/:id/confirm, /cancel, /no-show | Staff | Change booking status |
| PUT | /staff/patients/:id/type | Staff | Assign patient type (recalculates open bookings) |
| POST | /staff/patients/:id/temporary-password | Staff | Set a temporary password |
| POST | /staff/test-results | Staff | Upload test results |
| GET | /marketer/offers | Marketer | List all offers by state |
| POST | /marketer/offers | Marketer | Create an offer (with image) |
| PUT | /marketer/offers/:id | Marketer | Edit before start |
| POST | /marketer/offers/:id/end | Marketer | End an active offer now |
| DELETE | /marketer/offers/:id | Marketer | Remove (soft delete, sets removed_at) |
| GET | /manager/dashboard?from=&to= | Manager | Visits, top doctors, patient-type stats |
| GET | /manager/reports/daily?date= | Manager | Daily report |
| GET | /manager/reports/monthly?month= | Manager | Monthly report |
| GET | /manager/reports/offers?from=&to= | Manager | Offer usage and discount |
| GET | /manager/reports/:type/export?format= | Manager | Export as PDF or Excel |
| POST | /admin/accounts | Super-admin, Manager | Create doctor, staff, or marketer account (manager only by super-admin) |
| PUT | /admin/specialties, /admin/patient-types | Super-admin | Clinic setup |
| POST | /money/out | Staff | Record a money out (not a doctor paycheck) |
| POST | /money/in | Staff | Record other income with a reason |
| GET | /money/doctor-paychecks?date= | Staff, Manager, Super-admin | Computed paychecks for a day, with any paid one |
| POST | /money/doctor-paychecks/confirm | Staff | Pay a doctor's paycheck for a day (locks it) |
| GET | /money/cash-position?date= | Staff, Manager, Super-admin | Money in, money out and net for a day |
| GET | /doctor/paychecks?page=&pageSize= | Doctor | Own past paychecks |
| GET | /manager/money/paychecks?from=&to= | Manager, Super-admin | Doctor paychecks in a range |
| GET | /manager/money/out-totals?from=&to= | Manager, Super-admin | Money out totals per type |
| GET | /manager/money/out-entries?from=&to=&category= | Manager, Super-admin | Money out of one type, up to 500 rows |

## 8. Risks

| ID | Risk | Impact | Mitigation |
|---|---|---|---|
| R-1 | Phone numbers are not verified at registration, so someone could register with another person's number | Wrong person receives reminders and sees the account; privacy exposure | Accepted by owner for this version. Add a one-time code later without changing the data model |
| R-2 | Raw average ranking favours new doctors with few ratings | Ranking may not reflect experience | Accepted by owner. Rating count is the tie-break; a minimum count can be added later |
| R-3 | No Meta account yet; WhatsApp template approval can take days | Reminders and reset links launch late | Built in a late phase; staff temporary password covers resets meanwhile; submit templates early |
| R-4 | Free-text medicines are excluded from drug statistics | Medicine reports are incomplete | Structured entry encouraged; reports state the limit |
| R-5 | Patients send the WhatsApp message but staff do not confirm | Bookings stay Pending | Pending list on the staff dashboard |
| R-6 | Health data hosted outside Egypt may need a PDPL permit | Launch delay or legal exposure | Legal advice before go-live; development uses test data only |
| R-7 | Overlapping offers confuse patients about which one applies | Complaints at the desk | The price breakdown names the applied offer before booking |

## 9. Open Items

| ID | Question | Status |
|---|---|---|
| O-1 | How is a forgotten password recovered? | Resolved: WhatsApp reset link; staff temporary password until then |
| O-2 | Who assigns a patient type? | Resolved: staff at registration or booking |
| O-3 | Supabase region and in-country requirement | Resolved: Frankfurt recommended; PDPL legal check before go-live (7.13) |
| O-4 | Letterhead for printed prescriptions | Resolved: no letterhead; plain header (FR-D5) |
| O-5 | Can staff see clinical records? | Resolved: no (FR-S5) |
| O-6 | Who marks a no-show, and when? | Resolved: staff, after the appointment time |
| O-7 | Is the price snapshot taken at booking time? | Resolved: yes, with type and offer percentages (BR-9) |
| O-8 | Time off in full days or hours? | Resolved: both |
| O-9 | Hosting | Resolved: local now; Vercel for Next.js and an always-on host for NestJS later (7.12) |
| O-10 | Are ratings editable? | Resolved: no |
| O-11 | Uptime target and backup retention | Resolved: NFR-6 and NFR-8 |
| O-12 | Production host for NestJS | Open: chosen in the go-live phase |
| O-13 | Is a PDPL permit needed for hosting in Frankfurt? | Open: clinic's legal advisor, before go-live |
| O-14 | What is patient settlement, and is it a money out reason? | Resolved: paying the patient the money left over for them, such as a balance or an overpayment. It is its own money out reason (D-268, D-271) |
| O-15 | Should the home page money tiles match the cash position? | Resolved: yes. The tiles use the cash position figures (D-270) |
| O-16 | Should change handed back count in the manager's money-out totals? | Resolved: no. Change stays out of the manager's totals, which cover money out entries only (D-269, BR-24) |
| O-17 | What happens to a visit completed after its day's paycheck was paid? | Resolved: it rolls into the next clinic day's paycheck (BR-21, D-266) |
| O-18 | Should visit statistics (FR-M1 to FR-M3) also be hidden? Ziad wrote "remove any thing related with the payment and stats" | Resolved: visit statistics stay; only money statistics are hidden (D-276, D-284) |
| O-19 | What does "manage patient times" cover beyond the current staff screen? Is changing an existing booking's time in scope? | Resolved: yes, changing an existing booking's time is in scope for the staff booking desk (D-287) |
| O-20 | What are the patient refinements for 1.1? | Resolved: ziad's list is in the three cards V1.1-5a to 5c (D-288) |
| O-21 | Are the lab and medicine offer types hidden in 1.1, and are the API routes off too? | Resolved: no to both. Offers keep all three target types (D-285). The API routes are not switched off (D-286) |

## 10. Acceptance Criteria

- A booking for a date outside the doctor's working days is rejected, both in the interface and through the API.
- Two patients cannot book the same doctor in the same slot; the second request fails cleanly.
- After a booking is saved, the patient is taken to WhatsApp with the prefilled message containing patient name, doctor, date, time, and final price.
- A patient cancelling 1 hour before the appointment is refused; cancelling 3 hours before succeeds.
- A completed appointment triggers the rating popup on the patient's next login, and the popup repeats until a rating is saved.
- A prescription can be corrected at 23 hours after saving and cannot be corrected at 25 hours.
- A prescription cannot be deleted by any user.
- The printed prescription shows clinic name, doctor, patient, date, and medicines.
- The financial report for a day shows gross, type discount, offer discount, and net, and matches the exported PDF and Excel files.
- Reminders are sent 24 hours and 2 hours before a confirmed appointment, and are not sent for unconfirmed ones.
- Arabic and English interfaces show all screens, with right-to-left layout in Arabic.
- A password reset link works once and stops working after 15 minutes.
- **Offers:**
  - An offer appears on the public offers page at its start time and disappears at its end time without manual action.
  - A removed offer disappears from the offers page immediately, and still appears in the offers report.
  - With a 500 EGP doctor price, a 10% patient type, and an active 20% offer, the booking's final price is 360 EGP, and the report shows 50 EGP type discount and 90 EGP offer discount.
  - With active offers of 10% and 25%, a new booking gets 25%, and only that offer is credited.
  - A booking made during an offer keeps its offer discount after the offer ends or is removed.
  - A booking made before an offer starts does not get the offer.
  - A marketer can edit an offer before it starts and cannot edit it after it starts.
  - The price shown to the patient before booking equals the final price stored on the appointment.
  - A marketer cannot open any screen or endpoint outside offers.
- **Money:**
  - Paying a doctor's paycheck for a day locks it. Paying the same doctor for that day again is refused.
  - A visit completed after its day's paycheck was paid appears in the next day's paycheck, and the paid paycheck does not change.
  - A paycheck total equals the saved fees of that day's completed visits, and later price or offer changes do not change it.
  - A doctor sees only their own paychecks.
  - The manager's money-out page totals match the money-out entries of the same dates, and clicking a type lists them.
