# ADR-002 — Row Level Security is the primary authorization boundary

- **Date:** 2026-12-05
- **Status:** Proposed
- **Context:** BRD §6.2 and MVP §5 require authorization independent of the UI; students must not read other students' records by changing URLs.
- **Decision:** RLS enabled on every table in `public` and on `storage.objects`; default deny. Business operations use the **signed-in user's session**, never the service-role key. The service key is used only in a `server-only` admin module for user invitation and bootstrap. Role comes from `profiles.role`, never from `user_metadata`.
- **Consequences:** + Authorization holds even if a server action has a bug. − Every table needs policies and pgTAP tests (enforced by CI).
