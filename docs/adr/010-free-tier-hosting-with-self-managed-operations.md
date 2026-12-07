# ADR-010 — Free-tier hosting with self-managed operations

- **Date:** 2026-12-05
- **Status:** Accepted (OD-16, 05-Dec-2026). Web hosting revised by [ADR-013](013-cloudflare-workers-hosting.md) (Cloudflare Workers, 07-Dec-2026); Supabase Free and the OPS rules stay.
- **Context:** < 50 students; owner prefers free hosting. Vercel Hobby is non-commercial only.
- **Decision:** Netlify Free (web, deploy from `main` only, previews off) + Supabase Free (DB/Auth/Storage). Environments: local + production. Mandatory operating rules OPS-01…OPS-08 (`phase-0/ARCHITECTURE.md` §9.1): keep-alive job, daily encrypted off-platform `pg_dump`, monthly file sync, pre-migration dump, restore drill, Netlify credit discipline, failure alerts, region co-location.
- **Consequences:** + Zero monthly cost; upgrade to paid plans needs no code change. − Backups and keep-alive are our responsibility (RISK-T02, RISK-T11, RISK-D06).
- **Implementation note (Phase 1):** `netlify.toml` skips every non-production build (OPS-06); `.github/workflows/keep-alive.yml` calls `health_check()` every 3 days (OPS-01). Region choice (OPS-08) is recorded in `docs/phase-1/DEPLOYMENT-SPIKE.md`.
