# ADR-012 — Teacher-provisioned accounts with temporary passwords

- **Date:** 2026-12-05
- **Status:** Accepted (OD-14, owner 05-Dec-2026)
- **Context:** OD-14 asked how students get accounts. The owner chose: the teacher creates each account with a temporary password, hands it over in person or by chat, and the student must set a new password at first sign-in. No public sign-up; forgotten passwords are reset by the teacher. This avoids running an SMTP provider for the MVP (RISK-T05).
- **Decision:**
  - Public sign-up stays disabled (`supabase/config.toml`, production dashboard).
  - A trigger on `auth.users` creates the `profiles` row, **always** with role `student` and `must_change_password = true`. Role is never read from `user_metadata`. No authenticated user (teacher included) has the column privilege to update `profiles.role`; only the service role (bootstrap script) sets `teacher`.
  - The teacher's "Học viên" page creates accounts, resets passwords and locks/unlocks accounts through `src/lib/supabase/admin.ts` (secret key). This widens ADR-002's "invites and bootstrap" to **account provisioning** (create, reset password, ban/unban). Every such server action first checks, under the caller's own session, that the caller is an active teacher; all other writes (students row, `must_change_password`, `status`) go through the teacher's session so RLS still applies.
  - Temporary passwords: 12 characters (14 for the teacher bootstrap) from an alphabet without look-alike characters, generated with `crypto.getRandomValues` and rejection sampling; shown once, never stored or logged.
  - `/t` and `/s` layouts send a user with `must_change_password` to `/change-password`; after `auth.updateUser`, the RPC `mark_password_changed()` clears the flag for `auth.uid()` only.
  - Locking an account sets `profiles.status = 'inactive'` (RLS then hides every row, AC2.4) and bans the auth user (no new sign-in or refresh). A user cannot change their own status (trigger guard).
  - Teacher account: `scripts/bootstrap-teacher.mjs --email … --name …` (create) or `--reset` (recovery). The email is a run-time argument, not stored in the repository.
- **Consequences:** + No email infrastructure; simple for < 50 students taught in person. + Role escalation is blocked at the privilege level, not only by policy. − The teacher handles every forgotten password. − Temporary passwords travel through a chat channel; mitigated by the forced change and by showing them once. − Residual: a user could call `mark_password_changed()` without changing their password; it only affects their own account.
- **Later:** an email invite flow (ARCHITECTURE §5 original proposal) can be added beside this without schema changes.
