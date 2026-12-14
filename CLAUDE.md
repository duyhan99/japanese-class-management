# CLAUDE.md — Working rules for this repository

Japanese Class Management System — one teacher (Huế), < 50 students, Teacher/Student roles.
Planning documents live in the claude.ai Project (`01-BRD.md` … `05-OPEN-DECISIONS.md`, `phase-0/*`); the ones the code needs are mirrored in `docs/` (see `docs/README.md`).

## Source of truth and decisions

- BRD, MVP Scope and Business Rules are the source of truth. Never invent or silently change a business rule.
- Before implementing anything touching an **OPEN** decision (see `docs/05-OPEN-DECISIONS.md` and the Project's `phase-0/BUSINESS-RULES-REVIEW.md` §5), stop and ask, or implement the documented policy-neutral form (settings / manual input) and say so in the PR.
- Decided so far: OD-14 teacher-provisioned accounts with temporary password (ADR-012), OD-15 stack, OD-16 free-tier hosting, OD-17 reduced tests, OD-26 Vietnamese UI / dd/MM/yyyy / 24h / VND; Phase 3 gate (06-Dec-2026): OD-07 capacity, OD-25 no-login students / no guardian, OD-31 name + avatar self-edit, OD-34 class lifecycle (+ Draft/Open → Closed, delete Draft); OD-36 fees/tuition/payments **teacher only** (no student access); Phase 4 gate: OD-08 teacher-only withdrawal (+ delete a direct enrollment added by mistake), OD-21 catalogue, OD-22 direct enrollment, BR-CLS-04 dropped; OD-06 effective-dated fee only (no per-student override), OD-37 **no attendance** (Phase 6 removed), OD-38 tuition paid in full (no partial payments); Phase 5 gate: OD-09 teacher-created sessions only, OD-20 1:1 = class with capacity 1, OD-33 overlapping sessions blocked; Phase 7 gate: OD-01 mid-month start case by case (prorated suggestion), OD-02 teacher-triggered generation, OD-05 no automatic refund, OD-23 due day (default 10), OD-24 cancelled sessions don't change tuition, OD-30 one payment per month; Phase 9 gate: OD-18 daily encrypted DB dump as an Actions artifact + monthly file sync + restore drill, OD-19 no automatic retention (teacher anonymizes a stopped student on demand), OD-29 release 1 = P0 + dashboards + CSV export (Phase 8 after go-live), OD-32 no numeric NFRs, OD-35 keep Singapore + Netlify Ohio (keep round trips low); 07-Dec-2026 web hosting moved to Cloudflare Workers (ADR-013, OD-16 revision); Phase 8 gate (07-Dec-2026): OD-11 assignment rules (amended 08-Dec-2026: due date without time, exercise files/links, textbook homework not tracked; grading: score 0..max with optional feedback, hidden until "Chấm xong", graded = no resubmit until "Cho nộp lại"; amended 10-Dec-2026: source + free-text tags, list filters, delete drafts from the card, one assignment for several classes = one independent assignment per class), OD-39 online lesson link per class, OD-40 materials shared per class + direct signed upload to Storage, no notifications; 09-Dec-2026: OD-41 bank QR (VietQR) teacher only (Phase 10), OD-42 notifications in-app only, OD-43 events (students: new assignment, due soon, session cancelled/moved, request approved/rejected (12-Dec-2026); teacher: new submission, new enrollment request); 10-Dec-2026: bell opens a dropdown (OD-42 amended); 11-Dec-2026: OD-44 lavender palette + dynamic teacher banner + Vietnamese seasons (spring Feb–Apr, summer May–Jul, autumn Aug–Oct, winter Nov–Jan), OD-45 teacher avatar; 13-Dec-2026: dark mode (OD-44 amended: iOS-style switch in the avatar menu + "follow the device", cookie `haku-theme`) — see `docs/05-OPEN-DECISIONS.md`.
- Work phase by phase (`docs/phase-0/DEVELOPMENT-PLAN.md`). Do not start the next phase without explicit owner approval.

## Cloud-only workflow (owner decision, 05-Dec-2026)

The owner works **only in the browser** (Claude Code cloud sessions, GitHub, Cloudflare, Supabase dashboards) and never runs a local machine. Therefore:

- **Claude runs the stack inside the cloud container** before pushing: start `dockerd` if `docker ps` fails, `npx supabase start -x realtime,imgproxy,studio,edge-runtime,logflare,vector,supavisor,postgres-meta`, export the keys from `npx supabase status -o env`, set `NO_PROXY=127.0.0.1,localhost`, then `npm run test:db`, `npm run build`, `CI=1 PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:e2e` (the preinstalled Chromium may not match the pinned Playwright; never `playwright install`). Like CI, also test the Worker build: `npm run cf:build`, `npm run check:worker`, start `npm run cf:dev` (unset the `HTTP(S)_PROXY` variables for it, or workerd cannot reach the local Supabase), then the E2E run with `E2E_BASE_URL=http://127.0.0.1:8787`. Report real results; if the stack cannot start, say so and rely on PR CI.
- **Never tell the owner to run a command on their own machine** (`npx supabase …`, `node scripts/…`, `npm …`). Give dashboard/GitHub steps instead, short and numbered.
- **Production migrations** go through the manual workflow `.github/workflows/db-migrate.yml` ("DB migrate (production)"): run on `main`, `dry-run` first, then `apply` + confirm `APPLY`; it makes the OPS-04 dump (encrypted `.7z`, artifact 30 days) before `supabase db push`. Secrets: `SUPABASE_ACCESS_TOKEN`, `PROD_SUPABASE_PROJECT_REF`, `PROD_SUPABASE_DB_PASSWORD`, `PROD_BACKUP_PASSPHRASE`. A PR with a migration must say in its description that the workflow has to be run after merge.
- **App deploys are manual** (Cloudflare Worker `haku`, ADR-013; no deploy quota): merging to `main` does not deploy; the owner runs GitHub Actions → "Deploy production" (OpenNext build + `wrangler deploy`; secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`; variables `NEXT_PUBLIC_SUPABASE_*`) after merging, and after "DB migrate" when a migration is included. `SUPABASE_SECRET_KEY` is a Worker secret in the Cloudflare dashboard. Never use Cloudflare's Git integration (Workers Builds): it would deploy before migrations and build unreviewed branches with production keys. After a merge, remind the owner of both steps. Netlify (`netlify.toml`) stays only as a fallback until removed.
- **Teacher account** in production: Supabase Dashboard (Add user + SQL that sets `role = 'teacher'`, `must_change_password = true`), see README "Teacher account". `scripts/bootstrap-teacher.mjs` stays for anyone with a machine.
- Production secrets never go into a Claude session or chat; the owner pastes them into GitHub/Cloudflare/Supabase settings personally.

## Owner reminders

- **Bank QR code (OD-41, Phase 10):** after deploy, remind the owner to enter the bank account (Học phí → "Tài khoản nhận học phí") and scan the test QR with real banking apps (AC10.1).

## Go-live (Phase 9)

- Owner checklist: `docs/phase-9/GO-LIVE.md` (keep-alive secrets, first backup + restore drill, sign-up off, Security Advisor, branch protection, UAT with `docs/phase-9/UAT-SCRIPT.md`). Operations: `docs/RUNBOOK.md`.
- Workflows: "Backup (production)" daily (+ Storage files on the 1st), "Restore drill (backup check)" monthly into a throw-away local stack (`scripts/restore-drill.sh`), "Restore production (disaster recovery)" by hand into a new empty project only.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript strict · Tailwind CSS v4 · shadcn/ui · Zod · react-hook-form · Supabase (Postgres, Auth, Storage) via `@supabase/ssr` · date-fns + @date-fns/tz (added when calendar arithmetic is needed) · Vitest · pgTAP · Playwright · GitHub Actions. Hosting: Cloudflare Workers via `@opennextjs/cloudflare` (ADR-013; started on Workers Free) + Supabase Free. ADRs in `docs/adr/`.

## Security rules (non-negotiable)

- RLS enabled on **every** table and on `storage.objects`; default deny. Every new table ships with policies **and** pgTAP RLS tests in the same PR (CI fails otherwise; `supabase/tests/database/000_security_baseline.test.sql` guards the whole schema).
- Business operations use the user's session client (`src/lib/supabase/server.ts`). The secret key is used only in `src/lib/supabase/admin.ts` (`import 'server-only'`) for account provisioning (create account, reset password, ban/unban — ADR-012; replacing an erased login's e-mail — OD-19) and in `scripts/bootstrap-teacher.mjs`. Every action that uses the admin client must first verify an active teacher via `getCurrentUser()`. Never in `NEXT_PUBLIC_*`. ESLint blocks reading it elsewhere in `src/`.
- Authorization: never trust client-supplied user IDs or roles. Role comes from `profiles.role`, never `user_metadata`; no authenticated role may update `profiles.role` (column privilege). On the server use `getCurrentUser()` / `requireRole()` (`src/lib/auth/session.ts`), built on `getClaims()` — never `getSession()`. DB helpers live in schema `app`: `app.my_role()`, `app.is_teacher()`, `app.is_active_user()`, `app.current_student_id()`; wrap them as `(select app.is_teacher())` in policies.
- `SECURITY DEFINER` functions: `SET search_path = ''`, fully-qualified names, explicit `auth.uid()` checks, `REVOKE EXECUTE ... FROM public, anon`.
- Views: always `WITH (security_invoker = true)`.
- Storage buckets private; downloads via short-lived signed URLs, or through an app route that downloads with the caller's session (avatars: `/api/avatars/[profileId]`, bucket `avatars`, path `<profile_id>/<uuid>.<ext>`; materials: `/api/materials/[id]`; homework: `/api/submissions/files/[id]`, bucket `submissions`, path `<assignment_id>/<student_id>/<uuid>.<ext>`; exercise files: `/api/assignments/attachments/[id]`, bucket `assignments`, path `<attachment_id>/<safe name>`). A new bucket must be added to the backup and restore workflows.
- Teacher notes (`students.notes`) never reach a student: students have no SELECT on `students`; they read their record via `get_my_student_profile()`.
- No hard deletes of enrollment, attendance, tuition, payment history (one exception: `delete_enrollment_mistake()` for a direct, still-active enrollment added by mistake). Payments are append-only (void with reason).
- Personal data is erased only through `erase_student_data()` (OD-19): it anonymizes a stopped student (no active enrollment, pending request or outstanding tuition) and freezes the record; financial rows stay. Erasure also removes the student's notifications and the Teacher's notifications naming them.
- Notifications (Phase 11): rows are written only by SECURITY DEFINER triggers/RPCs and store facts (`data`), never UI text; the app renders them from `vi.ts` (`src/features/notifications/logic.ts`). A new event = a trigger + a `kind` in the check constraint + a case in `notificationView()`. The bell fetches `/api/notifications/count` in the background and opens a panel from `/api/notifications` (reading marks read); never add the count to a page's `Promise.all`.
- Redirect targets from user input go through `safeRedirectPath()` (`src/features/auth/logic.ts`).
- CSP (SEC-09): nonce-based, built by `buildCsp()` (`src/lib/security/csp.ts`) and set in `src/lib/supabase/proxy.ts` (never add a CSP header in `next.config.ts`: on Cloudflare it replaces the nonce one; an E2E test checks there is exactly one); the root layout awaits `connection()` so every page renders dynamically with the nonce. A new third-party origin (script, image, font, API) needs a `buildCsp` change and its unit test.
- CI runs the Supabase security advisor on the local database; it must report no warnings.

## Data conventions

- Money: `bigint` VND, integer đồng. Never floats. Format/parse with `src/lib/money.ts`.
- Time: `timestamptz` for instants; `date`/`time` for local calendar concepts. All "today/this month" logic via `src/lib/time.ts` (`BUSINESS_TZ = 'Asia/Ho_Chi_Minh'`). Never use `new Date().getMonth()` etc. for business logic (ESLint enforces). Never hard-code `+07:00`.
- UI text in Vietnamese, from the string dictionary (`src/lib/i18n/vi.ts`), not inline literals.
- IDs: uuid. Tables snake_case plural.

## Code layout

- `src/features/<domain>/{actions,queries,schemas,logic}.ts` + `components/`.
- `logic.ts` = pure functions only (unit-tested with Vitest).
- Server Actions: authenticate → Zod parse → RPC/table op → revalidate. Return typed results, no thrown raw DB errors to the UI. Wrap every exported action body in `runSafely(name, fallback, body)` (`src/lib/server/safe-action.ts`): an unexpected exception (missing env, network) becomes the generic error message and a `[action:<name>]` line in the Worker log (Cloudflare Observability) instead of an HTTP 500 page. Server-component errors show `src/app/error.tsx`.
- Queries may fall back quietly (empty list, 404) but never silently: the session client's `loggingFetch` logs every failed PostgREST call as `[db] <table|rpc/fn> → <status> <code> — <message>`, and query files parse rows with `checkParse(label, schema, data)` (`src/lib/server/observe.ts`), which logs `[query:<label>] unexpected data shape`. Log names, codes and field paths only — never row values, query strings or PostgREST `details`.
- Migrations: SQL in `supabase/migrations/`, forward-only, reviewed. Applied to production only by the "DB migrate (production)" workflow, which takes the OPS-04 dump first.
- Routes: `/login`, `/change-password` (auth); `/t/*` teacher (layout calls `requireRole('teacher')`); `/s/*` student. Pages run `requireRole()` and their reads in ONE `Promise.all` (OD-35: each round trip to Singapore costs ~1 s; reads are RLS-guarded, so starting them before the role check is safe); never chain a second await of data on the first. Teacher CSV exports: `/api/exports/{students,classes,tuition}` (route handlers check `getActiveTeacher()` themselves — layouts don't guard `/api`). `proxy.ts` only refreshes the session and sends signed-out users to `/login` — it does no DB queries.
- Dialogs: `Dialog` / `DialogButton` (`src/components/ui/dialog.tsx`, native `<dialog>`; CSS `.dialog` in `globals.css`, 150–250 ms via `--dur-*`). The "add" pages (`/t/{students,classes,locations,materials,assignments}/new`, and the tuition QR `/t/tuition/qr`) open as a dialog over the list through intercepting routes in `src/app/(teacher)/t/@modal/`; keep the full pages (direct URL, reload). A new "add" page = a page + a `@modal/(.)…/new` twin that renders the same form in `RouteModal`. `FormMessage` inside a dialog closes it after a saved message.
- Dates and times in forms use `DateInput` / `TimeInput` (`src/components/ui/date-picker.tsx`, drop-in for `<input type="date|time">`, hidden input submits `yyyy-MM-dd` / `HH:mm`), never the native pickers.
- Confirmations use `<ConfirmForm message="…">` (`src/components/ui/confirm.tsx`, our dialog, `tone="neutral"` when not destructive); ESLint blocks `window.confirm/alert/prompt`.
- Colours come only from the tokens in `globals.css` (never `text-white`/hex in a component): the dark theme re-defines the tokens twice (`:root[data-theme='dark']` and the `prefers-color-scheme` block; keep both identical). The root layout sets `data-theme` from the `haku-theme` cookie (`src/lib/theme.ts`). The QR image keeps its white background.
- CSS: element rules in `globals.css` go inside `@layer base`; an unlayered rule beats every Tailwind v4 utility (that made link-buttons teal-on-teal).
- Shared UI: Aqua Splash tokens (periwinkle/lavender since 11-Dec-2026) in `src/app/globals.css`, class sets in `src/components/ui/styles.ts`, `StudentHeader` for every student tab. Design reference: the "UI mockup (Aqua Splash)" canvas.

## Tests (OD-17)

- Vitest: business logic in `logic.ts` and `lib/*` → `tests/unit/`.
- pgTAP (`supabase test db`): constraints, functions, RLS matrix {anon, teacher, student A, student B, inactive} × {select, insert, update, delete} → `supabase/tests/database/` (how to act as each role: its README). Each tested table needs a `-- rls-matrix: <table>` marker; `npm run check:rls` fails otherwise.
- Playwright: only the ≈ 5 smoke journeys in `docs/phase-0/DEVELOPMENT-PLAN.md` §3.3 → `tests/e2e/`.

## Commands

- `npm run dev` · `npm run lint` · `npm run format` · `npm run typecheck` · `npm test` · `npm run test:tz` · `npm run test:db` · `npm run test:e2e` · `npm run check:bundle` (after build)
- `npx supabase start` / `npm run db:reset` / `npm run db:types` · `npm run check:rls`
- Production DB: GitHub Actions → "DB migrate (production)" (`dry-run`, then `apply` + `APPLY`).
- Seed bans use `now() + interval '876000 hours'` (like the app's lock), never `'infinity'`: GoTrue cannot read it and sign-in returns 500 instead of `user_banned`.
- Local accounts (seed): `co.giao@example.com` (teacher), `hocvien.a@example.com`, `hocvien.b@example.com`, `hocvien.nghi@example.com` (inactive) — password `MatKhau-Local-2026`.

## Git

- Branch from `main`; PRs to `main`; CI must be green. Only `main` is deployed, and only via the "Deploy production" workflow.
- Never commit `.env*` except `.env.example`.
