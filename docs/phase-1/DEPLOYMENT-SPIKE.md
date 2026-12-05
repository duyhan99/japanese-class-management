# Phase 1 — Deployment spike (AC1.5, OPS-06, OPS-08)

Goal: prove that Next.js 16 + Supabase Auth + a Server Action work on **Netlify Free**, measure latency from Viet Nam, and choose the Supabase region.

Status: **NOT RUN YET** — needs the owner's Netlify and Supabase accounts. Fill in the tables below and commit.

## 1. Setup checklist

### Supabase (production project, Free plan)
- [ ] Create project. Region: see §2 (candidate: **Southeast Asia (Singapore) `ap-southeast-1`**, nearest to Viet Nam).
- [ ] Authentication → Sign In / Providers → Email: **disable "Allow new users to sign up"** (OD-14 still open).
- [ ] Authentication → URL configuration: Site URL = `https://<site>.netlify.app`.
- [ ] Apply migrations: `npx supabase link --project-ref <ref>` then `npx supabase db push`.
- [ ] Create one spike user: Authentication → Users → Add user (auto-confirm), password ≥ 10 characters. Delete it at the end of Phase 1.
- [ ] Copy Project URL, publishable key, secret key (Settings → API Keys).

### Netlify (Free plan)
- [ ] Import the GitHub repo; production branch `main`.
- [ ] Site configuration → Build & deploy → **Deploy Previews: Don't deploy**, **Branch deploys: production branch only** (also enforced by `ignore` in `netlify.toml`).
- [ ] Functions region: same continent as the Supabase region (Site configuration → Functions → Region, if available on the plan). Record it below.
- [ ] Environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (all scopes); `SUPABASE_SECRET_KEY` (scope **Functions** only).

### GitHub
- [ ] Repository stays **private** (OPS-07).
- [ ] Settings → Secrets → Actions: `PROD_SUPABASE_URL`, `PROD_SUPABASE_PUBLISHABLE_KEY` (keep-alive, OPS-01). Run "Keep-alive" manually once → green.
- [ ] Settings → Branches: protect `main`, require CI jobs to pass.
- [ ] Settings → Code security: enable Dependabot alerts and security updates.

## 2. Results

| Check (AC1.5) | Result | Notes |
|---|---|---|
| Sign in on production | ☐ | |
| Protected page `/spike` loads after sign-in, redirects when signed out | ☐ | |
| Server action "Chạy server action" returns OK | ☐ | |
| Sign out | ☐ | |
| Security headers present (`curl -I`) | ☐ | |

| Setting (OPS-08) | Value |
|---|---|
| Supabase region | |
| Netlify functions region | |
| `/spike` "Thời gian gọi CSDL" (DB round trip seen by the server) | |

Latency from Viet Nam — run `scripts/measure-latency.sh https://<site>.netlify.app 20 "<cookie>"` from a Vietnamese connection (home Wi-Fi and 4G):

| Path | Network | Median TTFB | Min | Max | Date |
|---|---|---|---|---|---|
| `/` | | | | | |
| `/login` | | | | | |
| `/spike` (signed in) | | | | | |

## 3. Decision

- Region chosen: …
- Netlify Free acceptable for production? … (fallbacks: Cloudflare Workers via OpenNext, or a paid plan — `phase-0/ARCHITECTURE.md` §3)
- Free SMTP provider for auth emails (if OD-14 needs email): quota checked … (RISK-T05)
