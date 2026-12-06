Business Rules Review — Phase 0
Japanese Class Management System
Field	Value
Document version	0.1 — Phase 0 output
Status	Draft for project owner review
Related	03-BUSINESS-RULES.md, 05-OPEN-DECISIONS.md, REQUIREMENTS-REVIEW.md, DATABASE-DESIGN.md

Status labels — CONFIRMED (CBR from owner) · PROPOSED (PBR from source docs, or new analyst proposal "NEW") — not approved · OPEN (needs decision; see §5). Nothing in this document promotes a PROPOSED or OPEN rule to CONFIRMED. Where the design must work before a decision is made, it is built to be policy-neutral (configurable or manual), and that is stated explicitly.

1. Consolidated Business Rules
1.1 Confirmed (unchanged from source)
ID	Rule
CBR-01	Personal use by one Teacher.
CBR-02	Multiple classes supported.
CBR-03	Roles: Teacher, Student.
CBR-04	Tuition managed monthly.
CBR-05	Fixed weekly schedules and flexible individual sessions.
CBR-06	Classes are offline.
CBR-07	Students request enrollment; Teacher approves/rejects.
CBR-08	Both student self-check-in and teacher-managed attendance.
CBR-09	Responsive web application.
CBR-10	Teacher records and confirms payments manually.
CBR-11	Business timezone Asia/Ho_Chi_Minh.
1.2 Accounts & Students
ID	Rule	Status
BR-ACC-01	Each user has exactly one application role (Teacher or Student), stored server-side; clients can never set or change it.	PROPOSED (NEW; derived from Arch §12)
BR-ACC-02	Exactly one Teacher account in MVP, created by a bootstrap script.	PROPOSED (NEW)
BR-ACC-03	Student account provisioning method.	OPEN — OD-14
BR-ACC-04	A Student record may exist without a login account.	CONFIRMED — OD-25 (06-Dec-2026)
BR-ACC-05	Deactivated student cannot sign in; history retained. Deactivation requires no active enrollments, or the teacher confirms withdrawing them.	PROPOSED (NEW)
BR-ACC-06	Students never hard-deleted in normal operation (retention per OD-19).	PROPOSED (Arch §12)
1.3 Classes & Capacity
ID	Rule	Status
BR-CLS-01	Class has a unique code and a name.	PROPOSED (NEW)
BR-CLS-02	Capacity is optional; NULL means unlimited; if set it is an integer ≥ 1. Class form pre-fills 10.	CONFIRMED — OD-07 (06-Dec-2026)
BR-CLS-03	Capacity counts Active enrollments only (not Pending requests, not Withdrawn/Completed).	PROPOSED (NEW)
BR-CLS-04	Capacity cannot be reduced below the current Active enrollment count.	DROPPED (owner, 06-Dec-2026): capacity may go below the active count
BR-CLS-05	Over-capacity approval by exception: allowed after the Teacher confirms. No waitlist.	CONFIRMED — OD-07 (06-Dec-2026)
BR-CLS-06	Class lifecycle Draft → Open → In progress → Closed → Archived (+ In progress → Open, Draft/Open → Closed). A Draft class may be deleted; no other class is deleted. Requests accepted while Open or In progress. Close/archive auto-cancels pending requests; close sets Active enrollments to Completed.	CONFIRMED — OD-34 (06-Dec-2026)
BR-CLS-07	Archived classes are read-only and remain visible for history.	PROPOSED (MVP §5)
1.4 Enrollment lifecycle
ID	Rule	Status
PBR-ENR-01	Request statuses: Pending, Approved, Rejected, Cancelled.	PROPOSED
PBR-ENR-02	Only the Teacher approves/rejects.	PROPOSED
PBR-ENR-03	No duplicate Pending request and no duplicate Active enrollment for the same Student + Class.	PROPOSED
PBR-ENR-04	Approval above capacity (where set) requires the Teacher's explicit confirmation (superseded: "may not exceed").	CONFIRMED — OD-07 (06-Dec-2026)
PBR-ENR-05	Approval creates (or reactivates — see OD-08) an Enrollment.	PROPOSED
BR-ENR-06	Approval and enrollment creation happen in one transaction, with capacity re-checked under a row lock.	PROPOSED (NEW, technical)
BR-ENR-07	A Student may cancel only their own Pending request.	PROPOSED (NEW)
BR-ENR-08	Requests can only be submitted for classes that are open for enrollment and by Active students.	PROPOSED (NEW; OD-21/OD-34)
BR-ENR-09	Rejection records an optional reason visible to the student.	PROPOSED (NEW)
BR-ENR-10	A submitted request grants no access to class content.	PROPOSED (BR §4)
BR-ENR-11	Enrollment statuses: Active, Withdrawn, Completed. Transitions audited.	PROPOSED (NEW; OD-08)
BR-ENR-12	Re-enrollment after withdrawal creates a new Enrollment row (history preserved; prior attendance/tuition stay on old row).	PROPOSED (NEW; OD-08)
BR-ENR-13	Teacher direct enrollment without a request.	DECIDED — OD-22 (audited; includes students without a login)
BR-ENR-14	Who may initiate withdrawal; post-withdrawal access.	DECIDED — OD-08 (teacher only; a direct enrollment added by mistake may be deleted)

Proposed enrollment request state machine

text
           submit                approve (capacity OK)
 (none) ─────────► PENDING ───────────────────────────► APPROVED  ──► creates Enrollment(ACTIVE)
                     │  │
         student     │  │ teacher reject
         cancel      ▼  ▼
                CANCELLED  REJECTED          (all three end states are terminal)

Proposed enrollment state machine

text
 ACTIVE ──withdraw (teacher; student? OD-08)──► WITHDRAWN   (terminal; re-enroll = new row)
   │
   └──class closed / course finished──────────► COMPLETED   (terminal)
1.5 Scheduling & Lesson Sessions
ID	Rule	Status
PBR-SCH-01	A class may use fixed weekly slots, flexible sessions, or both.	PROPOSED
PBR-SCH-02	end_at > start_at.	PROPOSED
PBR-SCH-03	Reschedule/cancel without deleting history.	PROPOSED
PBR-SCH-04	Every session has a location.	PROPOSED
PBR-SCH-05	Store timestamptz; display in Asia/Ho_Chi_Minh.	PROPOSED (consistent with CBR-11)
BR-SCH-06	A weekly slot = weekday + local start/end time + location + effective date range. Changing a slot affects only sessions not yet generated; existing future sessions are changed explicitly.	PROPOSED (NEW)
BR-SCH-07	Session generation is teacher-triggered for a date range and idempotent (no duplicates for the same slot + date).	PROPOSED (NEW; Arch §11)
BR-SCH-08	Session statuses: Scheduled, Cancelled. "Completed" is derived (a scheduled session whose end has passed; no attendance, OD-37). "Rescheduled" is not a status — rescheduling changes time and keeps original_start_at.	IMPLEMENTED (Phase 5)
BR-SCH-09	A session with attendance records cannot be deleted; it can only be cancelled. Sessions without attendance can be deleted only while Scheduled and in the future (or never — OD-19).	PROPOSED (NEW)
BR-SCH-10	Cancelling a session requires a reason; existing attendance (e.g., early check-ins) is kept and shown as void-by-cancellation.	PROPOSED (NEW)
BR-SCH-11	Session duration ≤ 12 h and on a single local calendar day (sanity limit).	PROPOSED (NEW)
BR-SCH-12	Scheduled sessions of the Teacher may not overlap (any class, any location).	DECIDED — OD-33: block (06-Dec-2026)
BR-SCH-13	Only the Teacher creates sessions (weekly or one-off); students see them read-only; no no-show tracking. 1:1 = class with capacity 1.	DECIDED — OD-09, OD-20 (06-Dec-2026)
1.6 Attendance
ID	Rule	Status
PBR-ATT-01	Attendance keyed to Enrollment + LessonSession.	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
PBR-ATT-02	At most one record per Enrollment + Session.	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
PBR-ATT-03	Only active/eligible enrollments may self-check-in.	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
PBR-ATT-04	Student checks in only for own enrollment and an eligible session.	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
PBR-ATT-05	Students cannot edit/delete confirmed attendance.	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
PBR-ATT-06	Teacher records/corrects attendance, audited.	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
PBR-ATT-07	Statuses: Present, Absent, Late, Excused (+ Pending Confirmation if OD-04 option 1).	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
BR-ATT-08	The enrollment and the session must belong to the same class (DB-enforced).	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
BR-ATT-09	Eligibility for a session = enrollment Active and session date ≥ enrollment start date and (no end date or session date ≤ end date).	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
BR-ATT-10	Self-check-in is only possible for sessions in status Scheduled (not Cancelled).	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
BR-ATT-11	Self-check-in is idempotent: a second attempt returns the existing record, does not error noisily, does not overwrite a teacher-set status.	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
BR-ATT-12	Each record stores its source (self / teacher) and who/when confirmed.	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
BR-ATT-13	Check-in window.	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
BR-ATT-14	Pending vs immediate Present.	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
BR-ATT-15	Correction after the lesson date; mandatory reason.	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
BR-ATT-16	Check-in verification (code/QR).	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
BR-ATT-17	"No record" for a past session is displayed as "Not recorded", not silently as Absent.	DROPPED — attendance removed from the MVP (OD-37, 06-Dec-2026)
1.7 Tuition & Fees
ID	Rule	Status
PBR-FEE-01	One monthly tuition record per Enrollment per billing month.	PROPOSED
PBR-FEE-02	Uniqueness on (enrollment, billing month).	PROPOSED
PBR-FEE-03	Multiple partial payments per tuition record.	DROPPED — tuition is paid in full, one payment per record (OD-38, 06-Dec-2026)
PBR-FEE-04	Payments recorded manually.	PROPOSED (= CBR-10)
PBR-FEE-05	Payment fields: amount, date, method/reference, recorder, notes.	PROPOSED
PBR-FEE-06	Payment amount > 0; tuition amount ≥ 0.	PROPOSED (see CF-06)
PBR-FEE-07	No overpayment without a credit/refund policy.	PROPOSED
PBR-FEE-08	Historical tuition/payments never silently rewritten on fee change.	PROPOSED
PBR-FEE-09	Statuses: Upcoming, Unpaid, Paid, Overdue, Waived (no Partial — OD-38).	CONFIRMED — OD-38 (06-Dec-2026); calculation in BR-FEE-14
BR-FEE-10	billing_month is the first day of a calendar month in business TZ (e.g., 2027-01-01).	PROPOSED (NEW)
BR-FEE-11	Monthly tuition stores an amount snapshot at creation; later class-fee changes never alter it. Editing the amount requires a reason and is audited.	PROPOSED (NEW; satisfies PBR-FEE-08 under every OD-06 option)
BR-FEE-12	Class fee kept as an effective-dated history (fee, effective_from). Optional per-enrollment override. Which value is used for a given month depends on OD-06.	CONFIRMED — OD-06 (06-Dec-2026): effective-dated class fee only, no per-enrollment override
BR-FEE-13	Amount paid and balance are derived from non-voided payments; never stored as independently editable values.	PROPOSED (Arch §7)
BR-FEE-14	Status derivation: Waived if waived flag; else Paid if a non-voided payment exists or due = 0; else Upcoming if today < first day of billing month; else Overdue if due date set and today > due date; else Unpaid (no Partial, OD-38).	IMPLEMENTED (Phase 7, src/features/tuition/logic.ts)
BR-FEE-15	Money currency VND, stored as integer đồng (no fractional units).	Currency CONFIRMED VND (OD-26, 05-Dec-2026); integer storage PROPOSED
BR-FEE-16	Mid-month start, generation method, withdrawal refund, fee change policy, due date, cancelled sessions.	DECIDED — OD-01 case-by-case with prorated suggestion, OD-02 teacher-triggered batch + single, OD-05 no automatic refund (adjust/waive with reason), OD-06 class fee only, OD-23 due day 10, OD-24 no automatic effect (06-Dec-2026)
BR-FEE-17	A tuition record can only be created for a month the enrollment covers (from the month of its start to the month of its end), and at most 12 months ahead of the current month.	IMPLEMENTED (Phase 7)
BR-FEE-18	Tuition records are never deleted. A record with a valid payment cannot be adjusted or waived (void the payment first).	IMPLEMENTED (Phase 7; stricter than proposed, CLAUDE.md no hard deletes)
1.8 Payments
ID	Rule	Status
BR-PAY-01	Payments are append-only: no edit of amount/date, no delete. Mistakes are corrected by voiding (reason required) and recording a new payment.	PROPOSED (NEW; BR §5 "prefer reversible")
BR-PAY-02	One non-voided payment per tuition record, equal to the amount due (OD-38; enforced in DB, concurrency-safe).	IMPLEMENTED (Phase 7)
BR-PAY-03	Payment date cannot be in the future (business TZ).	PROPOSED (NEW)
BR-PAY-04	Payment against a waived tuition record is not allowed.	PROPOSED (NEW)
BR-PAY-05	Payment methods list, proof attachment, refunds.	IMPLEMENTED (Phase 7): methods cash, bank transfer, other; no proof attachment and no refunds in MVP (OD-12 currency only decided)
BR-PAY-06	Paying several months ahead = one tuition record and one payment per month.	DECIDED — OD-30 (06-Dec-2026)
1.9 Learning Materials, Assignments, Grades
ID	Rule	Status
PBR-LRN-01	Students access only materials/assignments shared with their enrolled classes.	PROPOSED
PBR-LRN-02	Submit only for assignments they can access.	PROPOSED
PBR-LRN-03	Only Teacher creates assignments and records grades.	PROPOSED
PBR-LRN-04	Students view only own submissions/grades.	PROPOSED
PBR-LRN-05	Grade history if required.	PROPOSED (audit log covers it if enabled)
BR-LRN-06	A material may be shared with multiple classes ("relevant classes", BR-10).	PROPOSED (NEW)
BR-LRN-07	Only published materials/assignments are visible to students.	PROPOSED (NEW)
BR-LRN-08	Files are private; access only via short-lived signed URLs after an authorization check.	PROPOSED (Arch §8)
BR-LRN-09	One submission per student per assignment (resubmission overwrites, if allowed, with audit).	PROPOSED (NEW; OD-11)
BR-LRN-10	A grade may exist without a submission (e.g., paper test in class).	PROPOSED (NEW)
BR-LRN-11	Score between 0 and the assignment's max score. Grade visible to student only once released.	PROPOSED (NEW; OD-28)
BR-LRN-12	Late/resubmission, due date mandatory, file types/sizes.	OPEN — OD-11
2. Validation Rules

Server-side validation (Zod schemas shared by UI and server actions) plus DB constraints for the critical subset (marked ★).

Entity	Field / rule	Validation
Student	full_name	Required, trimmed, 1–100 chars, Unicode (Vietnamese diacritics, Japanese).
Student	email	Valid format, lower-cased, unique among accounts ★ (if account exists).
Student	phone	Optional; Vietnamese format `^(0
Student	date_of_birth	Optional; past date; age 5–100. (Minors → see OD-25.)
Class	code	Required, unique ★, ^[A-Z0-9-]{2,20}$.
Class	capacity	Null or integer 1–100 ★; not below active count (server check).
Class	start/end date	end ≥ start ★ when both set.
Class fee	monthly_fee	Integer ≥ 0 ★, ≤ 100,000,000 VND (sanity). effective_from unique per class ★.
Enrollment request	message	Optional, ≤ 500 chars.
Enrollment request	uniqueness	One Pending per (student, class) ★. Student not already Active in class (server + DB check).
Enrollment	uniqueness	One Active per (student, class) ★.
Enrollment	dates	end_date ≥ start_date ★.
Weekly slot	weekday	1–7 (ISO, Mon=1) ★.
Weekly slot	times	end_time > start_time ★. effective_to ≥ effective_from ★.
Session	times	end_at > start_at ★; duration ≤ 12 h ★; same local date (server).
Session	location	Required ★, active location (server).
Session	cancel	Reason required when status = Cancelled ★.
Attendance	uniqueness	(enrollment, session) unique ★; same class ★.
Attendance	self-check-in	Own enrollment; Active; eligible date; session Scheduled; within window (OD-03); valid code (OD-27).
Attendance	correction	Teacher only; reason required if OD-10 says so.
Monthly tuition	billing_month	First day of month ★; unique per enrollment ★.
Monthly tuition	amount_due	Integer ≥ 0 ★. Change requires reason (server) + audit (DB trigger).
Monthly tuition	waive	Reason required ★ when waived.
Payment	amount	Integer > 0 ★; cumulative ≤ amount_due ★ (trigger).
Payment	paid_on	≤ today (business TZ).
Payment	void	Reason required ★; void once only.
Material	file	Type allow-list & size limit (OD-11; proposal: PDF, images, MP3/M4A, DOCX/PPTX; ≤ 20 MB).
Assignment	max_score	> 0 ★. due_at optional (OD-11).
Submission	content	Text ≤ 10,000 chars and/or 1–5 files within limits; at least one of the two.
Grade	score	0 ≤ score ≤ max_score ★.
All text	Output encoding	All user text rendered escaped (React default); no raw HTML rendering.
3. Edge Cases
3.1 Enrollment & capacity
#	Scenario	Expected behaviour (PROPOSED unless noted)
E-01	Two pending requests, one seat left; teacher approves both quickly (two tabs).	Second approval fails with "Class full" — capacity checked under row lock in the same transaction.
E-02	Student double-clicks "Request".	Second insert rejected by partial unique index; UI shows existing pending request.
E-03	Student requests a class they're already active in.	Rejected.
E-04	Student withdrawn last month requests again.	Allowed if OD-08 allows re-enrollment; creates a new enrollment on approval.
E-05	Teacher lowers capacity below active count.	Allowed (BR-CLS-04 dropped, owner 06-Dec-2026); further additions need the over-capacity confirmation (OD-07).
E-06	Class closed or archived while requests are pending.	Pending requests auto-cancelled — CONFIRMED OD-34 (06-Dec-2026).
E-07	Student deactivated with active enrollments / pending requests.	Teacher prompted to withdraw enrollments; pending requests cancelled.
E-08	Request approved after the class start date.	Enrollment start_date = approval date by default (editable) → first-month tuition per OD-01.
3.2 Scheduling & sessions
#	Scenario	Expected behaviour
E-10	Generation run twice for the same range.	No duplicates (unique slot + occurrence date).
E-11	Weekly slot changed after sessions generated.	Existing sessions unchanged; teacher offered "apply to future sessions" bulk action.
E-12	Session rescheduled to a time when students already checked in.	Block reschedule if attendance exists, or require teacher confirmation to keep it; recommend block.
E-13	Session crossing midnight.	Rejected (BR-SCH-11).
E-14	Public holiday (Tết) falls on a weekly slot.	Teacher cancels those sessions (bulk cancel by date range). Holiday calendar not in MVP.
E-15	Two classes at the same time / location.	Rejected (OD-33: block).
E-16	Device timezone differs from Asia/Ho_Chi_Minh (student travelling).	All times displayed in business TZ with explicit label.
3.3 Attendance
#	Scenario	Expected behaviour
E-20	Student checks in, then teacher marks Absent.	Teacher's value wins; audit records the override.
E-21	Teacher marks Present, student then tries to check in.	No change; student sees "Already recorded: Present".
E-22	Student checks in at window boundary (exactly 15:00:00 when window closes 15:00).	Boundary inclusive/exclusive must be defined — PROPOSED: open ≤ now < close, using DB server time now(), never client time.
E-23	Session cancelled after check-ins.	Records retained; excluded from attendance rate.
E-24	Student enrolled mid-month; sessions before enrollment start.	Not eligible; not counted as absent.
E-25	Student withdrawn; teacher corrects an old session.	Allowed for teacher (historical correction, audited).
E-26	Student shares check-in code with an absent friend.	Mitigated only partially by code rotation; teacher review is the final control (OD-27, RISK-B04).
3.4 Tuition & payments
#	Scenario	Expected behaviour
E-30	Batch generation run twice for January.	Second run creates only missing records (unique constraint; ON CONFLICT DO NOTHING).
E-31	Class fee raised from Feb; January already generated.	January unchanged (snapshot). Feb uses value per OD-06.
E-32	Teacher records 2 payments simultaneously that together exceed due.	Second fails (row lock on tuition record in trigger).
E-33	Teacher mistypes 5,000,000 instead of 500,000.	Overpayment check blocks if > due; otherwise void + re-enter.
E-34	Teacher reduces amount_due below amount already paid.	Blocked (would create overpayment) unless refund policy (OD-05/OD-12).
E-35	Student withdraws on the 10th after paying the full month.	No automatic change; handled per OD-05.
E-36	Student in two classes.	Two enrollments → two tuition records per month; the teacher's view sums them (students see no tuition — OD-36).
E-37	Payment for a tuition record later waived.	Waive blocked if non-voided payments exist (or requires voiding first).
E-38	Billing month boundary at 23:30 on 31 Jan in Huế (16:30 UTC).	Month derived in business TZ, not UTC.
E-39	Amount due = 0 (e.g., scholarship).	Status Paid (or Waived if flagged); no payment needed.
3.5 Learning
#	Scenario	Expected behaviour
E-40	Withdrawn student opens a saved material URL.	Access depends on OD-08; signed URLs expire (e.g., 5 min) so old links stop working.
E-41	Student guesses another student's submission file path.	Storage RLS denies; paths use UUIDs.
E-42	Submission after due date.	Per OD-11; recorded with is_late flag if allowed.
E-43	Material unpublished after students downloaded it.	Future access blocked; already downloaded copies cannot be revoked (accepted).
4. Policy-neutral design choices (what Phase 1+ can build before decisions land)
Area	Built regardless of decision	Decision only changes
Check-in window (OD-03)	app_settings.checkin_opens_before_min, checkin_closes_after_min (nullable = no limit)	Setting values
Attendance confirmation (OD-04)	Status enum includes pending; setting self_checkin_initial_status	Setting value
Fee changes (OD-06)	Effective-dated class fees + optional enrollment override + amount snapshot	Which source the generator picks
Tuition generation (OD-02)	Manual single create + idempotent batch function	Whether batch is exposed / scheduled
First month (OD-01)	Amount editable at creation with fee_basis + note	Default calculation
Due/overdue (OD-23)	due_date column, nullable	Default due day
Audit (OD-10, PBR-LRN-05)	Generic audit trigger on sensitive tables	Whether reason is mandatory
5. OPEN DECISION Register (consolidated)

Priority: H = blocks a P0 phase · M = blocks a P1 phase or ops · L = can be deferred.

ID	Topic	Blocks phase	Priority	Options (summary)	Recommendation (NOT approved)
OD-01	First-month tuition, mid-month start	7	H	Full / prorate by sessions / start next month / case-by-case	Case-by-case with a suggested prorated amount shown to teacher — DECIDED 06-Dec-2026 (owner)
OD-02	Tuition generation	7	H	Manual / automatic / both	Teacher-triggered batch + manual single create (no cron) — DECIDED 06-Dec-2026 (owner)
OD-03	Self-check-in window	6	H	Configurable window / during session / no limit	⛔ MOOT 06-Dec-2026: attendance dropped from the MVP (OD-37)
OD-04	Check-in confirmation	6	H	Pending → teacher confirms / immediate Present	⛔ MOOT 06-Dec-2026: attendance dropped from the MVP (OD-37)
OD-05	Withdrawal & refund	7	M	No refund / prorate / case-by-case	No automatic refund; teacher adjusts with reason — DECIDED 06-Dec-2026 (owner)
OD-06	Fee changes	7	H	Lock at enrollment / effective date / overrides	✅ DECIDED 06-Dec-2026: effective-dated class fee (snapshot on tuition); no per-student override
OD-07	Capacity mandatory? exceptions? waitlist?	4	H	—	✅ DECIDED 06-Dec-2026: optional (pre-filled 10); over-capacity allowed after confirmation; no waitlist
OD-08	Withdrawal & re-enrollment	4	H	—	✅ DECIDED 06-Dec-2026: teacher-only withdrawal (optional reason); re-enroll = new row; withdrawn students keep read access to own attendance/grades (tuition is teacher-only — OD-36), lose access to class materials; a direct enrollment added by mistake may be deleted
OD-09	Flexible session booking	5	M	Teacher / student proposes	Teacher-created only in MVP — DECIDED 06-Dec-2026
OD-10	Attendance correction	6	M	—	⛔ MOOT 06-Dec-2026: attendance dropped from the MVP (OD-37)
OD-11	Assignment rules & file limits	8	M	—	Late allowed & flagged; resubmit until graded; due date optional; 20 MB, allow-list
OD-12	Currency & payment methods	7	H	—	Currency = VND decided via OD-26. Still open: methods (rec. Cash, Bank transfer, Other); proof optional; void for mistakes
OD-13	Notifications	—	L	—	Out of MVP
OD-14	Account provisioning	2	H	Teacher-created / self-register	Teacher invites by email; no public sign-up
OD-15	Final tech stack	1	H	—	✅ DECIDED 05-Dec-2026: Next.js 16 + TypeScript + Tailwind + shadcn/ui + Supabase
OD-16	Hosting & environments	1 / 9	H	—	✅ DECIDED 05-Dec-2026: Netlify Free + Supabase Free; local + production only (ARCHITECTURE §9)
OD-17	Test toolchain	1	H	—	✅ DECIDED 05-Dec-2026: Vitest (logic), pgTAP (DB/RLS), Playwright smoke only, GitHub Actions; reduced scope (ARCHITECTURE §10)
OD-18	Backup & recovery	9	H	—	Daily encrypted pg_dump via GitHub Actions to off-platform storage, monthly file sync, restore drill (ARCHITECTURE §9.1)
OD-19	Retention & deletion	9	M	Hard / soft / anonymize	Soft-delete/deactivate; anonymize on verified request after retention period
OD-20	Meaning & billing of individual lessons	5	H	Ad-hoc session of a class / standalone lesson	1:1 = class with capacity 1, billed monthly — DECIDED 06-Dec-2026
OD-21	Class catalog visibility	4	H	—	✅ DECIDED 06-Dec-2026: Open + In progress classes; code, name, level, description, dates, location, seats left; no fee (OD-36), no other students
OD-22	Teacher direct enrollment	4	H	—	✅ DECIDED 06-Dec-2026: yes, audited; includes students without a login
OD-23	Due date & overdue	7	H	—	Configurable due day, default 10th — DECIDED 06-Dec-2026 (owner)
OD-24	Cancelled sessions vs tuition	7	M	—	No automatic effect; manual adjustment — DECIDED 06-Dec-2026 (owner)
OD-25	Student without login; guardian info	3	H	—	✅ DECIDED 06-Dec-2026: record without login allowed; no guardian information
OD-26	UI language & formats	1	H	—	✅ DECIDED 05-Dec-2026: Vietnamese UI, dd/MM/yyyy, 24h, VND; other languages later
OD-27	Check-in verification	6	M	None / session code / QR / geolocation	⛔ MOOT 06-Dec-2026: attendance dropped from the MVP (OD-37)
OD-28	Grade format & release	8	M	—	Numeric with max score + feedback; explicit release
OD-29	P1 release requirement	9	M	—	Release 1 = P0 + dashboards
OD-30	Multi-month / advance payments	7	M	—	One payment per month; no credit balance — DECIDED 06-Dec-2026 (owner)
OD-31	Student profile self-edit	3	L	—	✅ DECIDED 06-Dec-2026: name (one name, seen everywhere) + avatar (JPG/PNG/WebP ≤ 2 MB, private); more later
OD-32	Quantitative NFRs	9	L	—	REQUIREMENTS-REVIEW §1.3
OD-33	Schedule conflicts	5	M	Warn / block	Block — DECIDED 06-Dec-2026 (owner)
OD-34	Class lifecycle & archive	3	H	—	✅ DECIDED 06-Dec-2026: Draft→Open→In progress→Closed→Archived (+ In progress→Open, Draft/Open→Closed; Draft deletable); requests while Open/In progress; close/archive auto-cancels pending requests; close completes active enrollments