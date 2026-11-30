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

### Phase 0, card 0.2: Database connection and base schema. Done (PR open, see below)
- Prisma 7 with the pg driver adapter. `DATABASE_URL` (pooled) for the app, `DIRECT_URL` (session) for migrate and seed. Config in `backend/prisma.config.ts`.
- Models: clinics, users (roles: super_admin, manager, doctor, staff, marketer), specialties, patient_types, patients. UUID ids, created_at and updated_at, clinic_id on every business table.
- Migrations: `20261130175029_base_schema` (Prisma) and `20261130235959_rls_and_extensions` (raw SQL: btree_gist, RLS on every public table, no policies).
- Seed (`npm run db:seed -w @clinic/backend`): one clinic, one super-admin, five patient types at 0%, four sample specialties. Idempotent.
- `GET /health` checks the database: 200 when up, 503 when down.
- Tested against a local Postgres 16: migrations, seed run twice, health up and down, Swagger. Not yet run against the Supabase dev project; that happens when ziad runs `db:deploy` with the real `DIRECT_URL`.
- Open for card 0.3: no password hash yet on users or patients, so the seeded super-admin cannot log in until 0.3 adds it.

### Next step: card 0.3 Authentication and roles (not started; waiting for ziad's go-ahead)
- Add `password_hash` to users and patients, argon2 hashing, login and refresh endpoints, refresh_tokens table, role guard. Then set the super-admin password from the seed.
