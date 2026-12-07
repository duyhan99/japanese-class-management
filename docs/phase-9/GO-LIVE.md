# Go-live checklist (Phase 9)

Owner steps, all done in the browser, in this order. Tick each box (edit this file on GitHub, or tell Claude in a session and it records it). Claude cannot do these: they need production secrets or dashboard access.

## A. Bring production up to date
- [ ] 1. GitHub → Actions → **DB migrate (production)** on `main`: run `dry-run`, then `apply` + `APPLY`.
- [ ] 2. GitHub → Actions → **Deploy production**.
- [ ] 3. Open the site, sign in as the teacher, open every menu item once.

## B. Secrets for the automatic jobs
GitHub → repository → Settings → Secrets and variables → Actions → **New repository secret**. All the values come from the Supabase Dashboard of the production project.

- [ ] 4. `PROD_SUPABASE_URL`: Project Settings → Data API → Project URL.
- [ ] 5. `PROD_SUPABASE_PUBLISHABLE_KEY`: Project Settings → API Keys → publishable key (use the copy button).
- [ ] 6. Check that `SUPABASE_ACCESS_TOKEN`, `PROD_SUPABASE_PROJECT_REF`, `PROD_SUPABASE_DB_PASSWORD` and `PROD_BACKUP_PASSPHRASE` exist. They were set for "DB migrate".
- [ ] 7. **Save `PROD_BACKUP_PASSPHRASE` in a password manager too.** GitHub never shows a secret again, and without the passphrase no backup can be opened.

## C. Run each job once by hand
- [ ] 8. Actions → **Keep-alive (OPS-01)** → Run workflow. The log must show `Response: "ok"`.
- [ ] 9. Actions → **Backup (production)** → Run workflow, tick **files**. It must be green, and its summary lists the tables and row counts.
- [ ] 10. Actions → **Restore drill (backup check)** → Run workflow (leave `run_id` empty). The summary must end with `RESTORE: PASS`. Record it in the drill log at the end of [`docs/RUNBOOK.md`](../RUNBOOK.md).

## D. Supabase settings
- [ ] 11. Authentication → Sign In / Providers → **Allow new users to sign up: OFF** (OD-14). Leave the Email provider ON.
- [ ] 12. Authentication → URL Configuration → Site URL = the Cloudflare address (`https://haku.<account>.workers.dev`, ADR-013), also added to Redirect URLs.
- [ ] 13. **Advisors → Security Advisor** → Refresh: no errors or warnings. The same check now runs in CI on the local database.
- [ ] 14. Delete any test or spike users that are left in Authentication → Users.

## E. GitHub settings
- [ ] 15. Settings → Branches → protect `main`: require the CI checks (Lint · typecheck · unit, Database (pgTAP), Build · bundle check · E2E smoke, Secret scan).
- [ ] 16. Settings → Code security → Dependabot alerts and security updates: ON.
- [ ] 17. Settings → Notifications (your account): e-mail on failed workflow runs, so a failed backup or keep-alive reaches you (OPS-07).

## F. With the teacher
- [ ] 18. Run the UAT script ([`UAT-SCRIPT.md`](UAT-SCRIPT.md)) with the teacher, including one pass on a real iPhone and one on a real Android phone, both on 4G. This replaces the latency measurement from Viet Nam (OD-32: performance is judged here).
- [ ] 19. Fix what UAT finds (Claude), then repeat the failed steps.
- [ ] 20. **Sign-off:** the teacher and the owner agree the app is ready. Record the date here: ____.

## G. Real data
- [ ] 21. Enter the current students and classes. If there are many, ask Claude for a one-off import (RISK-B07).
- [ ] 22. The bank QR code for payments is postponed by the owner (OD-38). It is not part of go-live.

After go-live, Phase 8 (materials, assignments, grades) starts only with the owner's approval.
