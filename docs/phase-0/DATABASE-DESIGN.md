Database Design — Phase 0 Proposal
Japanese Class Management System
Field	Value
Document version	0.1 — Phase 0 output
Status	Proposed logical design — not a migration. No DDL will be written until approval.
DBMS	PostgreSQL (Supabase)
Related	ARCHITECTURE.md §6 (RLS), BUSINESS-RULES-REVIEW.md

Column types are PostgreSQL types. ★ marks constraints that are the database-level safeguard for a business rule. Items depending on an OPEN decision are tagged (OD-xx); the schema is shaped so that each decision changes data/config, not structure, wherever possible.

1. Design Conventions
Convention	Choice	Reason
Primary keys	uuid default gen_random_uuid()	Non-guessable IDs in URLs (defence in depth for IDOR); audit_logs uses bigint identity.
Timestamps	created_at timestamptz not null default now(), updated_at via trigger	Consistent, UTC instants.
Actor columns	created_by uuid → profiles.id on business tables; default auth.uid()	Traceability.
Local dates/times	date, time for business-local concepts (billing month, weekly slot, due date)	Avoid TZ drift on calendar concepts.
Money	bigint VND (integer đồng) (OD-12)	No floating point.
Status	PostgreSQL enum types (or text + CHECK; enums chosen for type generation)	Explicit lifecycle.
Deletion	No hard delete for business history; is_active / status / voided_at	PBR-FEE-08, Arch §12, OD-19.
Naming	snake_case plural tables; FK <entity>_id	Supabase convention.
Schema	Business tables in public (RLS on all); helpers in app (not exposed via API)	Least exposure.
2. Entity Review (vs. candidate list in 04-ARCHITECTURE.md §7)
Candidate	Decision	Table(s)
User	Keep as profiles (1:1 with auth.users); credentials stay in Supabase Auth	profiles
Student	Keep, separate from profile so a student can exist without login (OD-25)	students
Class	Keep	classes, + class_fees (effective-dated fee history, OD-06)
EnrollmentRequest	Keep (separate request history from membership — ADR-005)	enrollment_requests
Enrollment	Keep — central object	enrollments
ClassSchedule	Keep as weekly slot definitions	class_schedules
LessonSession	Keep	lesson_sessions
Location	Keep	locations
Attendance	Keep	attendance
LearningMaterial	Keep + share table (one material → many classes)	learning_materials, material_class_shares
Assignment	Keep	assignments
Submission	Keep	submissions
Grade	Keep, keyed to (assignment, enrollment), not to submission (grade without submission allowed)	grades
MonthlyTuition	Keep	monthly_tuitions
Payment	Keep (append-only, voidable)	payments
Notification	Defer (OD-13) — not in MVP schema	—
AuditLog	Keep	audit_logs
(new) Settings	Needed for policy-neutral config (check-in window, due day)	app_settings

Teacher entity: not needed — the teacher is a profiles row with role = 'teacher'.

3. ERD
1:1
student login (nullable link)
submits
receives
approved → creates
has
contains
fee history
weekly slots
default place
has
generates
held at
records
records
billed
paid by
shared via
receives
has
receives
makes
graded in
earns
actor
AUTH_USERS
PROFILES
STUDENTS
ENROLLMENT_REQUESTS
CLASSES
ENROLLMENTS
CLASS_FEES
CLASS_SCHEDULES
LOCATIONS
LESSON_SESSIONS
ATTENDANCE
MONTHLY_TUITIONS
PAYMENTS
LEARNING_MATERIALS
MATERIAL_CLASS_SHARES
ASSIGNMENTS
SUBMISSIONS
GRADES
AUDIT_LOGS

Key structural idea: attendance, tuition, submissions and grades hang off enrollments, not students. This gives per-class history, supports students in several classes, and keeps a withdrawn-then-re-enrolled student's history separated by enrollment row.

4. Enumerated Types
Enum	Values	Notes
user_role	teacher, student	CBR-03
account_status	active, inactive	
class_status	draft, open, in_progress, closed, archived	(OD-34)
request_status	pending, approved, rejected, cancelled	PBR-ENR-01
enrollment_status	active, withdrawn, completed	(OD-08)
session_status	scheduled, completed, cancelled	BR-SCH-08
attendance_status	pending, present, late, absent, excused	PBR-ATT-07; pending used only if OD-04 = option 1
attendance_source	self, teacher	
fee_basis	class_fee, override, prorated, manual	records how amount was derived (OD-01/06)
payment_method	cash, bank_transfer, other	(OD-12)
publish_status	draft, published, closed	assignments; materials use boolean
submission_status	submitted, returned	(OD-11)
5. Table Definitions
5.1 profiles
Column	Type	Null	Default	Constraint / note
id	uuid	N	—	PK, FK → auth.users(id) ON DELETE RESTRICT
role	user_role	N	'student'	★ never client-writable
status	account_status	N	'active'	
display_name	text	N		1–100 chars
phone	text	Y		
created_at / updated_at	timestamptz	N	now()	
5.2 students
Column	Type	Null	Constraint / note
id	uuid	N	PK
profile_id	uuid	Y	FK → profiles(id), ★ UNIQUE (one student record per login) (OD-25)
full_name	text	N	CHECK length 1–100
email	citext	Y	★ UNIQUE where not null
phone	text	Y	normalized +84…
date_of_birth	date	Y	CHECK < current_date
guardian_name / guardian_phone	text	Y	(OD-25)
notes	text	Y	teacher-only (exposed to student through a view that omits it)
status	account_status	N	default active
created_by, created_at, updated_at			

Teacher private notes must not leak to the student. RLS is row-level, not column-level → students read their record through v_my_student_profile (omits notes), and direct SELECT on students is granted to students only for their own row with column privileges excluding notes (or simply: student SELECT policy on students denied; view only).

5.3 locations
Column	Type	Null	Constraint
id	uuid	N	PK
name	text	N	★ UNIQUE (case-insensitive)
address	text	Y	
map_url	text	Y	https URL
notes	text	Y	
is_active	boolean	N	default true
5.4 classes
Column	Type	Null	Constraint
id	uuid	N	PK; ★ also UNIQUE (id) used by composite FKs
code	text	N	★ UNIQUE
name	text	N	
level	text	Y	e.g., N5–N1 / Beginner
description	text	Y	
capacity	integer	Y	★ CHECK capacity IS NULL OR capacity BETWEEN 1 AND 100 (OD-07)
status	class_status	N	default draft
start_date / end_date	date	Y	★ CHECK end_date >= start_date
default_location_id	uuid	Y	FK → locations
created_by, created_at, updated_at			
5.5 class_fees (append-only fee history)
Column	Type	Null	Constraint
id	uuid	N	PK
class_id	uuid	N	FK → classes ON DELETE RESTRICT
monthly_fee	bigint	N	★ CHECK ≥ 0
effective_from	date	N	★ UNIQUE (class_id, effective_from)
note	text	Y	
created_by, created_at			

Current fee for month M = row with max effective_from ≤ M. (OD-06)

5.6 enrollment_requests
Column	Type	Null	Constraint
id	uuid	N	PK
student_id	uuid	N	FK → students
class_id	uuid	N	FK → classes
status	request_status	N	default pending
message	text	Y	≤ 500
decided_by	uuid	Y	FK → profiles
decided_at	timestamptz	Y	★ CHECK (status = 'pending') = (decided_at IS NULL)
decision_note	text	Y	
created_at	timestamptz	N	

★ Partial unique index (student_id, class_id) WHERE status = 'pending' — PBR-ENR-03.

5.7 enrollments
Column	Type	Null	Constraint
id	uuid	N	PK; ★ UNIQUE (id, class_id) (target of composite FKs)
student_id	uuid	N	FK → students
class_id	uuid	N	FK → classes
request_id	uuid	Y	FK → enrollment_requests, ★ UNIQUE (one enrollment per approved request); NULL = teacher direct enrollment (OD-22)
status	enrollment_status	N	default active
start_date	date	N	default today (business TZ)
end_date	date	Y	★ CHECK end_date >= start_date; ★ CHECK (status = 'active') OR end_date IS NOT NULL
monthly_fee_override	bigint	Y	★ CHECK ≥ 0 (OD-06 option 3)
status_reason	text	Y	
created_by, created_at, updated_at			

★ Partial unique index (student_id, class_id) WHERE status = 'active' — no duplicate active enrollment. ★ Capacity: enforced in approve_enrollment_request() / direct-enroll function: SELECT … FROM classes WHERE id = $1 FOR UPDATE, count active enrollments, compare to capacity — all in one transaction (concurrency-safe). A BEFORE INSERT/UPDATE trigger repeats the check so no code path can bypass it.

5.8 class_schedules (weekly slots)
Column	Type	Null	Constraint
id	uuid	N	PK
class_id	uuid	N	FK → classes
weekday	smallint	N	★ CHECK BETWEEN 1 AND 7 (ISO, Mon = 1)
start_time / end_time	time	N	★ CHECK end_time > start_time (local business time)
location_id	uuid	N	FK → locations
effective_from	date	N	
effective_to	date	Y	★ CHECK effective_to >= effective_from
is_active	boolean	N	default true
5.9 lesson_sessions
Column	Type	Null	Constraint
id	uuid	N	PK; ★ UNIQUE (id, class_id)
class_id	uuid	N	FK → classes
schedule_id	uuid	Y	FK → class_schedules; NULL = flexible session (OD-20)
occurrence_date	date	Y	local date this generated occurrence belongs to
start_at / end_at	timestamptz	N	★ CHECK end_at > start_at; ★ CHECK end_at - start_at <= interval '12 hours'
original_start_at	timestamptz	Y	set on first reschedule (history)
location_id	uuid	N	★ FK → locations (PBR-SCH-04)
status	session_status	N	default scheduled
cancel_reason	text	Y	★ CHECK (status <> 'cancelled') OR cancel_reason IS NOT NULL
checkin_code	text	Y	(OD-27); never exposed to students via SELECT (column privilege)
topic / notes	text	Y	
created_by, created_at, updated_at			

★ UNIQUE (schedule_id, occurrence_date) — idempotent generation (NULLs don't collide for flexible sessions). ★ CHECK (schedule_id IS NULL) = (occurrence_date IS NULL). Index: (class_id, start_at), (start_at) for dashboards.

5.10 attendance
Column	Type	Null	Constraint
id	uuid	N	PK
enrollment_id	uuid	N	
lesson_session_id	uuid	N	
class_id	uuid	N	★ FK (enrollment_id, class_id) → enrollments(id, class_id) and ★ FK (lesson_session_id, class_id) → lesson_sessions(id, class_id) — guarantees same class (BR-ATT-08)
status	attendance_status	N	
source	attendance_source	N	
checked_in_at	timestamptz	Y	set by self-check-in (DB now())
confirmed_by	uuid	Y	FK → profiles
confirmed_at	timestamptz	Y	
note	text	Y	correction reason (OD-10)
created_at / updated_at	timestamptz	N	

★ UNIQUE (enrollment_id, lesson_session_id) — PBR-ATT-02 / BRD 6.3. Index: (lesson_session_id).

5.11 learning_materials / material_class_shares

learning_materials: id PK · title (N) · description · kind (file|link) · storage_path (Y) · external_url (Y) · ★ CHECK exactly one of storage_path / external_url per kind · mime_type · size_bytes ★ CHECK ≤ limit · is_published bool · published_at · created_by/at. material_class_shares: PK (material_id, class_id), FKs to both, shared_at.

5.12 assignments

id PK, ★ UNIQUE (id, class_id) · class_id FK · title N · instructions · attachment_path · due_at timestamptz Y (OD-11) · max_score numeric(6,2) ★ CHECK > 0 · allow_late bool · allow_resubmit bool (OD-11) · status publish_status · created_by/at/updated_at.

5.13 submissions
Column	Type	Constraint
id	uuid	PK
assignment_id, enrollment_id, class_id	uuid	★ FK (assignment_id, class_id) → assignments(id, class_id); ★ FK (enrollment_id, class_id) → enrollments(id, class_id)
content_text	text	≤ 10,000
file_paths	text[]	≤ 5 items
★ CHECK		content_text IS NOT NULL OR cardinality(file_paths) > 0
submitted_at	timestamptz	DB now()
is_late	boolean	computed at submit vs due_at
status	submission_status	
teacher_feedback	text	

★ UNIQUE (assignment_id, enrollment_id) — one submission per student per assignment (BR-LRN-09).

5.14 grades

id PK · assignment_id, enrollment_id, class_id with the same composite FKs as submissions · score numeric(6,2) ★ CHECK score ≥ 0 (≤ max_score enforced by trigger, cross-table) · feedback · is_released bool · released_at · graded_by / graded_at. ★ UNIQUE (assignment_id, enrollment_id).

5.15 monthly_tuitions
Column	Type	Null	Constraint
id	uuid	N	PK
enrollment_id	uuid	N	FK → enrollments ON DELETE RESTRICT
billing_month	date	N	★ CHECK billing_month = date_trunc('month', billing_month)
amount_due	bigint	N	★ CHECK ≥ 0 (snapshot, BR-FEE-11)
fee_basis	fee_basis	N	how the amount was derived
calc_note	text	Y	e.g., "prorated 6/8 sessions" (OD-01)
due_date	date	Y	(OD-23) ★ CHECK due_date >= billing_month
is_waived	boolean	N	default false
waived_reason	text	Y	★ CHECK NOT is_waived OR waived_reason IS NOT NULL
created_by, created_at, updated_at			

★ UNIQUE (enrollment_id, billing_month) — PBR-FEE-02 / BRD 6.3. Trigger: amount_due may not be set below the current sum of non-voided payments; any change to amount_due/is_waived → audit row with reason. Index: (billing_month).

5.16 payments (append-only)
Column	Type	Null	Constraint
id	uuid	N	PK
monthly_tuition_id	uuid	N	★ FK → monthly_tuitions ON DELETE RESTRICT
amount	bigint	N	★ CHECK amount > 0
paid_on	date	N	★ CHECK paid_on <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date — via trigger (CHECK can't use now() reliably)
method	payment_method	N	(OD-12)
reference	text	Y	bank transfer ref
note	text	Y	
proof_path	text	Y	(OD-12)
recorded_by	uuid	N	FK → profiles, default auth.uid()
recorded_at	timestamptz	N	now()
voided_at	timestamptz	Y	
voided_by	uuid	Y	
void_reason	text	Y	★ CHECK (voided_at IS NULL) = (void_reason IS NULL)

★ Trigger BEFORE INSERT: lock parent tuition row FOR UPDATE; reject if waived; reject if sum(non-voided) + NEW.amount > amount_due (PBR-FEE-07). ★ Trigger BEFORE UPDATE: only voided_at/voided_by/void_reason may change, and only from NULL → value. No DELETE privilege for anyone. Index: (monthly_tuition_id) WHERE voided_at IS NULL.

5.17 audit_logs

id bigint identity PK · occurred_at timestamptz · actor_id uuid (auth.uid()) · table_name text · record_id uuid · action (INSERT|UPDATE|DELETE|VOID) · old_data jsonb · new_data jsonb · reason text. Written only by a SECURITY DEFINER trigger function attached to: enrollment_requests, enrollments, lesson_sessions, attendance, monthly_tuitions, payments, grades, class_fees, classes(status/capacity). No UPDATE/DELETE privilege for anyone (append-only). Reason passed via set_config('app.change_reason', …, true) inside the RPC/transaction.

5.18 app_settings (single row)

id smallint PK CHECK id = 1 · checkin_opens_before_min int Y · checkin_closes_after_min int Y (OD-03) · self_checkin_initial_status attendance_status (OD-04) · require_checkin_code bool (OD-27) · tuition_due_day smallint CHECK 1–28 Y (OD-23) · max_upload_mb int (OD-11) · updated_by/at.

6. Derived Data (views, security_invoker = true)
View	Purpose
v_tuition_balances	amount_due, amount_paid = coalesce(sum(non-voided payments),0), balance = amount_due - amount_paid, derived_status per BR-FEE-14 (computed with business-TZ "today")
v_class_enrollment_counts	active count, seats left
v_class_catalog	public fields of open classes for students (OD-21)
v_my_student_profile	student's own record without teacher notes
v_session_rosters	eligible enrollments per session + attendance status (incl. "not recorded")
v_attendance_summary	per enrollment: present/late/absent/excused counts, excluding cancelled sessions

No balance or status is stored as an independently editable column (Arch §7).

7. Indexes (beyond PK/UNIQUE)
Table	Index	Supports
every FK column	btree	joins, RLS subqueries, FK checks
enrollments	(class_id) WHERE status='active'	capacity count, rosters, has_class_access
enrollments	(student_id, status)	student dashboard, RLS
enrollment_requests	(class_id, status); (status, created_at)	teacher queue
lesson_sessions	(class_id, start_at); (start_at)	calendars, "today"
attendance	(lesson_session_id)	session roster
monthly_tuitions	(billing_month)	monthly overview
payments	(monthly_tuition_id) WHERE voided_at IS NULL	balance sum
audit_logs	(table_name, record_id, occurred_at desc)	history panel
students	lower(full_name) trigram (pg_trgm) — optional	search
8. Data Integrity Rules (summary)
#	Rule	Mechanism
DI-01	One attendance per enrollment/session	UNIQUE
DI-02	Attendance enrollment & session in same class	Composite FKs
DI-03	One tuition per enrollment/month	UNIQUE
DI-04	Billing month is first of month	CHECK
DI-05	Payment > 0, belongs to valid tuition	CHECK + FK RESTRICT
DI-06	No overpayment, concurrency-safe	Trigger with row lock
DI-07	Payments immutable except void	Trigger + no DELETE grant
DI-08	Session end > start	CHECK
DI-09	One pending request / one active enrollment per student+class	Partial UNIQUE indexes
DI-10	Capacity not exceeded	Locked count in RPC + trigger
DI-11	Idempotent session generation	UNIQUE (schedule_id, occurrence_date)
DI-12	No hard delete of history	FK ON DELETE RESTRICT, no DELETE grants, statuses
DI-13	Submission/grade belongs to same class as enrollment	Composite FKs
DI-14	Request access ≠ class access	has_class_access checks enrollments.status='active' only
DI-15	Audit of sensitive changes	Triggers on listed tables
DI-16	Grade ≤ max score	Trigger
DI-17	Waived tuition takes no payments	Trigger
DI-18	Role not self-assignable	Column privileges + RLS
9. Key RPC Functions (contracts only — no implementation in Phase 0)
Function	Caller	Contract
approve_enrollment_request(request_id, start_date, note)	Teacher	Lock class; verify pending; check capacity & no active duplicate; set approved; insert enrollment; audit. Returns enrollment id.
reject_enrollment_request(request_id, note)	Teacher	pending → rejected.
cancel_my_enrollment_request(request_id)	Student	own pending → cancelled.
withdraw_enrollment(enrollment_id, end_date, reason)	Teacher (+ student? OD-08)	active → withdrawn.
generate_sessions(class_id, from, to)	Teacher	For each active slot & date in range, insert session ON CONFLICT DO NOTHING; returns counts. Converts local date+time → timestamptz in business TZ.
student_check_in(session_id, code?)	Student	Resolve own active enrollment in session's class; verify eligibility, status, window (DB now()), code; upsert without overwriting teacher-set status.
set_attendance(session_id, rows[], reason?)	Teacher	Bulk upsert statuses; audit.
generate_monthly_tuition(billing_month, class_id?)	Teacher	Preview + create for active enrollments, ON CONFLICT DO NOTHING; amount per OD-06/OD-01 policy.
void_payment(payment_id, reason)	Teacher	Set void fields once; audit.
health_check()	anon (keep-alive job)	Returns true after a trivial DB read; touches no business data. Used by OPS-01 (ARCHITECTURE §9.1).
10. Open Schema Questions
Ref	Question	Default if not decided by Phase 3
OD-20	Standalone individual lessons need their own billing entity?	No — 1:1 modelled as a class
OD-25	Guardian fields	Include optional fields
OD-11	Submission versioning	Single row, overwrite with audit
OD-12	Proof-of-payment file	Column present, feature hidden
OD-19	Anonymization procedure	Document only; no automation in MVP