-- Phase 4a: enrollment requests, enrollments, audit log — capacity (OD-07),
-- duplicates (BR-ENR-02/03), withdraw and re-enroll (OD-08), direct enrollment
-- (OD-22), mistake delete, close side effects (OD-34), RLS matrix.
-- rls-matrix: enrollment_requests
-- rls-matrix: enrollments
-- rls-matrix: audit_logs
begin;
create extension if not exists pgtap with schema extensions;

select plan(57);

-- Fixtures (owner). Prefix f8… / e8….
insert into auth.users (id, email, raw_user_meta_data) values
  ('f8111111-1111-4111-8111-111111111111', 't6@test.local', '{"display_name":"Cô"}'),
  ('f8222222-2222-4222-8222-222222222222', 'a6@test.local', '{"display_name":"A"}'),
  ('f8333333-3333-4333-8333-333333333333', 'b6@test.local', '{"display_name":"B"}'),
  ('f8444444-4444-4444-8444-444444444444', 'i6@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'f8111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'f8444444-4444-4444-8444-444444444444';
insert into public.students (id, profile_id, full_name, email, status) values
  ('e8a00000-0000-4000-8000-00000000000a', 'f8222222-2222-4222-8222-222222222222', 'A', 'a6@test.local', 'active'),
  ('e8a00000-0000-4000-8000-00000000000b', 'f8333333-3333-4333-8333-333333333333', 'B', 'b6@test.local', 'active'),
  ('e8a00000-0000-4000-8000-00000000000e', 'f8444444-4444-4444-8444-444444444444', 'I', 'i6@test.local', 'active'),
  ('e8a00000-0000-4000-8000-000000000001', null, 'N (no login)', null, 'active'),
  ('e8a00000-0000-4000-8000-000000000002', null, 'X (inactive)', null, 'inactive');

insert into public.classes (id, code, name, capacity) values
  ('e8c00000-0000-4000-8000-000000000001', 'ENR-CAP2', 'Sĩ số 2', 2),
  ('e8c00000-0000-4000-8000-000000000002', 'ENR-FREE', 'Không giới hạn', null),
  ('e8c00000-0000-4000-8000-000000000003', 'ENR-DRAFT', 'Nháp', 5),
  ('e8c00000-0000-4000-8000-000000000004', 'ENR-CLOSE', 'Sẽ đóng', 5);
update public.classes set status = 'open'
 where id in ('e8c00000-0000-4000-8000-000000000001', 'e8c00000-0000-4000-8000-000000000002',
              'e8c00000-0000-4000-8000-000000000004');

insert into public.enrollment_requests (id, student_id, class_id) values
  ('e8d00000-0000-4000-8000-000000000001', 'e8a00000-0000-4000-8000-00000000000a', 'e8c00000-0000-4000-8000-000000000001'),
  ('e8d00000-0000-4000-8000-000000000002', 'e8a00000-0000-4000-8000-00000000000b', 'e8c00000-0000-4000-8000-000000000001'),
  ('e8d00000-0000-4000-8000-000000000003', 'e8a00000-0000-4000-8000-00000000000b', 'e8c00000-0000-4000-8000-000000000002'),
  ('e8d00000-0000-4000-8000-000000000004', 'e8a00000-0000-4000-8000-00000000000a', 'e8c00000-0000-4000-8000-000000000004'),
  ('e8d00000-0000-4000-8000-000000000005', 'e8a00000-0000-4000-8000-00000000000a', 'e8c00000-0000-4000-8000-000000000002');
insert into public.enrollments (id, student_id, class_id, source, status, start_date, end_date, withdrawn_at) values
  ('e8e00000-0000-4000-8000-000000000001', 'e8a00000-0000-4000-8000-00000000000b', 'e8c00000-0000-4000-8000-000000000004', 'direct', 'active', app.business_today(), null, null),
  ('e8e00000-0000-4000-8000-000000000002', 'e8a00000-0000-4000-8000-00000000000a', 'e8c00000-0000-4000-8000-000000000003', 'direct', 'withdrawn', app.business_today() - 10, app.business_today() - 1, now());

-- ---------------------------------------------------------------------------
-- 1–3: constraints (owner)
-- ---------------------------------------------------------------------------
select throws_ok($$ insert into public.enrollment_requests (student_id, class_id) values ('e8a00000-0000-4000-8000-00000000000a', 'e8c00000-0000-4000-8000-000000000001') $$,
  '23505', null, 'one pending request per student and class (BR-ENR-02)');
select throws_ok($$ insert into public.enrollments (student_id, class_id, source, end_date) values ('e8a00000-0000-4000-8000-000000000001', 'e8c00000-0000-4000-8000-000000000002', 'direct', current_date) $$,
  '23514', null, 'an active enrollment has no end date');
select throws_ok($$ insert into public.enrollments (student_id, class_id, source) values ('e8a00000-0000-4000-8000-000000000001', 'e8c00000-0000-4000-8000-000000000002', 'request') $$,
  '23514', null, 'source request needs a request id');

-- ---------------------------------------------------------------------------
-- Teacher
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"f8111111-1111-4111-8111-111111111111","role":"authenticated"}';

-- 4–12: capacity N-1 / N / N+1 (OD-07), duplicates, eligibility
select lives_ok($$ select public.teacher_enroll_student('e8c00000-0000-4000-8000-000000000001', 'e8a00000-0000-4000-8000-000000000001') $$,
  'teacher enrolls a student without a login directly (OD-22), 1 of 2');
select throws_ok($$ select public.teacher_enroll_student('e8c00000-0000-4000-8000-000000000001', 'e8a00000-0000-4000-8000-000000000001') $$,
  '23505', null, 'a student is active in a class only once (BR-ENR-03)');
select lives_ok($$ select public.approve_enrollment_request('e8d00000-0000-4000-8000-000000000001') $$,
  'approve fills the last seat (2 of 2)');
select is((select status::text from public.enrollment_requests where id = 'e8d00000-0000-4000-8000-000000000001'), 'approved',
  'the request is marked approved');
select is((select source from public.enrollments where request_id = 'e8d00000-0000-4000-8000-000000000001'), 'request',
  'the enrollment is linked to its request');
select throws_ok($$ select public.approve_enrollment_request('e8d00000-0000-4000-8000-000000000002') $$,
  'JC001', null, 'a full class needs confirmation (OD-07)');
select is((select status::text from public.enrollment_requests where id = 'e8d00000-0000-4000-8000-000000000002'), 'pending',
  'the request stays pending after the refused approval');
select lives_ok($$ select public.approve_enrollment_request('e8d00000-0000-4000-8000-000000000002', true) $$,
  'with confirmation the teacher may go over capacity (3 of 2)');
select is((select count(*)::int from public.enrollments where class_id = 'e8c00000-0000-4000-8000-000000000001' and status = 'active'), 3,
  'three active students in the class');

-- 13–17
select throws_ok($$ select public.teacher_enroll_student('e8c00000-0000-4000-8000-000000000003', 'e8a00000-0000-4000-8000-000000000001') $$,
  'JC002', null, 'a draft class does not accept students');
select throws_ok($$ select public.teacher_enroll_student('e8c00000-0000-4000-8000-000000000002', 'e8a00000-0000-4000-8000-000000000002') $$,
  '22023', null, 'an inactive student record cannot be enrolled');
select lives_ok($$ select public.teacher_enroll_student('e8c00000-0000-4000-8000-000000000002', 'e8a00000-0000-4000-8000-000000000001') $$,
  'unlimited capacity (null) never blocks');
select throws_ok($$ select public.reject_enrollment_request('e8d00000-0000-4000-8000-000000000001') $$,
  '22023', null, 'an approved request cannot be rejected');
select throws_ok($$ select public.approve_enrollment_request('e8d00000-0000-4000-8000-0000000000ff') $$,
  'P0002', null, 'unknown request');

-- 18–20: direct enrollment approves a pending request of the same pair
select lives_ok($$ select public.teacher_enroll_student('e8c00000-0000-4000-8000-000000000002', 'e8a00000-0000-4000-8000-00000000000b') $$,
  'teacher adds a student who has a pending request');
select is((select status::text from public.enrollment_requests where id = 'e8d00000-0000-4000-8000-000000000003'), 'approved',
  'that pending request becomes approved');
select is((select source from public.enrollments where student_id = 'e8a00000-0000-4000-8000-00000000000b' and class_id = 'e8c00000-0000-4000-8000-000000000002'), 'request',
  'and the enrollment is linked to it');

-- 21–22: reject with a reason
select lives_ok($$ select public.reject_enrollment_request('e8d00000-0000-4000-8000-000000000005', '  Lớp không phù hợp trình độ ') $$,
  'teacher rejects a request with a reason');
select is((select status::text || '|' || decision_reason from public.enrollment_requests where id = 'e8d00000-0000-4000-8000-000000000005'),
  'rejected|Lớp không phù hợp trình độ', 'status and trimmed reason saved');

-- 23–27: withdraw and re-enroll (OD-08)
select lives_ok($$ select public.withdraw_enrollment((select id from public.enrollments where class_id = 'e8c00000-0000-4000-8000-000000000001' and student_id = 'e8a00000-0000-4000-8000-000000000001'), 'Chuyển lớp') $$,
  'teacher withdraws a student');
select is((select status::text || '|' || withdraw_reason || '|' || (end_date = app.business_today())::text
             from public.enrollments where class_id = 'e8c00000-0000-4000-8000-000000000001' and student_id = 'e8a00000-0000-4000-8000-000000000001'),
  'withdrawn|Chuyển lớp|true', 'withdrawn with reason and end date today');
select throws_ok($$ select public.withdraw_enrollment((select id from public.enrollments where class_id = 'e8c00000-0000-4000-8000-000000000001' and student_id = 'e8a00000-0000-4000-8000-000000000001')) $$,
  '22023', null, 'a withdrawn enrollment cannot be withdrawn again');
select lives_ok($$ select public.teacher_enroll_student('e8c00000-0000-4000-8000-000000000001', 'e8a00000-0000-4000-8000-000000000001', true) $$,
  're-enrolling after withdrawal is allowed');
select is((select count(*)::int from public.enrollments where class_id = 'e8c00000-0000-4000-8000-000000000001' and student_id = 'e8a00000-0000-4000-8000-000000000001'), 2,
  're-enrolling creates a new row; the old one stays as history');

-- 28–32: delete a mistaken direct enrollment
select throws_ok($$ select public.delete_enrollment_mistake((select id from public.enrollments where request_id = 'e8d00000-0000-4000-8000-000000000001')) $$,
  'JC003', null, 'an enrollment from a request cannot be deleted');
select throws_ok($$ select public.delete_enrollment_mistake('e8e00000-0000-4000-8000-000000000002') $$,
  'JC003', null, 'a withdrawn enrollment cannot be deleted');
create temp table t_mistake on commit drop as
  select id from public.enrollments
   where class_id = 'e8c00000-0000-4000-8000-000000000001' and student_id = 'e8a00000-0000-4000-8000-000000000001' and status = 'active';
select lives_ok($$ select public.delete_enrollment_mistake((select id from t_mistake)) $$,
  'teacher deletes an enrollment added by mistake');
select is((select count(*)::int from public.enrollments where id = (select id from t_mistake)), 0,
  'the mistaken row is gone');
select is((select reason from public.audit_logs where table_name = 'enrollments' and action = 'delete' and record_id = (select id from t_mistake)),
  'added by mistake', 'the audit log keeps the deleted row');

-- 33–36: closing a class (OD-34)
select lives_ok($$ update public.classes set status = 'closed' where id = 'e8c00000-0000-4000-8000-000000000004' $$,
  'teacher closes a class');
select is((select status::text from public.enrollment_requests where id = 'e8d00000-0000-4000-8000-000000000004'), 'cancelled',
  'closing cancels pending requests');
select is((select status::text || '|' || (end_date is not null)::text from public.enrollments where id = 'e8e00000-0000-4000-8000-000000000001'),
  'completed|true', 'closing completes active enrollments');
select throws_ok($$ select public.teacher_enroll_student('e8c00000-0000-4000-8000-000000000004', 'e8a00000-0000-4000-8000-000000000001') $$,
  'JC002', null, 'a closed class does not accept students');

-- 37–43: direct table access, audit, capacity
select lives_ok($$ update public.classes set capacity = 1 where id = 'e8c00000-0000-4000-8000-000000000001' $$,
  'capacity may be lowered below the active count (BR-CLS-04 dropped)');
select is((select count(*)::int from public.enrollments where class_id::text like 'e8c00000-%'), 7,
  'teacher reads every enrollment');
select throws_ok($$ insert into public.enrollments (student_id, class_id, source) values ('e8a00000-0000-4000-8000-000000000001', 'e8c00000-0000-4000-8000-000000000002', 'direct') $$,
  '42501', null, 'no direct INSERT, even for the teacher');
select throws_ok($$ update public.enrollments set status = 'withdrawn' $$,
  '42501', null, 'no direct UPDATE');
select throws_ok($$ delete from public.enrollment_requests $$,
  '42501', null, 'no direct DELETE');
select ok((select count(*) from public.audit_logs where table_name = 'enrollments' and record_id in (select id from public.enrollments where class_id::text like 'e8c00000-%')) >= 7,
  'enrollment changes are audited');
select ok(exists (select 1 from public.audit_logs where table_name = 'classes' and record_id = 'e8c00000-0000-4000-8000-000000000001' and actor_id = 'f8111111-1111-4111-8111-111111111111'),
  'class capacity changes are audited with the actor');

-- ---------------------------------------------------------------------------
-- Student A: own rows only (history kept after withdrawal), no writes
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"f8222222-2222-4222-8222-222222222222","role":"authenticated"}';
-- 44–49
select is((select count(*)::int from public.enrollments where student_id <> 'e8a00000-0000-4000-8000-00000000000a'), 0,
  'student A reads no one else''s enrollments');
select ok(exists (select 1 from public.enrollments where id = 'e8e00000-0000-4000-8000-000000000002'),
  'student A still reads their withdrawn enrollment (OD-08)');
select is((select count(*)::int from public.enrollment_requests), 3,
  'student A reads only their own requests');
select is((select count(*)::int from public.audit_logs), 0, 'student A reads no audit log');
select throws_ok($$ select public.teacher_enroll_student('e8c00000-0000-4000-8000-000000000002', 'e8a00000-0000-4000-8000-00000000000a') $$,
  '42501', null, 'student A cannot enroll themselves directly');
select throws_ok($$ insert into public.enrollment_requests (student_id, class_id) values ('e8a00000-0000-4000-8000-00000000000a', 'e8c00000-0000-4000-8000-000000000002') $$,
  '42501', null, 'student A cannot insert a request directly');

-- Student B
set local request.jwt.claims = '{"sub":"f8333333-3333-4333-8333-333333333333","role":"authenticated"}';
-- 50–52
select is((select count(*)::int from public.enrollments where student_id <> 'e8a00000-0000-4000-8000-00000000000b'), 0,
  'student B reads no one else''s enrollments');
select throws_ok($$ select public.withdraw_enrollment('e8e00000-0000-4000-8000-000000000002') $$,
  '42501', null, 'student B cannot withdraw anyone');
select throws_ok($$ select public.delete_enrollment_mistake('e8e00000-0000-4000-8000-000000000002') $$,
  '42501', null, 'student B cannot delete enrollments');

-- Inactive user
set local request.jwt.claims = '{"sub":"f8444444-4444-4444-8444-444444444444","role":"authenticated"}';
-- 53–54
select is((select count(*)::int from public.enrollments) + (select count(*)::int from public.enrollment_requests), 0,
  'inactive user reads no enrollments or requests');
select throws_ok($$ select public.approve_enrollment_request('e8d00000-0000-4000-8000-000000000002') $$,
  '42501', null, 'inactive user cannot approve');

-- Anon
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
-- 55–57
select throws_ok($$ select count(*) from public.enrollments $$, '42501', null, 'anon cannot read enrollments');
select throws_ok($$ select count(*) from public.audit_logs $$, '42501', null, 'anon cannot read the audit log');
select throws_ok($$ select public.reject_enrollment_request('e8d00000-0000-4000-8000-000000000002') $$,
  '42501', null, 'anon cannot call enrollment functions');

select * from finish();
rollback;
