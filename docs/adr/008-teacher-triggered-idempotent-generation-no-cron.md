# ADR-008 — Teacher-triggered, idempotent generation (no cron)

- **Date:** 2026-12-05
- **Status:** Proposed
- **Context:** Free-tier hosting; no job infrastructure wanted.
- **Decision:** Lesson sessions and monthly tuition are generated on the teacher's request, with a preview, using unique constraints + `ON CONFLICT DO NOTHING` so re-runs are safe.
- **Consequences:** + No background jobs to monitor. − The teacher must press "generate" (e.g., monthly).
