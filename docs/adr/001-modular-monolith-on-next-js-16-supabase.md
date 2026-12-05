# ADR-001 — Modular monolith on Next.js 16 + Supabase

- **Date:** 2026-12-05
- **Status:** Accepted (OD-15, 05-Dec-2026)
- **Context:** One teacher, < 50 students, one developer. Needs auth, relational data, file storage, responsive UI.
- **Decision:** One Next.js 16 (App Router, TypeScript strict) application, code organised by business domain under `src/features/*`, backed by one Supabase project (PostgreSQL, Auth, Storage). Tailwind CSS + shadcn/ui for UI.
- **Consequences:** + One deployable, no backend server to operate. − Coupled to Supabase APIs; mitigated because the data model is plain PostgreSQL.
- **Rejected:** separate API server (Express/Nest), Firebase (no relational constraints), microservices.
