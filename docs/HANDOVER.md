# Handover: Japanese Class Management (Haku), release 1

Snapshot of what is delivered, where it runs, how to operate it, and what is still open. Date: 07/12/2026.

## 1. What is delivered

One teacher (Huế), fewer than 50 students, two roles. The UI is in Vietnamese and works on phones and desktops.

| Area | Teacher | Student |
|---|---|---|
| Accounts | Creates student logins with a one-time temporary password, resets passwords, locks and unlocks accounts (ADR-012, OD-14). | Signs in, must change the temporary password, edits own name and avatar (OD-31). |
| Students | Profiles (name, e-mail, phone, birth date, private notes), search, stop and restart, erase personal data on request (OD-19). | Sees own profile only. Never sees notes or other students. |
| Locations | Add, edit, Google Maps link, stop using. | Sees the location and map link of their classes. |
| Classes | Draft → Open → Closed → Archived lifecycle (OD-34), capacity (OD-07; 1:1 = capacity 1, OD-20), effective-dated monthly fee (OD-06), direct enrollment and withdrawal (OD-08, OD-22). | Browses open classes, requests to join, cancels a request (OD-21). |
| Requests | Approve (or over capacity, after confirming) or reject with a reason. | Sees pending or rejected status and can send again. |
| Schedule | Weekly slots, generate sessions with preview (OD-02, OD-09), single extra session, reschedule, cancel with reason, bulk cancel by date range, no overlaps (OD-33). | Next session, upcoming and past sessions, cancellations and reschedules. |
| Tuition | Monthly generation with preview, prorated suggestion for mid-month starts (OD-01), due day (default 10, OD-23), record payment (paid in full, OD-38), void with reason (append-only), adjust, waive, outstanding list. | None: students have no access to tuition (OD-36). |
| Dashboards and exports | Today's sessions, pending work, KPIs; CSV for students, classes, tuition (OD-29). | Home with the next session. |

Not included, by decision:
- attendance (OD-37);
- automatic refunds (OD-05);
- student or guardian logins for minors without e-mail (OD-25);
- bank QR code (postponed, OD-38);
- Phase 8 (materials, assignments, grades): only after owner approval, with the OD-11 decisions.

## 2. Where it runs

| Piece | Service | Notes |
|---|---|---|
| Web app | Cloudflare Workers, Worker `haku`, Free plan (ADR-013) | URL `https://haku.<account-subdomain>.workers.dev`. Upgrade to Workers Paid ($5/month) if CPU-limit errors (1102) appear in Observability. |
| Database, auth, files | Supabase Free, Singapore (OD-35) | Kept awake by "Keep-alive" and the daily backup. |
| Code, CI, operations | GitHub `duyhan99/japanese-class-management` | All operations are manual GitHub Actions workflows. |
| Fallback | Netlify (`netlify.toml`) | Remove after 1–2 stable weeks on Cloudflare (see §6). |

## 3. Documents

| For | Document |
|---|---|
| Teacher (Vietnamese) | [`docs/user-guide/HUONG-DAN-GIAO-VIEN.md`](user-guide/HUONG-DAN-GIAO-VIEN.md) |
| Students (Vietnamese, can be sent as is) | [`docs/user-guide/HUONG-DAN-HOC-VIEN.md`](user-guide/HUONG-DAN-HOC-VIEN.md) |
| Owner: releasing, backups, restore, accounts, monitoring | [`docs/RUNBOOK.md`](RUNBOOK.md) |
| Owner: go-live steps still to tick | [`docs/phase-9/GO-LIVE.md`](phase-9/GO-LIVE.md) |
| Acceptance test with the teacher | [`docs/phase-9/UAT-SCRIPT.md`](phase-9/UAT-SCRIPT.md) |
| Security review | [`docs/phase-9/SECURITY-REVIEW.md`](phase-9/SECURITY-REVIEW.md) |
| Decisions and architecture | [`docs/05-OPEN-DECISIONS.md`](05-OPEN-DECISIONS.md), [`docs/adr/`](adr/) |
| Developers (and Claude sessions) | [`README.md`](../README.md), [`CLAUDE.md`](../CLAUDE.md) |

## 4. Releasing a change (summary of RUNBOOK §1)

1. Ask for the change in a Claude Code cloud session. It opens a PR; CI must be green.
2. Merge the PR into `main`.
3. If the PR says it has a migration: Actions → **DB migrate (production)**, first `dry-run`, then `apply` and type `APPLY`.
4. Actions → **Deploy production**.

Skipping step 3 breaks pages: on 07/12/2026 the students list was empty until the migration ran. Failed queries now leave a `[db]` line in Cloudflare → `haku` → Observability (RUNBOOK §8).

## 5. Secrets and access (values never in chats or sessions)

- **GitHub secrets:**
  - deploy: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`;
  - database: `SUPABASE_ACCESS_TOKEN`, `PROD_SUPABASE_PROJECT_REF`, `PROD_SUPABASE_DB_PASSWORD`;
  - backups: `PROD_BACKUP_PASSPHRASE` (**also keep it in a password manager**);
  - keep-alive: `PROD_SUPABASE_URL`, `PROD_SUPABASE_PUBLISHABLE_KEY`.
- **GitHub variables:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- **Cloudflare Worker secret:** `SUPABASE_SECRET_KEY`.
- **Supabase Auth:** Site URL and Redirect URLs must equal the Worker URL. Update them whenever the URL changes.

## 6. Open items

- [ ] Finish `docs/phase-9/GO-LIVE.md`. In particular:
  - backup and keep-alive secrets, plus the first backup and restore drill;
  - sign-ups off;
  - branch protection;
  - UAT with the teacher on a real iPhone and a real Android phone, then sign-off.
- [ ] Enter real students and classes. If there are many, ask for a one-off import.
- [ ] After 1–2 stable weeks on Cloudflare:
  - a clean-up PR removes `netlify.toml` and `scripts/netlify-ignore.sh`;
  - the owner deletes the Netlify site.
- [ ] Watch Cloudflare Observability for 1102 errors. If they appear, move to Workers Paid.
- [ ] Bank QR code for payments (OD-38), when the owner decides how it is shown.
- [ ] Phase 8: needs the OD-11 answers and owner approval.

## 7. Test status at handover

CI runs on every PR:
- lint, typecheck and unit tests (134);
- pgTAP database tests: constraints, functions, and the RLS matrix for every table;
- the Supabase security advisor;
- a secret scan;
- client bundle and Worker size checks;
- Playwright smoke journeys against the built Worker (16 passed, 2 skipped by design).
