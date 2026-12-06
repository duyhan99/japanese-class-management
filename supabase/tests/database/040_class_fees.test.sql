-- Phase 3c: effective-dated class fees (AC3.3), teacher only (OD-36), RLS matrix.
-- rls-matrix: class_fees
begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

-- Fixtures (owner). Prefix f7… / e7….
insert into auth.users (id, email, raw_user_meta_data) values
  ('f7111111-1111-4111-8111-111111111111', 't5@test.local', '{"display_name":"Cô"}'),
  ('f7222222-2222-4222-8222-222222222222', 'a5@test.local', '{"display_name":"A"}'),
  ('f7333333-3333-4333-8333-333333333333', 'b5@test.local', '{"display_name":"B"}'),
  ('f7444444-4444-4444-8444-444444444444', 'i5@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'f7111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'f7444444-4444-4444-8444-444444444444';
insert into public.students (profile_id, full_name, email) values
  ('f7222222-2222-4222-8222-222222222222', 'A', 'a5@test.local'),
  ('f7333333-3333-4333-8333-333333333333', 'B', 'b5@test.local'),
  ('f7444444-4444-4444-8444-444444444444', 'I', 'i5@test.local');

insert into public.classes (id, code, name) values
  ('e7cccccc-0000-4000-8000-00000000000c', 'FEE-01', 'Lớp học phí'),
  ('e7dddddd-0000-4000-8000-00000000000d', 'FEE-ARCH', 'Lớp lưu trữ'),
  ('e7eeeeee-0000-4000-8000-00000000000e', 'FEE-DRAFT', 'Nháp có học phí');
update public.classes set status = 'closed' where id = 'e7dddddd-0000-4000-8000-00000000000d';
update public.classes set status = 'archived' where id = 'e7dddddd-0000-4000-8000-00000000000d';

-- Current fee since 30 days ago; a raise from 30 days ahead.
insert into public.class_fees (id, class_id, monthly_fee, effective_from) values
  ('e7f00001-0000-4000-8000-000000000001', 'e7cccccc-0000-4000-8000-00000000000c', 1200000, app.business_today() - 30),
  ('e7f00002-0000-4000-8000-000000000002', 'e7cccccc-0000-4000-8000-00000000000c', 1500000, app.business_today() + 30);

-- ---------------------------------------------------------------------------
-- 1–9: constraints and the fee-on-date function (owner)
-- ---------------------------------------------------------------------------
select is(app.class_fee_on('e7cccccc-0000-4000-8000-00000000000c', app.business_today()), 1200000::bigint,
  'a future fee does not change the current fee (AC3.3)');
select is(app.class_fee_on('e7cccccc-0000-4000-8000-00000000000c', app.business_today() + 30), 1500000::bigint,
  'the new fee applies from its effective date');
select is(app.class_fee_on('e7cccccc-0000-4000-8000-00000000000c', app.business_today() - 31), null::bigint,
  'no fee before the first effective date');
select throws_ok($$ insert into public.class_fees (class_id, monthly_fee, effective_from) values ('e7cccccc-0000-4000-8000-00000000000c', 1300000, app.business_today() + 30) $$,
  '23505', null, 'one fee per class per effective date');
select throws_ok($$ insert into public.class_fees (class_id, monthly_fee, effective_from) values ('e7cccccc-0000-4000-8000-00000000000c', -1, current_date + 100) $$,
  '23514', null, 'negative fee rejected');
select throws_ok($$ insert into public.class_fees (class_id, monthly_fee, effective_from) values ('e7cccccc-0000-4000-8000-00000000000c', 100000001, current_date + 100) $$,
  '23514', null, 'fee above 100,000,000 VND rejected');
select lives_ok($$ insert into public.class_fees (class_id, monthly_fee, effective_from) values ('e7cccccc-0000-4000-8000-00000000000c', 0, current_date + 200) $$,
  'a fee of 0 (free) is allowed');
select throws_ok($$ insert into public.class_fees (class_id, monthly_fee, effective_from) values ('e7dddddd-0000-4000-8000-00000000000d', 1000000, current_date) $$,
  '55000', null, 'no fee can be added to an archived class');
select is(app.business_today(), (now() at time zone 'Asia/Ho_Chi_Minh')::date, 'business_today() uses Asia/Ho_Chi_Minh');

-- ---------------------------------------------------------------------------
-- Teacher
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"f7111111-1111-4111-8111-111111111111","role":"authenticated"}';

-- 10–16
select is((select count(*)::int from public.class_fees where class_id = 'e7cccccc-0000-4000-8000-00000000000c'), 3,
  'teacher reads the fee history');
select lives_ok($$ insert into public.class_fees (class_id, monthly_fee, effective_from, note) values ('e7eeeeee-0000-4000-8000-00000000000e', 900000, app.business_today(), 'khai giảng') $$,
  'teacher adds a fee');
select throws_ok($$ update public.class_fees set monthly_fee = 1 where id = 'e7f00001-0000-4000-8000-000000000001' $$,
  '42501', null, 'fees are append-only (no UPDATE)');
select is_empty($$ delete from public.class_fees where id = 'e7f00001-0000-4000-8000-000000000001' returning 1 $$,
  'a fee already in force cannot be deleted');
select isnt_empty($$ delete from public.class_fees where id = 'e7f00002-0000-4000-8000-000000000002' returning 1 $$,
  'a fee not yet in force can be deleted (correct a mistake)');
select isnt_empty($$ delete from public.classes where id = 'e7eeeeee-0000-4000-8000-00000000000e' returning 1 $$,
  'deleting a draft class removes its fees too');
select is((select count(*)::int from public.class_fees where class_id = 'e7eeeeee-0000-4000-8000-00000000000e'), 0,
  'no fee rows left for the deleted draft');

-- ---------------------------------------------------------------------------
-- Students and inactive user: no access (OD-36)
-- ---------------------------------------------------------------------------
-- 17–19: student A
set local request.jwt.claims = '{"sub":"f7222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.class_fees), 0, 'student A reads no fees (OD-36)');
select throws_ok($$ insert into public.class_fees (class_id, monthly_fee, effective_from) values ('e7cccccc-0000-4000-8000-00000000000c', 1, current_date + 300) $$,
  '42501', null, 'student A cannot add a fee');
select is(app.class_fee_on('e7cccccc-0000-4000-8000-00000000000c', app.business_today()), null::bigint,
  'class_fee_on() reveals nothing to a student');

-- 20–21: student B
set local request.jwt.claims = '{"sub":"f7333333-3333-4333-8333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.class_fees), 0, 'student B reads no fees');
select is_empty($$ delete from public.class_fees returning 1 $$, 'student B deletes nothing');

-- 22–23: inactive user
set local request.jwt.claims = '{"sub":"f7444444-4444-4444-8444-444444444444","role":"authenticated"}';
select is((select count(*)::int from public.class_fees), 0, 'inactive user reads no fees');
select throws_ok($$ insert into public.class_fees (class_id, monthly_fee, effective_from) values ('e7cccccc-0000-4000-8000-00000000000c', 1, current_date + 301) $$,
  '42501', null, 'inactive user cannot add a fee');

-- 24–26: anon
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select count(*) from public.class_fees $$, '42501', null, 'anon cannot read fees');
select throws_ok($$ insert into public.class_fees (class_id, monthly_fee, effective_from) values ('e7cccccc-0000-4000-8000-00000000000c', 1, current_date + 302) $$,
  '42501', null, 'anon cannot add a fee');
select throws_ok($$ select app.class_fee_on('e7cccccc-0000-4000-8000-00000000000c', current_date) $$,
  '42501', null, 'anon cannot call class_fee_on()');

select * from finish();
rollback;
