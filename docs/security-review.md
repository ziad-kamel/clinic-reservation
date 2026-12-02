# Security review (card 9.1)

Checked on 2 Dec 2026, on branch `claude/phase9-security-review`. Decisions: D-203.

## 1. Role and clinic checks, every controller

Every route needs a signed-in subject (the global JWT guard) unless it is marked `@Public()`. Routes with `@Roles(...)` also need the staff role (D-132, D-136). Routes without `@Roles` are for patients, and their service rejects any other subject type, then uses the subject's own id. Every query is scoped to `clinicId` from the token.

| Controller | Who may call | How it is enforced |
|---|---|---|
| auth | Public: sign-in, register, refresh, logout. `me` for any signed-in subject | Login and register are rate limited (section 2) |
| health | Public | Returns only status |
| doctors (list, schedule) | super-admin, manager | `@Roles` |
| doctor-browse | Public | Lists bookable doctors and free slots only |
| doctor-availability, doctor-workspace | doctor | `@Roles('doctor')`; service loads the doctor's own record |
| prescriptions (write and list) | doctor | `@Roles('doctor')`; service checks the doctor has a visit with the patient |
| prescription PDF | doctor with a visit, or the patient | Service checks author or patient (`prescriptions.service.ts`, `pdf`) |
| medical-history (`me`) | patient | Service: `subjectType !== 'patient'` refused |
| appointments (price preview, book), `me/appointments`, cancel | patient | Service: `subjectType !== 'patient'` refused; cancel checks the patient owns the visit |
| ratings (`me/pending-ratings`, rate) | patient | Service: `subjectType !== 'patient'` refused |
| staff patients, staff appointments, test results | staff | `@Roles('staff')` |
| accounts, specialties, patient types | super-admin, manager | `@Roles` |
| offers (marketer) | marketer | `@Roles('marketer')` |
| public offers | Public | Active offers only, public fields only (D-191) |
| reports and report exports | super-admin, manager | `@Roles` (D-198, D-200) |

Result: no gaps found. Patient-only routes that have no `@Roles` are protected in the service, so a staff token is refused there too. A test for each would be a good follow-up.

## 2. Rate limits

- Sign-in (staff and patient): 10 attempts a minute per address (`auth.controller.ts`, `@nestjs/throttler` 6.8.0).
- Patient registration: 5 a minute per address.
- Password reset: **not yet**. The reset endpoints come with card 8.4, which is deferred (D-202). Add the limit with them.
- Behind a hosting proxy, every user shares the proxy's address. Set `TRUST_PROXY_HOPS` to the number of proxies in front of the API, once the host is chosen (card 9.3).

## 3. Security headers and cookies

- Helmet 8.3.0 on every response. Content security policy is off, because Swagger UI needs inline scripts, and the API serves JSON, PDFs and Swagger only. Cross-origin reads are allowed, because the two apps call the API.
- Auth cookies: HTTP-only, `SameSite=Lax`, `Secure` in production (`auth.controller.ts`, `isProduction`).
- **Open for card 9.3:** `SameSite=Lax` cookies are not sent on cross-site requests. If the patient site and the API are on different sites (for example, two unrelated hosting domains), the cookies will not be sent. Put the apps and the API on one domain (for example, `app.clinic.example` and `api.clinic.example`), or change to `SameSite=None; Secure` in production. Decide with the custom domains.

## 4. npm audit

- Production dependencies: 3 high and 2 moderate.
- The 3 high are Prisma's config package and its `effect` dependency (ReDoS in a template-literal regex). Prisma 7.10.1 is the latest 7.x and pins `effect` 3.20.0 exactly, which is affected. The fixed `effect` (3.22.1 or later) cannot be forced in through an override (npm reports it invalid). `npm audit`'s own fix is a downgrade of Prisma to 6.12, which is not acceptable. This code runs in the Prisma CLI for config, not in request handling. Accepted for now (D-203). Re-check each Prisma release.
- Moderate: `exceljs` 4.4.0 depends on `uuid` 8.x (buffer bounds check in v3/v5/v6 when a buffer is passed). exceljs does not pass a buffer to uuid v3/v5/v6. Accepted for now (D-203). The latest exceljs is 4.4.0, so there is no fix to move to.
- Development only: `@nestjs/cli`, `jest` (moderate). Not in the production build.
