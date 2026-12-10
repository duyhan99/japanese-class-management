-- Assignments: source and free-text tags (10-Dec-2026). Column checks, the
-- Teacher sets them, students and anon cannot read them from the table.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email, raw_user_meta_data) values
  ('ce111111-1111-4111-8111-111111111111', 't15@test.local', '{"display_name":"Cô"}'),
  ('ce222222-2222-4222-8222-222222222222', 'a15@test.local', '{"display_name":"A"}');
update public.profiles set role = 'teacher' where id = 'ce111111-1111-4111-8111-111111111111';
insert into public.students (id, profile_id, full_name, email) values
  ('dea00000-0000-4000-8000-00000000000a', 'ce222222-2222-4222-8222-222222222222', 'A', 'a15@test.local');
insert into public.classes (id, code, name) values
  ('dec00000-0000-4000-8000-000000000001', 'TAG-1', 'Lớp tag');
update public.classes set status = 'open' where id = 'dec00000-0000-4000-8000-000000000001';
insert into public.enrollments (student_id, class_id, source, start_date) values
  ('dea00000-0000-4000-8000-00000000000a', 'dec00000-0000-4000-8000-000000000001', 'direct', '2030-01-01');

set local role authenticated;
set local request.jwt.claims = '{"sub":"ce111111-1111-4111-8111-111111111111","role":"authenticated"}';

select lives_ok($$
  insert into public.assignments (id, class_id, title, status, source, tags) values
    ('ded00000-0000-4000-8000-0000000000a1', 'dec00000-0000-4000-8000-000000000001',
     'Chữ Hán 1A', 'published', 'Kanji Minna N5', array['N5', 'Từ vựng', 'Viết'])
$$, 'teacher saves a source and tags');
select is((select tags from public.assignments where id = 'ded00000-0000-4000-8000-0000000000a1'),
  array['N5', 'Từ vựng', 'Viết'], 'tags keep their order');
select lives_ok($$
  insert into public.assignments (id, class_id, title) values
    ('ded00000-0000-4000-8000-0000000000a2', 'dec00000-0000-4000-8000-000000000001', 'Không tag')
$$, 'source and tags are optional');
select is((select tags from public.assignments where id = 'ded00000-0000-4000-8000-0000000000a2'),
  '{}'::text[], 'no tags is an empty list');
select throws_ok($$
  update public.assignments set tags = array[' N5'] where id = 'ded00000-0000-4000-8000-0000000000a2'
$$, '23514', null, 'an untrimmed tag is refused');
select throws_ok($$
  update public.assignments set tags = array[''] where id = 'ded00000-0000-4000-8000-0000000000a2'
$$, '23514', null, 'an empty tag is refused');
select throws_ok($$
  update public.assignments set tags = array[repeat('a', 31)] where id = 'ded00000-0000-4000-8000-0000000000a2'
$$, '23514', null, 'a tag longer than 30 characters is refused');
select throws_ok($$
  update public.assignments set tags = array['1','2','3','4','5','6','7','8','9'] where id = 'ded00000-0000-4000-8000-0000000000a2'
$$, '23514', null, 'more than 8 tags are refused');
select throws_ok($$
  update public.assignments set source = repeat('s', 101) where id = 'ded00000-0000-4000-8000-0000000000a2'
$$, '23514', null, 'a source longer than 100 characters is refused');
select throws_ok($$
  update public.assignments set source = '' where id = 'ded00000-0000-4000-8000-0000000000a2'
$$, '23514', null, 'an empty source is refused (stored as null instead)');

-- Student and anon: no direct read of assignments (unchanged by this migration).
set local request.jwt.claims = '{"sub":"ce222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is_empty($$ select tags from public.assignments where class_id = 'dec00000-0000-4000-8000-000000000001' $$,
  'a student cannot read tags from the table');
reset role;
set local role anon;
select throws_ok($$ select source from public.assignments $$, '42501', null,
  'anon cannot read assignments');

select * from finish();
rollback;
