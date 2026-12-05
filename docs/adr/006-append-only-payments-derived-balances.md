# ADR-006 — Append-only payments; derived balances

- **Date:** 2026-12-05
- **Status:** Proposed
- **Context:** Payment history must stay traceable (BRD §6.3, PBR-FEE-08).
- **Decision:** Payments are never updated or deleted; mistakes are voided with a reason and re-entered. Amount paid, balance and tuition status are computed in a view, not stored.
- **Consequences:** + Auditable, no drift between stored and real balance. − Teacher UI must make voiding easy.
