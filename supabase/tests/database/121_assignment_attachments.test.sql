-- Phase 8c follow-up: exercise files and links attached to an assignment —
-- constraints, RLS matrix, student visibility through get_my_assignment(),
-- download RPC, bucket and object policies.
-- rls-matrix: assignment_attachments
begin;
create extension if not exists pgtap with schema extensions;

select plan(33);

-- Fixtures (owner). Users ca…, data da…. A: active in ATT-1. B: active in
-- ATT-2 only. I: inactive login, enrolled in ATT-1.
insert into auth.users (id, email, raw_user_meta_data) values
  ('ca111111-1111-4111-8111-111111111111', 't13@test.local', '{"display_name":"Cô"}'),
  ('ca222222-2222-4222-8222-222222222222', 'a13@test.local', '{"display_name":"A"}'),
  ('ca333333-3333-4333-8333-333333333333', 'b13@test.local', '{"display_name":"B"}'),
  ('ca444444-4444-4444-8444-444444444444', 'i13@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'ca111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'ca444444-4444-4444-8444-444444444444';
insert into public.students (id, profile_id, full_name, email) values
  ('daa00000-0000-4000-8000-00000000000a', 'ca222222-2222-4222-8222-222222222222', 'A', 'a13@test.local'),
  ('daa00000-0000-4000-8000-00000000000b', 'ca333333-3333-4333-8333-333333333333', 'B', 'b13@test.local'),
  ('daa00000-0000-4000-8000-00000000000e', 'ca444444-4444-4444-8444-444444444444', 'I', 'i13@test.local');
insert into public.classes (id, code, name) values
  ('dac00000-0000-4000-8000-000000000001', 'ATT-1', 'Lớp đề bài 1'),
  ('dac00000-0000-4000-8000-000000000002', 'ATT-2', 'Lớp đề bài 2');
update public.classes set status = 'open' where id::text like 'dac00000-%';
insert into public.enrollments (student_id, class_id, source, start_date) values
  ('daa00000-0000-4000-8000-00000000000a', 'dac00000-0000-4000-8000-000000000001', 'direct', '2030-01-01'),
  ('daa00000-0000-4000-8000-00000000000b', 'dac00000-0000-4000-8000-000000000002', 'direct', '2030-01-01'),
  ('daa00000-0000-4000-8000-00000000000e', 'dac00000-0000-4000-8000-000000000001', 'direct', '2030-01-01');

-- P published and D draft in ATT-1.
insert into public.assignments (id, class_id, title, status) values
  ('dad00000-0000-4000-8000-0000000000a1', 'dac00000-0000-4000-8000-000000000001', 'Bài có đề', 'published'),
  ('dad00000-0000-4000-8000-0000000000a2', 'dac00000-0000-4000-8000-000000000001', 'Nháp có đề', 'draft');
insert into storage.objects (bucket_id, name, metadata) values
  ('assignments', 'dae00000-0000-4000-8000-000000000001/De-bai.pdf', '{"size": 1000, "mimetype": "application/pdf"}'),
  ('assignments', 'dae00000-0000-4000-8000-000000000002/Nhap.pdf', '{"size": 1000, "mimetype": "application/pdf"}');
insert into public.assignment_attachments (id, assignment_id, kind, storage_path, file_name, mime_type, size_bytes) values
  ('daf00000-0000-4000-8000-000000000001', 'dad00000-0000-4000-8000-0000000000a1', 'file',
   'dae00000-0000-4000-8000-000000000001/De-bai.pdf', 'Đề bài.pdf', 'application/pdf', 1000),
  ('daf00000-0000-4000-8000-000000000002', 'dad00000-0000-4000-8000-0000000000a2', 'file',
   'dae00000-0000-4000-8000-000000000002/Nhap.pdf', 'Nháp.pdf', 'application/pdf', 1000);
insert into public.assignment_attachments (id, assignment_id, kind, url) values
  ('daf00000-0000-4000-8000-000000000003', 'dad00000-0000-4000-8000-0000000000a1', 'link', 'https://example.com/nghe');

-- ---------------------------------------------------------------------------
-- constraints, bucket
-- ---------------------------------------------------------------------------
select throws_ok($$ insert into public.assignment_attachments (assignment_id, kind, url) values ('dad00000-0000-4000-8000-0000000000a1', 'link', 'http://example.com') $$,
  '23514', null, 'links must be https');
select throws_ok($$ insert into public.assignment_attachments (assignment_id, kind, url, file_name) values ('dad00000-0000-4000-8000-0000000000a1', 'link', 'https://x.example', 'x.pdf') $$,
  '23514', null, 'a link carries no file fields');
select throws_ok($$ insert into public.assignment_attachments (assignment_id, kind, storage_path, file_name, mime_type, size_bytes) values ('dad00000-0000-4000-8000-0000000000a1', 'file', '../x/y.pdf', 'y.pdf', 'application/pdf', 1) $$,
  '23514', null, 'file paths are <uuid>/<safe name> (no traversal)');
select throws_ok($$ insert into public.assignment_attachments (assignment_id, kind, storage_path, file_name, mime_type, size_bytes) values ('dad00000-0000-4000-8000-0000000000a1', 'file', 'dae00000-0000-4000-8000-000000000009/x.pdf', 'x.pdf', 'application/pdf', 20971521) $$,
  '23514', null, 'attachment files are at most 20 MB');
select is((select public from storage.buckets where id = 'assignments'), false, 'assignments bucket is private');
select ok((select not (allowed_mime_types && array['image/svg+xml', 'text/html', 'application/x-msdownload'])
           from storage.buckets where id = 'assignments'),
  'the bucket refuses SVG, HTML and executables');
insert into public.assignment_attachments (assignment_id, kind, url)
  select 'dad00000-0000-4000-8000-0000000000a2', 'link', 'https://example.com/' || g from generate_series(1, 9) g;
select throws_ok($$ insert into public.assignment_attachments (assignment_id, kind, url) values ('dad00000-0000-4000-8000-0000000000a2', 'link', 'https://example.com/11') $$,
  '22023', null, 'at most 10 attachments per assignment');
delete from public.assignment_attachments where assignment_id = 'dad00000-0000-4000-8000-0000000000a2' and kind = 'link';

-- ---------------------------------------------------------------------------
-- teacher
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"ca111111-1111-4111-8111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.assignment_attachments where id::text like 'daf00000-%'), 3,
  'teacher reads every attachment');
select lives_ok($$ insert into public.assignment_attachments (id, assignment_id, kind, url) values ('daf00000-0000-4000-8000-000000000004', 'dad00000-0000-4000-8000-0000000000a1', 'link', 'https://example.com/them') $$,
  'teacher adds a link');
select lives_ok($$ delete from public.assignment_attachments where id = 'daf00000-0000-4000-8000-000000000004' $$,
  'teacher removes it');
select throws_ok($$ update public.assignment_attachments set url = 'https://x.example' where id = 'daf00000-0000-4000-8000-000000000003' $$,
  '42501', null, 'attachments are not updated in place');
select is((select count(*)::int from public.get_assignment_attachment('daf00000-0000-4000-8000-000000000002')), 1,
  'teacher downloads a draft''s file');
select is((select count(*)::int from storage.objects where bucket_id = 'assignments'), 2, 'teacher sees the bucket objects');

-- ---------------------------------------------------------------------------
-- student A (enrolled in ATT-1)
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"ca222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.assignment_attachments), 0, 'A reads no attachment row directly');
select is(jsonb_array_length(public.get_my_assignment('dad00000-0000-4000-8000-0000000000a1') -> 'attachments'), 2,
  'A sees both attachments of the published assignment');
select ok(not (public.get_my_assignment('dad00000-0000-4000-8000-0000000000a1')::text like '%dae00000-%'),
  'the storage path is not exposed to the student');
select is((select file_name from public.get_assignment_attachment('daf00000-0000-4000-8000-000000000001')), 'Đề bài.pdf',
  'A downloads the published assignment''s file');
select is((select count(*)::int from public.get_assignment_attachment('daf00000-0000-4000-8000-000000000002')), 0,
  'A cannot download a draft''s file');
select is((select count(*)::int from storage.objects where bucket_id = 'assignments'), 1,
  'A sees only the published assignment''s object');
select throws_ok($$ insert into public.assignment_attachments (assignment_id, kind, url) values ('dad00000-0000-4000-8000-0000000000a1', 'link', 'https://evil.example') $$,
  '42501', null, 'A cannot add attachments');
delete from public.assignment_attachments;
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('assignments', 'dae00000-0000-4000-8000-000000000009/x.pdf') $$,
  '42501', null, 'A cannot upload to the assignments bucket');

-- ---------------------------------------------------------------------------
-- student B (other class)
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"ca333333-3333-4333-8333-333333333333","role":"authenticated"}';
select is(public.get_my_assignment('dad00000-0000-4000-8000-0000000000a1'), null, 'B cannot open ATT-1''s assignment');
select is((select count(*)::int from public.get_assignment_attachment('daf00000-0000-4000-8000-000000000001')), 0,
  'B cannot download ATT-1''s file');
select is((select count(*)::int from storage.objects where bucket_id = 'assignments'), 0,
  'B sees no object even with the path');
select is((select count(*)::int from public.assignment_attachments), 0, 'B reads no attachment row');
delete from public.assignment_attachments;

-- ---------------------------------------------------------------------------
-- inactive user
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"ca444444-4444-4444-8444-444444444444","role":"authenticated"}';
select is((select count(*)::int from public.get_assignment_attachment('daf00000-0000-4000-8000-000000000001')), 0,
  'inactive user cannot download');
select is((select count(*)::int from storage.objects where bucket_id = 'assignments'), 0, 'inactive user sees no object');
select throws_ok($$ insert into public.assignment_attachments (assignment_id, kind, url) values ('dad00000-0000-4000-8000-0000000000a1', 'link', 'https://evil.example') $$,
  '42501', null, 'inactive user cannot add attachments');

-- ---------------------------------------------------------------------------
-- anon
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
select throws_ok($$ select count(*) from public.assignment_attachments $$, '42501', null, 'anon cannot read attachments');
select throws_ok($$ insert into public.assignment_attachments (assignment_id, kind, url) values ('dad00000-0000-4000-8000-0000000000a1', 'link', 'https://evil.example') $$,
  '42501', null, 'anon cannot add attachments');
select throws_ok($$ select * from public.get_assignment_attachment('daf00000-0000-4000-8000-000000000001') $$,
  '42501', null, 'anon cannot call get_assignment_attachment');

-- ---------------------------------------------------------------------------
-- effects (owner)
-- ---------------------------------------------------------------------------
reset role;
select is((select count(*)::int from public.assignment_attachments where id::text like 'daf00000-%'), 3,
  'student deletes removed nothing');
delete from public.assignments where id = 'dad00000-0000-4000-8000-0000000000a2';
select is((select count(*)::int from public.assignment_attachments where assignment_id = 'dad00000-0000-4000-8000-0000000000a2'), 0,
  'deleting a draft removes its attachment rows');

select * from finish();
rollback;
