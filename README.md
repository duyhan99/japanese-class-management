# Japanese Class Management System

Responsive web app for one Japanese-language teacher in Huế: classes, enrollment, schedules, attendance, monthly tuition and payments. Teacher and Student roles. UI in Vietnamese.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript strict · Tailwind CSS v4 · shadcn/ui · Zod · Supabase (PostgreSQL, Auth, Storage) · Vitest · pgTAP · Playwright · GitHub Actions. Hosting: Netlify Free + Supabase Free.

Status: **Phase 2 — Authentication, profiles, RBAC.** See [`docs/`](docs/README.md) for the plan, decisions and ADRs, and [`CLAUDE.md`](CLAUDE.md) for the working rules.

## Prerequisites

- Node.js **22.12+** and npm
- Docker Desktop (or another Docker engine) running — for the local Supabase stack
- Git

The Supabase CLI is a dev dependency; use it via `npx supabase …`.

## Local setup (AC1.1)

```bash
git clone https://github.com/duyhan99/japanese-class-management.git
cd japanese-class-management
npm install                      # first time also creates package-lock.json — commit it
npx supabase start               # starts Postgres, Auth, API, Studio; applies migrations + seed
cp .env.example .env.local       # then paste the keys printed by `npx supabase status`
npm run dev                      # http://localhost:3000
```

`.env.local` values from `npx supabase status`:

| Variable                               | Value from `supabase status`                           |
| -------------------------------------- | ------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`             | API URL (`http://127.0.0.1:54321`)                     |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (older CLI: anon key)                  |
| `SUPABASE_SECRET_KEY`                  | Secret key (older CLI: service_role key) — server only |

Public sign-up is disabled (OD-14: the teacher creates accounts). The local database is seeded with test accounts, all with the password `MatKhau-Local-2026` (local only):

| Email                                            | Role            | Lands on       |
| ------------------------------------------------ | --------------- | -------------- |
| `co.giao@example.com`                            | teacher         | `/t`           |
| `hocvien.a@example.com`, `hocvien.b@example.com` | student         | `/s`           |
| `hocvien.nghi@example.com`                       | student, locked | cannot sign in |

The teacher creates student accounts on **Học viên** (`/t/students`): each new account gets a temporary password shown once, and the student must set a new password at first sign-in.

Local auth emails (password reset, invites) land in the local mail UI — its URL is printed by `npx supabase status`.

## Commands

| Command                           | What it does                                                              |
| --------------------------------- | ------------------------------------------------------------------------- |
| `npm run dev`                     | Next.js dev server                                                        |
| `npm run build` / `npm start`     | Production build / serve                                                  |
| `npm run lint`                    | ESLint (includes time-zone and secret-key guard rules)                    |
| `npm run format` / `format:check` | Prettier                                                                  |
| `npm run typecheck`               | `tsc --noEmit`                                                            |
| `npm test`                        | Vitest unit tests                                                         |
| `npm run test:tz`                 | Unit tests under `TZ=UTC`, `America/New_York`, `Asia/Ho_Chi_Minh` (AC1.3) |
| `npm run test:db`                 | pgTAP tests (`supabase test db`; stack must be running)                   |
| `npm run test:e2e`                | Playwright smoke tests (first time: `npx playwright install chromium`)    |
| `npm run check:bundle`            | After `build`: fail if a secret is in the client bundle (AC1.4)           |
| `npm run db:reset`                | Recreate local DB from migrations + `seed.sql`                            |
| `npm run db:types`                | Regenerate `src/types/database.ts`                                        |

## Project layout

```text
src/
  app/                 # routes: (auth)/login, (auth)/change-password, (teacher)/t/*, (student)/s/*
  proxy.ts             # Next.js 16 proxy: session refresh + coarse gating (not a security boundary)
  features/<domain>/   # actions.ts · queries.ts · schemas.ts · logic.ts (pure) · components/
  lib/time.ts          # business time zone Asia/Ho_Chi_Minh — all date logic goes here
  lib/money.ts         # integer VND (bigint), 1.500.000 ₫
  lib/i18n/vi.ts       # Vietnamese UI strings
  lib/supabase/        # server.ts · client.ts · proxy.ts · admin.ts (secret key, server-only)
supabase/
  migrations/          # forward-only SQL, reviewed in PR
  tests/database/      # pgTAP (constraints, functions, RLS matrix)
  seed.sql             # synthetic dev data only
tests/unit, tests/e2e
docs/                  # decisions, plan, ADRs, phase notes
```

## CI (GitHub Actions)

On every push: lint, format check, typecheck, unit tests under three time zones, pgTAP, gitleaks. On PRs to `main` additionally: production build, client-bundle secret check, Playwright smoke (desktop + mobile Chromium) against a local Supabase.

Scheduled: **Keep-alive** (`.github/workflows/keep-alive.yml`) calls `health_check()` on production every 3 days so the Supabase Free project is not paused (OPS-01). It needs repository secrets `PROD_SUPABASE_URL` and `PROD_SUPABASE_PUBLISHABLE_KEY`.

## Deployment

Netlify Free builds **only `main`** (`netlify.toml` skips deploy previews and branch deploys — OPS-06). Database migrations are applied manually, after a pre-migration dump (OPS-04):

```bash
npx supabase link --project-ref <ref>
# take a dump first (OPS-04)
npx supabase db push
```

First-time production setup and the latency measurement are in [`docs/phase-1/DEPLOYMENT-SPIKE.md`](docs/phase-1/DEPLOYMENT-SPIKE.md).

### Teacher account (production)

Put the production URL and secret key in a local, never-committed `.env.production.local` (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`), then:

```bash
node --env-file=.env.production.local scripts/bootstrap-teacher.mjs --email <teacher email> --name "Cô Huế"
# lost password / recovery:
node --env-file=.env.production.local scripts/bootstrap-teacher.mjs --email <teacher email> --reset
```

The script prints a temporary password once; the teacher sets a new one at first sign-in. The email is not stored in the repository. Netlify also needs `SUPABASE_SECRET_KEY` from Phase 2 on (account provisioning).

## Security rules in one line each

RLS on every table (default deny) · business operations use the user's session, never the secret key · role from `profiles.role`, never `user_metadata` · `SECURITY DEFINER` functions pin `search_path = ''` · views use `security_invoker` · only `.env.example` is committed. Details: [`CLAUDE.md`](CLAUDE.md), [ADR-002](docs/adr/002-row-level-security-is-the-primary-authorization-boundary.md).
