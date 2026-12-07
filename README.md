# Japanese Class Management System

Responsive web app for one Japanese-language teacher in Huế: classes, enrollment, schedules, monthly tuition and payments (no attendance, OD-37). Teacher and Student roles. UI in Vietnamese.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript strict · Tailwind CSS v4 · shadcn/ui · Zod · Supabase (PostgreSQL, Auth, Storage) · Vitest · pgTAP · Playwright · GitHub Actions. Hosting: Cloudflare Workers (ADR-013) + Supabase Free.

Status: **Release 1 delivered** (P0 + dashboards + CSV export). Handover: [`docs/HANDOVER.md`](docs/HANDOVER.md). User guides (Vietnamese): [teacher](docs/user-guide/HUONG-DAN-GIAO-VIEN.md), [students](docs/user-guide/HUONG-DAN-HOC-VIEN.md). See [`docs/`](docs/README.md) for the plan, decisions and ADRs, and [`CLAUDE.md`](CLAUDE.md) for the working rules.

## How we work: cloud-only

The owner does **not** run anything locally. Everything happens in the browser:

| Task                        | Where                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------- |
| Write code, run tests       | Claude Code cloud sessions (claude.ai/code) — the container runs the full local stack, see below        |
| Review / merge              | GitHub PR; merge only when CI is green                                                                  |
| Deploy the app              | GitHub Actions → **Deploy production** (manual button) — [below](#deployment)                           |
| Apply DB migrations         | GitHub Actions → **DB migrate (production)** (manual button) — [below](#database-migrations-production) |
| Teacher account             | Supabase Dashboard — [below](#teacher-account-production)                                               |
| Environment variables, keys | Cloudflare / Supabase / GitHub dashboards                                                               |

### Running the stack inside a Claude Code cloud session

The cloud container has Docker and a preinstalled Chromium, so the "local" stack works there too:

```bash
npm ci
sudo dockerd > /tmp/dockerd.log 2>&1 &      # if `docker ps` says the daemon is not running
npx supabase start -x realtime,imgproxy,studio,edge-runtime,logflare,vector,supavisor,postgres-meta
npx supabase status -o env                   # API_URL, PUBLISHABLE_KEY, SECRET_KEY for the variables below
export NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost   # local stack must bypass the agent proxy
npm run test:db
npm run build && CI=1 PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e
```

(Use plain `dockerd` when already root.) Export `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` from `supabase status` before `build`/`test:e2e`, or put them in `.env.local`.

## Local setup (optional, AC1.1)

Only needed on a personal machine. Prerequisites: Node.js **22.12+**, Docker engine running, Git. The Supabase CLI is a dev dependency; use it via `npx supabase …`.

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

On every push: lint, format check, typecheck, unit tests under three time zones, pgTAP, gitleaks. On PRs to `main` additionally: Cloudflare Worker build (OpenNext), client-bundle secret check, Worker size check, Playwright smoke (desktop + mobile Chromium) against the Worker running in workerd with a local Supabase.

Manual: **DB migrate (production)** (`.github/workflows/db-migrate.yml`) — see [Deployment](#database-migrations-production) — and **Deploy production** (`.github/workflows/deploy-production.yml`) — see [Deployment](#deployment).

Scheduled: **Keep-alive** (`.github/workflows/keep-alive.yml`) calls `health_check()` on production every 3 days so the Supabase Free project is not paused (OPS-01). It needs repository secrets `PROD_SUPABASE_URL` and `PROD_SUPABASE_PUBLISHABLE_KEY`.

## Deployment

The app runs as a Cloudflare Worker named `haku`, built with the OpenNext adapter ([ADR-013](docs/adr/013-cloudflare-workers-hosting.md)). Its address is `https://haku.<account>.workers.dev`.

- **Merging to `main` does not deploy.** After merging, go to GitHub → Actions → **Deploy production** → Run workflow (branch `main`). If the PRs contain a migration, run **DB migrate (production)** with `apply` first. There is no monthly deploy limit.
- The workflow builds `main` (`npm run cf:build`), checks the bundle for secrets and runs `wrangler deploy`.
- Logs: Cloudflare → Workers & Pages → `haku` → **Observability** (search `[action:`).

**One-time setup (owner, in the browser):**

1. Cloudflare → My Profile → API Tokens → **Create Token** → template "Edit Cloudflare Workers". Copy the token and the **Account ID** (Workers & Pages, right column).
2. GitHub → Settings → Secrets and variables → Actions:
   - Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
   - Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Supabase → Project Settings → API Keys / Data API).
3. Run **Deploy production** once. This creates the Worker.
4. Cloudflare → Workers & Pages → `haku` → Settings → Variables and Secrets → **Add** → type _Secret_, name `SUPABASE_SECRET_KEY` (Supabase → API Keys → secret key). Deploys keep it.
5. Supabase → Authentication → URL Configuration: set **Site URL** to the `workers.dev` address and add it to **Redirect URLs**.

Locally (Claude in the cloud container): `npm run cf:build`, then `npm run cf:dev` serves the Worker on port 8787 (workerd); `npm run check:worker` checks its size.

The previous Netlify site (`netlify.toml`, `scripts/netlify-ignore.sh`) stays as a fallback until the Worker has run well for 1–2 weeks. Its history is in [`docs/phase-1/DEPLOYMENT-SPIKE.md`](docs/phase-1/DEPLOYMENT-SPIKE.md).

### Database migrations (production)

Migrations are applied from GitHub Actions, never automatically. Order: **merge the PR to `main` → run the workflow**. If a migration is needed by the new code, the site is briefly ahead of the database; for a one-person class that is acceptable (run the workflow right after the merge).

**One-time setup** — GitHub → repository → Settings → Secrets and variables → Actions → New repository secret:

| Secret                      | Where to get it (Supabase Dashboard)                                             |
| --------------------------- | -------------------------------------------------------------------------------- |
| `SUPABASE_ACCESS_TOKEN`     | Account (avatar) → Access Tokens → Generate new token                            |
| `PROD_SUPABASE_PROJECT_REF` | Project Settings → General → Project ID                                          |
| `PROD_SUPABASE_DB_PASSWORD` | the database password (reset it under Database settings if unknown)              |
| `PROD_BACKUP_PASSPHRASE`    | a long passphrase you choose; keep it in a password manager — not in GitHub only |

**Each time:**

1. GitHub → **Actions** → **DB migrate (production)** → **Run workflow**, branch `main`, mode **`dry-run`**. Read the "Dry run" step: it lists the migrations that would be applied.
2. Run again with mode **`apply`** and confirm **`APPLY`**. The workflow first dumps roles, schema and data (OPS-04), encrypts them into a password-protected `.7z` (AES-256, `PROD_BACKUP_PASSPHRASE`) kept as a run artifact for 30 days, then runs `supabase db push`. `seed.sql` is never applied to production.
3. The last step lists local vs remote migrations: both columns must match.

Daily backups, the restore drill and disaster recovery are in [`docs/RUNBOOK.md`](docs/RUNBOOK.md) — do not improvise on production.

### Teacher account (production)

Cloud-only way (Supabase Dashboard):

1. **Authentication → Users → Add user → Create new user**: teacher email, a temporary password, tick **Auto Confirm User**.
2. **SQL Editor** → run (replace the email and name):

   ```sql
   update public.profiles
   set role = 'teacher', status = 'active', must_change_password = true, display_name = 'Cô Huế'
   where id = (select id from auth.users where email = '<teacher email>');
   ```

3. Sign in at `/login` with the temporary password; the app asks for a new one.

Forgotten teacher password (no SMTP, OD-14, so no recovery email): **SQL Editor** →

```sql
update auth.users
set encrypted_password = extensions.crypt('<new temporary password>', extensions.gen_salt('bf')),
    banned_until = null
where email = '<teacher email>';
update public.profiles set status = 'active', must_change_password = true
where id = (select id from auth.users where email = '<teacher email>');
```

then sign in and set a new password. The email is never stored in the repository; don't save these queries as snippets.

On a personal machine the same is scripted: put `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` in a never-committed `.env.production.local`, then `node --env-file=.env.production.local scripts/bootstrap-teacher.mjs --email <teacher email> --name "Cô Huế"` (or `--reset`).

## Security rules in one line each

RLS on every table (default deny) · business operations use the user's session, never the secret key · role from `profiles.role`, never `user_metadata` · `SECURITY DEFINER` functions pin `search_path = ''` · views use `security_invoker` · only `.env.example` is committed. Details: [`CLAUDE.md`](CLAUDE.md), [ADR-002](docs/adr/002-row-level-security-is-the-primary-authorization-boundary.md).
