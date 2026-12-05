# ADR-011 — Reduced test toolchain

- **Date:** 2026-12-05
- **Status:** Accepted (OD-17, 05-Dec-2026)
- **Decision:** Vitest (pure business logic), pgTAP (constraints, functions, full RLS matrix), Playwright (≈ 5 smoke journeys, Chromium, desktop + mobile viewport), one GitHub Actions workflow + gitleaks. Dropped: integration-test layer, browser matrix, nightly E2E, coverage thresholds, Renovate.
- **Consequences:** + Low maintenance. − More reliance on manual UAT for UI details; RLS tests are therefore non-negotiable.
