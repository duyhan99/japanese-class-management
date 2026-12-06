-- Phase 4b: student side — catalogue (OD-21, no fee OD-36), request / cancel
-- (AC4.1, AC4.2, AC4.6, AC4.7, BR-ENR-08/09), own classes incl. history (OD-08),
-- deactivation cancels pending requests (E-07). Tables are covered by the RLS
-- matrix in 050; this file tests the functions for every role.
begin;
create extension if not exists pgtap with schema extensions;

select plan(37);

-- Fixtures (owner). Prefix f9… / e9….
insert into auth.users (id, email, raw_user_meta_data) values
  ('f9111111-1111-4111-8111-111111111111', 't7@test.local', '{"display_name":"Cô"}'),
  ('f9222222-2222-4222-8222-222222222222', 'a7@test.local', '{"display_name":"A"}'),
  ('f9333333-3333-4333-8333-333333333333', 'b7@test.local', '{"display_name":"B"}'),
  ('f9444444-4444-4444-8444-444444444444', 'i7@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'f9111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'f9444444-4444-4444-8444-444444444444';
insert into public.students (id, profile_id, full_name, email) values
  ('e9a00000-0000-4000-8000-00000000000a', 'f9222222-2222-4222-8222-222222222222', 'A', 'a7@test.local'),
  ('e9a00000-0000-4000-8000-00000000000b', 'f9333333-3333-4333-8333-333333333333', 'B', 'b7@test.local'),
  ('e9a00000-0000-4000-8000-00000000000e', 'f9444444-4444-4444-8444-444444444444', 'I', 'i7@test.local'),
  ('e9a00000-0000-4000-8000-000000000001', null, 'N', null);

insert into public.locations (id, name, address) values
  ('e9bbbbbb-0000-4000-8000-00000000000b', 'Phòng E9', '9 Lê Lợi');
insert into public.classes (id, code, name, capacity, default_location_id) values
  ('e9c00000-0000-4000-8000-000000000001', 'CAT-OPEN', 'Mở, còn chỗ', 5, 'e9bbbbbb-0000-4000-8000-00000000000b'),
  ('e9c00000-0000-4000-8000-000000000002', 'CAT-FULL', 'Mở, hết chỗ', 1, null),
  ('e9c00000-0000-4000-8000-000000000003', 'CAT-RUN', 'Đang học', null, null),
  ('e9c00000-0000-4000-8000-000000000004', 'CAT-DRAFT', 'Nháp', 5, null),
  ('e9c00000-0000-4000-8000-000000000005', 'CAT-CLOSED', 'Đã đóng', 5, null);
update public.classes set status = 'open'
 where id in ('e9c00000-0000-4000-8000-000000000001', 'e9c00000-0000-4000-8000-000000000002',
              'e9c00000-0000-4000-8000-000000000003', 'e9c00000-0000-4000-8000-000000000005');
update public.classes set status = 'in_progress' where id = 'e9c00000-0000-4000-8000-000000000003';
insert into public.class_fees (class_id, monthly_fee, effective_from) values
  ('e9c00000-0000-4000-8000-000000000001', 1000000, current_date - 1);

-- N fills CAT-FULL; A is active in CAT-RUN; A has a past (withdrawn) row in CAT-CLOSED.
insert into public.enrollments (student_id, class_id, source) values
  ('e9a00000-0000-4000-8000-000000000001', 'e9c00000-0000-4000-8000-000000000002', 'direct'),
  ('e9a00000-0000-4000-8000-00000000000a', 'e9c00000-0000-4000-8000-000000000003', 'direct');
insert into public.enrollments (id, student_id, class_id, source, status, start_date, end_date, withdrawn_at) values
  ('e9e00000-0000-4000-8000-000000000001', 'e9a00000-0000-4000-8000-00000000000a', 'e9c00000-0000-4000-8000-000000000005', 'direct', 'withdrawn', current_date - 30, current_date - 2, now());
update public.classes set status = 'closed' where id = 'e9c00000-0000-4000-8000-000000000005';
-- A rejected request of B for CAT-OPEN (reason visible to B, BR-ENR-09).
insert into public.enrollment_requests (id, student_id, class_id, status, decided_at, decision_reason) values
  ('e9d00000-0000-4000-8000-000000000001', 'e9a00000-0000-4000-8000-00000000000b', 'e9c00000-0000-4000-8000-000000000001', 'rejected', now() - interval '1 day', 'Chưa đủ trình độ');

-- ---------------------------------------------------------------------------
-- Student A
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"f9222222-2222-4222-8222-222222222222","role":"authenticated"}';

-- 1–8: catalogue (OD-21)
select is((select count(*)::int from public.get_class_catalog() where code like 'CAT-%'), 3,
  'catalogue lists Open and In-progress classes only');
select is((select count(*)::int from public.get_class_catalog() where code in ('CAT-DRAFT', 'CAT-CLOSED')), 0,
  'draft and closed classes are hidden');
select is((select has_seats from public.get_class_catalog() where code = 'CAT-OPEN'), true, 'seats left shown');
select is((select has_seats from public.get_class_catalog() where code = 'CAT-FULL'), false, 'a full class shows no seats');
select is((select has_seats from public.get_class_catalog() where code = 'CAT-RUN'), true, 'unlimited capacity always has seats');
select is((select location_name || '|' || location_address from public.get_class_catalog() where code = 'CAT-OPEN'),
  'Phòng E9|9 Lê Lợi', 'location shown');
select is((select is_enrolled from public.get_class_catalog() where code = 'CAT-RUN'), true, 'own active class is marked');
select ok(not exists (
    select 1 from information_schema.routines r
    join information_schema.parameters p on p.specific_name = r.specific_name
    where r.routine_schema = 'public' and r.routine_name = 'get_class_catalog'
      and p.parameter_mode = 'OUT' and (p.parameter_name ilike '%fee%' or p.parameter_name ilike '%capacity%'
        or p.parameter_name ilike '%student%' or p.parameter_name ilike '%note%')),
  'the catalogue returns no fee, capacity, student or note column (OD-21, OD-36)');

-- 9–17: request / cancel
select lives_ok($$ select public.request_enrollment('e9c00000-0000-4000-8000-000000000001', '  Em học buổi tối  ') $$,
  'A requests an open class (AC4.1)');
select is((select status::text || '|' || note from public.enrollment_requests where class_id = 'e9c00000-0000-4000-8000-000000000001' and student_id = 'e9a00000-0000-4000-8000-00000000000a'),
  'pending|Em học buổi tối', 'a pending request exists, note trimmed');
select is((select count(*)::int from public.enrollments where class_id = 'e9c00000-0000-4000-8000-000000000001' and student_id = 'e9a00000-0000-4000-8000-00000000000a'), 0,
  'a request gives no enrollment (no class access, BR-ENR-10)');
select throws_ok($$ select public.request_enrollment('e9c00000-0000-4000-8000-000000000001') $$,
  '23505', null, 'a second pending request is rejected (AC4.2)');
select throws_ok($$ select public.request_enrollment('e9c00000-0000-4000-8000-000000000003') $$,
  'JC004', null, 'no request for a class A is already active in (AC4.6)');
select throws_ok($$ select public.request_enrollment('e9c00000-0000-4000-8000-000000000004') $$,
  'JC002', null, 'no request for a draft class');
select throws_ok($$ select public.request_enrollment('e9c00000-0000-4000-8000-000000000005') $$,
  'JC002', null, 'no request for a closed class');
select lives_ok($$ select public.request_enrollment('e9c00000-0000-4000-8000-000000000002') $$,
  'a full class still takes requests (the teacher decides, OD-07)');
select throws_ok($$ select public.request_enrollment('e9c00000-0000-4000-8000-000000000001', repeat('x', 501)) $$,
  '22023', null, 'note longer than 500 characters rejected');
select is((select my_request_status::text from public.get_class_catalog() where code = 'CAT-OPEN'), 'pending',
  'the catalogue shows the pending request');

-- 18–21: own classes (OD-08)
select is((select count(*)::int from public.get_my_classes() where code like 'CAT-%'), 2,
  'A sees their active and past classes');
select is((select enrollment_status::text from public.get_my_classes() where code = 'CAT-CLOSED'), 'withdrawn',
  'a withdrawn class stays visible as history');
select is((select count(*)::int from public.get_my_classes() where code = 'CAT-FULL'), 0,
  'A does not see classes they are not in');
select lives_ok($$ select public.cancel_my_enrollment_request((select id from public.enrollment_requests where class_id = 'e9c00000-0000-4000-8000-000000000002' and status = 'pending')) $$,
  'A cancels their own pending request (AC4.7)');

-- ---------------------------------------------------------------------------
-- Student B
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"f9333333-3333-4333-8333-333333333333","role":"authenticated"}';
-- 22–27
select throws_ok($$ select public.cancel_my_enrollment_request((select r.id from public.enrollment_requests r limit 0) ) $$,
  'P0002', null, 'cancel without a request id finds nothing');
reset role;
create temp table t_a_req on commit drop as
  select id from public.enrollment_requests
   where class_id = 'e9c00000-0000-4000-8000-000000000001' and student_id = 'e9a00000-0000-4000-8000-00000000000a';
grant select on t_a_req to authenticated;
set local role authenticated;
select throws_ok($$ select public.cancel_my_enrollment_request((select id from t_a_req)) $$,
  'P0002', null, 'B cannot cancel A''s request (reads as not found)');
select is((select my_request_status::text || '|' || my_request_reason from public.get_class_catalog() where code = 'CAT-OPEN'),
  'rejected|Chưa đủ trình độ', 'B sees the rejection reason (BR-ENR-09)');
select lives_ok($$ select public.request_enrollment('e9c00000-0000-4000-8000-000000000001') $$,
  'B may ask again after a rejection');
select is((select count(*)::int from public.get_my_classes() where code like 'CAT-%'), 0, 'B has no classes');
select throws_ok($$ select public.approve_enrollment_request((select id from t_a_req)) $$,
  '42501', null, 'B cannot approve requests');

-- ---------------------------------------------------------------------------
-- Teacher, inactive user, anon
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"f9111111-1111-4111-8111-111111111111","role":"authenticated"}';
-- 28–29
select throws_ok($$ select * from public.get_class_catalog() $$, '42501', null, 'the catalogue is for students');
select throws_ok($$ select public.request_enrollment('e9c00000-0000-4000-8000-000000000001') $$,
  '42501', null, 'the teacher does not send requests');

set local request.jwt.claims = '{"sub":"f9444444-4444-4444-8444-444444444444","role":"authenticated"}';
-- 30–32
select throws_ok($$ select * from public.get_class_catalog() $$, '42501', null, 'inactive user gets no catalogue');
select throws_ok($$ select * from public.get_my_classes() $$, '42501', null, 'inactive user gets no classes');
select throws_ok($$ select public.request_enrollment('e9c00000-0000-4000-8000-000000000001') $$,
  '42501', null, 'inactive user cannot request (BR-ENR-08)');

reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
-- 33–34
select throws_ok($$ select * from public.get_class_catalog() $$, '42501', null, 'anon gets no catalogue');
select throws_ok($$ select public.cancel_my_enrollment_request('e9d00000-0000-4000-8000-000000000001') $$,
  '42501', null, 'anon cannot cancel');

-- ---------------------------------------------------------------------------
-- 35–36: E-07 deactivating a student record cancels pending requests (owner)
-- ---------------------------------------------------------------------------
reset role;
update public.students set status = 'inactive' where id = 'e9a00000-0000-4000-8000-00000000000a';
select is((select status::text from public.enrollment_requests where id = (select id from t_a_req)), 'cancelled',
  'deactivating a student cancels their pending requests (E-07)');
select is((select count(*)::int from public.enrollments where student_id = 'e9a00000-0000-4000-8000-00000000000a' and status = 'active'), 1,
  'active enrollments stay for the teacher to withdraw');

select * from finish();
rollback;
