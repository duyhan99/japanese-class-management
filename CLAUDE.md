# CLAUDE.md — Japanese Class Management System

Handoff + working rules for Claude Code. Read fully before changing anything.
Owner: **duyhan99** (writes Vietnamese; **reply in Vietnamese**, code/docs in English).
Last updated: 2026-12-05, end of the first build session (Phase 1 done, Phase 2 merged in PR #16 with one known E2E failure).

---

## 1. What this is

Responsive web app for **one Japanese teacher in Huế, Viet Nam**, < 50 students, classes taught **offline**. Two roles only: **Teacher** (admin/operator) and **Student**. Covers: student & class records, enrollment requests, weekly + flexible schedules, attendance (student self-check-in + teacher), monthly tuition with manual partial payments, materials/assignments/grades (P1), dashboards. UI is Vietnamese only (OD-26).

**Sources of truth** (claude.ai Project "Japanese Class Management"; the ones code needs are mirrored in `docs/`):
`01-BRD.md`, `02-MVP-SCOPE.md`, `03-BUSINESS-RULES.md`, `05-OPEN-DECISIONS.md`, `phase-0/{REQUIREMENTS-REVIEW, BUSINESS-RULES-REVIEW, ARCHITECTURE, DATABASE-DESIGN, DEVELOPMENT-PLAN, RISK-REGISTER}.md`, `phase-1/{PHASE-1-SUMMARY, ADR, CLAUDE}.md`.
Repo mirrors: `docs/05-OPEN-DECISIONS.md`, `docs/phase-0/DEVELOPMENT-PLAN.md`, `docs/adr/*`, `docs/phase-1/DEPLOYMENT-SPIKE.md`. The Project copy is authoritative; update both together.

## 2. How to work (owner's rules)

- **Never invent or silently change a business rule.** Anything touching an **OPEN** decision (`docs/05-OPEN-DECISIONS.md`, Project `phase-0/BUSINESS-RULES-REVIEW.md` §5 for OD-20…OD-34): stop and ask, or build the documented policy-neutral form (setting / manual input) and say so in the PR. Record a decision only after the owner explicitly confirms it (Project doc first, then the repo mirror).
- **Phase by phase** (`docs/phase-0/DEVELOPMENT-PLAN.md`). Do not start the next phase without explicit owner approval. Each phase: migration + RLS + pgTAP in the same PR, unit tests for `logic.ts`, smoke E2E still green, docs updated, demo.
- **Merge only when the PR is green** (AC1.2 decision: GitHub Free cannot enforce branch protection on a private repo; owner chose discipline over GitHub Pro). Ask before merging; the owner sometimes merges himself.
- Explain trade-offs, recommend, let the owner decide. Keep the MVP simple.
- Owner prefers short step-by-step instructions for dashboard work (Netlify/Supabase/GitHub UIs change; ask for a screenshot if a menu is not where you said).

## 3. Status (2026-12-05)

| Phase                               | State                                                                                                                                                                                                                 |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 Planning                          | Approved.                                                                                                                                                                                                             |
| 1 Foundation & tooling              | **Done.** PRs #1, #12, #14, #15 (lockfile) merged. Summary: Project `phase-1/PHASE-1-SUMMARY.md`.                                                                                                                     |
| 2 Auth, profiles, RBAC, RLS harness | **Merged to `main` (PR #16, 2026-12-05) by the owner.** Lint, typecheck, unit, pgTAP, gitleaks green; E2E was **10/12** at merge — one known failure, see §10 item 1. Not yet deployed to production DB (§10 item 2). |
| 3–9                                 | Not started.                                                                                                                                                                                                          |

Production: https://japanese-class-management.netlify.app (Netlify Free) + Supabase Free, region **Southeast Asia (Singapore)**. Netlify now builds the Phase 2 code from `main`, but the production DB still has only the Phase 1 migration (`health_check`) and `SUPABASE_SECRET_KEY` is not yet set on Netlify → **sign-in on production fails until §10 item 2 is done.** Spike test user was deleted.

## 4. Decisions

**Decided (owner, 05-Dec-2026)**
| ID | Decision |
|---|---|
| OD-14 | Teacher creates student accounts with a **temporary password**, hands it over in person/chat; **forced change at first sign-in**; no public sign-up; teacher resets forgotten passwords; no SMTP in MVP (ADR-012). |
| OD-15 | Next.js 16 + TS + Tailwind v4 + shadcn/ui + Supabase. |
| OD-16 | Netlify Free + Supabase Free; local + production only; deploy from `main` only. |
| OD-17 | Reduced tests: Vitest (pure logic), pgTAP (DB + full RLS matrix), Playwright ≈ 5 smoke journeys, one GH Actions workflow + gitleaks. |
| OD-26 | Vietnamese UI, `dd/MM/yyyy`, 24h, VND (`1.500.000 ₫`). |
| AC1.2 | Merge discipline instead of GitHub Pro. |
| UI | Primary colour **Aqua Splash, PANTONE 14-4812 (#85CED1)**, Pantone Color of the Year 2027. |

**Interim / deferred**

- **OD-35 production region (OPEN, deadline = before real student data, Phase 9 gate).** Netlify Free functions run in US East (Ohio) and cannot be moved on Free; Supabase is in Singapore → measured **~0.9–1.1 s per DB call** from the server. Options: recreate Supabase in East US/Ohio (free, recommended), or Netlify Pro to move functions to Singapore, or keep. Both regions are outside Viet Nam → personal-data cross-border check (RISK-B06) applies either way.
- **Deferred to Phase 9 — remind the owner when Phase 9 starts:** (1) OD-35; (2) keep-alive GitHub secrets `PROD_SUPABASE_URL`, `PROD_SUPABASE_PUBLISHABLE_KEY` + run "Keep-alive (OPS-01)" manually once, expect `Response: "ok"` (until then it skips with a warning; Free project may pause after ~1 week idle); (3) latency measurement from Viet Nam (`scripts/measure-latency.sh`).

**Phase gates still OPEN** (from DEVELOPMENT-PLAN): Phase 3 → OD-25 (students without email / guardian), OD-34, OD-07 capacity, OD-31 (student-editable profile fields). Phase 4 → OD-07, OD-08, OD-21, OD-22. Phase 5 → OD-20, OD-09, OD-33. Phase 6 → OD-03, OD-04, OD-10, OD-27. Phase 7 → OD-01, 02, 06, 12, 23, 05, 24, 30. Phase 8 → OD-11, OD-28. Phase 9 → OD-18, OD-19, OD-29, OD-32, OD-35.

## 5. Architecture

Modular monolith (ADR-001): one Next.js 16 App Router app + one Supabase project. **PostgreSQL RLS is the security boundary** (ADR-002); Next.js server code is defence in depth; UI hiding is cosmetic.

**Request path**: browser → `src/proxy.ts` (Next 16 name for middleware: refreshes Supabase cookies via `getClaims()`, sends signed-out users of `/t`, `/s`, `/change-password` to `/login?next=…`; **no DB queries** because of OD-35 latency) → route-group layout:

- `(auth)/login`, `(auth)/change-password`
- `(teacher)/t/*` → layout calls `requireRole('teacher')`
- `(student)/s/*` → layout calls `requireRole('student')`
- `/` only redirects by role.

**Auth model (Phase 2)**

- `src/lib/auth/session.ts`: `getCurrentUser()` (React `cache`): verified JWT via `getClaims()` → `profiles` row read **under the user's own session** (RLS hides inactive users → returns null). `requireRole(role)`: not signed in → `/login`; `must_change_password` → `/change-password`; wrong role → own home. `fetchActiveProfile(client, id)` is used in `signIn` with the **same client that just signed in** (reading cookies back in the same request is unreliable).
- Sign-in: generic error for bad credentials (no user enumeration); `user_banned` → "Tài khoản đã bị khóa"; after sign-in `postSignInPath(next, role)` keeps `next` only inside the user's own area.
- Change password: `auth.updateUser({password})` then RPC `mark_password_changed()`.
- Teacher provisioning (`src/features/accounts/actions.ts`): create account (admin `createUser`, temp password shown once; students row inserted with the **teacher's** session), reset password (admin `updateUserById` + teacher-session flag update), lock/unlock (teacher-session `status` + admin ban `876000h` / `none`). **Every action first checks `getCurrentUser()` is an active teacher** — the admin client bypasses RLS, so this check is the only guard in front of it. Targets are loaded through the teacher session and must have `role = 'student'`.
- Teacher account: `scripts/bootstrap-teacher.mjs --email … --name …` (create) / `--reset` (recovery). Email is a run-time argument (owner's real email must NOT be committed).

**Database (migrations in `supabase/migrations/`)**

- `20261205000000_health_check.sql` — `public.health_check()` returns `'ok'` (keep-alive, spike). Note: DATABASE-DESIGN §9 says it returns `true`; doc to be aligned.
- `20261206000000_profiles_students_rbac.sql`:
  - enums `user_role (teacher|student)`, `account_status (active|inactive)`.
  - `profiles` (id = `auth.users.id` ON DELETE RESTRICT, role default student, status, display_name 1–100, phone, `must_change_password` default true, timestamps).
  - `students` minimal (id, `profile_id` UNIQUE nullable, full_name 1–100, email unique on `lower(email)`, phone, status, created_by, timestamps). Phase 3 adds notes/guardian/DOB + a notes-free view for students (DATABASE-DESIGN §5.2).
  - Trigger `on_auth_user_created` → `app.handle_new_auth_user()`: profile is **always `student`**, name from `raw_user_meta_data.display_name` (never role).
  - Schema `app` (not exposed): `app.my_role()`, `app.is_active_user()`, `app.is_teacher()`, `app.current_student_id()` — STABLE SECURITY DEFINER, `search_path=''`, execute to `authenticated` only. Use as `(select app.is_teacher())` in policies.
  - `app.profiles_guard` trigger: nobody can change their **own** status.
  - Privileges: anon has nothing. authenticated: profiles SELECT + UPDATE **only** `(display_name, phone, status, must_change_password)` → nobody but the service role can change `role`. students SELECT/INSERT/UPDATE (no DELETE for anyone).
  - RLS: profiles — teacher all; active user own row. students — teacher only (Phase 2).

**RLS test harness**: `supabase/tests/database/README.md` (how to act as anon / user / owner). `000_security_baseline` guards the whole schema (RLS on every table, `security_invoker` views, definer functions pin `search_path`, anon cannot execute definer functions). `010_profiles_students_rls` = 42 assertions over {anon, teacher, student A, student B, inactive}. Every table needs `-- rls-matrix: <table>`; `npm run check:rls` (CI) fails otherwise. Fixtures use UUIDs starting with `f…` because CI loads `seed.sql` first.

**UI**: tokens in `src/app/globals.css` (Aqua Splash `#85CED1` surfaces with ink text; deep teal `#0F5C60` buttons/links with white text — white on aqua is only ~1.8:1; washi `#F7F6F2` background; sumi `#1B2328` text; status colours always paired with text/symbol). Fonts Be Vietnam Pro + Noto Sans JP (`next/font`). Class sets `src/components/ui/styles.ts`. Teacher: sidebar (stacks on mobile). Student: bottom tab bar + shared `StudentHeader` (date eyebrow + tab title + avatar). Phase 2 shows only built tabs. Design reference canvas: "Quản lý lớp tiếng Nhật — UI mockup (Aqua Splash)" https://claude.ai/artifact/URHZ8E4pjWRCsJ7t32Fse1 (identity board, login, first password change, student home, student schedule with month calendar, shared header component, teacher dashboard). Check-in window and "overdue" shown there are illustrations only (OD-03, OD-23 open).

**Hosting/ops**: `netlify.toml` builds only `CONTEXT=production` (OPS-06) and declares `@netlify/plugin-nextjs`. Netlify env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; **from Phase 2 also `SUPABASE_SECRET_KEY`** (Free plan cannot scope variables). `.github/workflows/keep-alive.yml` (OPS-01). Dependabot monthly, npm major bumps ignored.

## 6. File map

```text
src/proxy.ts                          session refresh + coarse gating
src/app/layout.tsx, globals.css       fonts, theme tokens
src/app/page.tsx                      redirect by role
src/app/(auth)/login, change-password
src/app/(teacher)/t/{layout,page}.tsx, t/students/page.tsx   accounts page (Phase 2)
src/app/(student)/s/{layout,page}.tsx, s/account/page.tsx
src/components/ui/styles.ts           shared class sets
src/components/shared/                password-input, student-header, student-tab-bar, teacher-nav, status-badge
src/features/auth/                    actions (signIn, signOut, changePassword), logic, schemas, components
src/features/accounts/                actions (create/reset/lock), queries, logic (temp password, status view), schemas, components
src/lib/auth/session.ts               getCurrentUser, requireRole, fetchActiveProfile
src/lib/supabase/{server,client,admin,proxy}.ts   admin.ts = secret key, server-only
src/lib/time.ts                       BUSINESS_TZ helpers (Intl-based), formatLongDate/todayLongDate
src/lib/money.ts                      bigint VND
src/lib/i18n/vi.ts                    all UI strings
src/lib/env.ts                        public env access
supabase/config.toml                  local stack (see gotcha: email provider)
supabase/migrations/                  2 migrations (above)
supabase/seed.sql                     local/CI accounts (below)
supabase/tests/database/              pgTAP + README
scripts/check-client-bundle.mjs       AC1.4 secret-in-bundle check (CI canary)
scripts/check-rls-coverage.mjs        every table has an RLS test
scripts/run-tz-tests.mjs              unit tests under several TZ (AC1.3)
scripts/bootstrap-teacher.mjs         create/reset teacher account
scripts/measure-latency.sh            TTFB from Viet Nam (deferred)
tests/unit/                           time, money, auth-logic, accounts-logic
tests/e2e/smoke.spec.ts               smoke journey 1 + basics
.github/workflows/ci.yml              static+unit (3 TZ), check:rls, pgTAP, gitleaks; on PR: build, bundle check, E2E
.gitleaks.toml                        allowlist: CI canary, local seed password, temp-password alphabet
docs/adr/001…012                      ADRs (012 = OD-14 provisioning)
```

## 7. Ideas rejected and why (X over Y)

| Chosen                                                     | Rejected                                                             | Why                                                                                                                                                                                                    |
| ---------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Modular monolith, Next.js + Supabase                       | Separate API server (Express/Nest), microservices, Firebase          | One developer, < 50 users; Firebase lacks relational constraints needed for enrollment/tuition integrity.                                                                                              |
| supabase-js + RLS, no ORM                                  | Prisma/Drizzle over a direct DB connection                           | A privileged DB connection bypasses RLS; authorization would have to be re-implemented in app code.                                                                                                    |
| Netlify Free                                               | Vercel Hobby                                                         | Hobby is non-commercial only; a fee-charging class is commercial.                                                                                                                                      |
| Supabase/Netlify Free + own ops (keep-alive, backups)      | Paid plans                                                           | Owner prefers zero cost; upgrade needs no code change.                                                                                                                                                 |
| Local + production only                                    | Permanent staging                                                    | Saves Netlify credits; local stack + CI suffice.                                                                                                                                                       |
| Teacher-created accounts + temporary password (OD-14)      | Email invite links; student self-registration                        | No SMTP/domain needed (built-in Supabase mail is rate-limited, RISK-T05), offline class hands passwords over in person; self-registration adds spam surface + screens. Invite flow can be added later. |
| Role in `profiles.role`, blocked by **column privilege**   | Role in `user_metadata` / JWT custom claims; trigger-only guard      | Users can edit their own metadata; column privilege blocks escalation even for a teacher session.                                                                                                      |
| `app.my_role()`                                            | `app.current_role()` (ARCHITECTURE §6.2 name)                        | `current_role` is a reserved SQL keyword.                                                                                                                                                              |
| Students cannot read `students` directly (Phase 2)         | Own-row SELECT policy now                                            | Phase 3 adds teacher-only `notes`; RLS is row-level, so students will read through a notes-free view (DATABASE-DESIGN §5.2).                                                                           |
| Lock = `status inactive` + auth ban                        | Deleting users                                                       | No hard deletes (history); `profiles.id` is ON DELETE RESTRICT. Failed account creation is compensated by ban + inactive, not delete.                                                                  |
| Role checks in layouts                                     | Role checks in `proxy.ts`                                            | Proxy would need a DB query on every request (~1 s with OD-35); proxy is not a security boundary anyway.                                                                                               |
| `lib/time.ts` on `Intl` with explicit `timeZone`           | `@date-fns/tz` now                                                   | No dependency needed for formatting/zone conversion; date-fns arrives in Phase 5 for calendar arithmetic (ADR-009 note).                                                                               |
| Manual VND formatting (`.` groups + NBSP ₫)                | `Intl.NumberFormat('vi-VN', currency)`                               | Deterministic output across ICU builds; bigint-safe.                                                                                                                                                   |
| Teacher-triggered idempotent generation (sessions/tuition) | Cron jobs                                                            | Free tier, no job infra (ADR-008).                                                                                                                                                                     |
| Append-only payments, derived balances                     | Editable payments / stored balances                                  | Traceability, no drift (ADR-006).                                                                                                                                                                      |
| Reduced tests (OD-17)                                      | Integration layer, browser matrix, nightly E2E, coverage %, Renovate | Owner asked to drop non-essentials; RLS matrix kept in full as the main security control.                                                                                                              |
| Merge discipline                                           | GitHub Pro for branch protection                                     | Owner's choice (cost).                                                                                                                                                                                 |
| Hand-built shared UI class sets                            | Full shadcn component install now                                    | No npm in the first session; shadcn `components.json` is ready — add components with `npx shadcn add` when useful.                                                                                     |
| No gamification (streaks etc.)                             | Duolingo-style features seen in UI research                          | Not in BRD/MVP.                                                                                                                                                                                        |
| Keep Supabase in Singapore for now                         | Recreate in Ohio immediately                                         | Owner deferred (OD-35); dev uses the local stack, so Phases 2–8 are unaffected.                                                                                                                        |

## 8. Gotchas learned the hard way

- **Supabase "email provider" vs "sign-ups"**: turning off the Email provider (dashboard) or `[auth.email] enable_signup = false` (CLI config) blocks **all** email/password sign-in (`email_provider_disabled`). Disable sign-ups only via `[auth] enable_signup = false` / dashboard "Allow new users to sign up". Production hit this once; CI hit it again.
- **Netlify did not auto-apply the Next.js adapter** → every route 404 ("No functions deployed"). Fixed by `[[plugins]] package = "@netlify/plugin-nextjs"`.
- **Netlify Free**: no function-region choice, no env-variable scopes; new UI has no "Project configuration" menu — use Manage → Keys and secrets / Versions and previews. Don't tick "Contains secret values" for `NEXT_PUBLIC_*` (secret scanning would fail the build). `NEXT_PUBLIC_*` changes need a rebuild.
- Supabase keys: copy with the Copy button; verify with `curl …/auth/v1/token?grant_type=password` before pasting into Netlify.
- **React compiler lint** rejects `Date.now()` / `performance.now()` in render → call helpers (`todayLongDate()`) instead.
- **CI loads `seed.sql` before pgTAP** → test fixtures must not reuse seed ids/emails; count only own fixtures.
- **gitleaks** flags long literal strings near words like key/password → allowlist test-only values in `.gitleaks.toml`, never real secrets.
- Next.js renders an empty `role="alert"` route announcer → in Playwright filter alerts by text.
- Keep the password show/hide button **outside** `<label>` (accessible name of the input).
- Free GitHub private repo: no branch protection.
- A commit pushed to a PR branch **after** the owner merged it is lost from `main` (happened twice, both times CLAUDE.md). Before pushing to a PR branch, check the PR is still open (`gh api repos/duyhan99/japanese-class-management/pulls/<n> --jq .merged`); if merged, branch again from `main`.

## 9. Rules (non-negotiable)

**Security**

- RLS on **every** table and `storage.objects`; default deny; policies + pgTAP RLS matrix + `-- rls-matrix:` marker in the same PR.
- Business operations use the user's session client (`src/lib/supabase/server.ts`). Secret key only in `src/lib/supabase/admin.ts` (account provisioning: create, reset password, ban/unban — ADR-012) and `scripts/bootstrap-teacher.mjs`; any action using it verifies an active teacher first. Never in `NEXT_PUBLIC_*` (ESLint + CI bundle check).
- Never trust client-supplied ids/roles. Role from `profiles.role`; server code uses `getCurrentUser()`/`requireRole()` (built on `getClaims()`), never `getSession()`.
- `SECURITY DEFINER`: `set search_path = ''`, fully qualified names, explicit `auth.uid()` checks, `revoke … from public, anon`.
- Views `with (security_invoker = true)`. Private buckets + short-lived signed URLs.
- No hard deletes of enrollment/attendance/tuition/payment history; payments append-only (void with reason).
- Redirect targets from user input go through `safeRedirectPath()` / `postSignInPath()`.
- Temporary passwords: shown once, never stored or logged.

**Data**: money `bigint` VND via `src/lib/money.ts`; instants `timestamptz`, local concepts `date`/`time`; all "today/this month" through `src/lib/time.ts` (`BUSINESS_TZ = 'Asia/Ho_Chi_Minh'`), never machine-local Date methods (ESLint) or hard-coded `+07:00`; UI strings only from `src/lib/i18n/vi.ts`; uuid ids; snake_case plural tables.

**Code**: `src/features/<domain>/{actions,queries,schemas,logic}.ts` + `components/`; `logic.ts` pure + unit-tested; server actions = authenticate → Zod parse → RPC/table op → revalidate, return typed results (no raw DB errors to UI); migrations forward-only, reviewed, production dump before applying (OPS-04).

**Tests (OD-17)**: Vitest for `logic.ts` + `lib/*` (`tests/unit/`); pgTAP for constraints/functions/RLS matrix; Playwright only the ≈ 5 smoke journeys of DEVELOPMENT-PLAN §3.3 (journey 1 = Phase 2).

## 10. Next steps (in order)

1. **Fix the failing E2E "inactive account cannot sign in"** (merged into `main` with PR #16 while failing; E2E runs only on PRs, so `main` CI shows green — the next PR will be red until this is fixed). Everything else is green (10/12 = this test × desktop/mobile). Seed sets `auth.users.banned_until = 'infinity'` for `hocvien.nghi@example.com`; the sign-in did not produce the "Tài khoản đã bị khóa" alert. Likely GoTrue does not report `error.code === 'user_banned'` for that value (or errors differently). Reproduce with `curl` against the local stack (`supabase start`, then `POST /auth/v1/token?grant_type=password`), then e.g. set `banned_until = now() + interval '100 years'` (what `ban_duration: '876000h'` produces) and/or map the real error code in `signIn`. Fix on a new branch from `main`, PR, green CI, then ask the owner to merge.
2. **Owner steps now due (Phase 2 is on `main`):** Netlify → add `SUPABASE_SECRET_KEY`; production `npx supabase link` + `npx supabase db push`; `node --env-file=.env.production.local scripts/bootstrap-teacher.mjs --email <owner email> --name "…"` (owner gave his personal email for now — do not commit it); sign in, change password, create a test student, verify the flow; Phase 2 demo.
3. Small Phase 2 polish if wanted: link "Đổi mật khẩu" in the teacher sidebar; align `health_check` return type in DATABASE-DESIGN; update Project `phase-0/DEVELOPMENT-PLAN.md` (Phase 9 gate lists OD-35 only in the repo mirror; Phase 2 "invite flow" now means OD-14 temp passwords).
4. Write a Phase 2 summary in the Project (`phase-2/PHASE-2-SUMMARY.md`) like Phase 1's.
5. **Phase 3** only after owner approval and the gate decisions OD-25, OD-34, OD-07 (capacity), OD-31.
6. Housekeeping: Dependabot PRs #2–#6 (GitHub Actions majors) and #13 (`@supabase/ssr` 0.7 → 0.12) — review/merge when convenient.

## 11. Commands & local accounts

```bash
npm install && npx supabase start            # Docker required; applies migrations + seed
cp .env.example .env.local                   # values from `npx supabase status`
npm run dev
npm run lint | format | typecheck | test | test:tz | test:db | test:e2e | check:rls
npm run build && npm run check:bundle
npm run db:reset | db:types
```

Seed accounts (local/CI only), password **`MatKhau-Local-2026`**:
`co.giao@example.com` teacher · `hocvien.a@example.com`, `hocvien.b@example.com` students · `hocvien.nghi@example.com` locked · plus "Phạm Thu Hà" (student record without account).

## 12. Git

Branch from `main`; PR to `main`; CI green before merge; Netlify deploys `main` only. Never commit `.env*` except `.env.example`. Commit trailer used so far: `Co-Authored-By: Claude …`.
