-- Notification to the student when the Teacher approves or rejects an
-- enrollment request (owner, 12-Dec-2026). Facts only; no login, no row.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

-- Users ce…: teacher T, students A (approved), B (rejected), C (no login), D (inactive).
insert into auth.users (id, email, raw_user_meta_data) values
  ('ce111111-1111-4111-8111-111111111111', 't17@test.local', '{"display_name":"Cô"}'),
  ('ce222222-2222-4222-8222-222222222222', 'a17@test.local', '{"display_name":"A"}'),
  ('ce333333-3333-4333-8333-333333333333', 'b17@test.local', '{"display_name":"B"}'),
  ('ce444444-4444-4444-8444-444444444444', 'd17@test.local', '{"display_name":"D"}');
update public.profiles set role = 'teacher' where id = 'ce111111-1111-4111-8111-111111111111';
insert into public.students (id, profile_id, full_name, email) values
  ('eea00000-0000-4000-8000-00000000000a', 'ce222222-2222-4222-8222-222222222222', 'A', 'a17@test.local'),
  ('eea00000-0000-4000-8000-00000000000b', 'ce333333-3333-4333-8333-333333333333', 'B', 'b17@test.local'),
  ('eea00000-0000-4000-8000-00000000000c', null, 'C (không đăng nhập)', null),
  ('eea00000-0000-4000-8000-00000000000d', 'ce444444-4444-4444-8444-444444444444', 'D', 'd17@test.local');
insert into public.classes (id, code, name) values
  ('eec00000-0000-4000-8000-000000000001', 'RQD-1', 'Lớp quyết định');
update public.classes set status = 'open' where id = 'eec00000-0000-4000-8000-000000000001';
insert into public.enrollment_requests (id, student_id, class_id) values
  ('eed00000-0000-4000-8000-00000000000a', 'eea00000-0000-4000-8000-00000000000a', 'eec00000-0000-4000-8000-000000000001'),
  ('eed00000-0000-4000-8000-00000000000b', 'eea00000-0000-4000-8000-00000000000b', 'eec00000-0000-4000-8000-000000000001'),
  ('eed00000-0000-4000-8000-00000000000c', 'eea00000-0000-4000-8000-00000000000c', 'eec00000-0000-4000-8000-000000000001'),
  ('eed00000-0000-4000-8000-00000000000d', 'eea00000-0000-4000-8000-00000000000d', 'eec00000-0000-4000-8000-000000000001');
update public.profiles set status = 'inactive' where id = 'ce444444-4444-4444-8444-444444444444';
delete from public.notifications;

select is((select count(*)::int from public.notifications), 0, 'nothing is notified while requests stay pending');

set local role authenticated;
set local request.jwt.claims = '{"sub":"ce111111-1111-4111-8111-111111111111","role":"authenticated"}';
select public.approve_enrollment_request('eed00000-0000-4000-8000-00000000000a');
select public.reject_enrollment_request('eed00000-0000-4000-8000-00000000000b', 'Lớp đã đủ');
select public.approve_enrollment_request('eed00000-0000-4000-8000-00000000000c');
select public.reject_enrollment_request('eed00000-0000-4000-8000-00000000000d');
reset role;

select ok((select count(*) = 1 and bool_and(data ->> 'class_code' = 'RQD-1' and (data ->> 'approved')::boolean
                                              and ref_id = 'eed00000-0000-4000-8000-00000000000a')
           from public.notifications
           where kind = 'request_decided' and recipient_id = 'ce222222-2222-4222-8222-222222222222'),
  'approval notifies the student with class and outcome');
select ok((select count(*) = 1 and bool_and(not (data ->> 'approved')::boolean and data ->> 'reason' = 'Lớp đã đủ')
           from public.notifications
           where kind = 'request_decided' and recipient_id = 'ce333333-3333-4333-8333-333333333333'),
  'rejection notifies the student with the reason');
select is((select count(*)::int from public.notifications where recipient_id = 'ce444444-4444-4444-8444-444444444444'), 0,
  'a student whose login is inactive is not notified');
select is((select count(*)::int from public.notifications), 2,
  'only A and B are notified (C has no login, D is inactive)');
select is((select count(*)::int from public.notifications where recipient_id = 'ce111111-1111-4111-8111-111111111111'), 0,
  'the teacher is not notified of her own decision');

-- Students read only their own row.
set local role authenticated;
set local request.jwt.claims = '{"sub":"ce222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.notifications), 1, 'A reads only her own notification');
select is((select count(*)::int from public.get_my_notifications() where kind = 'request_decided'), 1,
  'the list returns it');
select throws_ok($$ insert into public.notifications (recipient_id, kind, ref_id) values ('ce222222-2222-4222-8222-222222222222', 'request_decided', gen_random_uuid()) $$,
  '42501', null, 'a student cannot insert one');
reset role;

select * from finish();
rollback;
