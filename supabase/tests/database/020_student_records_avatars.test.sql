-- Phase 3a: student records, own-profile RPCs, one-name sync (OD-31), avatars
-- bucket + storage.objects policies. Identities as in 010 (see README).
-- rls-matrix: students
begin;
create extension if not exists pgtap with schema extensions;

select plan(36);

-- Fixtures (owner). Prefix f… / e… so they never collide with seed.sql.
insert into auth.users (id, email, raw_user_meta_data) values
  ('f5111111-1111-4111-8111-111111111111', 't3@test.local', '{"display_name":"Cô"}'),
  ('f5222222-2222-4222-8222-222222222222', 'a3@test.local', '{"display_name":"A"}'),
  ('f5333333-3333-4333-8333-333333333333', 'b3@test.local', '{"display_name":"B"}'),
  ('f5444444-4444-4444-8444-444444444444', 'i3@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'f5111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'f5444444-4444-4444-8444-444444444444';

insert into public.students (id, profile_id, full_name, email, phone, date_of_birth, notes) values
  ('e5aaaaaa-0000-4000-8000-00000000000a', 'f5222222-2222-4222-8222-222222222222', 'Nguyễn Văn A', 'a3@test.local', '+84905123456', '2000-01-02', 'ghi chú bí mật A'),
  ('e5bbbbbb-0000-4000-8000-00000000000b', 'f5333333-3333-4333-8333-333333333333', 'Trần Thị B', 'b3@test.local', null, null, 'ghi chú bí mật B'),
  ('e5cccccc-0000-4000-8000-00000000000c', 'f5444444-4444-4444-8444-444444444444', 'Đã nghỉ', 'i3@test.local', null, null, null),
  ('e5dddddd-0000-4000-8000-00000000000d', null, 'Không email 山田', null, null, null, 'không có tài khoản');

-- Avatar objects (as owner) for the set_my_avatar checks.
insert into storage.objects (bucket_id, name) values
  ('avatars', 'f5222222-2222-4222-8222-222222222222/11111111-1111-4111-8111-111111111111.png'),
  ('avatars', 'f5333333-3333-4333-8333-333333333333/22222222-2222-4222-8222-222222222222.png');

-- 1–5: constraints and the one-name trigger
select is((select display_name from public.profiles where id = 'f5222222-2222-4222-8222-222222222222'),
  'Nguyễn Văn A', 'insert syncs profile display_name to students.full_name');
select throws_ok($$ update public.students set phone = '0905123456' where id = 'e5aaaaaa-0000-4000-8000-00000000000a' $$,
  '23514', null, 'phone must be stored as +84 + 9 digits');
select throws_ok($$ update public.students set date_of_birth = '1899-12-31' where id = 'e5aaaaaa-0000-4000-8000-00000000000a' $$,
  '23514', null, 'date_of_birth before 1900 rejected');
select throws_ok($$ update public.students set notes = repeat('x', 2001) where id = 'e5aaaaaa-0000-4000-8000-00000000000a' $$,
  '23514', null, 'notes longer than 2000 rejected');
select is((select bucket.public from storage.buckets bucket where bucket.id = 'avatars'), false, 'avatars bucket is private');

-- ---------------------------------------------------------------------------
-- Teacher
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"f5111111-1111-4111-8111-111111111111","role":"authenticated"}';

-- 6–9
select is((select notes from public.students where id = 'e5aaaaaa-0000-4000-8000-00000000000a'),
  'ghi chú bí mật A', 'teacher reads notes');
update public.students set full_name = 'Nguyễn Văn An' where id = 'e5aaaaaa-0000-4000-8000-00000000000a';
select is((select display_name from public.profiles where id = 'f5222222-2222-4222-8222-222222222222'),
  'Nguyễn Văn An', 'teacher renaming a student updates the profile name');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name like 'f5%'),
  2, 'teacher sees every avatar object');
select is((select count(*)::int from public.get_my_student_profile()), 0,
  'get_my_student_profile() returns nothing for the teacher');

-- 10–11: teacher cannot write into a student's avatar folder or delete students
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'f5222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.png') $$,
  '42501', null, 'teacher cannot upload into a student avatar folder');
select throws_ok($$ delete from public.students where id = 'e5dddddd-0000-4000-8000-00000000000d' $$,
  '42501', null, 'nobody deletes students (no DELETE grant)');

-- ---------------------------------------------------------------------------
-- Student A
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"f5222222-2222-4222-8222-222222222222","role":"authenticated"}';

-- 12–16: no direct table access; own profile through the RPC, without notes
select is((select count(*)::int from public.students), 0, 'student reads no students rows directly');
select is((select count(*)::int from public.get_my_student_profile()), 1, 'student gets exactly own profile');
select is((select full_name from public.get_my_student_profile()), 'Nguyễn Văn An', 'own profile has own name');
select is((select phone from public.get_my_student_profile()), '+84905123456', 'own profile has own phone');
select ok(not exists (select 1 from pg_catalog.pg_proc p, unnest(p.proargnames) as a(n)
  where p.oid = 'public.get_my_student_profile'::regproc and a.n = 'notes'),
  'get_my_student_profile() has no notes column (AC3.4)');

-- 17–20: update_my_name
select lives_ok($$ select public.update_my_name('  Nguyễn   Văn  Anh ') $$, 'student renames self');
select is((select full_name from public.get_my_student_profile()), 'Nguyễn Văn Anh', 'name trimmed and collapsed');
select is((select display_name from public.profiles where id = 'f5222222-2222-4222-8222-222222222222'),
  'Nguyễn Văn Anh', 'profile name follows (one name)');
select throws_ok($$ select public.update_my_name('   ') $$, '22023', null, 'empty name rejected');

-- 21–22: direct writes still denied
select is_empty($$ update public.students set full_name = 'hack' where id = 'e5bbbbbb-0000-4000-8000-00000000000b' returning 1 $$,
  'student cannot update another student row');
select throws_ok($$ update public.profiles set role = 'teacher' where id = 'f5222222-2222-4222-8222-222222222222' $$,
  '42501', null, 'student still cannot change role');

select throws_ok($$ update public.profiles set avatar_path = null where id = 'f5222222-2222-4222-8222-222222222222' $$,
  '42501', null, 'avatar_path is not client-writable (only via set_my_avatar)');

-- 23–28: avatars
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name like 'f5%'),
  1, 'student sees only own avatar objects');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'f5222222-2222-4222-8222-222222222222/44444444-4444-4444-8444-444444444444.webp') $$,
  'student uploads into own folder');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'f5333333-3333-4333-8333-333333333333/55555555-5555-4555-8555-555555555555.png') $$,
  '42501', null, 'student cannot upload into another folder');
select throws_ok($$ select public.set_my_avatar('f5333333-3333-4333-8333-333333333333/22222222-2222-4222-8222-222222222222.png') $$,
  '42501', null, 'cannot point avatar at another student file');
select throws_ok($$ select public.set_my_avatar('f5222222-2222-4222-8222-222222222222/66666666-6666-4666-8666-666666666666.png') $$,
  '22023', null, 'cannot point avatar at a missing file');
select is(public.set_my_avatar('f5222222-2222-4222-8222-222222222222/11111111-1111-4111-8111-111111111111.png'),
  null, 'set own avatar (no previous one)');

-- 29: replacing returns the old path; clearing works
select is(public.set_my_avatar(null),
  'f5222222-2222-4222-8222-222222222222/11111111-1111-4111-8111-111111111111.png', 'clearing returns previous path');

-- ---------------------------------------------------------------------------
-- Student B: cannot see A's avatar
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"f5333333-3333-4333-8333-333333333333","role":"authenticated"}';
-- 30
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name like 'f5222222%'),
  0, 'student B cannot see student A avatar objects');

-- ---------------------------------------------------------------------------
-- Inactive user
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"f5444444-4444-4444-8444-444444444444","role":"authenticated"}';
-- 31–32
select is((select count(*)::int from public.get_my_student_profile()), 0, 'inactive user gets no profile');
select throws_ok($$ select public.update_my_name('x') $$, '42501', null, 'inactive user cannot rename');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'f5444444-4444-4444-8444-444444444444/77777777-7777-4777-8777-777777777777.png') $$,
  '42501', null, 'inactive user cannot upload an avatar');

-- ---------------------------------------------------------------------------
-- anon
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
-- 33–34
select throws_ok($$ select * from public.get_my_student_profile() $$, '42501', null, 'anon cannot call get_my_student_profile');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 0, 'anon sees no avatars');
reset role;

select * from finish();
rollback;
