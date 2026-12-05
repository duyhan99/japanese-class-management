# ADR-005 — Separate `enrollment_requests` and `enrollments`

- **Date:** 2026-12-05
- **Status:** Proposed
- **Context:** Requests have their own lifecycle (pending/approved/rejected/cancelled); attendance, tuition and grades must reference a real membership.
- **Decision:** Two tables. Approval creates an enrollment atomically (ADR-003). Re-enrollment creates a new enrollment row.
- **Consequences:** + A pending request can never grant access; clean history. − One extra table.
