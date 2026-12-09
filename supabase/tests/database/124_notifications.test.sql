-- Phase 11: in-app notifications (OD-42, OD-43) — the five events, who gets
-- them, "due soon" once, reading marks read, RLS matrix, erasure.
-- rls-matrix: notifications
begin;
create extension if not exists pgtap with schema extensions;

select plan(30);

-- Users cd…: teacher T, students A and B, inactive I (enrolled), withdrawn W.
insert into auth.users (id, email, raw_user_meta_data) values
  ('cd111111-1111-4111-8111-111111111111', 't16@test.local', '{"display_name":"Cô"}'),
  ('cd222222-2222-4222-8222-222222222222', 'a16@test.local', '{"display_name":"A"}'),
  ('cd333333-3333-4333-8333-333333333333', 'b16@test.local', '{"display_name":"B"}'),
  ('cd444444-4444-4444-8444-444444444444', 'i16@test.local', '{"display_name":"I"}'),
  ('cd555555-5555-4555-8555-555555555555', 'w16@test.local', '{"display_name":"W"}');
update public.profiles set role = 'teacher' where id = 'cd111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'cd444444-4444-4444-8444-444444444444';
insert into public.students (id, profile_id, full_name, email) values
  ('dda00000-0000-4000-8000-00000000000a', 'cd222222-2222-4222-8222-222222222222', 'Nguyễn Thị A', 'a16@test.local'),
  ('dda00000-0000-4000-8000-00000000000b', 'cd333333-3333-4333-8333-333333333333', 'B', 'b16@test.local'),
  ('dda00000-0000-4000-8000-00000000000e', 'cd444444-4444-4444-8444-444444444444', 'I', 'i16@test.local'),
  ('dda00000-0000-4000-8000-00000000000f', 'cd555555-5555-4555-8555-555555555555', 'W', 'w16@test.local');
insert into public.locations (id, name) values ('ddb00000-0000-4000-8000-000000000001', 'Phòng 16');
insert into public.classes (id, code, name) values
  ('ddc00000-0000-4000-8000-000000000001', 'NTF-1', 'Lớp báo 1'),
  ('ddc00000-0000-4000-8000-000000000002', 'NTF-2', 'Lớp báo 2');
update public.classes set status = 'open' where id::text like 'ddc00000-%';
-- A, I and W in NTF-1 (W withdrawn), B in NTF-2.
insert into public.enrollments (student_id, class_id, source, start_date) values
  ('dda00000-0000-4000-8000-00000000000a', 'ddc00000-0000-4000-8000-000000000001', 'direct', '2026-01-01'),
  ('dda00000-0000-4000-8000-00000000000e', 'ddc00000-0000-4000-8000-000000000001', 'direct', '2026-01-01'),
  ('dda00000-0000-4000-8000-00000000000f', 'ddc00000-0000-4000-8000-000000000001', 'direct', '2026-01-01'),
  ('dda00000-0000-4000-8000-00000000000b', 'ddc00000-0000-4000-8000-000000000002', 'direct', '2026-01-01');
update public.enrollments set status = 'withdrawn', end_date = '2026-06-01'
 where student_id = 'dda00000-0000-4000-8000-00000000000f';
insert into public.lesson_sessions (id, class_id, start_at, end_at, location_id) values
  ('ddd00000-0000-4000-8000-000000000001', 'ddc00000-0000-4000-8000-000000000001',
   ((date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') + interval '3 days 10 hours 0 minutes') at time zone 'Asia/Ho_Chi_Minh'), ((date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') + interval '3 days 11 hours 30 minutes') at time zone 'Asia/Ho_Chi_Minh'), 'ddb00000-0000-4000-8000-000000000001'),
  ('ddd00000-0000-4000-8000-000000000002', 'ddc00000-0000-4000-8000-000000000001',
   ((date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') + interval '-3 days 10 hours 0 minutes') at time zone 'Asia/Ho_Chi_Minh'), ((date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') + interval '-3 days 11 hours 30 minutes') at time zone 'Asia/Ho_Chi_Minh'), 'ddb00000-0000-4000-8000-000000000001');

create temp table n_count as select 0 as n;
grant all on n_count to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Events (as the owner, triggers fire for any writer)
-- ---------------------------------------------------------------------------
-- 1. New assignment: draft → published notifies A only (not I, W or B).
insert into public.assignments (id, class_id, title, status, due_at) values
  ('dde00000-0000-4000-8000-000000000001', 'ddc00000-0000-4000-8000-000000000001', 'Bài báo', 'draft', now() + interval '30 hours'),
  ('dde00000-0000-4000-8000-000000000002', 'ddc00000-0000-4000-8000-000000000001', 'Bài xa', 'published', now() + interval '10 days');
select is((select count(*)::int from public.notifications where kind = 'assignment_new' and data ->> 'class_code' = 'NTF-1'), 1,
  'publishing on insert notifies the active student');
update public.assignments set status = 'published' where id = 'dde00000-0000-4000-8000-000000000001';
select is((select array_agg(recipient_id::text) from public.notifications
           where kind = 'assignment_new' and ref_id = 'dde00000-0000-4000-8000-000000000001'),
  array['cd222222-2222-4222-8222-222222222222'],
  'a published draft notifies only active students of the class (not inactive, withdrawn or other class)');
select is((select data ->> 'title' from public.notifications
           where kind = 'assignment_new' and ref_id = 'dde00000-0000-4000-8000-000000000001'),
  'Bài báo', 'the notification carries the title');
update public.assignments set status = 'closed' where id = 'dde00000-0000-4000-8000-000000000002';
update public.assignments set status = 'published' where id = 'dde00000-0000-4000-8000-000000000002';
select is((select count(*)::int from public.notifications where kind = 'assignment_new' and data ->> 'class_code' = 'NTF-1'), 2,
  'reopening a closed assignment does not notify again');

-- 2. Session moved or cancelled (future only).
update public.lesson_sessions set start_at = start_at + interval '1 hour', end_at = end_at + interval '1 hour'
 where id = 'ddd00000-0000-4000-8000-000000000001';
select ok((select count(*) = 1 and bool_and(not (data ->> 'cancelled')::boolean)
           from public.notifications where kind = 'session_changed' and data ->> 'class_code' = 'NTF-1'),
  'moving a future session notifies the class');
update public.lesson_sessions set status = 'cancelled', cancel_reason = 'Cô ốm', cancelled_at = now()
 where id = 'ddd00000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.notifications
           where kind = 'session_changed' and (data ->> 'cancelled')::boolean), 1,
  'cancelling a future session notifies the class');
update public.lesson_sessions set topic = 'Ôn tập' where id = 'ddd00000-0000-4000-8000-000000000002';
update public.lesson_sessions set status = 'cancelled', cancel_reason = 'Muộn', cancelled_at = now()
 where id = 'ddd00000-0000-4000-8000-000000000002';
select is((select count(*)::int from public.notifications where kind = 'session_changed' and data ->> 'class_code' = 'NTF-1'), 2,
  'a topic change or a past session notifies nobody');

-- 3. New enrollment request → teacher.
set local role authenticated;
set local request.jwt.claims = '{"sub":"cd333333-3333-4333-8333-333333333333","role":"authenticated"}';
select public.request_enrollment('ddc00000-0000-4000-8000-000000000001', null);
reset role;
select ok((select count(*) = 1 and bool_and(data ->> 'class_code' = 'NTF-1')
           from public.notifications where kind = 'request_new' and recipient_id = 'cd111111-1111-4111-8111-111111111111'),
  'a new request notifies the teacher');

-- 4. Submission → teacher; resubmission again.
set local role authenticated;
set local request.jwt.claims = '{"sub":"cd222222-2222-4222-8222-222222222222","role":"authenticated"}';
select public.submit_assignment('dde00000-0000-4000-8000-000000000002', 'Bài của em', '[]');
select public.submit_assignment('dde00000-0000-4000-8000-000000000002', 'Nộp lại', '[]');
reset role;
select ok((select count(*) = 2 and bool_and(data ->> 'student_name' = 'Nguyễn Thị A')
           from public.notifications where kind = 'submission_new' and recipient_id = 'cd111111-1111-4111-8111-111111111111'),
  'a submission and a resubmission notify the teacher');
select is((select count(*)::int from public.notifications
           where kind = 'submission_new' and recipient_id = 'cd111111-1111-4111-8111-111111111111' and (data ->> 'resubmitted')::boolean), 1,
  'the resubmission is marked as such');

-- ---------------------------------------------------------------------------
-- 5. Due soon (student A): created by my_notification_count(), once.
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"cd222222-2222-4222-8222-222222222222","role":"authenticated"}';
update n_count set n = public.my_notification_count();
select is((select count(*)::int from public.notifications where kind = 'assignment_due'), 1,
  'the bell adds a reminder for an unsubmitted assignment due within 48 hours');
select is((select n from n_count), 5, 'unread count: 2 new, 2 session changes, 1 due soon');
select public.my_notification_count();
select is((select count(*)::int from public.notifications where kind = 'assignment_due'), 1,
  'the reminder is added only once');

-- A reads: own rows only; the list returns them unread, then marks them read.
select is((select count(*)::int from public.notifications), 5, 'A reads only own notifications');
select is((select count(*)::int from public.get_my_notifications() where read_at is null), 5,
  'the list shows new ones as new');
select is(public.my_notification_count(), 0, 'opening the list marks them read');
select throws_ok($$ insert into public.notifications (recipient_id, kind, ref_id) values ('cd222222-2222-4222-8222-222222222222', 'request_new', gen_random_uuid()) $$,
  '42501', null, 'A cannot insert');
select throws_ok($$ update public.notifications set read_at = null $$,
  '42501', null, 'A cannot update');
select throws_ok($$ delete from public.notifications $$,
  '42501', null, 'A cannot delete');

-- Submitted assignments get no reminder: B has nothing due.
set local request.jwt.claims = '{"sub":"cd333333-3333-4333-8333-333333333333","role":"authenticated"}';
select is(public.my_notification_count(), 0, 'B (other class) has no notification');
select is((select count(*)::int from public.notifications), 0, 'B reads no one else''s notifications');
select throws_ok($$ delete from public.notifications $$, '42501', null, 'B cannot delete');

-- Teacher: own rows only (request + 2 submissions).
set local request.jwt.claims = '{"sub":"cd111111-1111-4111-8111-111111111111","role":"authenticated"}';
select is(public.my_notification_count(), 3, 'teacher has 3 unread');
select is((select count(*)::int from public.notifications), 3, 'teacher reads only own notifications');
select throws_ok($$ update public.notifications set read_at = now() $$,
  '42501', null, 'teacher cannot update rows directly');

-- Inactive user and anon.
set local request.jwt.claims = '{"sub":"cd444444-4444-4444-8444-444444444444","role":"authenticated"}';
select is(public.my_notification_count(), 0, 'an inactive user gets a zero count');
select throws_ok($$ select * from public.get_my_notifications() $$, '42501', null,
  'an inactive user cannot list notifications');
reset role;
set local role anon;
select throws_ok($$ select count(*) from public.notifications $$, '42501', null, 'anon cannot read');
select throws_ok($$ select public.my_notification_count() $$, '42501', null, 'anon cannot call the RPC');

-- ---------------------------------------------------------------------------
-- Erasure (OD-19): W is stopped; its rows and the teacher's rows naming W go.
-- ---------------------------------------------------------------------------
reset role;
insert into public.notifications (recipient_id, kind, ref_id, data) values
  ('cd555555-5555-4555-8555-555555555555', 'assignment_new', gen_random_uuid(), '{}'),
  ('cd111111-1111-4111-8111-111111111111', 'request_new', gen_random_uuid(),
   '{"student_id":"dda00000-0000-4000-8000-00000000000f","student_name":"W"}');
update public.students set anonymized_at = now() where id = 'dda00000-0000-4000-8000-00000000000f';
select is((select count(*)::int from public.notifications
           where recipient_id = 'cd555555-5555-4555-8555-555555555555'
              or data ->> 'student_id' = 'dda00000-0000-4000-8000-00000000000f'), 0,
  'erasure removes the student''s notifications and those naming the student');

select * from finish();
rollback;
