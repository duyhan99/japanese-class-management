-- One assignment for several classes (10-Dec-2026): the app inserts one row
-- per class in a single INSERT. All rows are created or none (one ended
-- class refuses the whole statement), and each class's students are notified
-- only about their own class's assignment.
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

insert into auth.users (id, email, raw_user_meta_data) values
  ('cf111111-1111-4111-8111-111111111111', 't16@test.local', '{"display_name":"Cô"}'),
  ('cf222222-2222-4222-8222-222222222222', 'a16@test.local', '{"display_name":"A"}'),
  ('cf333333-3333-4333-8333-333333333333', 'b16@test.local', '{"display_name":"B"}');
update public.profiles set role = 'teacher' where id = 'cf111111-1111-4111-8111-111111111111';
insert into public.students (id, profile_id, full_name, email) values
  ('dfa00000-0000-4000-8000-00000000000a', 'cf222222-2222-4222-8222-222222222222', 'A', 'a16@test.local'),
  ('dfa00000-0000-4000-8000-00000000000b', 'cf333333-3333-4333-8333-333333333333', 'B', 'b16@test.local');
insert into public.classes (id, code, name) values
  ('dfc00000-0000-4000-8000-000000000001', 'MC-1A', 'Nhóm 1A'),
  ('dfc00000-0000-4000-8000-000000000002', 'MC-1B', 'Kèm 1:1 B'),
  ('dfc00000-0000-4000-8000-000000000003', 'MC-OLD', 'Lớp đã kết thúc');
update public.classes set status = 'open' where id::text like 'dfc00000-%';
insert into public.enrollments (student_id, class_id, source, start_date) values
  ('dfa00000-0000-4000-8000-00000000000a', 'dfc00000-0000-4000-8000-000000000001', 'direct', '2030-01-01'),
  ('dfa00000-0000-4000-8000-00000000000b', 'dfc00000-0000-4000-8000-000000000002', 'direct', '2030-01-01');
update public.classes set status = 'closed' where id = 'dfc00000-0000-4000-8000-000000000003';

set local role authenticated;
set local request.jwt.claims = '{"sub":"cf111111-1111-4111-8111-111111111111","role":"authenticated"}';

select throws_ok($$
  insert into public.assignments (class_id, title, status, tags) values
    ('dfc00000-0000-4000-8000-000000000001', 'Chữ Hán 1', 'published', array['N5']),
    ('dfc00000-0000-4000-8000-000000000003', 'Chữ Hán 1', 'published', array['N5'])
$$, 'JC030', null, 'one ended class refuses the whole multi-class insert');
select is((select count(*)::int from public.assignments where title = 'Chữ Hán 1'), 0,
  'nothing is saved when one class is refused');

select lives_ok($$
  insert into public.assignments (class_id, title, status, tags) values
    ('dfc00000-0000-4000-8000-000000000001', 'Chữ Hán 1', 'published', array['N5']),
    ('dfc00000-0000-4000-8000-000000000002', 'Chữ Hán 1', 'published', array['N5'])
$$, 'teacher gives the same assignment to two classes at once');
select is((select count(distinct id)::int from public.assignments where title = 'Chữ Hán 1'), 2,
  'one independent assignment per class');

reset role;
select is(
  (select array_agg(n.ref_id order by n.ref_id) from public.notifications n
    where n.recipient_id = 'cf222222-2222-4222-8222-222222222222' and n.kind = 'assignment_new'),
  (select array_agg(a.id) from public.assignments a
    where a.title = 'Chữ Hán 1' and a.class_id = 'dfc00000-0000-4000-8000-000000000001'),
  'student A is told only about the 1A assignment');
select is(
  (select array_agg(n.ref_id order by n.ref_id) from public.notifications n
    where n.recipient_id = 'cf333333-3333-4333-8333-333333333333' and n.kind = 'assignment_new'),
  (select array_agg(a.id) from public.assignments a
    where a.title = 'Chữ Hán 1' and a.class_id = 'dfc00000-0000-4000-8000-000000000002'),
  'student B is told only about the 1B assignment');

select * from finish();
rollback;
