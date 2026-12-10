# Development Plan — Phase 0 Proposal

> Mirror of the claude.ai Project document `phase-0/DEVELOPMENT-PLAN.md` (v0.1). The Project copy is authoritative.

## Japanese Class Management System

| Field | Value |
|---|---|
| Document version | 0.1 — Phase 0 output |
| Status | Proposed — **no implementation starts until the owner explicitly approves Phase 0** |
| Related | All Phase 0 documents |

---

## 1. Phase Overview

Refines the sequence in `02-MVP-SCOPE.md` §7. Main change: the **authorization/RLS test harness is built in Phase 2, before any business table**, and every later phase adds its RLS tests in the same PR as its tables.

| Phase | Name | Priority | Depends on | Decision gate (must be decided before phase starts) |
|---|---|---|---|---|
| 0 | Planning (this) | — | — | — |
| 1 | Foundation & tooling | P0 | Phase 0 approval | ✅ OD-15, OD-16, OD-17, OD-26 all decided |
| 2 | Auth, profiles, RBAC, RLS harness | P0 | 1 | **OD-14** |
| 3 | Students, classes, locations, fees | P0 | 2 | ✅ OD-25, OD-34, OD-07, OD-31 all decided (06-Dec-2026) |
| 4 | Enrollment lifecycle | P0 | 3 | ✅ OD-07; **OD-08**, OD-21, OD-22 |
| 5 | Scheduling & lesson sessions | P0 | 3 (4 for student views) | **OD-20**, OD-09, OD-33 |
| 6 | Attendance | P0 | 4, 5 | **OD-03, OD-04**, OD-10, OD-27 |
| 7 | Monthly tuition & payments | P0 | 4 (3 for fees) | **OD-01, OD-02, OD-06, OD-12, OD-23**, OD-05, OD-24, OD-30 |
| 8 | Materials, assignments, grades | P1 | 4 | OD-11, OD-28 |
| 9 | Dashboards, hardening, deployment, UAT | P0/P1 | 6, 7 (8 if in release) | OD-18, OD-19, OD-29, OD-32, **OD-35** (production region) |
| 10 | Bank QR code for tuition, teacher only ([plan](../phase-10/PLAN-BANK-QR.md)) | P1 | 7 | OD-41 decided (A) |
| 11 | Notifications in-app, five events ([plan](../phase-11/PLAN-NOTIFICATIONS.md)) — delivered | P1 | 4, 5, 8 | OD-42, OD-43 decided (OD-13) |

```text
1 ──► 2 ──► 3 ──┬──► 4 ──┬──► 6 ──┐
                │        ├──► 7 ──┼──► 9
                └──► 5 ──┘   8 ───┘     (8 depends on 4; 6 depends on 4 + 5)
```

Phases 5 and 7 can run in parallel after 4 if decisions are ready; phase 8 can be pulled earlier or later without affecting P0.

**Critical path for decisions:** OD-14 → OD-08/OD-21/OD-22 → OD-20 → OD-03/OD-04 → tuition decisions (OD-01, 02, 06, 12, 23). Tuition has the most open decisions; if they are late, Phase 7 is the one to slip, not the others.

---

## 2. Phase Details

Each phase ends with: migration(s) reviewed, pgTAP RLS + constraint tests green, unit tests green, smoke E2E still green (new smoke journey added only where listed in §3.3), docs updated, demo to owner.

### Phase 1 — Foundation & tooling
**Deliverables:** Next.js 16 + TS strict + Tailwind v4 + shadcn/ui skeleton; Supabase CLI local stack; `lib/time.ts` and `lib/money.ts` with unit tests; Vietnamese UI string dictionary (OD-26); ESLint/Prettier; Vitest, Playwright (Chromium), pgTAP wired; GitHub Actions CI (lint, typecheck, unit, db test, gitleaks on push; e2e smoke on PR to `main`); `.env.example`; README setup steps; `CLAUDE.md`; ADRs 001–010 filed; **deployment spike**: Next.js 16 app with Supabase auth + a server action deployed to Netlify Free, latency measured, Supabase region chosen (OPS-08); keep-alive workflow (OPS-01); Netlify configured to deploy only from `main` (OPS-06).
**Acceptance criteria**
- AC1.1 Given a fresh clone, when following README, then the app and local DB run with one documented command sequence.
- AC1.2 Given a PR to `main`, when CI runs, then lint, typecheck, unit, DB, gitleaks and E2E smoke jobs all execute and block merge on failure; a full run takes < 10 min.
- AC1.3 `formatDateTime()` renders an instant in `Asia/Ho_Chi_Minh` regardless of machine TZ (test runs with `TZ=UTC` and `TZ=America/New_York`).
- AC1.4 No secret appears in client bundle (CI check).
- AC1.5 Spike app on Netlify: sign-in, sign-out, a server action and a protected page work in production; median page response from Viet Nam measured and recorded.

### Phase 2 — Authentication, profiles, RBAC, RLS harness
**Deliverables:** `profiles`, `students` (minimal), helper functions in `app` schema, login/logout pages, forced first-sign-in password change, teacher-provisioned accounts with temporary passwords (OD-14 decided, ADR-012: create / reset password / lock-unlock on the teacher's "Học viên" page; no invite emails, no SMTP), teacher bootstrap script, `proxy.ts` session refresh and role routing, deactivation, pgTAP helpers to run queries as teacher / student A / student B / anon / inactive user.
**Acceptance criteria**
- AC2.1 Given valid credentials, when a user signs in, then they land on the dashboard for their role.
- AC2.2 Given a student session, when requesting any `/t/*` route, then access is denied (redirect) **and** direct API/RPC calls to teacher-only operations fail at DB level.
- AC2.3 Given a student, when they try to update `profiles.role`, then the DB rejects it.
- AC2.4 Given an inactive user with a still-valid token, when querying any table, then zero rows / permission denied.
- AC2.5 Given the public sign-up endpoint, when called, then it is disabled (if OD-14 = teacher-provisioned).
**Test scenarios:** wrong password; locked account; expired session refresh; forced password change after a temporary password; teacher resets a student's password; role spoofing via `user_metadata`; anon access to every table returns nothing.
**Status:** done — merged in PR #16 (05-Dec-2026), follow-ups #18 and the Phase 2 polish PR; deployed to production 05-Dec-2026 (migrations via the "DB migrate (production)" workflow).

### Phase 3 — Students, classes, locations, fees
**Deliverables:** CRUD/deactivate students; classes with status lifecycle and capacity; locations; effective-dated class fees; teacher list/search screens; student "my profile" view.
**Acceptance criteria**
- AC3.1 Teacher can create, edit, deactivate and reactivate a student; deactivated students cannot sign in.
- AC3.2 Class code is unique; capacity is null or 1–100. ("Capacity can't go below active count" dropped by the owner, 06-Dec-2026.)
- AC3.3 Adding a new fee with a future effective date does not change the current fee.
- AC3.4 A student cannot read another student's record or the teacher's notes field.
- AC3.5 Archived classes are read-only and still visible in history.
**Tests:** duplicate class code; capacity 0 / 101 / null; end date before start date; Vietnamese & Japanese characters in names; student reading `students` table directly.

### Phase 4 — Enrollment lifecycle
**Deliverables:** catalog for students (OD-21); request/cancel; teacher queue approve/reject; `approve_enrollment_request` RPC; direct enrollment (OD-22); withdrawal (OD-08); roster; audit entries.
**Acceptance criteria**
- AC4.1 Given an open class, when a student submits a request, then a Pending request exists and the student still has **no** access to class sessions/materials.
- AC4.2 Given a pending request, when the student submits again, then it is rejected as duplicate.
- AC4.3 Given capacity N with N active enrollments, when the teacher approves another, then approval fails with "class full" and nothing changes, unless the teacher confirms an over-capacity approval (OD-07).
- AC4.4 Given two concurrent approvals for the last seat, then exactly one succeeds (DB test with two sessions).
- AC4.5 Given approval, then exactly one Active enrollment is created, linked to the request, and the action is audited.
- AC4.6 Given a student already Active in the class, when a request or direct enrollment is attempted, then it is rejected.
- AC4.7 A student can cancel only their own Pending request.
**Tests:** boundary capacity N-1/N/N+1; null capacity; request for draft/closed class; withdrawn student re-request (OD-08); student calling approve RPC → denied.

### Phase 5 — Scheduling & lesson sessions
**Deliverables:** weekly slots; teacher-triggered generation with preview; flexible sessions; reschedule (keeps original time); cancel with reason; bulk cancel by date range; teacher & student calendar/list views showing location; overlapping sessions blocked (OD-33). Only the Teacher creates sessions (OD-09); 1:1 = class with capacity 1 (OD-20).
**As built (06-Dec-2026):** statuses Scheduled / Cancelled only — "done" is derived from the end time (no attendance, OD-37); closing a class cancels its future scheduled sessions with reason "Lớp đã đóng"; a future, still-scheduled session made by mistake can be deleted, anything else is cancelled.
**Acceptance criteria**
- AC5.1 Generating sessions for a range twice creates no duplicates.
- AC5.2 A slot "Mon 18:00–19:30" generates sessions whose stored instants equal 11:00–12:30 UTC and display as 18:00–19:30.
- AC5.3 end ≤ start, > 12 h, or missing location is rejected.
- AC5.4 Reschedule keeps `original_start_at`; cancel requires a reason; neither deletes the session.
- AC5.5 Students see sessions and locations only for classes with an active enrollment (and history per OD-08).
**Tests:** month boundaries; slot effective_to cutting a range; session at 23:00 local; overlap blocked (OD-33); student of class A requests session of class B → no rows.

### Phase 6 — Attendance — REMOVED
Dropped by the owner on 06-Dec-2026 (OD-37). No attendance tables, check-in or roster. OD-03, OD-04, OD-10, OD-27 are moot.

### Phase 7 — Monthly tuition & payments
**Deliverables:** manual tuition creation; batch generation with preview (OD-02); amount = class fee in force for the month (OD-06, snapshot) with OD-01 for a mid-month start; waive; amount adjustment with reason; payment recording — one payment settles the record in full (OD-38); void; derived status; teacher outstanding list. Owner follow-up after this phase: bank QR code (OD-38). *(No student tuition page — OD-36: tuition is teacher-only.)*
**As built (06-Dec-2026):** OD-01 suggestion prorated by sessions left (rounded to 1.000 ₫); OD-02 teacher-triggered batch (all classes or one) + single create, up to 12 months ahead (OD-30); OD-05/OD-24 manual adjust or waive with a reason; OD-23 due day setting (default 10). A paid record cannot be adjusted or waived (void the payment first); tuition records are never deleted; an enrollment with tuition can no longer be deleted as a mistake.
**Acceptance criteria**
- AC7.1 Only one tuition record per enrollment per month (DB); batch re-run creates only missing ones.
- AC7.2 Changing a class fee never changes existing tuition amounts.
- AC7.3 A payment must equal the amount due (no partial payments, OD-38); at most one non-voided payment per tuition record, including under concurrent inserts (DB).
- AC7.4 Status per BR-FEE-14 without Partial (OD-38): Waived; Paid (non-voided payment exists, or due = 0); Upcoming (future month); Overdue (due date passed); otherwise Unpaid — tested at each boundary.
- AC7.5 Payments cannot be edited or deleted; voiding requires a reason and is audited; voided payments are excluded from balance and shown struck-through.
- AC7.6 A student cannot read any tuition, payment or class-fee row (OD-36).
- AC7.7 Billing month is derived in business TZ (23:30 on the last day of the month local time belongs to that month).
**Tests:** amount 0 (free month → Paid); payment due−1 / due+1 → rejected; second payment → rejected; void then re-record; adjust amount with a payment present → blocked; waive with a payment → blocked; student in 2 classes; very large amounts (bigint).

### Phase 8 — Materials, assignments, grades (P1)
**Deliverables:** private buckets & storage policies; material upload/link, share to classes, publish; assignment CRUD/publish/close; submission with files; feedback; grades with release.
**Acceptance criteria**
- AC8.1 A student can list/download only published materials shared with a class they have access to; signed URLs expire.
- AC8.2 A student cannot read another student's submission file even with the exact path.
- AC8.3 Submission rules follow OD-11 (late flag, resubmission).
- AC8.4 Grade between 0 and max score; invisible to the student until released.
**Tests:** disallowed file types (HTML, SVG, EXE); oversize files; path traversal names; unpublished material access.
**Delivery:** 8a online lesson link + 8b materials (AC8.1) in one PR; 8c assignments and submissions (AC8.2, AC8.3: bucket `submissions`, files uploaded from the browser with signed upload URLs, `submit_assignment()` checks the files in Storage, late flag, resubmission while published, teacher close/reopen; erasure removes the files; follow-up: due date without time, exercise files and links in bucket `assignments`); 8d grades and feedback (AC8.4): `grade_submission()`, "Chấm xong" release (`release_results()`), `reopen_submission()`; a graded submission can no longer be resubmitted (JC033) — details in OD-11 (08-Dec-2026). Follow-ups (10-Dec-2026): 8e source + free-text tags, list filters (class, state, tag), delete drafts from the card; 8f one assignment for several classes (one independent assignment per class, one INSERT for all, exercise files copied per assignment).

### Phase 9 — Dashboards, hardening, deployment, UAT
**Deliverables:** teacher & student dashboards; CSV export (if approved, S-6); security review (checklist + Supabase Security Advisor clean); performance check on mobile; go-live on Netlify Free + Supabase Free; email per OD-14 (decided: temporary passwords handed over in person, no SMTP in MVP); daily backup + monthly file sync jobs (OPS-02/03) + restore drill (OPS-05); runbook (deploy, restore, teacher account recovery); **keep-alive secrets added and workflow run once (OPS-01, deferred from Phase 1)**; production region decided (OD-35); latency from Viet Nam measured (deferred from Phase 1); privacy notice; UAT with the teacher on real scenarios; data migration of current students (if any — see RISK-B07).
**Gate decided (06-Dec-2026):** OD-18 daily encrypted dump as an Actions artifact + monthly file sync + restore drill; OD-19 teacher-triggered anonymization of a stopped student, no automatic retention; OD-29 release 1 includes CSV export (students, monthly tuition, classes with students), Phase 8 after go-live; OD-32 no numeric targets; OD-35 keep current regions. Delivered as 9a (features: dashboards, CSV, anonymization, fewer round trips), 9b+9c in one PR (operations: backup / restore workflows, runbook, CSP, privacy notice, security review, UAT script, go-live checklist). What remains is the owner's go-live checklist (`docs/phase-9/GO-LIVE.md`) and UAT.
**Acceptance criteria (= MVP release gate, MVP §8)**
- All smoke E2E journeys (§3.3) pass on desktop and mobile viewports; all P0 journeys pass the manual UAT script, including one pass on a real iPhone and a real Android phone.
- 100% of tables have RLS enabled and pgTAP tests for teacher/student/other-student/anon.
- No open Critical/High security findings.
- Backup restore drill completed and documented.
- Owner sign-off on UAT script.

---

## 3. Testing Strategy (OD-17 — DECIDED, reduced scope)

### 3.1 Test layers
| Layer | What | Tool | When |
|---|---|---|---|
| Static | Lint, types, format, secret scan | ESLint, tsc, Prettier, gitleaks | Every push |
| Unit | Pure logic: tuition status, proration preview, check-in window, TZ/money helpers | Vitest | Every push |
| Database | Constraints, triggers, RPCs, **RLS matrix** | pgTAP | Every push |
| E2E smoke | ≈ 5 journeys (§3.3), Chromium desktop + mobile viewport | Playwright | PR to `main` |
| Security | IDOR checklist, Supabase Security Advisor, Dependabot alerts | Manual + GitHub | Phase end + release |
| UAT | Scripted real-world scenarios with the teacher, on real phones | Manual | Phase demos + Phase 9 |

Dropped (owner instruction, 05-Dec-2026): separate integration-test layer, multi-browser matrix, nightly full E2E, coverage % thresholds.

### 3.2 RLS test matrix (template applied to every table)
For each table × {anon, teacher, student A (owner), student B (other), inactive student} × {select, insert, update, delete}: assert expected allow/deny and row counts. A table without this test fails CI (script compares table list to tested tables). **This layer is not reduced** — it is the main security control.

### 3.3 Smoke E2E journeys (Playwright)
1. Sign in as teacher and as student; each lands on own dashboard; student blocked from `/t/*`. *(Phase 2)*
2. Student requests class → teacher approves → student sees schedule & location. *(Phase 4–5)*
3. ~~Student self-checks in~~ — removed with attendance (OD-37).
4. Teacher creates monthly tuition → records the payment → teacher sees Paid. *(Phase 7, OD-38)*
5. A student opens a teacher tuition URL → denied, and no tuition data reaches the student. *(Phase 7, OD-36)*

Other scenarios previously listed as E2E (capacity full, reschedule/cancel, void payment, materials/assignments) are covered by **pgTAP** (data rules) and the **manual UAT script**.

### 3.4 Test data
`seed.sql` with synthetic Vietnamese names; never production data in local/test environments.

---

## 4. Definition of Done (every feature)
- Requirements & ACs linked in PR; open decisions referenced if partially implemented.
- Migration + RLS policies + pgTAP tests in the same PR.
- Zod validation on every server action; DB constraints for ★ rules.
- Unit tests for business-logic ACs, pgTAP for DB/RLS ACs, manual check for UI ACs; all CI green.
- Responsive check at 375 px and 1280 px.
- No new Security Advisor warnings.
- Audit entries for sensitive changes verified.
- Docs updated (README, ADR if a decision was made).

---

## 5. Working Agreement
- Each phase starts only after its decision gate items are **decided or explicitly deferred with a documented default**.
- Any change to business rules goes back to `05-OPEN-DECISIONS.md` decision log first.
- Demo at end of each phase; owner approval before the next phase.
