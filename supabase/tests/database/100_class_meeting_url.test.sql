-- Phase 8a (OD-39): online lesson link per class. Constraint, teacher edit,
-- students see it only for sessions of their own classes (get_my_sessions).
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

-- Fixtures (owner). Prefix fb… / eb….
insert into auth.users (id, email, raw_user_meta_data) values
  ('fb111111-1111-4111-8111-111111111111', 't9@test.local', '{"display_name":"Cô"}'),
  ('fb222222-2222-4222-8222-222222222222', 'a9@test.local', '{"display_name":"A"}'),
  ('fb333333-3333-4333-8333-333333333333', 'b9@test.local', '{"display_name":"B"}');
update public.profiles set role = 'teacher' where id = 'fb111111-1111-4111-8111-111111111111';
insert into public.students (id, profile_id, full_name, email) values
  ('eba00000-0000-4000-8000-00000000000a', 'fb222222-2222-4222-8222-222222222222', 'A', 'a9@test.local'),
  ('eba00000-0000-4000-8000-00000000000b', 'fb333333-3333-4333-8333-333333333333', 'B', 'b9@test.local');
insert into public.locations (id, name) values ('ebbbbbbb-0000-4000-8000-00000000000b', 'Online');
insert into public.classes (id, code, name) values
  ('ebc00000-0000-4000-8000-000000000001', 'MEET-1', 'Lớp online 1'),
  ('ebc00000-0000-4000-8000-000000000002', 'MEET-2', 'Lớp online 2');
update public.classes set status = 'open' where id::text like 'ebc00000-%';
insert into public.enrollments (student_id, class_id, source, start_date) values
  ('eba00000-0000-4000-8000-00000000000a', 'ebc00000-0000-4000-8000-000000000001', 'direct', '2030-01-01'),
  ('eba00000-0000-4000-8000-00000000000b', 'ebc00000-0000-4000-8000-000000000002', 'direct', '2030-01-01');
insert into public.lesson_sessions (class_id, start_at, end_at, location_id) values
  ('ebc00000-0000-4000-8000-000000000001', '2030-02-04 18:00+07', '2030-02-04 19:30+07', 'ebbbbbbb-0000-4000-8000-00000000000b'),
  ('ebc00000-0000-4000-8000-000000000002', '2030-02-05 18:00+07', '2030-02-05 19:30+07', 'ebbbbbbb-0000-4000-8000-00000000000b');

-- 1–3: constraint
select throws_ok($$ update public.classes set meeting_url = 'http://meet.google.com/abc' where code = 'MEET-1' $$,
  '23514', null, 'the link must be https');
select throws_ok($$ update public.classes set meeting_url = 'https://meet.google.com/a b' where code = 'MEET-1' $$,
  '23514', null, 'the link has no spaces');
select throws_ok($$ update public.classes set meeting_url = 'https://x.example/' || repeat('a', 500) where code = 'MEET-1' $$,
  '23514', null, 'the link is at most 500 characters');

-- 4: teacher sets the links
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb111111-1111-4111-8111-111111111111","role":"authenticated"}';
update public.classes set meeting_url = 'https://meet.google.com/' || lower(code) where code in ('MEET-1', 'MEET-2');
select is((select count(*)::int from public.classes where code like 'MEET-%' and meeting_url is not null), 2,
  'the teacher sets the online link of a class');

-- 5–7: student A sees only the link of their own class
set local request.jwt.claims = '{"sub":"fb222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((select meeting_url from public.get_my_sessions('2030-02-01', '2030-02-28') where class_code = 'MEET-1'),
  'https://meet.google.com/meet-1', 'A sees the link with the sessions of their class');
select is((select count(*)::int from public.get_my_sessions('2030-02-01', '2030-02-28') where meeting_url like '%meet-2'), 0,
  'A never sees the link of a class they are not in');
select is_empty($$ update public.classes set meeting_url = 'https://evil.example/' returning 1 $$,
  'a student cannot change a class link');

-- 8: student B sees their own
set local request.jwt.claims = '{"sub":"fb333333-3333-4333-8333-333333333333","role":"authenticated"}';
select is((select string_agg(meeting_url, ',') from public.get_my_sessions('2030-02-01', '2030-02-28')),
  'https://meet.google.com/meet-2', 'B sees only the link of MEET-2');

-- 9: anon
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select meeting_url from public.classes $$, '42501', null, 'anon cannot read class links');

select * from finish();
rollback;
