# CLAUDE.md — Working rules for this repository

Japanese Class Management System — one teacher (Huế), < 50 students, Teacher/Student roles.
Planning documents live in the claude.ai Project (`01-BRD.md` … `05-OPEN-DECISIONS.md`, `phase-0/*`); the ones the code needs are mirrored in `docs/` (see `docs/README.md`).

## Source of truth and decisions

- BRD, MVP Scope and Business Rules are the source of truth. Never invent or silently change a business rule.
- Before implementing anything touching an **OPEN** decision (see `docs/05-OPEN-DECISIONS.md` and the Project's `phase-0/BUSINESS-RULES-REVIEW.md` §5), stop and ask, or implement the documented policy-neutral form (settings / manual input) and say so in the PR.
- Decided so far: OD-14 teacher-provisioned accounts with temporary password (ADR-012), OD-15 stack, OD-16 free-tier hosting, OD-17 reduced tests, OD-26 Vietnamese UI / dd/MM/yyyy / 24h / VND. OD-35 production region: interim, review before go-live.
- Work phase by phase (`docs/phase-0/DEVELOPMENT-PLAN.md`). Do not start the next phase without explicit owner approval.

## Deferred to Phase 9 — remind the owner when Phase 9 starts (or earlier if production must stay up)

- **OD-35 production region:** Supabase is in Singapore, Netlify Free functions in Ohio (~1 s per DB call). Decide before any real student data is entered.
- **Keep-alive secrets (OPS-01):** add GitHub Actions secrets `PROD_SUPABASE_URL`, `PROD_SUPABASE_PUBLISHABLE_KEY`, then run the "Keep-alive (OPS-01)" workflow manually once and check `Response: "ok"`. Until then the workflow skips with a warning and the Free project may pause after ~1 week idle.
- Production latency from Viet Nam (`scripts/measure-latency.sh`) — deferred by owner in Phase 1.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript strict · Tailwind CSS v4 · shadcn/ui · Zod · react-hook-form · Supabase (Postgres, Auth, Storage) via `@supabase/ssr` · date-fns + @date-fns/tz (added when calendar arithmetic is needed) · Vitest · pgTAP · Playwright · GitHub Actions. Hosting: Netlify Free + Supabase Free. ADRs in `docs/adr/`.

## Security rules (non-negotiable)

- RLS enabled on **every** table and on `storage.objects`; default deny. Every new table ships with policies **and** pgTAP RLS tests in the same PR (CI fails otherwise; `supabase/tests/database/000_security_baseline.test.sql` guards the whole schema).
- Business operations use the user's session client (`src/lib/supabase/server.ts`). The secret key is used only in `src/lib/supabase/admin.ts` (`import 'server-only'`) for account provisioning (create account, reset password, ban/unban — ADR-012) and in `scripts/bootstrap-teacher.mjs`. Every action that uses the admin client must first verify an active teacher via `getCurrentUser()`. Never in `NEXT_PUBLIC_*`. ESLint blocks reading it elsewhere in `src/`.
- Authorization: never trust client-supplied user IDs or roles. Role comes from `profiles.role`, never `user_metadata`; no authenticated role may update `profiles.role` (column privilege). On the server use `getCurrentUser()` / `requireRole()` (`src/lib/auth/session.ts`), built on `getClaims()` — never `getSession()`. DB helpers live in schema `app`: `app.my_role()`, `app.is_teacher()`, `app.is_active_user()`, `app.current_student_id()`; wrap them as `(select app.is_teacher())` in policies.
- `SECURITY DEFINER` functions: `SET search_path = ''`, fully-qualified names, explicit `auth.uid()` checks, `REVOKE EXECUTE ... FROM public, anon`.
- Views: always `WITH (security_invoker = true)`.
- Storage buckets private; downloads via short-lived signed URLs.
- No hard deletes of enrollment, attendance, tuition, payment history. Payments are append-only (void with reason).
- Redirect targets from user input go through `safeRedirectPath()` (`src/features/auth/logic.ts`).

## Data conventions

- Money: `bigint` VND, integer đồng. Never floats. Format/parse with `src/lib/money.ts`.
- Time: `timestamptz` for instants; `date`/`time` for local calendar concepts. All "today/this month" logic via `src/lib/time.ts` (`BUSINESS_TZ = 'Asia/Ho_Chi_Minh'`). Never use `new Date().getMonth()` etc. for business logic (ESLint enforces). Never hard-code `+07:00`.
- UI text in Vietnamese, from the string dictionary (`src/lib/i18n/vi.ts`), not inline literals.
- IDs: uuid. Tables snake_case plural.

## Code layout

- `src/features/<domain>/{actions,queries,schemas,logic}.ts` + `components/`.
- `logic.ts` = pure functions only (unit-tested with Vitest).
- Server Actions: authenticate → Zod parse → RPC/table op → revalidate. Return typed results, no thrown raw DB errors to the UI.
- Migrations: SQL in `supabase/migrations/`, forward-only, reviewed. Take a production dump before applying (OPS-04).
- Routes: `/login`, `/change-password` (auth); `/t/*` teacher (layout calls `requireRole('teacher')`); `/s/*` student. `proxy.ts` only refreshes the session and sends signed-out users to `/login` — it does no DB queries.
- Shared UI: Aqua Splash tokens in `src/app/globals.css`, class sets in `src/components/ui/styles.ts`, `StudentHeader` for every student tab. Design reference: the "UI mockup (Aqua Splash)" canvas.

## Tests (OD-17)

- Vitest: business logic in `logic.ts` and `lib/*` → `tests/unit/`.
- pgTAP (`supabase test db`): constraints, functions, RLS matrix {anon, teacher, student A, student B, inactive} × {select, insert, update, delete} → `supabase/tests/database/` (how to act as each role: its README). Each tested table needs a `-- rls-matrix: <table>` marker; `npm run check:rls` fails otherwise.
- Playwright: only the ≈ 5 smoke journeys in `docs/phase-0/DEVELOPMENT-PLAN.md` §3.3 → `tests/e2e/`.

## Commands

- `npm run dev` · `npm run lint` · `npm run format` · `npm run typecheck` · `npm test` · `npm run test:tz` · `npm run test:db` · `npm run test:e2e` · `npm run check:bundle` (after build)
- `npx supabase start` / `npm run db:reset` / `npm run db:types` · `npm run check:rls`
- Local accounts (seed): `co.giao@example.com` (teacher), `hocvien.a@example.com`, `hocvien.b@example.com`, `hocvien.nghi@example.com` (inactive) — password `MatKhau-Local-2026`.

## Git

- Branch from `main`; PRs to `main`; CI must be green. Netlify deploys `main` only.
- Never commit `.env*` except `.env.example`.
