# Open Decisions Register

> Mirror of the claude.ai Project document (version 0.4, 05-Dec-2026). The Project copy is authoritative; update both together.

## Japanese Class Management System

| Field | Value |
|---|---|
| Document version | 0.4 — Working Draft (OD-15, OD-16, OD-17, OD-26 decided; OD-35 added) |
| Status | Open; decisions require project owner approval |
| Purpose | Track unresolved business and technical decisions |

## 1. Instructions

This document contains decisions that have not yet been confirmed by the project owner.

Claude must:
- Keep each item marked OPEN until the owner decides.
- Explain the options, trade-offs, and implementation impact.
- Recommend an option when useful, but do not treat the recommendation as approval.
- Update this document only after the owner explicitly confirms a decision.

## 2. Business Decisions

### OD-01 — First-Month Tuition for Mid-Month Enrollment

**Question:** If a Student starts a class partway through a month, how should the first month's tuition be calculated?

Options: 1. Charge the full monthly tuition. 2. Prorate based on remaining lessons or sessions. 3. Start tuition from the following month. 4. Teacher decides case by case.

**Impact:** Tuition calculation, enrollment workflow, billing records, and student expectations.

**Status:** DECIDED — 06 December 2026 (owner): **option 4, the Teacher decides case by case.** The system suggests an amount: the class fee prorated by the class's sessions left in the month on or after the start date (rounded to 1.000 ₫; full fee when the class has no sessions that month). The Teacher changes it with a reason.

### OD-02 — Monthly Tuition Generation

**Question:** How should monthly tuition records be created?

Options: 1. Teacher creates each monthly tuition record manually. 2. System generates monthly tuition records automatically. 3. Support both automatic generation and Teacher review/manual creation.

**Impact:** Scheduling jobs, billing workflow, duplicate prevention, reminders, and operational effort.

**Status:** DECIDED — 06 December 2026 (owner): **the Teacher triggers it.** "Tạo học phí tháng" for all classes or one class, with a preview first; running it again creates no duplicates. A single record can also be created by hand. No scheduled job.

### OD-03 — Student Self-Check-In Window

**Question:** When may a Student self-check-in for a lesson?

Options: 1. A configurable window, for example 30 minutes before until 15 minutes after the session starts. 2. Any time during the lesson session. 3. No strict time limit; Teacher reviews and confirms later.

**Impact:** Attendance validation, timezone handling, user experience, and abuse prevention.

**Status:** MOOT — attendance dropped from the MVP (owner, 06 December 2026, see OD-37).

### OD-04 — Attendance Confirmation

**Question:** What happens after a Student self-checks in?

Options: 1. Check-in creates a Pending record; Teacher must confirm it before it counts as attendance. 2. Check-in immediately marks the Student Present; Teacher may correct it later. 3. Use another workflow defined by the Teacher.

**Impact:** Attendance statuses, dashboard counts, attendance reports, and Teacher workload.

**Status:** MOOT — attendance dropped from the MVP (owner, 06 December 2026, see OD-37).

### OD-05 — Withdrawal and Mid-Month Refund

**Question:** If a Student withdraws during a month, how should already accrued tuition be handled?

Options: 1. No refund for the already accrued month. 2. Prorated refund based on remaining lessons or time. 3. Teacher decides case by case. 4. Another policy.

**Impact:** Tuition adjustments, refunds, audit history, and payment balance calculations.

**Status:** DECIDED — 06 December 2026 (owner): **no automatic refund.** The Teacher adjusts the month's amount or waives it, with a mandatory reason (audited).

### OD-06 — Tuition Fee Changes

**Question:** How should a change to a class's monthly fee affect existing Students?

Options: 1. Keep the fee captured at enrollment for the entire course. 2. Allow the Teacher to set a future effective date for the new fee. 3. Allow individual fee overrides for specific Students. 4. Another policy.

**Impact:** Enrollment fee snapshots, monthly tuition generation, historical billing, and student communication.

**Status:** DECIDED — 06 December 2026 (owner).

**Decision:** Option 2 only: the class fee is an effective-dated history (built in Phase 3c); a tuition record takes the fee in force for its billing month and keeps that amount as a snapshot. **No per-student fee override** (option 3 dropped); a one-off difference is an amount adjustment with a reason on that tuition record.

## 3. Additional Business Clarifications

These items have not been fully specified and should be reviewed during Phase 0.

### OD-07 — Class Capacity

- Is capacity mandatory for every class?
- Can the Teacher approve an over-capacity enrollment by exception?
- Do waitlists need to be supported?

**Status:** DECIDED — 06 December 2026.

**Decision:** Capacity is optional (empty = unlimited); the class form pre-fills **10** and the Teacher can change it. Classes are expected to have fewer than 10 students and the whole system about 50 students; these are expectations, not limits the application enforces. The Teacher **may approve over capacity by exception** (the app asks for confirmation). **No waitlist.** This replaces the earlier recommendation "no over-capacity exception" (`phase-0/BUSINESS-RULES-REVIEW.md` OD-07, PBR-ENR-04): approval above capacity is allowed after confirmation instead of being blocked.

### OD-08 — Enrollment Withdrawal and Reactivation

- Can a Student withdraw from an active class?
- Who can initiate withdrawal?
- Can a withdrawn Student re-enroll in the same class?
- How should historical enrollment and attendance remain accessible?

**Status:** DECIDED — 06 December 2026 (owner).

**Decision:** Only the **Teacher** withdraws a student (status Withdrawn, optional reason, end date = today); students cannot withdraw themselves. Re-enrolling later creates a **new** enrollment row; the old one stays as history. Withdrawn students keep read access to their own attendance and grades (not tuition — OD-36) and lose access to class materials.

**Amendment (owner, 06 December 2026):** an enrollment the Teacher **added by mistake** (direct, still Active) may be deleted outright. Everything else is kept as history; the audit log keeps a copy of the deleted row, and later attendance/tuition rows block the delete (ON DELETE RESTRICT).

### OD-21 — Class Catalogue Visibility

**Status:** DECIDED — 06 December 2026 (owner).

**Decision:** Students see classes that are **Open** or **In progress**, with code, name, level, description, dates, location and whether seats remain. **No fee** (OD-36) and no other students' names.

### OD-22 — Teacher Direct Enrollment

**Status:** DECIDED — 06 December 2026 (owner).

**Decision:** The Teacher may add any active student record (with or without a login, OD-25) to an Open or In-progress class without a request; the action is audited. From the class page the Teacher sees every student in the class (active, plus withdrawn/completed history) and can add or remove students. If the student had a pending request for that class, it is approved by the direct enrollment.

### BR-CLS-04 — Capacity Below the Active Count (dropped)

**Status:** DECIDED — 06 December 2026 (owner): **dropped.** The Teacher may set capacity below the current number of active students; nobody is removed. AC3.2 second half and edge case E-05 no longer apply. Adding more students then needs the over-capacity confirmation (OD-07).

### OD-09 — Flexible Session Booking

- Who proposes a flexible lesson time: Teacher, Student, or both?
- Does a Student need to request or confirm a session?
- How are cancellations and no-shows handled?

**Status:** DECIDED — 06 December 2026 (owner): **only the Teacher creates sessions**, weekly or one-off (make-up / extra lessons). Students do not propose, request or confirm sessions; they see their classes' sessions read-only. The Teacher cancels a session with a reason (shown to students). No-shows are not tracked (no attendance, OD-37).

### OD-10 — Attendance Correction

- Can the Teacher edit attendance after a lesson date has passed?
- Should a reason be mandatory?
- Should the system retain before/after values in an audit log?

**Status:** MOOT — attendance dropped from the MVP (owner, 06 December 2026, see OD-37).

### OD-11 — Assignment Rules

- Are late submissions allowed?
- Can Students resubmit?
- Are due dates mandatory?
- Which file types and maximum upload sizes are allowed?

**Status:** DECIDED — 07 December 2026 (owner, Phase 8 gate).

**Decision:**
- **Late submissions** are allowed and flagged "late". After the Teacher **closes** an assignment, nothing more can be submitted.
- **Resubmission** is allowed until the Teacher grades the submission or closes the assignment. The new submission replaces the previous one.
- **Due dates** are optional.
- **Student submissions:** JPG, PNG, HEIC, PDF, Word (.doc/.docx), M4A and MP3 audio; at most 10 MB per file and 5 files per submission.
- **Teacher materials:** the same types plus PowerPoint and Excel, at most 20 MB per file, or a link instead of a file.
- **Never accepted:** HTML, SVG and executables (AC8 tests).
- **Grades:** each assignment has its own maximum score (default 10). An assignment may also be feedback-only, with no score. Grades and feedback are hidden from the student until the Teacher releases them (AC8.4).

**Amended — 08 December 2026 (owner, after Phase 8c):**
- **Due date only, no due time.** The Teacher picks a day; submissions are on time until the end of that day (23:59 Viet Nam time).
- **Exercise attachments.** An assignment can carry the exercise itself: files (same types and 20 MB limit as Teacher materials) and/or `https://` links, at most 10 per assignment. Students of the class download them, do the exercise and submit as before. They are visible only while the assignment is published or closed.
- **Textbook homework stays off the web.** Exercises done in the textbook and corrected in the next lesson are given in class; the app does not track them.

**Grading details — 08 December 2026 (owner, Phase 8d gate):**
- The Teacher grades each **submission**: a score from 0 to the assignment's maximum (decimals such as 8,5 allowed, at most two places), with optional feedback. A feedback-only assignment needs feedback and takes no score. Students who did not submit are not graded.
- **Release:** the Teacher grades one student at a time, then presses **"Chấm xong"** once for the whole assignment. Students see nothing before that. Submissions graded or re-graded after release are visible at once. Grades can be changed after release.
- A graded submission **cannot be resubmitted**. **"Cho nộp lại"** clears the score (feedback is kept) and the student may submit again.
- No automatic late penalty: the "late" flag stays informative.
- The maximum score cannot drop below a score already given, and an assignment with scores cannot become feedback-only.
- Students see their score and feedback on the assignment and a badge in the list; no average. The Teacher sees grades on the assignment page; no gradebook or grade CSV for now.

**Amended — 10 December 2026 (owner, assignment list):**
- An assignment can carry a **source** (textbook, e.g. "Kanji Minna N5", optional, ≤ 100 characters) and **free-text tags** typed by the Teacher (e.g. "N5, Từ vựng, Viết"; at most 8 tags of ≤ 30 characters; duplicates ignoring case are dropped). Both are Teacher-side labels.
- The Teacher's assignment cards show tags, source and the date given; the list filters by class, state (draft / open / overdue / closed) and tag.
- A draft can be deleted straight from its card. A published or closed assignment is still never deleted (close it instead).
- **One assignment for several classes:** the Teacher ticks one or more classes (at most 20) when creating an assignment. Each class gets its own independent assignment (own submissions, grades, release and status), created together or not at all; exercise files are copied to each, so removing a file from one leaves the others. Students are notified only about their class's assignment. Used for small groups and 1:1 classes (OD-20).
- Erasure (OD-19) also removes the feedback written about the student; the score stays.

### OD-39 — Online Lesson Link

**Status:** DECIDED — 07 December 2026 (owner, from the teacher's UAT feedback).

**Decision:** Each class may have one online meeting link (Google Meet or similar, `https://` only). Only students of that class see it. On the student home, a **"Vào lớp online"** button appears from **15 minutes before** a scheduled session until it ends. The link is also shown with each session in the schedule. Browsers cannot open a meeting by themselves, so the student taps the button. Delivered as Phase 8a.

### OD-40 — Material Sharing and Notifications

**Status:** DECIDED — 07 December 2026 (owner, Phase 8 gate).

**Decision:**
- Materials and assignments are shared **per class**. A material can go to several classes ("general" material). Material for one student uses that student's 1:1 class (OD-20). There is no sharing to one student inside a group class.
- A material is visible only after the Teacher **publishes** it, and only to students with an active enrollment in a shared class. Withdrawn students lose access (OD-08).
- **Uploads** go from the browser straight to the private Storage bucket, with a signed upload URL issued by a server action after the teacher check. This keeps large files off the Worker (CPU and body limits, ADR-013) and makes one network hop to Singapore.
- **Downloads** use short-lived signed URLs, created with the caller's session (Storage RLS).
- **No e-mail or push notifications** (as OD-14). Students see new items when they open the app.

### OD-12 — Currency and Payment Methods

- Confirm the currency. **Answered 05 December 2026 via OD-26: VND.**
- Which payment methods should be recorded?
- Is proof-of-payment attachment required?
- How should refunds, reversals, and mistaken payment entries be handled?

**Status:** PARTIALLY DECIDED — currency is VND; the other questions remain OPEN.

**Interim (Phase 7, policy-neutral, to confirm with the owner):** methods Tiền mặt / Chuyển khoản / Khác plus a free-text reference; no proof attachment; a mistaken entry is voided with a reason and recorded again (append-only); no refunds (OD-05).

### OD-13 — Notifications

- Are in-app notifications required in the first release?
- Are email, SMS, or messaging-app notifications needed?
- Which events should trigger notifications?

**Status:** DECIDED — 09 December 2026 through **OD-42** (channels) and **OD-43** (events); Phase 11 (`docs/phase-11/PLAN-NOTIFICATIONS.md`). Phase 8 has no notifications (OD-40).

### OD-41 — Bank QR Code: Who Sees It

**Status:** DECIDED — 09 December 2026 (owner): **A, teacher only.** Plan: `docs/phase-10/PLAN-BANK-QR.md`.

**Decision:** The Teacher enters the bank account (bank, account number, holder) once. Each unpaid tuition record gets a **"Mã QR"** (VietQR) with its amount and transfer note (`HP MM YYYY NAME`, no accents, at most 25 characters). She shows it on her phone or saves the image and sends it to the student. Students see nothing (OD-36 unchanged). Payments are still recorded by hand ("Ghi nhận thanh toán"); no automatic bank matching. Option C (students see their own unpaid months) can follow later if the owner asks.

### OD-42 — Notification Channels

**Status:** DECIDED — 09 December 2026 (owner): **in-app only** (a bell with unread count and a list inside the web app; free). No Web Push, e-mail, Zalo or SMS for now; Web Push (also free) can be added later as 11b if the owner asks.

### OD-43 — Notification Events

**Status:** DECIDED — 09 December 2026 (owner): five events.

- **Students:** new assignment published for their class; assignment due soon (not yet submitted); lesson session cancelled or moved (date or time).
- **Teacher:** new submission; new enrollment request.
- Nothing else (no materials, grades or tuition).
- **Amended 12 December 2026 (owner):** a sixth event, to the student: the Teacher **approved or rejected** their enrollment request (class code, outcome and the reason, which a rejected student already reads on the class card). A student without an active login gets nothing. Migration `20261224000000_notify_request_decided.sql`.

### OD-44 — App Identity: Lavender Palette, Seasonal Banner

**Status:** DECIDED — 11 December 2026 (owner).

**Decision:**
- Colours: the whole app moves from sea blue to **periwinkle / lavender** (pastel "glass" reference): action colour `#5057e0` (white text 5.5:1), light accent `#b9c4f8`, ink `#1f2466`. Text on the light accent is always ink.
- The greeting banner is a frosted panel over a scene that follows the **Vietnamese seasons**: spring February–April (sakura), summer May–July (sky and fireworks), autumn August–October (red maple), winter November–January (snow). Decoration only; motion is CSS and off with "reduced motion".
- The teacher's banner is **dynamic** and never repeats the "Hôm nay" card: it greets by time of day, says one sentence about the day (in a lesson, N lessons left, weekend, late night), one about what waits (join requests first, then unpaid tuition) and offers **one action** (review requests, see tuition, open the schedule, create an assignment). Logic: `src/features/dashboard/logic.ts`.
- The avatar menu holds Account, Change password and Sign out (no separate sign-out button).
- "Add" forms open as dialogs (scale 95 → 100 %, fading backdrop, 150–250 ms); the full pages stay for direct URLs.
- **Dark mode (13-Dec-2026, owner):** an iOS-style **Dark mode** switch in the avatar menu (Teacher and Student; amended the same day from a three-way Light/Dark/Automatic control). With no stored choice the app follows the device and the switch shows the theme in effect; turning it stores an explicit choice, and "Theo thiết bị" returns to following the device. The choice is a display preference kept in a cookie (`haku-theme`), not in the database, and is read by the server so there is no flash. The bank-QR image stays on a white background so banking apps can scan it.

### OD-45 — Teacher Avatar

**Status:** DECIDED — 11 December 2026 (owner): the Teacher can set and remove her own avatar like a student (JPG/PNG/WebP, 2 MB, Account page). Only the Teacher sees it; students do not see her avatar. Same bucket and `set_my_avatar()` RPC, own folder only (migration `20261223000000_teacher_avatar.sql`).

### OD-42 amendment — Bell Opens a Dropdown

**Status:** DECIDED — 10 December 2026 (owner): clicking the bell opens a small panel of the latest 8 notifications (like Facebook; opening marks them read); "Xem tất cả" opens the full notifications page. Still in-app only.

### OD-14 — Account Provisioning

- Does the Teacher create Student accounts?
- Can Students self-register?
- How does a Student securely receive their first login credentials?

**Status:** DECIDED — 05 December 2026.

**Decision:** Teacher-provisioned accounts with a temporary password. The Teacher creates the Student account and sets a temporary password, hands it over in person or via chat, and the Student must change it at first sign-in. Public self-registration stays disabled. Forgotten passwords are reset by the Teacher. No email delivery (SMTP) is needed for the MVP; an email-invite flow may be added later without redesign. The teacher account is created by a bootstrap script; the teacher email is supplied at run time and is not stored in the repository. See ADR-012.

Additional open items OD-20 to OD-34 raised during Phase 0 are listed in `phase-0/BUSINESS-RULES-REVIEW.md` §5 (mirrored in this repository). Those decided so far are recorded below.

### OD-25 — Student Without Login; Guardian Information

**Status:** DECIDED — 06 December 2026.

**Decision:** A Student record may exist **without a login account** (e.g. no email): the Teacher still manages the student's classes, attendance and tuition; the student simply cannot sign in. No username-based login in the MVP. **No guardian information is stored** (no guardian name, phone or email fields).

### OD-31 — Student Profile Self-Edit

**Status:** DECIDED — 06 December 2026.

**Decision:** A Student can edit **their name** and **upload an avatar**; other fields come later. There is **one name**: when the student changes it, the Teacher sees the new name everywhere (lists, attendance, tuition). Avatar: JPG, PNG or WebP, at most 2 MB, stored in a private bucket, visible only to that student and the Teacher (short-lived signed URLs); the student can replace or remove it.

### OD-34 — Class Lifecycle and Archive

**Status:** DECIDED — 06 December 2026.

**Decision:** A class has five statuses, moving forward only: **Draft → Open → In progress → Closed → Archived**, with one allowed step back: **In progress → Open** (re-open enrollment). Amended by the owner the same day: a class may also be **closed directly from Draft or Open** (cancelled before it starts), and a **Draft class may be deleted** (students never saw it, so no history is lost); any other class is never deleted.

| Status | Students see it | Enrollment requests |
|---|---|---|
| Draft | No | No |
| Open | Yes | Yes |
| In progress | Yes | **Yes** (joining mid-course; the Teacher approves each request) |
| Closed | Enrolled students only (history) | No |
| Archived | Enrolled students only (history); read-only for everyone | No |

- Closing or archiving a class **automatically cancels** its pending enrollment requests (the Teacher's action is not blocked).
- Closing a class sets its **Active enrollments to Completed**; attendance and tuition history stay unchanged.

### OD-36 — Tuition Visible to Students

**Status:** DECIDED — 06 December 2026 (owner).

**Decision:** For now, class fees, monthly tuition and payments are visible to the **Teacher only**. Students see no fee, tuition or payment information anywhere: not the class catalogue, not a tuition page, not the dashboard. This may be reopened later; adding student read access then is a new RLS policy plus a page, with no change to the data model.

**Consequences:** Phase 3c `class_fees` has no student access. In Phase 7 the "student tuition page" deliverable is dropped; AC7.6 becomes "a student cannot read any tuition or payment row"; smoke journey 4 ends with the teacher seeing Paid, and journey 5 checks that a student gets no tuition data. In OD-08, withdrawn students keep read access to their attendance and grades only.


### OD-37 — Attendance Dropped from the MVP

**Status:** DECIDED — 06 December 2026 (owner).

**Decision:** No attendance feature: no self check-in, no teacher roll call, no attendance history. Phase 6 is removed from the plan; OD-03, OD-04, OD-10 and OD-27 become moot; smoke journey 3 is removed. Tuition does not depend on attendance (OD-24). Lesson sessions (Phase 5) stay. Can be added back later as a new phase.

### OD-38 — Tuition Is Paid in Full

**Status:** DECIDED — 06 December 2026 (owner).

**Decision:** No partial payments: one payment settles a monthly tuition record in full (payment amount = amount due). Statuses: Upcoming, Unpaid, Paid, Overdue, Waived (no Partial). A payment recorded by mistake is voided with a reason (append-only, audited) and recorded again. Supersedes PBR-FEE-03 (multiple partial payments).

**Follow-up (owner):** after monthly tuition exists, the owner wants to add a **bank QR code** for payment. Remind the owner when Phase 7 is done; how it is shown (OD-36: students see no tuition data) is decided then.

### OD-23 — Tuition Due Date and Overdue

**Status:** DECIDED — 06 December 2026 (owner): a configurable due day of the billing month, **default the 10th** (1–28, set by the Teacher on the tuition page). A record becomes Overdue the day after its due date. The due date is stored on each record when it is created; the Teacher can change it per record.

### OD-24 — Cancelled Sessions and Tuition

**Status:** DECIDED — 06 December 2026 (owner): **no automatic effect.** If a month had cancelled sessions, the Teacher adjusts the amount by hand with a reason.

### OD-30 — Advance / Multi-month Payments

**Status:** DECIDED — 06 December 2026 (owner): a student paying X months ahead = X tuition records and X payments, one per month (records can be created up to 12 months ahead). No credit balance.

### OD-20 — Individual (1:1) Lessons

**Status:** DECIDED — 06 December 2026 (owner): a 1:1 course is **a class with capacity 1**, billed monthly like any class. No separate "individual lesson" entity.

### OD-33 — Schedule Conflicts

**Status:** DECIDED — 06 December 2026 (owner): **block.** The one Teacher teaches one session at a time: two scheduled sessions (any classes, any locations) may not overlap. Enforced by the database (exclusion constraint on scheduled sessions); the UI names the conflicting class and time. Session generation skips a conflicting date and reports it in the preview. Cancelled sessions do not count. Edge case E-15 is now "rejected".
## 4. Technical Decisions for Phase 0

### OD-15 — Final Technology Stack

**Status:** DECIDED — 05 December 2026.

**Decision:** Next.js 16 (App Router) + TypeScript + Tailwind CSS + shadcn/ui + Supabase (PostgreSQL, Auth, Storage). Details and conditions in `phase-0/ARCHITECTURE.md` §3.

### OD-16 — Deployment and Environments

**Status:** DECIDED — 05 December 2026.

**Decision:** Run on free tiers. Web on Netlify Free (`*.netlify.app` subdomain; custom domain optional later); database, auth and storage on Supabase Free. Environments: local (Supabase CLI) + production only; no permanent staging. Deploy only from `main`; deploy previews disabled. The mandatory free-tier operating rules (keep-alive job, daily off-platform backups, restore drill) are defined in `phase-0/ARCHITECTURE.md` §9.1.

**Rationale:** Fewer than 50 students; usage is far below free quotas. Vercel Hobby was rejected because it is limited to non-commercial use. Moving to paid plans later requires no code change (upgrade triggers in `phase-0/ARCHITECTURE.md` §9).

**Revision (owner, 07-Dec-2026):** the web app moves from Netlify Free to **Cloudflare Workers** (Worker `haku` at `*.workers.dev`, built with OpenNext), starting on Workers Free. It upgrades to Workers Paid ($5/month) if the CPU limit causes errors. Reason: Netlify Free charges 15 credits per deploy, and running out of credits pauses the whole site. Deploys stay manual ("Deploy production"). Supabase Free, the environments and the operating rules are unchanged. See [ADR-013](adr/013-cloudflare-workers-hosting.md).

### OD-17 — Testing Toolchain

**Status:** DECIDED — 05 December 2026 (reduced scope, owner asked to drop anything unnecessary).

**Decision:** Vitest for pure business logic; pgTAP for database constraints, functions and the full RLS matrix; Playwright for about 5 smoke journeys only (Chromium, desktop + mobile viewport); GitHub Actions as the single CI pipeline, plus gitleaks. Dropped: separate integration-test layer, multi-browser matrix, nightly full E2E, coverage percentage thresholds, Renovate. See `phase-0/ARCHITECTURE.md` §10.

### OD-18 — Backup and Recovery

**Status:** DECIDED — 06 December 2026 (owner): a scheduled GitHub Actions workflow dumps the production database **every day**, encrypts it (password-protected `.7z`, AES-256, `PROD_BACKUP_PASSPHRASE`) and keeps it as a **workflow artifact** (retention up to 90 days, the GitHub limit); storage files (avatars) are synced the same way **monthly**. One **restore drill** into a scratch local stack is done and recorded before go-live. No other off-platform storage for now.

### OD-19 — Data Retention and Deletion

Define how long to retain inactive student accounts, attendance, grades, payment records, and uploaded files. Define whether deletion means hard delete, soft delete, or anonymization.

**Status:** DECIDED — 06 December 2026 (owner): **no automatic retention period.** Records are kept until the Teacher decides. On a stopped student's page the Teacher can **erase the student's personal data** (anonymize, after a confirmation): name replaced by a placeholder; e-mail, phone, date of birth, notes, avatar and the student's own request notes removed; the login (if any) stays locked and its e-mail is replaced. Enrollment, tuition and payment rows **stay, anonymized**, so past totals do not change. Allowed only for a stopped student with no active enrollment, no pending request and no outstanding tuition. Not reversible.

### OD-29 — Release 1 Scope

**Status:** DECIDED — 06 December 2026 (owner): Release 1 = everything built so far (P0) + dashboards + **CSV export** for the Teacher (students; monthly tuition; classes with their students). Phase 8 (materials, assignments, grades) comes after go-live.

### OD-32 — Quantitative NFRs

**Status:** DECIDED — 06 December 2026 (owner): **no numeric targets.** Performance and usability are judged during UAT with the Teacher on real phones.

### OD-35 — Production Region (Supabase / Netlify functions)

**Question:** Where should production run so that server-to-database round trips are short?

**Context (Phase 1 spike, 05-Dec-2026):** Netlify Free runs functions in US East (Ohio) and the region cannot be changed on the Free plan; the Supabase project is in Southeast Asia (Singapore). Measured: one `health_check()` call took ~0.9–1.1 s from the server. Pages with 2–5 queries would take 2–5 s.

Options: 1. Recreate Supabase in East US (Ohio) — free, fast server↔DB. 2. Keep Singapore and pay for Netlify Pro to move functions to Singapore. 3. Keep as is.

**Interim decision (owner, 05-Dec-2026):** keep Singapore for now; development uses the local Supabase stack, so this does not affect Phases 2–8. Later phases keep queries per page low (RPCs/views). Both regions are outside Viet Nam, so the cross-border personal-data check (RISK-B06) applies either way.

**Deadline:** decide before any real student data is entered (start of Phase 9). Moving later requires a new project plus migration of DB, auth users and storage files.

**Status:** DECIDED — 06 December 2026 (owner): **keep as is** (Supabase Singapore, Netlify Free functions in Ohio), accepting slower pages. Pages keep database round trips low (parallel queries, RPCs where it helps). Can be revisited later (moving means a new Supabase project + data migration).

**Update (07-Dec-2026, OD-16 revision):** on Cloudflare Workers the app runs at the edge location nearest the user (Viet Nam), so each round trip to Supabase Singapore is much shorter than from Ohio. Supabase stays in Singapore. Keeping round trips low still applies.

## 5. Decision Log

| Decision ID | Final decision | Approved by | Date |
|---|---|---|---|
| OD-11 | Assignments: late allowed + flagged, closed = no more submissions; resubmit until graded/closed; due date optional; files: images/PDF/Word/audio ≤ 10 MB × 5 (materials + PPT/Excel ≤ 20 MB or a link); max score per assignment (default 10) or feedback-only; release before students see; source + free tags, list filters, delete drafts from the card (10-Dec) | Project owner | 2026-12-07 |
| OD-39 | Online lesson link per class; "Vào lớp online" from 15 min before a session to its end; enrolled students only | Project owner | 2026-12-07 |
| OD-40 | Materials per class (no per-student sharing in a group), publish to show; direct browser upload to private Storage via signed URL; no notifications | Project owner | 2026-12-07 |
| OD-41 | Bank QR (VietQR) per unpaid tuition record, teacher only; she shows or sends it; payments still recorded by hand | Project owner | 2026-12-09 |
| OD-42 | Notifications in-app only (bell + list); no push, e-mail, Zalo, SMS for now | Project owner | 2026-12-09 |
| OD-43 | Notify students of new assignment, due soon, session cancelled/moved; the Teacher of new submission, new enrollment request | Project owner | 2026-12-09 |
| OD-44 | Lavender palette; seasonal banner by Vietnamese seasons; dynamic teacher banner with one action; avatar menu with sign-out; dialogs for add forms; dark mode switch (13-Dec) | Project owner | 2026-12-11 |
| OD-45 | Teacher can set her own avatar (like students; only she sees it) | Project owner | 2026-12-11 |
| OD-15 | Next.js 16 + TypeScript + Tailwind CSS + shadcn/ui + Supabase | Project owner | 2026-12-05 |
| OD-16 | Netlify Free + Supabase Free; local + production environments only; deploy from `main` only (web moved to Cloudflare Workers on 2026-12-07, ADR-013) | Project owner | 2026-12-05 |
| OD-17 | Vitest (logic) + pgTAP (DB/RLS) + Playwright smoke (~5 journeys) + GitHub Actions + gitleaks; reduced scope | Project owner | 2026-12-05 |
| OD-14 | Teacher creates student accounts with a temporary password; forced change at first sign-in; no public sign-up; teacher resets forgotten passwords | Project owner | 2026-12-05 |
| OD-07 | Capacity optional (pre-filled 10); over-capacity approval allowed after confirmation; no waitlist | Project owner | 2026-12-06 |
| OD-25 | Student record without login allowed; no guardian information | Project owner | 2026-12-06 |
| OD-31 | Student edits own name (one name, seen everywhere) and avatar (JPG/PNG/WebP ≤ 2 MB, private) | Project owner | 2026-12-06 |
| OD-36 | Class fees, tuition and payments visible to the Teacher only (students see none, for now) | Project owner | 2026-12-06 |
| OD-34 | Draft → Open → In progress → Closed → Archived (+ In progress → Open, Draft/Open → Closed); Draft classes may be deleted; requests while Open/In progress; close/archive auto-cancels pending requests; close completes active enrollments | Project owner | 2026-12-06 |
| OD-08 | Teacher-only withdrawal (reason optional); re-enroll = new row; withdrawn students keep own attendance/grades, lose materials; a direct enrollment added by mistake may be deleted | Project owner | 2026-12-06 |
| OD-21 | Catalogue: Open + In progress classes; code, name, level, description, dates, location, seats left; no fee, no other students | Project owner | 2026-12-06 |
| OD-22 | Teacher direct enrollment allowed (incl. no-login students), audited; class page shows and manages all students | Project owner | 2026-12-06 |
| BR-CLS-04 | Dropped: capacity may go below the active count | Project owner | 2026-12-06 |
| OD-06 | Effective-dated class fee only (Phase 3c); tuition snapshots the fee in force; no per-student override | Project owner | 2026-12-06 |
| OD-37 | Attendance dropped from the MVP (Phase 6 removed; OD-03, OD-04, OD-10, OD-27 moot) | Project owner | 2026-12-06 |
| OD-01 | Mid-month start: Teacher decides; system suggests an amount prorated by sessions left | Project owner | 2026-12-06 |
| OD-02 | Tuition generated by the Teacher (all classes or one, preview, idempotent) + single create; no scheduled job | Project owner | 2026-12-06 |
| OD-05 | Withdrawal: no automatic refund; Teacher adjusts or waives with a reason | Project owner | 2026-12-06 |
| OD-23 | Due day configurable, default the 10th; Overdue the day after | Project owner | 2026-12-06 |
| OD-24 | Cancelled sessions do not change tuition automatically | Project owner | 2026-12-06 |
| OD-30 | Paying ahead = one record and one payment per month | Project owner | 2026-12-06 |
| OD-09 | Only the Teacher creates sessions (weekly or one-off); students read-only; no no-show tracking | Project owner | 2026-12-06 |
| OD-20 | 1:1 = class with capacity 1, billed monthly | Project owner | 2026-12-06 |
| OD-33 | Overlapping scheduled sessions are blocked (database constraint) | Project owner | 2026-12-06 |
| OD-38 | Tuition paid in full: one payment per tuition record, no partial payments; bank QR code added in Phase 10 (OD-41) | Project owner | 2026-12-06 |
| OD-26 | Vietnamese UI; `dd/MM/yyyy`; 24h time; VND; other languages added later (also answers OD-12 currency) | Project owner | 2026-12-05 |
| OD-18 | Daily encrypted DB dump as a GitHub Actions artifact (≤ 90 days), monthly file sync, one restore drill | Project owner | 2026-12-06 |
| OD-19 | No automatic retention; the Teacher erases (anonymizes) a stopped student's personal data on demand; financial rows kept anonymized | Project owner | 2026-12-06 |
| OD-29 | Release 1 = P0 + dashboards + Teacher CSV export; Phase 8 after go-live | Project owner | 2026-12-06 |
| OD-32 | No numeric NFR targets; judged in UAT | Project owner | 2026-12-06 |
| OD-35 | Keep Supabase Singapore + Netlify Free (Ohio); keep round trips low | Project owner | 2026-12-06 |
