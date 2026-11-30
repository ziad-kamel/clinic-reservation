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

### Next step: card 0.5 Frontend shells, i18n and RTL (waiting for ziad's go-ahead)
- Next-intl with ar and en, RTL, API client with refresh on 401, patient header and footer, login pages, dashboard menu per role.
