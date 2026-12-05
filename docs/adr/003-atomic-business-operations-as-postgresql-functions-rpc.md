# ADR-003 — Atomic business operations as PostgreSQL functions (RPC)

- **Date:** 2026-12-05
- **Status:** Proposed
- **Context:** Approving enrollment (capacity), self-check-in (window, duplicates), recording payments (overpayment) must be correct under concurrency.
- **Decision:** Implement multi-row invariants as PostgreSQL functions called through Supabase RPC; `SECURITY DEFINER` only when needed, always with `SET search_path = ''`, explicit `auth.uid()` checks, and `EXECUTE` revoked from `public`/`anon`.
- **Consequences:** + One transaction, row locks, constraints in one place. − Some logic in SQL; keep the number of functions small (≈ 10) and covered by pgTAP.
