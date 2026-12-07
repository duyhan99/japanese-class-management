# ADR-013 — Web app on Cloudflare Workers (OpenNext)

- **Date:** 2026-12-07
- **Status:** Accepted (owner, 07-Dec-2026; revises the web part of OD-16 / ADR-010 and OD-35)
- **Context:** Netlify Free charges 15 of its 300 monthly credits per production deploy, and traffic uses credits too. When credits run out, the whole site is paused ("Site not available") and deploys are blocked until the next cycle. Within a week the project was down to one deploy. Netlify Free also runs functions in Ohio, far from Supabase in Singapore (OD-35: about 1 s per database round trip).
- **Decision:** The Next.js app runs as one Cloudflare Worker named `haku`, built with the OpenNext adapter (`@opennextjs/cloudflare`, pinned) and served at `haku.<account>.workers.dev`. Supabase stays as is (Free, Singapore).
  - **Plan:** start on Workers Free. Upgrade to Workers Paid ($5/month: 10 MiB Worker, 30 s CPU) if Workers Observability shows CPU-limit errors (1102). On Free each request may use 10 ms of CPU, and render cost was measured at roughly 18–35 ms per teacher page on Node in the dev container. Upgrading needs no code change.
  - **Deploys:** by hand only. GitHub Actions → **Deploy production** builds `main` and runs `wrangler deploy` (secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`; repository variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). Workers Builds (Cloudflare's Git integration) is not used. It would deploy on every merge, before a migration has been applied, and would build preview versions of unreviewed branches with the production keys. `preview_urls` is off for the same reason.
  - **Secret key:** `SUPABASE_SECRET_KEY` is a Worker secret, set in the Cloudflare dashboard. With `nodejs_compat`, Worker variables fill `process.env`.
- **Consequences:**
  - + No deploy quota.
  - + The Worker runs near the user (Viet Nam), so each round trip to Singapore is much shorter than from Ohio.
  - + CI tests the Worker build itself: E2E runs against `wrangler dev` (workerd), plus a size check (`scripts/check-worker-size.sh`, below the Free limit of 3 MiB gzip; 1.7 MiB at adoption).
  - − OpenNext's support for Node middleware (`proxy.ts`) is labelled experimental. It is covered by the E2E run on every PR, and the adapter version is pinned.
  - − On Cloudflare, a CSP header from `next.config.ts` replaces the proxy's nonce CSP. The static CSP was therefore removed (frame-ancestors is in `buildCsp`; `X-Frame-Options: DENY` stays), and an E2E test checks that pages carry exactly one nonce CSP.
  - − OpenNext embeds `.env*` files present at build time into the server bundle. No such file is committed (only `.env.example`, empty), and deploys build from a clean checkout. `check:bundle` also scans the public assets (`.open-next/assets`).
- **Migration:** Netlify keeps serving its last deploy as a fallback until the Worker has run well for 1–2 weeks. Then `netlify.toml` and `scripts/netlify-ignore.sh` are removed and the Netlify site is deleted.
