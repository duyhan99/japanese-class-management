# Phase 1 — Deployment spike (AC1.5, OPS-06, OPS-08)

Goal: prove that Next.js 16 + Supabase Auth + a Server Action work on **Netlify Free**, measure latency from Viet Nam, and choose the Supabase region.

Status: **RUN 05-Dec-2026** — functional checks passed; latency from Viet Nam deferred by owner; region decision OPEN (see §3).

## 1. Setup checklist

### Supabase (production project, Free plan)
- [ ] Create project. Region: see §2 (candidate: **Southeast Asia (Singapore) `ap-southeast-1`**, nearest to Viet Nam).
- [ ] Authentication → Sign In / Providers:
  - **User Signups → "Allow new users to sign up": OFF** (OD-14 still open).
  - **Auth Providers → Email → "Enable Email provider": ON** — turning this off blocks every email/password sign-in (`email_provider_disabled`).
- [ ] Authentication → URL configuration: Site URL = `https://<site>.netlify.app`.
- [ ] Apply migrations: `npx supabase link --project-ref <ref>` then `npx supabase db push`.
- [ ] Create one spike user: Authentication → Users → Add user (auto-confirm), password ≥ 10 characters. Delete it at the end of Phase 1.
- [ ] Copy Project URL and publishable key (Settings → API Keys) with the **Copy button** (selected text may be truncated). Check the key works before putting it in Netlify:
      `curl -s -X POST 'https://<ref>.supabase.co/auth/v1/token?grant_type=password' -H 'apikey: <key>' -H 'Content-Type: application/json' -d '{"email":"…","password":"…"}'` → must return `access_token`.

### Netlify (Free plan)
- [ ] Add new project → Import an existing project → GitHub → this repo; production branch `main`. Build settings come from `netlify.toml`.
- [ ] Project configuration → Build & deploy (newer UI: Developer settings) → Continuous deployment → **Branches and deploy contexts** → Configure: Branch deploys = **Deploy only the production branch**; Deploy Previews = **Don't deploy Deploy Previews**. (`ignore` in `netlify.toml` also skips non-production builds.)
- [ ] Functions region: **cannot be changed on Free** (Pro+ only). New projects run functions in `cmh` (US East, Ohio). Check it at Cloud compute → Functions → Region and record it below — it drives the Supabase region choice (OPS-08, §3).
- [ ] Project configuration → Environment variables → Add a variable: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (same value for all deploy contexts). Scopes cannot be restricted on Free.
- [ ] **Do not add `SUPABASE_SECRET_KEY` in Phase 1** — no code uses it yet, and on Free it would be visible to every scope including builds. Add it in Phase 2 when invites/bootstrap need it.
- [ ] Deploys → Trigger deploy → **Clear cache and deploy site** (`NEXT_PUBLIC_*` values are baked in at build time).

### GitHub
- [ ] Repository stays **private** (OPS-07).
- [ ] **Deferred to Phase 9 (owner, 05-Dec-2026):** Settings → Secrets → Actions: `PROD_SUPABASE_URL`, `PROD_SUPABASE_PUBLISHABLE_KEY` (keep-alive, OPS-01). Run "Keep-alive" manually once → `Response: "ok"`.
- [ ] Settings → Branches: protect `main`, require CI jobs to pass.
- [ ] Settings → Code security: enable Dependabot alerts and security updates.

## 2. Results

| Check (AC1.5) | Result | Notes |
|---|---|---|
| Sign in on production | ✅ | After fixing key copy + Email provider toggle |
| Protected page `/spike` loads after sign-in, redirects when signed out | ✅ | |
| Server action "Chạy server action" returns OK | ✅ | |
| Sign out | ✅ | |
| Security headers present (`curl -I`) | ☐ | Not checked (also covered by E2E in CI) |

| Setting (OPS-08) | Value |
|---|---|
| Supabase region | Southeast Asia (Singapore) |
| Netlify functions region | Not checked; Free plan default `cmh` (US East, Ohio) |
| `/spike` "Thời gian gọi CSDL" (DB round trip seen by the server) | **1085 ms** page load, **854 ms** server action (one `health_check()` call each) |

Latency from Viet Nam — **deferred by owner (05-Dec-2026)**. To run later: `scripts/measure-latency.sh https://<site>.netlify.app 20 "<cookie>"` from a Vietnamese connection (home Wi-Fi and 4G):

| Path | Network | Median TTFB | Min | Max | Date |
|---|---|---|---|---|---|
| `/` | | | | | |
| `/login` | | | | | |
| `/spike` (signed in) | | | | | |

## 3. Decision

- **Region (OD-35, owner 05-Dec-2026): keep Supabase in Singapore for now; review before go-live** (before real student data, Phase 9 gate). Netlify Free functions stay in US East (Ohio) — server→DB calls cost ~1 s each until then. Development uses the local Supabase stack, so Phases 2–8 are unaffected; keep queries per page low (RPCs/views).
- Netlify Free acceptable for production? Functionally yes (sign-in, protected page, server action, sign-out work). Performance depends on OD-35.
- Latency from Viet Nam: deferred by owner.
- Free SMTP provider for auth emails: to check with OD-14 in Phase 2 (RISK-T05).
- Spike user `testuser1@…`: delete at the end of Phase 1.
