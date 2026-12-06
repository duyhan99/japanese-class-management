# Phase 9 security review (release gate)

**Review date:** 06-Dec-2026, at commit `main` + PR 9b. Checked by Claude in a cloud session against the local stack, which has the same migrations as production. The items marked **owner** must be confirmed on production (go-live checklist, [`GO-LIVE.md`](GO-LIVE.md)).

**Result: no open Critical or High findings.**

## Database and authorization

| Check | How | Result |
|---|---|---|
| RLS on every table, default deny | `npm run check:rls`; pgTAP RLS matrix {anon, teacher, student A, student B, inactive} on all 13 tables; restore drill counts public tables without RLS | ✅ 13/13 tables tested; 0 without RLS |
| Supabase Security Advisor | `supabase db advisors --type security` (local); now also a CI step that fails on any warning | ✅ no issues. **Owner:** Dashboard → Advisors → Security on production shows none |
| `SECURITY DEFINER` functions use `search_path = ''` | query on `pg_proc` (`prosecdef` without `search_path=""`) | ✅ 0 of 42 |
| What `anon` can reach | `has_function_privilege('anon', …)`, `role_table_grants` | ✅ only `health_check()` (keep-alive); no table |
| Views | `pg_views` in `public` | ✅ none (no `security_invoker` risk) |
| Role from `profiles.role`, not `user_metadata`; no client update of `role` | pgTAP 010 (column privilege) | ✅ |
| Teacher notes never reach a student | pgTAP 020 (no SELECT on `students` for students; `get_my_student_profile()` without notes) | ✅ |
| Fees, tuition, payments are teacher only (OD-36) | pgTAP 040 / 080; E2E journey 5 | ✅ |
| Append-only payments; no hard delete of history | pgTAP 080 (guards 55000) | ✅ |
| Personal-data erasure (OD-19) is teacher only and freezes the record | pgTAP 090 (30 tests) | ✅ |
| Storage: private bucket; path-based policies | pgTAP 020 / 090; bucket `avatars` `public = false`, 2 MB, JPG/PNG/WebP | ✅ |
| `plpgsql_check` (`supabase db lint`) | local | ⚠️ warnings only: text literals `'{}'` assigned to array variables in `generate_sessions`, and a text default for an enum in `create_monthly_tuition`. These are implicit casts that work; not a security issue |

## Application

| Check | How | Result |
|---|---|---|
| Secret key only in `src/lib/supabase/admin.ts` (`server-only`), after an active-teacher check | grep: used by `accounts/actions.ts`, `accounts/provision.ts`, `students/actions.ts` (erasure); each calls `getActiveTeacher()` first; ESLint rule | ✅ |
| No secret in the client bundle | `npm run check:bundle` (CI on every PR) | ✅ |
| Server actions: authenticate → Zod → RPC; no raw DB errors | code review; `runSafely` wraps every exported action | ✅ |
| Route handlers check the caller themselves | `/api/avatars/[profileId]` (RLS decides, 404 otherwise); `/api/exports/*` (`getActiveTeacher()`, 404 otherwise); manual test: a student gets 404 | ✅ |
| IDOR: ids in URLs and forms | every teacher page and action reads under the caller's session (RLS); student RPCs act on `auth.uid()` only | ✅ |
| Open redirects | `safeRedirectPath()` on `next` | ✅ (unit tests) |
| CSV injection in exports | text starting with `= + - @` gets a leading `'` (unit tests) | ✅ |
| Security headers | HSTS, nosniff, Referrer-Policy, X-Frame-Options DENY, Permissions-Policy (`next.config.ts`) | ✅ |
| **Content-Security-Policy with a nonce (SEC-09)** | new in 9b: per request in `src/lib/supabase/proxy.ts` (`default-src 'self'`, scripts by nonce + `strict-dynamic`, no `unsafe-inline`/`unsafe-eval`, `frame-ancestors 'none'`). Every page is rendered dynamically so it carries the nonce. Browser check: 0 CSP violations on login, privacy and the teacher pages; E2E green | ✅ |
| Public sign-up disabled (OD-14) | `supabase/config.toml` `enable_signup = false` | ✅ local. **Owner:** Authentication → Sign In / Providers → "Allow new users to sign up" is off on production |
| Dependencies | `npm audit --omit=dev` | ✅ 0 vulnerabilities. Dependabot is enabled (`.github/dependabot.yml`) |
| Secrets in git | gitleaks in CI on every push | ✅ |

## Operations

| Check | Result |
|---|---|
| Daily encrypted backup off the platform (OD-18) | ✅ workflow `backup.yml`. **Owner:** set secrets, first run green |
| Restore proven (OPS-05) | ✅ locally (see the RUNBOOK drill log). **Owner:** run "Restore drill" once on the first real backup |
| Keep-alive (OPS-01) | **Owner:** secrets `PROD_SUPABASE_URL`, `PROD_SUPABASE_PUBLISHABLE_KEY`, then one manual run |
| Privacy notice | ✅ `/privacy` (linked from login and the student "Tôi" page) |
| Data residency (RISK-B06) | Data in Singapore (Supabase) and processed in the US (Netlify functions, GitHub backups); stated in the privacy notice. The owner accepted this with OD-35 |

## Accepted risks / follow-ups (not blocking)

- **Cross-border data** (Singapore/US) under Viet Nam's personal-data rules. The privacy notice states it. Legal review is the owner's call.
- **Backups older than an erasure** keep the erased data for up to 90 days. Stated in the notice.
- **Netlify Free cannot restrict the secret key's scope.** Keep it only in Netlify's environment variables (Free-plan limit, ADR-010).
- **Performance advisor (INFO):** foreign keys on `created_by`/`updated_by` columns have no index. These are tiny tables (< 50 students), so no action is needed.
