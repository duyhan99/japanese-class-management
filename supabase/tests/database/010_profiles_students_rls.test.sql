-- Phase 2 RLS matrix: {anon, teacher, student A, student B, inactive} × {select, insert, update, delete}
-- rls-matrix: profiles
-- rls-matrix: students
--
-- How identities are simulated (Supabase): switch to the API role and set the
-- JWT claims that auth.uid() reads.
--   anon:          set local role anon;          claims {"role":"anon"}
--   signed-in:     set local role authenticated; claims {"sub":"<uuid>","role":"authenticated"}
--   back to owner: reset role;
begin;
create extension if not exists pgtap with schema extensions;

select plan(43);

-- ---------------------------------------------------------------------------
-- Fixtures (as the owner). Fixed UUIDs:
--   T teacher f1111111-…  A student f2222222-…  B student f3333333-…  I inactive f4444444-…
-- (prefix f… so they never collide with supabase/seed.sql, which CI loads first)
-- A tries to spoof the teacher role through user_metadata.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('f1111111-1111-4111-8111-111111111111', 'teacher@test.local', '{"display_name":"Cô Huế"}'),
  ('f2222222-2222-4222-8222-222222222222', 'a@test.local', '{"display_name":"Học viên A","role":"teacher"}'),
  ('f3333333-3333-4333-8333-333333333333', 'b@test.local', '{"display_name":"Học viên B"}'),
  ('f4444444-4444-4444-8444-444444444444', 'i@test.local', '{"display_name":"Đã nghỉ"}');

update public.profiles set role = 'teacher' where id = 'f1111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'f4444444-4444-4444-8444-444444444444';

insert into public.students (id, profile_id, full_name, email) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'f2222222-2222-4222-8222-222222222222', 'Học viên A', 'a@test.local'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'f3333333-3333-4333-8333-333333333333', 'Học viên B', 'b@test.local'),
  ('cccccccc-0000-4000-8000-00000000000c', 'f4444444-4444-4444-8444-444444444444', 'Đã nghỉ', 'i@test.local');

-- 1–4: provisioning trigger
select is(
  (select role::text from public.profiles where id = 'f2222222-2222-4222-8222-222222222222'),
  'student',
  'new auth user is always a student, even with role in user_metadata'
);
select is(
  (select display_name from public.profiles where id = 'f2222222-2222-4222-8222-222222222222'),
  'Học viên A',
  'display_name is taken from metadata'
);
select ok(
  (select must_change_password from public.profiles where id = 'f3333333-3333-4333-8333-333333333333'),
  'new account must change its password (OD-14)'
);
select throws_ok(
  $$insert into public.students (full_name, email) values ('Trùng email', 'A@TEST.LOCAL')$$,
  '23505', null,
  'student email is unique, case-insensitive'
);

-- ---------------------------------------------------------------------------
-- anon
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

select throws_ok('select * from public.profiles', '42501', null, 'anon: select profiles denied');
select throws_ok('select * from public.students', '42501', null, 'anon: select students denied');
select throws_ok($$insert into public.students (full_name) values ('x')$$, '42501', null, 'anon: insert students denied');
select throws_ok($$update public.profiles set display_name = 'x'$$, '42501', null, 'anon: update profiles denied');
select throws_ok('select app.is_teacher()', '42501', null, 'anon: cannot call app helpers');
select throws_ok('select public.mark_password_changed()', '42501', null, 'anon: cannot call mark_password_changed');

reset role;

-- ---------------------------------------------------------------------------
-- teacher
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"f1111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
set local role authenticated;

select ok((select app.is_teacher()), 'teacher: is_teacher() is true');
select is(
  (select count(*)::int from public.profiles where id::text like 'f%'),
  4,
  'teacher: sees all fixture profiles, active and inactive'
);
select is(
  (select count(*)::int from public.students where email like '%@test.local'),
  3,
  'teacher: sees all fixture students'
);
select lives_ok(
  $$insert into public.students (full_name) values ('Học viên chưa có tài khoản')$$,
  'teacher: inserts a student'
);
select lives_ok(
  $$update public.students set phone = '+84900000000' where id = 'bbbbbbbb-0000-4000-8000-00000000000b'$$,
  'teacher: updates a student'
);
select lives_ok(
  $$update public.profiles set must_change_password = true, display_name = 'Học viên A2'
    where id = 'f2222222-2222-4222-8222-222222222222'$$,
  'teacher: resets a student''s password flag and name'
);
select results_eq(
  $$update public.profiles set display_name = 'Cô Hana'
    where id = 'f1111111-1111-4111-8111-111111111111' returning display_name$$,
  $$values ('Cô Hana'::text)$$,
  'teacher: renames own display name'
);
select throws_ok(
  $$update public.profiles set role = 'teacher' where id = 'f2222222-2222-4222-8222-222222222222'$$,
  '42501', null,
  'teacher: cannot change roles (column privilege)'
);
select throws_ok(
  $$update public.profiles set status = 'inactive' where id = 'f1111111-1111-4111-8111-111111111111'$$,
  'P0001', null,
  'teacher: cannot deactivate own account'
);
select throws_ok('delete from public.students', '42501', null, 'teacher: no hard delete of students');
select throws_ok('delete from public.profiles', '42501', null, 'teacher: no delete of profiles');
select throws_ok(
  $$insert into public.profiles (id, display_name) values ('f2222222-2222-4222-8222-222222222222', 'x')$$,
  '42501', null,
  'teacher: profiles are created only by the auth trigger'
);

-- ---------------------------------------------------------------------------
-- student A
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"f2222222-2222-4222-8222-222222222222","role":"authenticated"}', true);

select is((select count(*)::int from public.profiles), 1, 'student A: sees exactly one profile');
select is(
  (select id from public.profiles),
  'f2222222-2222-4222-8222-222222222222'::uuid,
  'student A: the visible profile is their own'
);
select ok(not (select app.is_teacher()), 'student A: is_teacher() is false');
select is(
  (select app.current_student_id()),
  'aaaaaaaa-0000-4000-8000-00000000000a'::uuid,
  'student A: current_student_id() resolves their student record'
);
select is_empty('select * from public.students', 'student A: no direct read of students (Phase 3 view)');
select is_empty(
  $$update public.profiles set display_name = 'Hacked' where id = 'f2222222-2222-4222-8222-222222222222' returning id$$,
  'student A: cannot update own profile directly'
);
select throws_ok(
  $$update public.profiles set role = 'teacher' where id = 'f2222222-2222-4222-8222-222222222222'$$,
  '42501', null,
  'student A: cannot change role (AC2.3)'
);
select throws_ok(
  $$insert into public.students (full_name) values ('Giả mạo')$$,
  '42501', null,
  'student A: cannot insert students'
);
select is_empty(
  $$update public.students set full_name = 'x' returning id$$,
  'student A: cannot update students'
);
select throws_ok('delete from public.students', '42501', null, 'student A: cannot delete students');
select lives_ok('select public.mark_password_changed()', 'student A: can clear own password flag');

-- ---------------------------------------------------------------------------
-- student B (other student)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"f3333333-3333-4333-8333-333333333333","role":"authenticated"}', true);

select is_empty(
  $$select * from public.profiles where id = 'f2222222-2222-4222-8222-222222222222'$$,
  'student B: cannot read student A''s profile'
);
select is_empty(
  $$select * from public.students where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$,
  'student B: cannot read student A''s record'
);

-- ---------------------------------------------------------------------------
-- inactive user with a still-valid token (AC2.4)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"f4444444-4444-4444-8444-444444444444","role":"authenticated"}', true);

select is_empty('select * from public.profiles', 'inactive: sees no profiles, not even their own');
select is_empty('select * from public.students', 'inactive: sees no students');
select ok((select app.my_role()) is null, 'inactive: my_role() is null');
select lives_ok('select public.mark_password_changed()', 'inactive: RPC call is harmless');

reset role;

-- ---------------------------------------------------------------------------
-- Effects checked as the owner
-- ---------------------------------------------------------------------------
select is(
  (select display_name from public.profiles where id = 'f2222222-2222-4222-8222-222222222222'),
  'Học viên A2',
  'student A''s own update had no effect; teacher''s did'
);
select ok(
  not (select must_change_password from public.profiles where id = 'f2222222-2222-4222-8222-222222222222'),
  'mark_password_changed cleared the flag for student A'
);
select ok(
  (select must_change_password from public.profiles where id = 'f4444444-4444-4444-8444-444444444444'),
  'mark_password_changed did nothing for the inactive user'
);
select is(
  (select role::text from public.profiles where id = 'f2222222-2222-4222-8222-222222222222'),
  'student',
  'student A is still a student'
);

select * from finish();
rollback;
