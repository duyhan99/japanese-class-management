# ADR-007 — Tuition amount snapshot + effective-dated class fees

- **Date:** 2026-12-05
- **Status:** Proposed
- **Context:** Fee change policy (OD-06) is still open, but history must never be rewritten.
- **Decision:** `class_fees` keeps fee history by `effective_from`; enrollments may carry an optional override; each monthly tuition stores its own `amount_due` snapshot. The chosen OD-06 policy only changes which value the generator picks.
- **Consequences:** + Works for every OD-06 option. − Slightly more data.
