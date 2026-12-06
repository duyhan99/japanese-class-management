-- Phase 3b: locations and classes — constraints (AC3.2), lifecycle (OD-34),
-- archived read-only (AC3.5), RLS matrix. Identities as in 010 (see README).
-- rls-matrix: locations
-- rls-matrix: classes
begin;
create extension if not exists pgtap with schema extensions;

select plan(52);

-- Fixtures (owner). Prefix f6… / e6… so they never collide with seed.sql or other files.
insert into auth.users (id, email, raw_user_meta_data) values
  ('f6111111-1111-4111-8111-111111111111', 't4@test.local', '{"display_name":"Cô"}'),
  ('f6222222-2222-4222-8222-222222222222', 'a4@test.local', '{"display_name":"A"}'),
  ('f6333333-3333-4333-8333-333333333333', 'b4@test.local', '{"display_name":"B"}'),
  ('f6444444-4444-4444-8444-444444444444', 'i4@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'f6111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'f6444444-4444-4444-8444-444444444444';
insert into public.students (profile_id, full_name, email) values
  ('f6222222-2222-4222-8222-222222222222', 'A', 'a4@test.local'),
  ('f6333333-3333-4333-8333-333333333333', 'B', 'b4@test.local'),
  ('f6444444-4444-4444-8444-444444444444', 'I', 'i4@test.local');

insert into public.locations (id, name, address) values
  ('e6aaaaaa-0000-4000-8000-00000000000a', 'Phòng học Test 東京', '12 Lê Lợi, Huế');
insert into public.classes (id, code, name) values
  ('e6888888-0000-4000-8000-000000000008', 'T-DRAFT-KEEP', 'Nháp cho học viên thử xoá');
insert into public.classes (id, code, name, capacity, default_location_id) values
  ('e6cccccc-0000-4000-8000-00000000000c', 'T-N5-01', 'Tiếng Nhật N5 にほんご', 10, 'e6aaaaaa-0000-4000-8000-00000000000a');

-- ---------------------------------------------------------------------------
-- 1–12: constraints (owner)
-- ---------------------------------------------------------------------------
select throws_ok($$ insert into public.locations (name) values ('  phòng học test 東京 ') $$,
  '23505', null, 'location name is unique ignoring case and spaces');
select throws_ok($$ insert into public.locations (name, map_url) values ('L2', 'http://maps.example.com') $$,
  '23514', null, 'map_url must be https');
select throws_ok($$ insert into public.locations (name) values ('   ') $$,
  '23514', null, 'blank location name rejected');
select throws_ok($$ insert into public.classes (code, name) values ('T-N5-01', 'Trùng mã') $$,
  '23505', null, 'duplicate class code rejected (AC3.2)');
select throws_ok($$ insert into public.classes (code, name) values ('t-n5-02', 'Chữ thường') $$,
  '23514', null, 'class code must be upper-case A–Z, 0–9, -');
select throws_ok($$ insert into public.classes (code, name, capacity) values ('CAP-0', 'x', 0) $$,
  '23514', null, 'capacity 0 rejected');
select throws_ok($$ insert into public.classes (code, name, capacity) values ('CAP-101', 'x', 101) $$,
  '23514', null, 'capacity 101 rejected');
select lives_ok($$ insert into public.classes (code, name, capacity) values ('CAP-NULL', 'Không giới hạn', null) $$,
  'capacity null (unlimited) allowed');
select lives_ok($$ insert into public.classes (code, name, capacity) values ('CAP-100', 'x', 100) $$,
  'capacity 100 allowed');
select throws_ok($$ insert into public.classes (code, name, start_date, end_date) values ('DATES', 'x', '2027-01-10', '2027-01-09') $$,
  '23514', null, 'end date before start date rejected');
select throws_ok($$ insert into public.classes (code, name, status) values ('OPEN-NEW', 'x', 'open') $$,
  '22023', null, 'a new class must start as draft');
select is((select name from public.classes where code = 'T-N5-01'), 'Tiếng Nhật N5 にほんご',
  'Vietnamese and Japanese characters kept in names');

-- ---------------------------------------------------------------------------
-- Teacher: full read/write, lifecycle
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"f6111111-1111-4111-8111-111111111111","role":"authenticated"}';

-- 13–17
select is((select count(*)::int from public.locations where id = 'e6aaaaaa-0000-4000-8000-00000000000a'), 1,
  'teacher reads locations');
select lives_ok($$ insert into public.locations (id, name) values ('e6bbbbbb-0000-4000-8000-00000000000b', 'Online') $$,
  'teacher creates a location');
select lives_ok($$ update public.locations set is_active = false where id = 'e6bbbbbb-0000-4000-8000-00000000000b' $$,
  'teacher deactivates a location');
select throws_ok($$ delete from public.locations where id = 'e6bbbbbb-0000-4000-8000-00000000000b' $$,
  '42501', null, 'nobody deletes locations');
select lives_ok($$ insert into public.classes (id, code, name) values ('e6dddddd-0000-4000-8000-00000000000d', 'T-N4-01', 'N4') $$,
  'teacher creates a class (draft)');

-- 18–27: lifecycle (OD-34)
select throws_ok($$ update public.classes set status = 'in_progress' where id = 'e6cccccc-0000-4000-8000-00000000000c' $$,
  '22023', null, 'draft → in progress is not allowed (must open first)');
select lives_ok($$ update public.classes set status = 'open' where id = 'e6cccccc-0000-4000-8000-00000000000c' $$,
  'draft → open');
select throws_ok($$ update public.classes set status = 'draft' where id = 'e6cccccc-0000-4000-8000-00000000000c' $$,
  '22023', null, 'open → draft is not allowed');
select lives_ok($$ update public.classes set status = 'in_progress' where id = 'e6cccccc-0000-4000-8000-00000000000c' $$,
  'open → in progress');
select lives_ok($$ update public.classes set status = 'open' where id = 'e6cccccc-0000-4000-8000-00000000000c' $$,
  'in progress → open (re-open enrollment)');
select lives_ok($$ update public.classes set status = 'in_progress' where id = 'e6cccccc-0000-4000-8000-00000000000c' $$,
  'open → in progress again');
select throws_ok($$ update public.classes set status = 'archived' where id = 'e6cccccc-0000-4000-8000-00000000000c' $$,
  '22023', null, 'in progress → archived is not allowed (close first)');
select lives_ok($$ update public.classes set status = 'closed' where id = 'e6cccccc-0000-4000-8000-00000000000c' $$,
  'in progress → closed');
select lives_ok($$ update public.classes set capacity = 12 where id = 'e6cccccc-0000-4000-8000-00000000000c' $$,
  'a closed class can still be edited');
select lives_ok($$ update public.classes set status = 'archived' where id = 'e6cccccc-0000-4000-8000-00000000000c' $$,
  'closed → archived');

-- 28–31: archived is read-only (AC3.5) and still visible
select throws_ok($$ update public.classes set name = 'Đổi tên' where id = 'e6cccccc-0000-4000-8000-00000000000c' $$,
  '55000', null, 'archived class cannot be edited');
select throws_ok($$ update public.classes set status = 'closed' where id = 'e6cccccc-0000-4000-8000-00000000000c' $$,
  '55000', null, 'archived class cannot change status');
select is((select status::text from public.classes where id = 'e6cccccc-0000-4000-8000-00000000000c'), 'archived',
  'archived class is still visible to the teacher');
select is_empty($$ delete from public.classes where id = 'e6cccccc-0000-4000-8000-00000000000c' returning 1 $$,
  'an archived class cannot be deleted');

-- extra: direct close (owner, 06-Dec-2026) and deleting drafts
insert into public.classes (id, code, name) values
  ('e6eeeeee-0000-4000-8000-00000000000e', 'T-DRAFT-CLOSE', 'x'),
  ('e6ffffff-0000-4000-8000-00000000000f', 'T-OPEN-CLOSE', 'x'),
  ('e6999999-0000-4000-8000-000000000009', 'T-OPEN-DEL', 'x');
update public.classes set status = 'open' where id in ('e6ffffff-0000-4000-8000-00000000000f', 'e6999999-0000-4000-8000-000000000009');
select lives_ok($$ update public.classes set status = 'closed' where id = 'e6eeeeee-0000-4000-8000-00000000000e' $$,
  'draft → closed (class cancelled before opening)');
select lives_ok($$ update public.classes set status = 'closed' where id = 'e6ffffff-0000-4000-8000-00000000000f' $$,
  'open → closed (class cancelled before starting)');
select throws_ok($$ update public.classes set status = 'open' where id = 'e6ffffff-0000-4000-8000-00000000000f' $$,
  '22023', null, 'closed → open is not allowed');
select is_empty($$ delete from public.classes where id = 'e6999999-0000-4000-8000-000000000009' returning 1 $$,
  'an open class cannot be deleted');
select is_empty($$ delete from public.classes where id = 'e6eeeeee-0000-4000-8000-00000000000e' returning 1 $$,
  'a closed class cannot be deleted');
select isnt_empty($$ delete from public.classes where id = 'e6dddddd-0000-4000-8000-00000000000d' returning 1 $$,
  'teacher deletes a draft class');

-- ---------------------------------------------------------------------------
-- Student A, student B, inactive user: no access in Phase 3
-- ---------------------------------------------------------------------------
-- 32–35: student A
set local request.jwt.claims = '{"sub":"f6222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.classes), 0, 'student A reads no classes (catalogue comes in Phase 4)');
select is((select count(*)::int from public.locations), 0, 'student A reads no locations');
select throws_ok($$ insert into public.classes (code, name) values ('STU-A', 'x') $$,
  '42501', null, 'student A cannot create a class');
select is_empty($$ update public.locations set name = 'hack' where id = 'e6aaaaaa-0000-4000-8000-00000000000a' returning 1 $$,
  'student A cannot update a location');

select is_empty($$ delete from public.classes where id = 'e6888888-0000-4000-8000-000000000008' returning 1 $$,
  'student A cannot delete a draft class');

-- student B
set local request.jwt.claims = '{"sub":"f6333333-3333-4333-8333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.classes), 0, 'student B reads no classes');
select throws_ok($$ insert into public.locations (name) values ('STU-B') $$,
  '42501', null, 'student B cannot create a location');
select is_empty($$ update public.classes set name = 'hack' where id = 'e6888888-0000-4000-8000-000000000008' returning 1 $$,
  'student B cannot update a class');

-- 39–41: inactive user
set local request.jwt.claims = '{"sub":"f6444444-4444-4444-8444-444444444444","role":"authenticated"}';
select is((select count(*)::int from public.classes), 0, 'inactive user reads no classes');
select is((select count(*)::int from public.locations), 0, 'inactive user reads no locations');
select throws_ok($$ insert into public.classes (code, name) values ('INACT', 'x') $$,
  '42501', null, 'inactive user cannot create a class');

-- 42–44: anon
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select count(*) from public.classes $$, '42501', null, 'anon cannot read classes');
select throws_ok($$ select count(*) from public.locations $$, '42501', null, 'anon cannot read locations');
select throws_ok($$ insert into public.locations (name) values ('anon') $$, '42501', null, 'anon cannot create a location');
select throws_ok($$ delete from public.classes where id = 'e6888888-0000-4000-8000-000000000008' $$, '42501', null, 'anon cannot delete classes');

select * from finish();
rollback;
