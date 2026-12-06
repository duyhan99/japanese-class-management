# Documentation

The planning documents live in the **claude.ai Project "Japanese Class Management"** — that copy is authoritative. This folder holds what the code needs at hand.

| In this repo | Purpose |
|---|---|
| [`05-OPEN-DECISIONS.md`](05-OPEN-DECISIONS.md) | Mirror of the decision register. Check before touching any business rule. |
| [`phase-0/DEVELOPMENT-PLAN.md`](phase-0/DEVELOPMENT-PLAN.md) | Phases, decision gates, acceptance criteria, test strategy, Definition of Done. |
| [`phase-0/BUSINESS-RULES-REVIEW.md`](phase-0/BUSINESS-RULES-REVIEW.md) | Business rules (CONFIRMED / PROPOSED / OPEN), validation rules, edge cases, OPEN decision register OD-01…OD-34 (§5). |
| [`adr/`](adr/README.md) | Architecture Decision Records ADR-001 … ADR-012. |
| [`phase-1/DEPLOYMENT-SPIKE.md`](phase-1/DEPLOYMENT-SPIKE.md) | Netlify + Supabase spike checklist and measured results (AC1.5, OPS-08). |

Only in the Project (not mirrored yet): `01-BRD.md`, `02-MVP-SCOPE.md`, `03-BUSINESS-RULES.md`, `04-ARCHITECTURE.md`, `phase-0/REQUIREMENTS-REVIEW.md`, `phase-0/ARCHITECTURE.md`, `phase-0/DATABASE-DESIGN.md`, `phase-0/RISK-REGISTER.md`. Copy them here (same paths) if you work with Claude Code outside the Project.

When a decision changes: update the Project document first, then the mirror here, in the same PR as any code it affects.
