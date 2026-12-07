# Architecture Decision Records

One file per decision. Status: **Accepted** (owner decision recorded) · **Proposed** (design choice inside the approved stack; may be revisited in review). Source: `phase-0/ARCHITECTURE.md` v0.4, `05-OPEN-DECISIONS.md`.

| ADR | Title | Status |
|---|---|---|
| [001](001-modular-monolith-on-next-js-16-supabase.md) | Modular monolith on Next.js 16 + Supabase | Accepted (OD-15, 05-Dec-2026) |
| [002](002-row-level-security-is-the-primary-authorization-boundary.md) | Row Level Security is the primary authorization boundary | Proposed |
| [003](003-atomic-business-operations-as-postgresql-functions-rpc.md) | Atomic business operations as PostgreSQL functions (RPC) | Proposed |
| [004](004-no-orm-supabase-js-generated-types-sql-views.md) | No ORM; supabase-js + generated types + SQL views | Proposed |
| [005](005-separate-enrollment-requests-and-enrollments.md) | Separate `enrollment_requests` and `enrollments` | Proposed |
| [006](006-append-only-payments-derived-balances.md) | Append-only payments; derived balances | Proposed |
| [007](007-tuition-amount-snapshot-effective-dated-class-fees.md) | Tuition amount snapshot + effective-dated class fees | Proposed |
| [008](008-teacher-triggered-idempotent-generation-no-cron.md) | Teacher-triggered, idempotent generation (no cron) | Proposed |
| [009](009-integer-vnd-and-explicit-business-timezone.md) | Integer VND and explicit business timezone | Accepted (OD-26 for VND/format, 05-Dec-2026); storage approach Proposed |
| [010](010-free-tier-hosting-with-self-managed-operations.md) | Free-tier hosting with self-managed operations | Accepted (OD-16, 05-Dec-2026); web hosting revised by ADR-013 |
| [011](011-reduced-test-toolchain.md) | Reduced test toolchain | Accepted (OD-17, 05-Dec-2026) |
| [012](012-teacher-provisioned-accounts-with-temporary-passwords.md) | Teacher-provisioned accounts with temporary passwords | Accepted (OD-14, 05-Dec-2026) |
| [013](013-cloudflare-workers-hosting.md) | Web app on Cloudflare Workers (OpenNext) | Accepted (owner, 07-Dec-2026) |
