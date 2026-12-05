# ADR-009 — Integer VND and explicit business timezone

- **Date:** 2026-12-05
- **Status:** Accepted (OD-26 for VND/format, 05-Dec-2026); storage approach Proposed
- **Context:** CBR-11 timezone `Asia/Ho_Chi_Minh`; currency VND has no minor unit.
- **Decision:** Money stored as `bigint` đồng; no floating point. Instants stored as `timestamptz`; local calendar concepts (billing month, weekly slot, due date) stored as `date`/`time`. All "today / this month" logic computed in `Asia/Ho_Chi_Minh` via one helper (`lib/time.ts`) and `AT TIME ZONE` in SQL. UI: Vietnamese, `dd/MM/yyyy`, 24h, `1.500.000 ₫`; strings kept in one dictionary for future languages.
- **Consequences:** + No rounding or timezone drift. − All date code must go through the helper (lint rule / review).
- **Implementation note (Phase 1):** `src/lib/time.ts` uses the built-in `Intl` API with an explicit `timeZone`, so it needs no runtime dependency and is independent of the machine time zone (verified under `TZ=UTC`, `America/New_York`). `date-fns` / `@date-fns/tz` (OD-15 stack) are added when calendar arithmetic is needed (Phase 5). ESLint forbids machine-local `Date` getters/setters and hard-coded `+07:00` outside `lib/time.ts`.
