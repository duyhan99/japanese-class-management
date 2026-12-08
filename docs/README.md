# Documentation

The planning documents live in the **claude.ai Project "Japanese Class Management"** — that copy is authoritative. This folder holds what the code needs at hand.

| In this repo | Purpose |
|---|---|
| [`05-OPEN-DECISIONS.md`](05-OPEN-DECISIONS.md) | Mirror of the decision register. Check before touching any business rule. |
| [`phase-0/DEVELOPMENT-PLAN.md`](phase-0/DEVELOPMENT-PLAN.md) | Phases, decision gates, acceptance criteria, test strategy, Definition of Done. |
| [`phase-0/BUSINESS-RULES-REVIEW.md`](phase-0/BUSINESS-RULES-REVIEW.md) | Business rules (CONFIRMED / PROPOSED / OPEN), validation rules, edge cases, OPEN decision register OD-01…OD-34 (§5). |
| [`phase-0/DATABASE-DESIGN.md`](phase-0/DATABASE-DESIGN.md) | Logical database design (Phase 0 proposal, copied verbatim from the Project). Differences in the implemented schema are listed below. |
| [`adr/`](adr/README.md) | Architecture Decision Records ADR-001 … ADR-012. |
| [`phase-1/DEPLOYMENT-SPIKE.md`](phase-1/DEPLOYMENT-SPIKE.md) | Netlify + Supabase spike checklist and measured results (AC1.5, OPS-08). |
| [`HANDOVER.md`](HANDOVER.md) | Release 1 handover: what is delivered, where it runs, documents, open items. |
| [`user-guide/`](user-guide/) | User guides in Vietnamese: teacher (`HUONG-DAN-GIAO-VIEN.md`) and students (`HUONG-DAN-HOC-VIEN.md`). |
| [`RUNBOOK.md`](RUNBOOK.md) | Operating production: releases, backups, restore drill, disaster recovery, accounts, erasure, monitoring. |
| [`phase-9/GO-LIVE.md`](phase-9/GO-LIVE.md) | Owner go-live checklist. |
| [`phase-9/UAT-SCRIPT.md`](phase-9/UAT-SCRIPT.md) | UAT scenarios with the teacher on real phones. |
| [`phase-9/SECURITY-REVIEW.md`](phase-9/SECURITY-REVIEW.md) | Phase 9 security review (checks, findings, accepted risks). |
| [`phase-10/PLAN-BANK-QR.md`](phase-10/PLAN-BANK-QR.md) | Plan: bank QR code for tuition (OD-41 open). |
| [`phase-11/PLAN-NOTIFICATIONS.md`](phase-11/PLAN-NOTIFICATIONS.md) | Plan: notifications, in-app + Web Push (OD-42, OD-43 open). |

Only in the Project (not mirrored yet): `01-BRD.md`, `02-MVP-SCOPE.md`, `03-BUSINESS-RULES.md`, `04-ARCHITECTURE.md`, `phase-0/REQUIREMENTS-REVIEW.md`, `phase-0/ARCHITECTURE.md`, `phase-0/RISK-REGISTER.md`. Copy them here (same paths) if you work with Claude Code outside the Project.

When a decision changes: update the Project document first, then the mirror here, in the same PR as any code it affects.

## Implemented schema vs. DATABASE-DESIGN.md

The migrations in `supabase/migrations/` are the truth. Known differences from the Phase 0 design (update the Project copy when convenient):

| Design | Implemented | Why |
|---|---|---|
| `health_check()` returns `true` | Returns `'ok'` | Phase 1 keep-alive (OPS-01) checks the text. |
| `students.guardian_name` / `guardian_phone` | Not created | OD-25: no guardian data. |
| `v_my_student_profile` view | RPC `get_my_student_profile()` (no `notes` column); students have no SELECT on `students` | Notes must never reach a student (AC3.4); a SECURITY DEFINER RPC acting on `app.current_student_id()` is simpler to test than a view plus column grants. |
| Avatar on `students` | `profiles.avatar_path`, private bucket `avatars` (`<profile_id>/<uuid>.<ext>`), served by `/api/avatars/[profileId]` | OD-31: only students with a login upload; pages already read the profile row, so no extra round trip (OD-35). |
| Separate display name | `students.full_name` is the one name; a trigger copies it to `profiles.display_name` | OD-31: one name seen everywhere. |
| `classes`: status set freely, audit of status/capacity | Trigger `classes_guard`: new classes start as Draft; only the OD-34 transitions (`app.class_status_allowed`); Archived is read-only (55000). Status/capacity changes go to `audit_logs`; closing cancels pending requests and completes active enrollments (`app.classes_after_close`) | Capacity ≥ active count dropped by the owner (BR-CLS-04). |
| `locations`, `classes` readable by students | Teacher only for now | Students see the catalogue / own classes in Phase 4 (OD-21) and locations through sessions in Phase 5. |
| `class_fees` updatable; students may read | Append-only (no UPDATE); a fee not yet in force may be deleted; teacher only; `app.class_fee_on(class, date)` and `app.business_today()` | OD-36: fees and tuition are teacher-only; deleting only future rows keeps history intact. |
| Enrollment writes via table policies | `enrollments`, `enrollment_requests`, `audit_logs` are read-only to clients (teacher: all; student: own rows). Writes only through SECURITY DEFINER RPCs (`teacher_enroll_student`, `approve_enrollment_request`, `reject_enrollment_request`, `withdraw_enrollment`, `delete_enrollment_mistake`) that lock the class row before counting seats. Errors: `JC001` class full, `JC002` class not accepting, `JC003` not a mistake-deletable enrollment | AC4.4 concurrency, OD-07 confirmation flag, one audited path per action. |
| `audit_logs` written by the app | Written only by the `app.audit_row()` trigger (enrollments, requests, class fees, class status/capacity); reason from `app.change_reason` | The app cannot forget or forge an audit row. |
| Student catalogue via `classes` RLS / a view | Students still have no SELECT on `classes`, `locations`, `class_fees`. RPCs `get_class_catalog()` (Open + In progress; OD-21 fields, seats left as yes/no, own latest request incl. rejection reason), `get_my_classes()` (own enrollments incl. history, OD-08), `request_enrollment()` (`JC004` already in class, `23505` already pending), `cancel_my_enrollment_request()` | No fee or capacity number can leak (OD-36); a full class still takes requests and the Teacher decides (OD-07). Deactivating a student record cancels their pending requests (E-07); active enrollments stay for the Teacher to withdraw. |
| `session_status` Scheduled / Completed / Cancelled | `scheduled`, `cancelled` only; "done" = scheduled and `end_at` passed | OD-37: no attendance, so nothing marks a session completed. |
| Session overlap warning | Exclusion constraint `lesson_sessions_no_overlap` on scheduled sessions (`23P01`); `generate_sessions()` reports a conflicting date as `conflict` and skips it | OD-33: block. |
| Sessions via table policies for students | Students have no SELECT on `class_schedules` / `lesson_sessions`; RPC `get_my_sessions(from, to)` returns sessions of their classes within each enrollment's dates, with location | Same pattern as the catalogue: no other class or student data can leak. |
| Generation in the app | RPC `generate_sessions(class, from, to, dry_run)`: preview = dry run in the database (rolled back), idempotent on `(schedule_id, occurrence_date)`; `cancel_sessions_in_range()` for holidays | One code path for preview and create (AC5.1). |
| Closing a class | Also cancels its future scheduled sessions (reason "Lớp đã đóng") | A closed class has no lessons ahead. |
| `monthly_tuitions` / `payments` written by the app; partial payments | Read-only to clients (teacher SELECT only, OD-36); writes only through RPCs `generate_monthly_tuition` (dry-run preview), `create_monthly_tuition`, `adjust_tuition`, `waive_tuition` / `unwaive_tuition`, `record_payment`, `void_payment`, `set_tuition_due_day`. One valid payment per record, equal to the amount due (partial unique index + trigger). Errors: `JC010` no fee for the month, `JC011` already paid, `JC012` waived | OD-38 full payment; one audited path per action; AC7.3 concurrency by the unique index. |
| `fee_basis` incl. `override` | `class_fee`, `prorated`, `manual` | OD-06: no per-student override. |
| `app_settings` with check-in and upload settings | Only `tuition_due_day` (1–28, default 10) | Attendance dropped (OD-37); upload limits come with Phase 8. |
| `payments.proof_path` | Not created | OD-12: proof attachment not in the MVP. |
| Tuition status in view `v_tuition_balances` | Derived in `src/features/tuition/logic.ts` (`tuitionStatus`) from the record, its valid payment and today in the business time zone | One tested function; < 50 students, so no SQL view needed. |
| Erasure / retention | `students.anonymized_at`; RPC `erase_student_data()` (stopped student only: `22023`, `JC020` active enrollment or pending request, `JC021` outstanding tuition); guard triggers freeze an erased record (`55000`) | OD-19: no automatic retention; financial rows stay, anonymized. |
| Tuition of a paid record adjustable / record deletable | A record with a valid payment cannot be adjusted or waived; records are never deleted; deleting an enrollment with tuition is refused (`JC003`) | No hard deletes of tuition history (CLAUDE.md). |
