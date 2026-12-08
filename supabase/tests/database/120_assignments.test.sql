-- Phase 8c: assignments and submissions (OD-11, AC8.2, AC8.3) — lifecycle
-- guard, RLS matrix, student RPCs, submit_assignment() rules, Storage bucket
-- and object policies, erasure (OD-19).
-- rls-matrix: assignments
-- rls-matrix: submissions
-- rls-matrix: submission_files
begin;
create extension if not exists pgtap with schema extensions;

select plan(68);

-- Fixtures (owner). Users c9…, data d9…. A: active in ASG-1. B: active in
-- ASG-2, withdrawn from ASG-1. I: inactive login, enrolled in ASG-1.
insert into auth.users (id, email, raw_user_meta_data) values
  ('c9111111-1111-4111-8111-111111111111', 't12@test.local', '{"display_name":"Cô"}'),
  ('c9222222-2222-4222-8222-222222222222', 'a12@test.local', '{"display_name":"A"}'),
  ('c9333333-3333-4333-8333-333333333333', 'b12@test.local', '{"display_name":"B"}'),
  ('c9444444-4444-4444-8444-444444444444', 'i12@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'c9111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'c9444444-4444-4444-8444-444444444444';
insert into public.students (id, profile_id, full_name, email) values
  ('d9a00000-0000-4000-8000-00000000000a', 'c9222222-2222-4222-8222-222222222222', 'A', 'a12@test.local'),
  ('d9a00000-0000-4000-8000-00000000000b', 'c9333333-3333-4333-8333-333333333333', 'B', 'b12@test.local'),
  ('d9a00000-0000-4000-8000-00000000000e', 'c9444444-4444-4444-8444-444444444444', 'I', 'i12@test.local');
insert into public.classes (id, code, name) values
  ('d9c00000-0000-4000-8000-000000000001', 'ASG-1', 'Lớp bài tập 1'),
  ('d9c00000-0000-4000-8000-000000000002', 'ASG-2', 'Lớp bài tập 2'),
  ('d9c00000-0000-4000-8000-000000000003', 'ASG-3', 'Lớp đã đóng');
update public.classes set status = 'open' where id::text like 'd9c00000-%';
update public.classes set status = 'closed' where id = 'd9c00000-0000-4000-8000-000000000003';
insert into public.enrollments (student_id, class_id, source, start_date) values
  ('d9a00000-0000-4000-8000-00000000000a', 'd9c00000-0000-4000-8000-000000000001', 'direct', '2030-01-01'),
  ('d9a00000-0000-4000-8000-00000000000b', 'd9c00000-0000-4000-8000-000000000002', 'direct', '2030-01-01'),
  ('d9a00000-0000-4000-8000-00000000000e', 'd9c00000-0000-4000-8000-000000000001', 'direct', '2030-01-01');
insert into public.enrollments (student_id, class_id, source, status, start_date, end_date, withdrawn_at) values
  ('d9a00000-0000-4000-8000-00000000000b', 'd9c00000-0000-4000-8000-000000000001', 'direct', 'withdrawn', '2029-01-01', '2029-12-31', now());

-- Assignments in ASG-1: P1 published (due tomorrow), PL published (due in
-- the past), D1 draft, C1 closed. ASG-2: P2 published.
insert into public.assignments (id, class_id, title, due_at, status) values
  ('d9d00000-0000-4000-8000-0000000000a1', 'd9c00000-0000-4000-8000-000000000001', 'Bài 1', now() + interval '1 day', 'published'),
  ('d9d00000-0000-4000-8000-0000000000a2', 'd9c00000-0000-4000-8000-000000000001', 'Bài muộn', now() - interval '1 day', 'published'),
  ('d9d00000-0000-4000-8000-0000000000a3', 'd9c00000-0000-4000-8000-000000000001', 'Nháp', null, 'draft'),
  ('d9d00000-0000-4000-8000-0000000000a4', 'd9c00000-0000-4000-8000-000000000001', 'Đã đóng', null, 'published'),
  ('d9d00000-0000-4000-8000-0000000000b1', 'd9c00000-0000-4000-8000-000000000002', 'Bài lớp 2', null, 'published');
update public.assignments set status = 'closed' where id = 'd9d00000-0000-4000-8000-0000000000a4';

-- Uploaded objects (as Storage would store them).
insert into storage.objects (bucket_id, name, metadata) values
  ('submissions', 'd9d00000-0000-4000-8000-0000000000a1/d9a00000-0000-4000-8000-00000000000a/d9f00000-0000-4000-8000-000000000001.pdf', '{"size": 1000, "mimetype": "application/pdf"}'),
  ('submissions', 'd9d00000-0000-4000-8000-0000000000a1/d9a00000-0000-4000-8000-00000000000a/d9f00000-0000-4000-8000-000000000002.jpg', '{"size": 2000, "mimetype": "image/jpeg"}'),
  ('submissions', 'd9d00000-0000-4000-8000-0000000000a2/d9a00000-0000-4000-8000-00000000000a/d9f00000-0000-4000-8000-000000000003.pdf', '{"size": 3000, "mimetype": "application/pdf"}'),
  ('submissions', 'd9d00000-0000-4000-8000-0000000000b1/d9a00000-0000-4000-8000-00000000000b/d9f00000-0000-4000-8000-000000000004.pdf', '{"size": 4000, "mimetype": "application/pdf"}');

-- ---------------------------------------------------------------------------
-- constraints, lifecycle guard, bucket
-- ---------------------------------------------------------------------------
select throws_ok($$ insert into public.assignments (class_id, title) values ('d9c00000-0000-4000-8000-000000000001', ' ') $$,
  '23514', null, 'an assignment needs a title');
select throws_ok($$ insert into public.assignments (class_id, title, max_score) values ('d9c00000-0000-4000-8000-000000000001', 'x', 0) $$,
  '23514', null, 'max score is positive');
select is((select max_score from public.assignments where id = 'd9d00000-0000-4000-8000-0000000000a3'), 10.00::numeric(6,2),
  'max score defaults to 10 (OD-11)');
select throws_ok($$ insert into public.assignments (class_id, title, status) values ('d9c00000-0000-4000-8000-000000000001', 'x', 'closed') $$,
  'JC032', null, 'a new assignment cannot be closed');
select throws_ok($$ insert into public.assignments (class_id, title) values ('d9c00000-0000-4000-8000-000000000003', 'x') $$,
  'JC030', null, 'no assignment for a class that has ended');
select throws_ok($$ update public.assignments set status = 'closed' where id = 'd9d00000-0000-4000-8000-0000000000a3' $$,
  'JC032', null, 'a draft cannot be closed');
select throws_ok($$ update public.assignments set status = 'draft' where id = 'd9d00000-0000-4000-8000-0000000000a1' $$,
  'JC032', null, 'a published assignment cannot go back to draft');
select throws_ok($$ update public.assignments set class_id = 'd9c00000-0000-4000-8000-000000000002' where id = 'd9d00000-0000-4000-8000-0000000000a1' $$,
  'JC032', null, 'the class of an assignment cannot change');
select ok((select published_at is not null and closed_at is not null from public.assignments where id = 'd9d00000-0000-4000-8000-0000000000a4'),
  'closing keeps published_at and stamps closed_at');
select ok((select published_at is null from public.assignments where id = 'd9d00000-0000-4000-8000-0000000000a3'),
  'a draft has no published_at');
select throws_ok($$ insert into public.submission_files (submission_id, storage_path, file_name, mime_type, size_bytes) values (gen_random_uuid(), '../x/y.pdf', 'y.pdf', 'application/pdf', 1) $$,
  '23514', null, 'submission paths are <assignment>/<student>/<uuid>.<ext> (no traversal)');
select is((select public from storage.buckets where id = 'submissions'), false, 'submissions bucket is private');
select ok((select file_size_limit = 10485760 from storage.buckets where id = 'submissions'), 'submission files are at most 10 MB');
select ok((select not (allowed_mime_types && array['image/svg+xml', 'text/html', 'application/x-msdownload',
                 'application/vnd.openxmlformats-officedocument.presentationml.presentation'])
           from storage.buckets where id = 'submissions'),
  'the bucket refuses SVG, HTML, executables and PowerPoint (OD-11 student types only)');

-- ---------------------------------------------------------------------------
-- teacher
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"c9111111-1111-4111-8111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.assignments where id::text like 'd9d00000-%'), 5, 'teacher reads every assignment');
select lives_ok($$ insert into public.assignments (id, class_id, title) values ('d9d00000-0000-4000-8000-0000000000a5', 'd9c00000-0000-4000-8000-000000000001', 'Bài 5') $$,
  'teacher creates an assignment');
select lives_ok($$ update public.assignments set status = 'published' where id = 'd9d00000-0000-4000-8000-0000000000a5' $$,
  'teacher publishes it');
select lives_ok($$ update public.assignments set status = 'closed' where id = 'd9d00000-0000-4000-8000-0000000000a5' $$,
  'teacher closes it');
select lives_ok($$ update public.assignments set status = 'published' where id = 'd9d00000-0000-4000-8000-0000000000a5' $$,
  'teacher reopens it');
delete from public.assignments where id = 'd9d00000-0000-4000-8000-0000000000a5';
select is((select count(*)::int from public.assignments where id = 'd9d00000-0000-4000-8000-0000000000a5'), 1,
  'a published assignment cannot be deleted');
delete from public.assignments where id = 'd9d00000-0000-4000-8000-0000000000a3';
select is((select count(*)::int from public.assignments where id = 'd9d00000-0000-4000-8000-0000000000a3'), 0,
  'a draft can be deleted');
reset role;
insert into public.assignments (id, class_id, title, status) values
  ('d9d00000-0000-4000-8000-0000000000a3', 'd9c00000-0000-4000-8000-000000000001', 'Nháp', 'draft');

-- ---------------------------------------------------------------------------
-- student A (owner)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"c9222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.assignments), 0, 'student A reads no assignment row');
select throws_ok($$ insert into public.assignments (class_id, title) values ('d9c00000-0000-4000-8000-000000000001', 'x') $$,
  '42501', null, 'student A cannot create an assignment');
update public.assignments set title = 'hacked';
delete from public.assignments;
select throws_ok($$ insert into public.submissions (assignment_id, student_id) values ('d9d00000-0000-4000-8000-0000000000a1', 'd9a00000-0000-4000-8000-00000000000a') $$,
  '42501', null, 'student A cannot write submissions directly');
select is((select count(*)::int from public.submission_files), 0, 'student A reads no submission_files row');
select is(array(select title from public.get_my_assignments() order by title), array['Bài 1', 'Bài 5', 'Bài muộn', 'Đã đóng'],
  'A lists the published and closed assignments of ASG-1 only (no draft, no ASG-2)');
select is(public.get_my_assignment('d9d00000-0000-4000-8000-0000000000a3'), null, 'A cannot open a draft');
select is(public.get_my_assignment('d9d00000-0000-4000-8000-0000000000b1'), null, 'A cannot open an assignment of another class');
select is(public.get_my_assignment('d9d00000-0000-4000-8000-0000000000a1') ->> 'title', 'Bài 1', 'A opens an assignment of her class');

select throws_ok($$ select public.submit_assignment('d9d00000-0000-4000-8000-0000000000a1', '  ', '[]') $$,
  '22023', null, 'an empty submission is refused');
select throws_ok($$ select public.submit_assignment('d9d00000-0000-4000-8000-0000000000a1', 'x',
  '[{"path":"d9d00000-0000-4000-8000-0000000000a1/d9a00000-0000-4000-8000-00000000000a/d9f00000-0000-4000-8000-000000000009.pdf","name":"a.pdf"}]') $$,
  '22023', null, 'a file that was not uploaded is refused');
select throws_ok($$ select public.submit_assignment('d9d00000-0000-4000-8000-0000000000b1', 'x',
  '[{"path":"d9d00000-0000-4000-8000-0000000000b1/d9a00000-0000-4000-8000-00000000000b/d9f00000-0000-4000-8000-000000000004.pdf","name":"b.pdf"}]') $$,
  'P0002', null, 'A cannot submit to another class (nor claim B''s file)');
select throws_ok($$ select public.submit_assignment('d9d00000-0000-4000-8000-0000000000a1', 'x',
  '[{"path":"d9d00000-0000-4000-8000-0000000000b1/d9a00000-0000-4000-8000-00000000000b/d9f00000-0000-4000-8000-000000000004.pdf","name":"b.pdf"}]') $$,
  '22023', null, 'files must be in A''s own folder of this assignment (AC8.2)');
select throws_ok($$ select public.submit_assignment('d9d00000-0000-4000-8000-0000000000a1', 'x',
  '[{"path":"a/1.pdf","name":"1"},{"path":"a/2.pdf","name":"2"},{"path":"a/3.pdf","name":"3"},{"path":"a/4.pdf","name":"4"},{"path":"a/5.pdf","name":"5"},{"path":"a/6.pdf","name":"6"}]') $$,
  '22023', null, 'at most 5 files');
select throws_ok($$ select public.submit_assignment('d9d00000-0000-4000-8000-0000000000a4', 'x', '[]') $$,
  'JC031', null, 'nothing is accepted after closing (OD-11)');
select throws_ok($$ select public.submit_assignment('d9d00000-0000-4000-8000-0000000000a3', 'x', '[]') $$,
  'P0002', null, 'a draft takes no submission');

select is(public.submit_assignment('d9d00000-0000-4000-8000-0000000000a1', 'Bài của em',
  '[{"path":"d9d00000-0000-4000-8000-0000000000a1/d9a00000-0000-4000-8000-00000000000a/d9f00000-0000-4000-8000-000000000001.pdf","name":"Bài làm.pdf"}]'),
  '{}'::text[], 'A submits a note and a file');
select is((public.get_my_assignment('d9d00000-0000-4000-8000-0000000000a1') -> 'submission' ->> 'is_late')::boolean, false,
  'on time is not late');
select is((select file_count from public.get_my_assignments() where id = 'd9d00000-0000-4000-8000-0000000000a1'), 1,
  'the list shows one file');
select is(public.submit_assignment('d9d00000-0000-4000-8000-0000000000a1', null,
  '[{"path":"d9d00000-0000-4000-8000-0000000000a1/d9a00000-0000-4000-8000-00000000000a/d9f00000-0000-4000-8000-000000000002.jpg","name":"Ảnh.jpg"}]'),
  array['d9d00000-0000-4000-8000-0000000000a1/d9a00000-0000-4000-8000-00000000000a/d9f00000-0000-4000-8000-000000000001.pdf'],
  'resubmitting replaces the submission and returns the dropped file');
select is((public.get_my_assignment('d9d00000-0000-4000-8000-0000000000a1') -> 'submission' ->> 'submit_count')::int, 2,
  'the resubmission is counted');
select is(jsonb_array_length(public.get_my_assignment('d9d00000-0000-4000-8000-0000000000a1') -> 'submission' -> 'files'), 1,
  'only the new file is kept');
select is((public.get_my_assignment('d9d00000-0000-4000-8000-0000000000a1') -> 'submission' -> 'files' -> 0 ->> 'size_bytes')::bigint, 2000::bigint,
  'size comes from Storage, not from the client');
select is(public.submit_assignment('d9d00000-0000-4000-8000-0000000000a2', null,
  '[{"path":"d9d00000-0000-4000-8000-0000000000a2/d9a00000-0000-4000-8000-00000000000a/d9f00000-0000-4000-8000-000000000003.pdf","name":"Muộn.pdf"}]'),
  '{}'::text[], 'a submission after the due time is accepted (OD-11)');
select is((public.get_my_assignment('d9d00000-0000-4000-8000-0000000000a2') -> 'submission' ->> 'is_late')::boolean, true,
  '... and flagged late');

select ok(app.student_can_write_submission_object('d9d00000-0000-4000-8000-0000000000a1/d9a00000-0000-4000-8000-00000000000a/d9f00000-0000-4000-8000-000000000099.pdf'),
  'A may upload into her own folder of an open assignment');
select ok(not app.student_can_write_submission_object('d9d00000-0000-4000-8000-0000000000a1/d9a00000-0000-4000-8000-00000000000b/d9f00000-0000-4000-8000-000000000099.pdf'),
  'A may not upload into another student''s folder');
select ok(not app.student_can_write_submission_object('d9d00000-0000-4000-8000-0000000000a4/d9a00000-0000-4000-8000-00000000000a/d9f00000-0000-4000-8000-000000000099.pdf'),
  'A may not upload to a closed assignment');
select ok(not app.student_can_write_submission_object('../../etc/passwd'), 'odd paths are refused');
select is((select count(*)::int from storage.objects where bucket_id = 'submissions'), 3,
  'A sees only the objects in her own folders (AC8.2)');
select is((select count(*)::int from public.get_submission_file(
  (select (public.get_my_assignment('d9d00000-0000-4000-8000-0000000000a1') -> 'submission' -> 'files' -> 0 ->> 'id')::uuid))), 1,
  'A can download her own file');

-- ---------------------------------------------------------------------------
-- student B (other), withdrawn from ASG-1
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"c9333333-3333-4333-8333-333333333333","role":"authenticated"}';
select is(array(select title from public.get_my_assignments()), array['Bài lớp 2'],
  'B sees only ASG-2 (withdrawn from ASG-1)');
select throws_ok($$ select public.submit_assignment('d9d00000-0000-4000-8000-0000000000a1', 'x', '[]') $$,
  'P0002', null, 'a withdrawn student cannot submit');
select is((select count(*)::int from storage.objects where bucket_id = 'submissions' and name like 'd9d00000-0000-4000-8000-0000000000a1/%'), 0,
  'B cannot see A''s files even with the path (AC8.2)');
select is((select count(*)::int from public.get_submission_file(
  (select f.id from public.submission_files f limit 1))), 0, 'B cannot download A''s file');
select is((select count(*)::int from public.submissions), 0, 'B reads no submission row');
select throws_ok($$ update public.submissions set note = 'x' $$, '42501', null, 'B cannot update submissions');

-- ---------------------------------------------------------------------------
-- inactive user
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"c9444444-4444-4444-8444-444444444444","role":"authenticated"}';
select throws_ok($$ select * from public.get_my_assignments() $$, '42501', null, 'inactive user gets no assignments');
select throws_ok($$ select public.submit_assignment('d9d00000-0000-4000-8000-0000000000a1', 'x', '[]') $$,
  '42501', null, 'inactive user cannot submit');
select is((select count(*)::int from public.assignments), 0, 'inactive user reads no assignment');

-- ---------------------------------------------------------------------------
-- anon
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
select throws_ok($$ select count(*) from public.assignments $$, '42501', null, 'anon cannot read assignments');
select throws_ok($$ select count(*) from public.submissions $$, '42501', null, 'anon cannot read submissions');
select throws_ok($$ delete from public.submission_files $$, '42501', null, 'anon cannot delete submission files');
select throws_ok($$ select public.submit_assignment('d9d00000-0000-4000-8000-0000000000a1', 'x', '[]') $$,
  '42501', null, 'anon cannot call submit_assignment');

-- ---------------------------------------------------------------------------
-- effects (owner): direct writes above changed nothing; teacher reads
-- submissions; erasure clears notes and files.
-- ---------------------------------------------------------------------------
reset role;
select is((select count(*)::int from public.assignments where title = 'hacked'), 0, 'student updates changed nothing');
select is((select count(*)::int from public.submissions where note = 'x'), 0, 'B''s update changed nothing');
set local role authenticated;
set local request.jwt.claims = '{"sub":"c9111111-1111-4111-8111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.submission_files f join public.submissions s on s.id = f.submission_id
           where s.student_id = 'd9a00000-0000-4000-8000-00000000000a'), 2, 'teacher reads A''s submitted files');
reset role;
update public.submissions set note = 'Bài của em' where student_id = 'd9a00000-0000-4000-8000-00000000000a';
update public.students set anonymized_at = now() where id = 'd9a00000-0000-4000-8000-00000000000a';
select ok((select count(*) = 0 from public.submission_files f join public.submissions s on s.id = f.submission_id
           where s.student_id = 'd9a00000-0000-4000-8000-00000000000a')
          and (select bool_and(note is null) from public.submissions where student_id = 'd9a00000-0000-4000-8000-00000000000a'),
  'erasure removes the student''s submission notes and file rows (OD-19)');

select * from finish();
rollback;
