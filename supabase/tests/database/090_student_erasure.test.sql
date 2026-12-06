-- Phase 9a: erasing a stopped student's personal data (OD-19) —
-- preconditions, what is removed, what stays, frozen record, teacher only.
-- No new table (students / profiles / storage are covered by 010 and 020).
begin;
create extension if not exists pgtap with schema extensions;

select plan(30);

-- Fixtures (owner). Prefix fd… / ed….
insert into auth.users (id, email, raw_user_meta_data) values
  ('fd111111-1111-4111-8111-111111111111', 't10@test.local', '{"display_name":"Cô"}'),
  ('fd222222-2222-4222-8222-222222222222', 'c10@test.local', '{"display_name":"C"}'),
  ('fd333333-3333-4333-8333-333333333333', 'f10@test.local', '{"display_name":"F"}');
update public.profiles set role = 'teacher' where id = 'fd111111-1111-4111-8111-111111111111';
insert into public.students (id, profile_id, full_name, email, phone, date_of_birth, notes) values
  -- C: login, stopped, withdrawn, paid tuition, avatar → erasable
  ('eda00000-0000-4000-8000-00000000000c', 'fd222222-2222-4222-8222-222222222222', 'Nguyễn Văn C', 'c10@test.local', '+84900000001', '2000-01-01', 'ghi chú riêng'),
  -- D: no login, stopped, still active in a class
  ('eda00000-0000-4000-8000-00000000000d', null, 'Trần Thị D', null, '+84900000002', null, null),
  -- E: no login, stopped, withdrawn, unpaid tuition
  ('eda00000-0000-4000-8000-00000000000e', null, 'Lê Văn E', 'e10@test.local', null, null, null),
  -- F: login, still active
  ('eda00000-0000-4000-8000-00000000000f', 'fd333333-3333-4333-8333-333333333333', 'Phạm Thị F', 'f10@test.local', null, null, null);
insert into public.classes (id, code, name) values ('edc00000-0000-4000-8000-000000000001', 'ER-1', 'Lớp xoá');
update public.classes set status = 'open' where id = 'edc00000-0000-4000-8000-000000000001';
insert into public.enrollment_requests (id, student_id, class_id, status, note, decided_at) values
  ('edf00000-0000-4000-8000-00000000000c', 'eda00000-0000-4000-8000-00000000000c', 'edc00000-0000-4000-8000-000000000001', 'rejected', 'em ở quận 3, số nhà 12', now());
insert into public.enrollments (id, student_id, class_id, source, start_date, status, end_date, withdrawn_at, withdraw_reason) values
  ('ede00000-0000-4000-8000-00000000000c', 'eda00000-0000-4000-8000-00000000000c', 'edc00000-0000-4000-8000-000000000001', 'direct', '2026-01-01', 'withdrawn', '2026-02-28', now(), 'chuyển nhà'),
  ('ede00000-0000-4000-8000-00000000000e', 'eda00000-0000-4000-8000-00000000000e', 'edc00000-0000-4000-8000-000000000001', 'direct', '2026-01-01', 'withdrawn', '2026-01-31', now(), null);
insert into public.enrollments (id, student_id, class_id, source, start_date) values
  ('ede00000-0000-4000-8000-00000000000d', 'eda00000-0000-4000-8000-00000000000d', 'edc00000-0000-4000-8000-000000000001', 'direct', '2026-01-01');
insert into public.monthly_tuitions (id, enrollment_id, billing_month, amount_due, fee_basis) values
  ('ed700000-0000-4000-8000-00000000000c', 'ede00000-0000-4000-8000-00000000000c', '2026-01-01', 1000000, 'manual'),
  ('ed700000-0000-4000-8000-00000000000e', 'ede00000-0000-4000-8000-00000000000e', '2026-01-01', 1000000, 'manual');
insert into public.payments (monthly_tuition_id, amount, paid_on, method) values
  ('ed700000-0000-4000-8000-00000000000c', 1000000, '2026-01-05', 'cash');
update public.enrollments set withdraw_reason = 'chuyển nhà, sang Đà Nẵng'
 where id = 'ede00000-0000-4000-8000-00000000000c'; -- an audited change that carries the text
insert into storage.objects (bucket_id, name) values
  ('avatars', 'fd222222-2222-4222-8222-222222222222/44444444-4444-4444-8444-444444444444.png');
update public.profiles
   set avatar_path = 'fd222222-2222-4222-8222-222222222222/44444444-4444-4444-8444-444444444444.png',
       phone = '+84900000001', status = 'inactive'
 where id = 'fd222222-2222-4222-8222-222222222222';
update public.students set status = 'inactive' where id::text in (
  'eda00000-0000-4000-8000-00000000000c', 'eda00000-0000-4000-8000-00000000000d', 'eda00000-0000-4000-8000-00000000000e');

-- ---------------------------------------------------------------------------
-- 1–3: who may call it
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select * from public.erase_student_data('eda00000-0000-4000-8000-00000000000c') $$,
  '42501', null, 'anon cannot call erase_student_data');
reset role;
select set_config('request.jwt.claims', '{"sub":"fd333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.erase_student_data('eda00000-0000-4000-8000-00000000000c') $$,
  '42501', null, 'a student cannot erase anyone');
-- storage.protect_delete blocks direct SQL deletes unless this is set; RLS still decides.
select set_config('storage.allow_delete_query', 'true', true);
delete from storage.objects where bucket_id = 'avatars' and name like 'fd222222%';
reset role;
select is((select count(*)::int from storage.objects where name like 'fd222222-2222-4222-8222-222222222222/%'),
  1, 'a student cannot delete another student''s avatar');

-- ---------------------------------------------------------------------------
-- 4–7: preconditions (teacher)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"fd111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$ select * from public.erase_student_data('eda00000-0000-4000-8000-00000000000f') $$,
  '22023', null, 'an active student must be stopped first');
select throws_ok($$ select * from public.erase_student_data('eda00000-0000-4000-8000-00000000000d') $$,
  'JC020', null, 'a student still in a class cannot be erased');
select throws_ok($$ select * from public.erase_student_data('eda00000-0000-4000-8000-00000000000e') $$,
  'JC021', null, 'a student with unpaid tuition cannot be erased');
select throws_ok($$ select * from public.erase_student_data('eda00000-0000-4000-8000-0000000000ff') $$,
  'P0002', null, 'unknown student');
select throws_ok($$ update public.students set anonymized_at = now() where id = 'eda00000-0000-4000-8000-00000000000c' $$,
  '42501', null, 'the erased mark is set only by erase_student_data');

-- ---------------------------------------------------------------------------
-- 9–10: erase C
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select profile_id, avatar_path from public.erase_student_data('eda00000-0000-4000-8000-00000000000c') $$,
  $$ values ('fd222222-2222-4222-8222-222222222222'::uuid,
             'fd222222-2222-4222-8222-222222222222/44444444-4444-4444-8444-444444444444.png'::text) $$,
  'returns the login and the avatar to remove');
select lives_ok($$ delete from storage.objects where bucket_id = 'avatars' and name = 'fd222222-2222-4222-8222-222222222222/44444444-4444-4444-8444-444444444444.png' $$,
  'the teacher may delete the avatar file');
reset role;

-- ---------------------------------------------------------------------------
-- 11–22: effects (owner)
-- ---------------------------------------------------------------------------
select is((select full_name from public.students where id = 'eda00000-0000-4000-8000-00000000000c'),
  'Học viên đã xoá EDA000', 'name replaced by a placeholder');
select ok((select email is null and phone is null and date_of_birth is null and notes is null
           from public.students where id = 'eda00000-0000-4000-8000-00000000000c'),
  'e-mail, phone, birth date and notes removed');
select isnt((select anonymized_at from public.students where id = 'eda00000-0000-4000-8000-00000000000c'),
  null, 'record marked as erased');
select is((select display_name from public.profiles where id = 'fd222222-2222-4222-8222-222222222222'),
  'Học viên đã xoá EDA000', 'login display name replaced');
select ok((select phone is null and avatar_path is null and status = 'inactive'
           from public.profiles where id = 'fd222222-2222-4222-8222-222222222222'),
  'login phone and avatar removed, still locked');
select is((select count(*)::int from storage.objects where name like 'fd222222-2222-4222-8222-222222222222/%'),
  0, 'avatar file gone');
select is((select note from public.enrollment_requests where id = 'edf00000-0000-4000-8000-00000000000c'),
  null, 'request note removed');
select is((select withdraw_reason from public.enrollments where id = 'ede00000-0000-4000-8000-00000000000c'),
  null, 'withdrawal reason removed');
select is((select count(*)::int from public.audit_logs
           where record_id in ('edf00000-0000-4000-8000-00000000000c', 'ede00000-0000-4000-8000-00000000000c')
             and (old_data::text like '%quận 3%' or new_data::text like '%quận 3%'
                  or old_data::text like '%chuyển nhà%' or new_data::text like '%chuyển nhà%')),
  0, 'the same text removed from the audit trail');
select ok((select count(*) from public.audit_logs
           where record_id = 'ede00000-0000-4000-8000-00000000000c') > 0,
  'audit rows themselves are kept');
select is((select count(*)::int from public.monthly_tuitions t join public.payments p on p.monthly_tuition_id = t.id
           where t.id = 'ed700000-0000-4000-8000-00000000000c' and p.voided_at is null and p.amount = 1000000),
  1, 'tuition and payment kept (totals unchanged)');
select is((select count(*)::int from public.audit_logs
           where table_name = 'students' and record_id = 'eda00000-0000-4000-8000-00000000000c'
             and reason = 'personal data erased (OD-19)' and actor_id = 'fd111111-1111-4111-8111-111111111111'),
  1, 'the erasure itself is audited');

-- ---------------------------------------------------------------------------
-- 23–28: frozen afterwards (teacher)
-- ---------------------------------------------------------------------------
set local role authenticated;
select throws_ok($$ update public.students set full_name = 'Lại tên cũ' where id = 'eda00000-0000-4000-8000-00000000000c' $$,
  '55000', null, 'an erased record cannot be edited');
select throws_ok($$ update public.students set status = 'active' where id = 'eda00000-0000-4000-8000-00000000000c' $$,
  '55000', null, 'an erased record cannot be resumed');
select throws_ok($$ update public.profiles set status = 'active' where id = 'fd222222-2222-4222-8222-222222222222' $$,
  '55000', null, 'an erased login cannot be unlocked');
select results_eq(
  $$ select profile_id, avatar_path from public.erase_student_data('eda00000-0000-4000-8000-00000000000c') $$,
  $$ values ('fd222222-2222-4222-8222-222222222222'::uuid, null::text) $$,
  're-running is harmless and returns the login again (retry)');
select is((select full_name from public.students where id = 'eda00000-0000-4000-8000-00000000000c'),
  'Học viên đã xoá EDA000', 'teacher still sees the anonymized record');
select lives_ok($$ update public.students set notes = 'x' where id = 'eda00000-0000-4000-8000-00000000000f' $$,
  'other students are still editable');
reset role;

-- ---------------------------------------------------------------------------
-- 29–30: owner-side guard is not in the way of maintenance; D untouched
-- ---------------------------------------------------------------------------
select is((select full_name from public.students where id = 'eda00000-0000-4000-8000-00000000000d'),
  'Trần Thị D', 'a refused erasure changes nothing');
select is((select full_name from public.students where id = 'eda00000-0000-4000-8000-00000000000e'),
  'Lê Văn E', 'a refused erasure changes nothing (tuition)');

select * from finish();
rollback;
