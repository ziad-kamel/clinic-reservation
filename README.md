# Clinic Reservation System

Reservation and scheduling system for a clinic: a patient website, a staff and doctor dashboard, and one API that serves both. Requirements are in [docs/SRS.md](docs/SRS.md), decisions in [docs/decisions.md](docs/decisions.md), and the build plan in [docs/plan.md](docs/plan.md).

## Layout

```
backend/              NestJS API (port 4000), Swagger at /api/docs
frontend/patient/     Next.js patient website (port 3000)
frontend/dashboard/   Next.js staff, doctor and manager dashboard (port 3001)
docs/                 SRS, decisions log, Supabase setup, development plan
```

npm workspaces run everything from the repository root.

## Prerequisites

- Node.js 22 or newer and npm 10 or newer
- A Supabase development project set up as described in [docs/supabase-setup.md](docs/supabase-setup.md)

## Setup

```bash
npm install
cp backend/.env.example backend/.env
cp frontend/patient/.env.example frontend/patient/.env.local
cp frontend/dashboard/.env.example frontend/dashboard/.env.local
```

Fill in `backend/.env` with the values from the Supabase setup. Never commit any `.env` file. The examples are the only env files in git.

## Run

```bash
npm run dev      # API, patient site and dashboard together
```

- Patient site: http://localhost:3000
- Dashboard: http://localhost:3001
- API: http://localhost:4000
- Swagger: http://localhost:4000/api/docs

The API refuses to start if a required environment variable is missing or invalid.

## Scripts

| Command          | What it does                                          |
| ---------------- | ----------------------------------------------------- |
| `npm run dev`    | Starts all three apps in watch mode                   |
| `npm run build`  | Builds the API and both frontends                     |
| `npm test`       | Runs unit tests (Jest in the backend)                 |
| `npm run lint`   | Runs ESLint in every workspace with the shared config |
| `npm run format` | Formats the repository with Prettier                  |

## Conventions

- One pull request per feature. Decisions go in `docs/decisions.md`.
- Every business table carries `clinic_id`.
- Arabic and English interfaces, with right-to-left layout for Arabic.
