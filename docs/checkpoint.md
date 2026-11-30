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

### Phase 0, card 0.2: Database connection and base schema. In progress
- Next step: Prisma schema, raw SQL migration (btree_gist, RLS on every table), Prisma service, `GET /health`, seed script.
