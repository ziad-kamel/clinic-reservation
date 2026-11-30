# Supabase Setup Checklist

ziad sets up Supabase by hand (decision D-96). Nothing in the code creates Supabase projects, buckets or keys. Work through this list once for the **development** project now, and again for a separate **production** project before go-live.

Supabase changes its dashboard often. If a menu name below has moved, look for the same setting by name, or use the **Connect** button at the top of the project dashboard, which always shows the connection strings.

## 1. Create the project

- [ ] Sign in at https://supabase.com/dashboard and create an organization (for example "Clinic").
- [ ] Create a new project:
  - Name: `clinic-reservation-dev` (later `clinic-reservation-prod`).
  - Database password: generate a strong one and save it in your password manager. You need it for the connection strings. Avoid `@ : / ? #` characters, or URL-encode them in the connection strings.
  - Region: **Central EU (Frankfurt), eu-central-1** (decision D-97).
  - Plan: Free is fine for development. Production needs **Pro** for daily backups (NFR-8), and because Free projects pause after a week without activity.
- [ ] Wait until the project status is healthy.

> **Data protection note.** Egypt's Personal Data Protection Law (151/2020) treats health data as sensitive and restricts sending personal data abroad without a permit from the Personal Data Protection Centre. Use **test data only** in development. Before real patient data goes into the production project in Frankfurt, the clinic should confirm with a lawyer whether a permit is needed (open item O-13).

## 2. Turn off what we don't use

The NestJS backend is the only thing that talks to Supabase. We don't use Supabase Auth or the auto-generated Data API.

- [ ] **Authentication → Sign In / Providers:** turn off "Allow new users to sign up". Our own backend handles all logins; this stops anyone creating Supabase Auth users with the public key.
- [ ] **Project Settings → Data API:** either turn the Data API off, or remove `public` from the exposed schemas. (RLS below also blocks it, so this is a second layer.)

## 3. Enable extensions

- [ ] **Database → Extensions:** enable **btree_gist** (schema `extensions`). It powers the "no double booking" exclusion constraint (SRS 7.4).
- [ ] Check that **pgcrypto** is enabled (it is by default). It is used for `gen_random_uuid()`.

The first Prisma migration also runs `CREATE EXTENSION IF NOT EXISTS btree_gist`, so this step is a safety check; it is harmless if both happen.

## 4. Create the storage buckets

**Storage → New bucket**, twice:

| Bucket | Public? | File size limit | Allowed MIME types | Used for |
|---|---|---|---|---|
| `test-results` | **No (private)** | 10 MB | `application/pdf, image/jpeg, image/png` | Patient test results. Served only through short-lived signed URLs from the backend |
| `offer-images` | Yes (public) | 2 MB | `image/jpeg, image/png, image/webp` | Offer images on the public offers page |

- [ ] Create `test-results` as **private**.
- [ ] Create `offer-images` as **public**.
- [ ] Do **not** add storage policies. The backend uploads with the secret key, which bypasses them, and no browser uploads directly.

## 5. Collect keys and connection strings

Open the **Connect** button (top of the project dashboard) and **Project Settings → API Keys**.

| Value | Where to find it | Goes in |
|---|---|---|
| Project URL (`https://<project-ref>.supabase.co`) | Project Settings → Data API, or Connect | `backend/.env` → `SUPABASE_URL` |
| Secret key (`sb_secret_...`) or, on older projects, the legacy `service_role` key | Project Settings → API Keys | `backend/.env` → `SUPABASE_SECRET_KEY` |
| Publishable key (`sb_publishable_...`) / legacy `anon` key | Project Settings → API Keys | **Not used.** Don't copy it anywhere |
| Transaction pooler string (port **6543**) | Connect → ORMs → Prisma, or Connection string → Transaction pooler | `backend/.env` → `DATABASE_URL` |
| Session pooler string (port **5432** on `pooler.supabase.com`) | Connect → Connection string → Session pooler | `backend/.env` → `DIRECT_URL` |

Why two database strings: Prisma uses the **pooled** one (`DATABASE_URL`) while the app runs, and the **direct/session** one (`DIRECT_URL`) for `prisma migrate`, which needs a real session. The truly direct host (`db.<project-ref>.supabase.co:5432`) works only over IPv6 unless you buy the IPv4 add-on, so the session pooler is the safe choice for `DIRECT_URL` on most home networks.

- [ ] Copy the five values above into your password manager.
- [ ] **Never** put the secret key or database password in a frontend `.env`, in Git, or in a screenshot.

## 6. Fill in the .env files

Each folder has a committed `.env.example`. Copy it and fill in the real values. `.env` files are git-ignored.

### `backend/.env`

```dotenv
# Database (Prisma)
DATABASE_URL="postgresql://postgres.<project-ref>:<db-password>@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5"
DIRECT_URL="postgresql://postgres.<project-ref>:<db-password>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres"

# Supabase Storage (server only)
SUPABASE_URL="https://<project-ref>.supabase.co"
SUPABASE_SECRET_KEY="sb_secret_..."
STORAGE_BUCKET_TEST_RESULTS="test-results"
STORAGE_BUCKET_OFFER_IMAGES="offer-images"

# Auth (generate each with: openssl rand -base64 48)
JWT_ACCESS_SECRET="..."
JWT_REFRESH_SECRET="..."

# App
CLINIC_TIMEZONE="Africa/Cairo"
PATIENT_APP_URL="http://localhost:3000"
DASHBOARD_APP_URL="http://localhost:3001"
PORT=4000

# WhatsApp Cloud API (late phase; leave empty until the Meta account exists)
WHATSAPP_PROVIDER="mock"
WHATSAPP_PHONE_NUMBER_ID=""
WHATSAPP_ACCESS_TOKEN=""
```

Copy the host part of the pooler strings exactly as the dashboard shows it; `aws-0-eu-central-1` above is an example and may differ for your project.

### `frontend/patient/.env.local` and `frontend/dashboard/.env.local`

```dotenv
NEXT_PUBLIC_API_URL="http://localhost:4000"
```

The frontends need no Supabase keys. Offer image URLs come from the backend.

## 7. Row Level Security (RLS)

- The backend connects as the `postgres` role through Prisma, which bypasses RLS. So RLS does not affect the app.
- Our migrations turn RLS **on** for every table in `public` and add **no policies**. That means the public and authenticated roles of the Data API can read nothing, even if the Data API were re-enabled by mistake.
- [ ] After the first migration runs, open **Advisors → Security Advisor** and check there are no "RLS disabled" warnings. Send any warning to Claude.
- [ ] If you ever add a table by hand in the dashboard, enable RLS on it too (it's a toggle on the table).

## 8. Before go-live (production project only)

- [ ] Upgrade the production project to **Pro** (daily backups, 7 days retained).
- [ ] Set up the nightly `pg_dump` to storage outside Supabase (covered in the go-live phase of [plan.md](plan.md)).
- [ ] Do one test restore into a scratch project.
- [ ] Confirm the PDPL legal question (open item O-13).
- [ ] Use a different database password and different JWT secrets from development.
