-- Phase 8b: materials (OD-40) — constraints, publish stamp, RLS matrix,
-- get_my_materials(), Storage bucket and object policies (AC8.1).
-- rls-matrix: materials
-- rls-matrix: material_classes
begin;
create extension if not exists pgtap with schema extensions;

select plan(46);

-- Fixtures (owner). Prefix fc… / ec…. A: active in MAT-1. B: active in MAT-2,
-- withdrawn from MAT-1. I: inactive login.
insert into auth.users (id, email, raw_user_meta_data) values
  ('fc111111-1111-4111-8111-111111111111', 't10@test.local', '{"display_name":"Cô"}'),
  ('fc222222-2222-4222-8222-222222222222', 'a10@test.local', '{"display_name":"A"}'),
  ('fc333333-3333-4333-8333-333333333333', 'b10@test.local', '{"display_name":"B"}'),
  ('fc444444-4444-4444-8444-444444444444', 'i10@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'fc111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'fc444444-4444-4444-8444-444444444444';
insert into public.students (id, profile_id, full_name, email) values
  ('eca00000-0000-4000-8000-00000000000a', 'fc222222-2222-4222-8222-222222222222', 'A', 'a10@test.local'),
  ('eca00000-0000-4000-8000-00000000000b', 'fc333333-3333-4333-8333-333333333333', 'B', 'b10@test.local'),
  ('eca00000-0000-4000-8000-00000000000e', 'fc444444-4444-4444-8444-444444444444', 'I', 'i10@test.local');
insert into public.classes (id, code, name) values
  ('ecc00000-0000-4000-8000-000000000001', 'MAT-1', 'Lớp tài liệu 1'),
  ('ecc00000-0000-4000-8000-000000000002', 'MAT-2', 'Lớp tài liệu 2');
update public.classes set status = 'open' where id::text like 'ecc00000-%';
insert into public.enrollments (student_id, class_id, source, start_date) values
  ('eca00000-0000-4000-8000-00000000000a', 'ecc00000-0000-4000-8000-000000000001', 'direct', '2030-01-01'),
  ('eca00000-0000-4000-8000-00000000000b', 'ecc00000-0000-4000-8000-000000000002', 'direct', '2030-01-01'),
  ('eca00000-0000-4000-8000-00000000000e', 'ecc00000-0000-4000-8000-000000000001', 'direct', '2030-01-01');
insert into public.enrollments (student_id, class_id, source, status, start_date, end_date, withdrawn_at) values
  ('eca00000-0000-4000-8000-00000000000b', 'ecc00000-0000-4000-8000-000000000001', 'direct', 'withdrawn', '2029-01-01', '2029-12-31', now());

-- Materials: F1 file shared with MAT-1 (published), L1 link shared with MAT-1 and
-- MAT-2 (published), D1 draft file shared with MAT-1 (not published).
insert into public.materials (id, title, kind, storage_path, file_name, mime_type, size_bytes, is_published) values
  ('ecd00000-0000-4000-8000-0000000000f1', 'Bài 1', 'file', 'ecd00000-0000-4000-8000-0000000000f1/bai-1.pdf', 'bai-1.pdf', 'application/pdf', 1000, true),
  ('ecd00000-0000-4000-8000-0000000000d1', 'Nháp', 'file', 'ecd00000-0000-4000-8000-0000000000d1/nhap.pdf', 'nhap.pdf', 'application/pdf', 1000, false);
insert into public.materials (id, title, kind, url, is_published) values
  ('ecd00000-0000-4000-8000-0000000000a1', 'Video luyện nghe', 'link', 'https://www.youtube.com/watch?v=x', true);
insert into public.material_classes (material_id, class_id) values
  ('ecd00000-0000-4000-8000-0000000000f1', 'ecc00000-0000-4000-8000-000000000001'),
  ('ecd00000-0000-4000-8000-0000000000d1', 'ecc00000-0000-4000-8000-000000000001'),
  ('ecd00000-0000-4000-8000-0000000000a1', 'ecc00000-0000-4000-8000-000000000001'),
  ('ecd00000-0000-4000-8000-0000000000a1', 'ecc00000-0000-4000-8000-000000000002');
insert into storage.objects (bucket_id, name) values
  ('materials', 'ecd00000-0000-4000-8000-0000000000f1/bai-1.pdf'),
  ('materials', 'ecd00000-0000-4000-8000-0000000000d1/nhap.pdf');

-- ---------------------------------------------------------------------------
-- 1–9: constraints, publish stamp, bucket
-- ---------------------------------------------------------------------------
select throws_ok($$ insert into public.materials (title, kind) values ('x', 'link') $$,
  '23514', null, 'a link material needs a url');
select throws_ok($$ insert into public.materials (title, kind, url) values ('x', 'link', 'http://a.example') $$,
  '23514', null, 'links must be https');
select throws_ok($$ insert into public.materials (title, kind, storage_path, file_name, size_bytes) values ('x', 'file', 'ecd00000-0000-4000-8000-000000000099/a.pdf', 'a.pdf', 20971521) $$,
  '23514', null, 'files are at most 20 MB');
select throws_ok($$ insert into public.materials (title, kind, storage_path, file_name, size_bytes) values ('x', 'file', '../etc/passwd', 'a', 1) $$,
  '23514', null, 'storage paths are <uuid>/<name> (no traversal)');
select throws_ok($$ insert into public.materials (title, kind, url, storage_path, file_name, size_bytes) values ('x', 'file', 'https://a.example', 'ecd00000-0000-4000-8000-000000000098/a.pdf', 'a.pdf', 1) $$,
  '23514', null, 'a file material has no url');
select isnt((select published_at from public.materials where id = 'ecd00000-0000-4000-8000-0000000000f1'), null,
  'publishing stamps published_at');
select is((select published_at from public.materials where id = 'ecd00000-0000-4000-8000-0000000000d1'), null,
  'a draft has no published_at');
select is((select public from storage.buckets where id = 'materials'), false, 'materials bucket is private');
select ok((select not ('image/svg+xml' = any(allowed_mime_types)) and not ('text/html' = any(allowed_mime_types))
             and file_size_limit = 20971520 from storage.buckets where id = 'materials'),
  'the bucket refuses SVG and HTML and caps files at 20 MB');

-- ---------------------------------------------------------------------------
-- 10–16: teacher
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"fc111111-1111-4111-8111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.materials where id::text like 'ecd00000-%'), 3, 'teacher reads every material');
select is((select count(*)::int from public.material_classes where material_id::text like 'ecd00000-%'), 4, 'teacher reads every share');
select lives_ok($$ insert into public.materials (id, title, kind, url) values ('ecd00000-0000-4000-8000-0000000000a2', 'Link 2', 'link', 'https://drive.google.com/x') $$,
  'teacher adds a material');
select lives_ok($$ insert into public.material_classes (material_id, class_id) values ('ecd00000-0000-4000-8000-0000000000a2', 'ecc00000-0000-4000-8000-000000000002') $$,
  'teacher shares it with a class');
insert into public.materials (id, title, kind, url) values ('ecd00000-0000-4000-8000-0000000000a3', 'Xoá', 'link', 'https://a.example');
delete from public.materials where id = 'ecd00000-0000-4000-8000-0000000000a3';
select is((select count(*)::int from public.materials where id = 'ecd00000-0000-4000-8000-0000000000a3'), 0,
  'teacher deletes a material');
update public.materials set title = 'Link 2 (sửa)' where id = 'ecd00000-0000-4000-8000-0000000000a2';
select is((select title from public.materials where id = 'ecd00000-0000-4000-8000-0000000000a2'), 'Link 2 (sửa)', 'teacher edits a material');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('materials', 'ecd00000-0000-4000-8000-0000000000a9/t.pdf') $$,
  'teacher uploads into the materials bucket');

-- ---------------------------------------------------------------------------
-- 17–27: student A (active in MAT-1)
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fc222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.materials), 0, 'student A reads no material rows directly');
select is((select count(*)::int from public.material_classes), 0, 'student A reads no shares directly');
select throws_ok($$ insert into public.materials (title, kind, url) values ('x', 'link', 'https://a.example') $$,
  '42501', null, 'student A cannot add a material');
select throws_ok($$ insert into public.material_classes (material_id, class_id) values ('ecd00000-0000-4000-8000-0000000000d1', 'ecc00000-0000-4000-8000-000000000002') $$,
  '42501', null, 'student A cannot share a material');
select is_empty($$ update public.materials set is_published = true returning 1 $$, 'student A publishes nothing');
select is_empty($$ delete from public.materials returning 1 $$, 'student A deletes nothing');
select is((select string_agg(title, ',' order by title) from public.get_my_materials()),
  'Bài 1,Video luyện nghe', 'A lists the published materials of MAT-1 only (no draft)');
select is((select array_to_string(class_codes, ',') from public.get_my_materials() where title = 'Video luyện nghe'),
  'MAT-1', 'A sees only their own class among the shares');
select is((select count(*)::int from storage.objects where bucket_id = 'materials'), 1,
  'A can read exactly the published file shared with MAT-1 (AC8.1)');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('materials', 'ecd00000-0000-4000-8000-0000000000aa/x.pdf') $$,
  '42501', null, 'A cannot upload materials');
select ok(not app.student_can_read_material('ecd00000-0000-4000-8000-0000000000d1'), 'A cannot open the unpublished draft');
select is((select file_name from public.get_material_file('ecd00000-0000-4000-8000-0000000000f1')), 'bai-1.pdf',
  'A gets the file of a published material of their class');
select is((select count(*)::int from public.get_material_file('ecd00000-0000-4000-8000-0000000000d1')), 0,
  'A gets nothing for a draft');

-- ---------------------------------------------------------------------------
-- 28–33: student B (active in MAT-2, withdrawn from MAT-1)
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fc333333-3333-4333-8333-333333333333","role":"authenticated"}';
select is((select string_agg(title, ',' order by title) from public.get_my_materials()),
  'Video luyện nghe', 'B lists only published MAT-2 materials (withdrawn from MAT-1: no access, OD-08)');
select is((select count(*)::int from storage.objects where bucket_id = 'materials'), 0,
  'B cannot read MAT-1 files even with the exact path (AC8.2)');
select is((select count(*)::int from public.materials), 0, 'B reads no material rows directly');
select throws_ok($$ update public.material_classes set class_id = class_id $$, '42501', null, 'shares cannot be updated (delete and add again)');
select is_empty($$ delete from public.material_classes returning 1 $$, 'B deletes no share');
select ok(not app.student_can_read_material('ecd00000-0000-4000-8000-0000000000f1'), 'helper agrees: B cannot read F1');
select is((select count(*)::int from public.get_material_file('ecd00000-0000-4000-8000-0000000000f1')), 0,
  'B gets no file of MAT-1 (AC8.2)');

-- ---------------------------------------------------------------------------
-- 34–37: inactive user (enrolled in MAT-1, login inactive)
-- ---------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"fc444444-4444-4444-8444-444444444444","role":"authenticated"}';
select throws_ok($$ select * from public.get_my_materials() $$, '42501', null, 'inactive user gets no materials');
select is((select count(*)::int from storage.objects where bucket_id = 'materials'), 0, 'inactive user reads no file');
select is((select count(*)::int from public.materials) + (select count(*)::int from public.material_classes), 0,
  'inactive user reads no rows');
select is_empty($$ update public.materials set title = 'x' returning 1 $$, 'inactive user updates nothing');

-- ---------------------------------------------------------------------------
-- 38–42: anon
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select count(*) from public.materials $$, '42501', null, 'anon cannot read materials');
select throws_ok($$ select count(*) from public.material_classes $$, '42501', null, 'anon cannot read shares');
select throws_ok($$ insert into public.materials (title, kind, url) values ('x', 'link', 'https://a.example') $$,
  '42501', null, 'anon cannot add materials');
select throws_ok($$ select * from public.get_my_materials() $$, '42501', null, 'anon cannot call get_my_materials');
select throws_ok($$ select * from public.get_material_file('ecd00000-0000-4000-8000-0000000000f1') $$, '42501', null, 'anon cannot call get_material_file');
select is((select count(*)::int from storage.objects where bucket_id = 'materials'), 0, 'anon sees no files');

select * from finish();
rollback;
