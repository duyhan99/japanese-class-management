# Runbook: operating the app in production

The owner works only in the browser (GitHub, Cloudflare, Supabase dashboards). Every procedure here is a numbered list of dashboard steps. If something isn't covered, open a Claude Code cloud session and ask; don't improvise on production.

**Where things live**
- App: Cloudflare Worker `haku` (`haku.<account>.workers.dev`, ADR-013). The old Netlify site stays as a fallback until it is removed.
- Database, auth and files: Supabase Free (Singapore, OD-35).
- Backups: GitHub Actions artifacts.
- Secrets: GitHub → Settings → Secrets and variables → Actions, and Cloudflare → Workers & Pages → `haku` → Settings → Variables and Secrets (`SUPABASE_SECRET_KEY`). Production secrets never go into a chat or a Claude session.

| GitHub secret | Used by | Where to get it |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | Deploy production | Cloudflare → My Profile → API Tokens → template "Edit Cloudflare Workers" |
| `CLOUDFLARE_ACCOUNT_ID` | Deploy production | Cloudflare → Workers & Pages → Account ID |
| Variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Deploy production (built into the app) | Supabase → Project Settings → API Keys / Data API |
| `SUPABASE_ACCESS_TOKEN` | DB migrate, Backup, Restore production | Supabase → Account → Access Tokens |
| `PROD_SUPABASE_PROJECT_REF` | DB migrate, Backup | Supabase → Project Settings → General → Project ID |
| `PROD_SUPABASE_DB_PASSWORD` | DB migrate, Backup | Supabase → Project Settings → Database (reset if unknown) |
| `PROD_BACKUP_PASSPHRASE` | DB migrate, Backup, Restore drill, Restore production | Chosen by you. **Keep a copy in a password manager**: without it no backup can be opened. |
| `PROD_SUPABASE_URL`, `PROD_SUPABASE_PUBLISHABLE_KEY` | Keep-alive | Supabase → Project Settings → API Keys / Data API |
| `RESTORE_TARGET_DB_URL` | Restore production only | Set only during a restore (§5), then delete |

## 1. Releasing changes

1. Merge the PR(s) to `main`. Merging alone deploys nothing.
2. If a merged PR contains a migration, update the database:
   1. GitHub → Actions → **DB migrate (production)** → Run workflow on `main` with mode `dry-run`. Check that the list shows the expected migration(s).
   2. Run it again with mode `apply` and confirm `APPLY`. The workflow takes its own encrypted dump first (OPS-04, kept 30 days).
3. GitHub → Actions → **Deploy production** → Run workflow on `main`. It builds and deploys to Cloudflare in a few minutes. There is no monthly limit.
4. Open the site, sign in, and look at the dashboard.

## 2. Backups (OD-18, OPS-02/03)

- **Automatic:** the **Backup (production)** workflow runs every day at 02:41 (Viet Nam time). It saves an encrypted `.7z` of the database (roles, schema, data, migration history), named `prod-<time>.7z`.
- **Files:** on the 1st of each month the backup also contains every Storage file (avatars, materials since Phase 8b, exercise files and homework submissions since Phase 8c, one folder per bucket), named `prod-<time>-files.7z`.
- **Retention:** 90 days, the GitHub maximum. The repository's artifact storage is limited (500 MB on GitHub Free for private repositories). The database backups are tiny; the monthly file backups grow with the avatars (each ≤ 2 MB) , the teacher's materials and exercise files (each ≤ 20 MB) and the students' homework files (each ≤ 10 MB). **Watch the size of the `-files` backups** (run summary). Three monthly file backups are kept at once, so when one passes about 150 MB the repository storage runs short. Then ask in a Claude session: options are fewer kept file backups, or prefer links (Drive, YouTube) for large materials.
- **Check:** GitHub → Actions → Backup (production) → the latest run must be green. Its summary shows the size and the row count per table (numbers only). A failed run e-mails the repository owner; don't ignore it.
- **Backup by hand** (e.g. before a risky change): Run workflow, and tick **files** to include Storage files.
- **Opening a backup:** download the artifact (run page → Artifacts) and open it with 7-Zip or Keka using `PROD_BACKUP_PASSPHRASE`. It contains personal data: keep it on an encrypted disk, and delete it when done.
- Until the four secrets above are set, the workflow skips itself with a warning.

## 3. Restore drill (OPS-05)

This proves a backup can actually be restored. It runs automatically on the 2nd of each month, and can be run by hand:

1. GitHub → Actions → **Restore drill (backup check)** → Run workflow. Leave `run_id` empty to test the newest backup.
2. The run decrypts the backup on the GitHub runner, restores it into a fresh, empty, throw-away Supabase stack on that runner, and compares the row count of every table.
3. The summary must end with **`RESTORE: PASS`**. Production is never touched, and the decrypted data is deleted with the runner.

Record each drill you run by hand (date, run link, PASS/FAIL) in the table at the end of this file.

## 4. Keep-alive (OPS-01)

Supabase Free pauses a project after about a week without activity. **Keep-alive (OPS-01)** calls the read-only `health_check()` every 3 days, and the daily backup also keeps the project active.

- Run it once by hand after setting its secrets. The log must show `Response: "ok"`.
- **If the project is paused anyway:** Supabase Dashboard → the project → **Restore project**. It takes a few minutes, and no data is lost.

## 5. Disaster recovery: the production project is lost or broken

Use this only when the Supabase project cannot be repaired (deleted, corrupted). For a bad data change, ask in a Claude session first; a targeted SQL fix is usually better than a full restore.

1. **Create the new project.** Supabase → **New project**, region **Southeast Asia (Singapore)**, with a new database password. Leave it empty: don't run migrations or create users.
2. **Get its connection string.** In the new project → **Connect** → **Session pooler** → copy the URI and put the database password into it.
3. **Add the restore secret.** GitHub → Settings → Secrets → add `RESTORE_TARGET_DB_URL` = that URI.
4. **Run the restore.** GitHub → Actions → **Restore production (disaster recovery)** → Run workflow on `main`:
   - `target_ref` = the new project's ID;
   - `confirm` = `RESTORE`;
   - leave the run ids empty to use the newest backups.

   The workflow refuses a project that already has tables. It restores the database, uploads the Storage files from the newest monthly file backup, and must end with `RESTORE: PASS`.
5. **Point everything at the new project:**
   - GitHub secrets `PROD_SUPABASE_PROJECT_REF`, `PROD_SUPABASE_DB_PASSWORD`, `PROD_SUPABASE_URL`, `PROD_SUPABASE_PUBLISHABLE_KEY`.
   - GitHub variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the Cloudflare Worker secret `SUPABASE_SECRET_KEY` (new project → Project Settings → API Keys).
6. **Turn off public sign-ups** in the new project: Authentication → Sign In / Providers → **Allow new users to sign up** = off (OD-14).
7. **Deploy and check.** Run **Deploy production**, then sign in as the teacher and check students, classes and tuition.
8. **Clean up.** Delete the `RESTORE_TARGET_DB_URL` secret. Everyone must sign in again: sessions don't carry over, but passwords do.

What can be lost: everything after the last daily backup, at most about 1 day. Avatars uploaded after the last monthly file backup are also lost; the app then shows initials.

## 6. Accounts

- **Student forgot their password:** Học viên → the student → **Đặt lại mật khẩu**. Give them the temporary password in person.
- **Student leaves:** withdraw them from their classes, then **Khóa tài khoản** (login) or **Ngưng học viên** (no login). If they ask for their data to be erased, the erase steps are in §7.
- **Teacher forgot her password, or the teacher account must be created:** see the "Teacher account (production)" section of `README.md` (Supabase Dashboard: SQL Editor).

## 7. Erasing a student's personal data (OD-19)

1. **Prepare the student:**
   - withdraw them from every class;
   - settle or waive their unpaid tuition;
   - stop the student (**Khóa tài khoản**, or **Ngưng học viên** for a record without a login).
2. **Erase:** Học viên → the student → **Xoá dữ liệu cá nhân** → tick the confirmation → submit. This can't be undone. Tuition history stays, anonymized.
3. **Old copies:** older backups keep the old data until they expire (90 days). That's acceptable and stated in the privacy notice (`/privacy`).

## 8. Monitoring

- Failed GitHub workflows (backup, keep-alive, restore drill) e-mail the repository owner (OPS-07).
- App errors: Cloudflare → Workers & Pages → `haku` → **Observability** (Logs). Search for `[action:`, `[route:`, `[db]` or `[query:`. A `[db] … 42703 … does not exist` (column) or `42883`/`PGRST202` (function) line almost always means a migration was merged but "DB migrate (production)" was not run: run it (dry-run, then apply). The same page shows CPU time per request: on Workers Free, errors 1102 (CPU limit) mean it is time to upgrade to Workers Paid (Workers & Pages → Plans), with no code change. The error page shows a code (digest) the user can read out.
- Supabase → Advisors → Security / Performance: check after each migration. It must show no errors.

## Restore drill log

| Date | Run | Backup | Result | By |
|---|---|---|---|---|
| 06/12/2026 | local (Claude cloud session) | local stack dump | PASS (13 tables, counts equal) | Claude, while building the workflow |
