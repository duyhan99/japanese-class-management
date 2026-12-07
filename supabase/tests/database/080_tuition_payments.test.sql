-- Phase 7: monthly tuition and payments — generation (AC7.1, OD-01, OD-02),
-- fee snapshot (AC7.2), full payment only (AC7.3, OD-38), append-only payments
-- (AC7.5), waive / adjust rules, teacher-only access (AC7.6, OD-36).
-- rls-matrix: monthly_tuitions
-- rls-matrix: payments
-- rls-matrix: app_settings
begin;
create extension if not exists pgtap with schema extensions;

select plan(57);

-- Fixtures (owner). Prefix fb… / eb…. Months in 2026 (always inside the
-- allowed window). Jan 2026 Mondays: 5, 12, 19, 26.
insert into auth.users (id, email, raw_user_meta_data) values
  ('fb111111-1111-4111-8111-111111111111', 't9@test.local', '{"display_name":"Cô"}'),
  ('fb222222-2222-4222-8222-222222222222', 'a9@test.local', '{"display_name":"A"}'),
  ('fb333333-3333-4333-8333-333333333333', 'b9@test.local', '{"display_name":"B"}'),
  ('fb444444-4444-4444-8444-444444444444', 'i9@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'fb111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'fb444444-4444-4444-8444-444444444444';
insert into public.students (id, profile_id, full_name, email) values
  ('eba00000-0000-4000-8000-00000000000a', 'fb222222-2222-4222-8222-222222222222', 'A', 'a9@test.local'),
  ('eba00000-0000-4000-8000-00000000000b', 'fb333333-3333-4333-8333-333333333333', 'B', 'b9@test.local'),
  ('eba00000-0000-4000-8000-00000000000e', 'fb444444-4444-4444-8444-444444444444', 'I', 'i9@test.local');
insert into public.locations (id, name) values ('ebbbbbbb-0000-4000-8000-00000000000b', 'Phòng EB');
insert into public.classes (id, code, name) values
  ('ebc00000-0000-4000-8000-000000000001', 'TU-1', 'Có học phí'),
  ('ebc00000-0000-4000-8000-000000000002', 'TU-2', 'Chưa có học phí');
update public.classes set status = 'open' where id::text like 'ebc00000-%';
insert into public.class_fees (class_id, monthly_fee, effective_from) values
  ('ebc00000-0000-4000-8000-000000000001', 1200000, '2026-01-01');

-- A in TU-1 and TU-2 from 01/01; B in TU-1 from 13/01 (mid-month, OD-01).
insert into public.enrollments (id, student_id, class_id, source, start_date) values
  ('ebe00000-0000-4000-8000-0000000000a1', 'eba00000-0000-4000-8000-00000000000a', 'ebc00000-0000-4000-8000-000000000001', 'direct', '2026-01-01'),
  ('ebe00000-0000-4000-8000-0000000000a2', 'eba00000-0000-4000-8000-00000000000a', 'ebc00000-0000-4000-8000-000000000002', 'direct', '2026-01-01'),
  ('ebe00000-0000-4000-8000-0000000000b1', 'eba00000-0000-4000-8000-00000000000b', 'ebc00000-0000-4000-8000-000000000001', 'direct', '2026-01-13');
-- TU-1 sessions: four Mondays in Jan 2026; B can attend 2 of them (19, 26).
insert into public.lesson_sessions (class_id, start_at, end_at, location_id)
select 'ebc00000-0000-4000-8000-000000000001', d + time '07:00', d + time '08:00', 'ebbbbbbb-0000-4000-8000-00000000000b'
from unnest(array[date '2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26']) as d;

-- ---------------------------------------------------------------------------
-- 1–4: table constraints (owner)
-- ---------------------------------------------------------------------------
select throws_ok($$ insert into public.monthly_tuitions (enrollment_id, billing_month, amount_due, fee_basis) values ('ebe00000-0000-4000-8000-0000000000a1', '2026-02-15', 1, 'manual') $$,
  '23514', null, 'billing month is the first day of a month (BR-FEE-10)');
select throws_ok($$ insert into public.monthly_tuitions (enrollment_id, billing_month, amount_due, fee_basis) values ('ebe00000-0000-4000-8000-0000000000a1', '2026-02-01', -1, 'manual') $$,
  '23514', null, 'amount due is not negative');
select throws_ok($$ insert into public.monthly_tuitions (enrollment_id, billing_month, amount_due, fee_basis, is_waived) values ('ebe00000-0000-4000-8000-0000000000a1', '2026-02-01', 1, 'manual', true) $$,
  '23514', null, 'a waived record needs a reason');
select throws_ok($$ insert into public.monthly_tuitions (enrollment_id, billing_month, amount_due, fee_basis) values ('ebe00000-0000-4000-8000-0000000000b1', '2025-12-01', 1, 'manual') $$,
  '22023', null, 'no tuition for a month before the enrollment (BR-FEE-17)');

-- ---------------------------------------------------------------------------
-- Teacher
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb111111-1111-4111-8111-111111111111","role":"authenticated"}';

-- 5–12: generation (OD-02, AC7.1, OD-01)
select is((select string_agg(class_code || ' ' || student_name || ' ' || coalesce(amount_due::text, '-') || ' ' || result, ', ' order by class_code, student_name)
           from public.generate_monthly_tuition('2026-01-01', null, true) where class_code like 'TU-%'),
  'TU-1 A 1200000 created, TU-1 B 600000 created, TU-2 A - no_fee',
  'preview: full fee, prorated mid-month start, class without a fee');
select is((select count(*)::int from public.monthly_tuitions t join public.enrollments e on e.id = t.enrollment_id where e.class_id::text like 'ebc00000-%'), 0,
  'the preview creates nothing');
select is((select count(*)::int from public.generate_monthly_tuition('2026-01-01', 'ebc00000-0000-4000-8000-000000000001', false) where result = 'created'), 2,
  'generation for one class creates its records');
select is((select count(*)::int from public.generate_monthly_tuition('2026-01-01', 'ebc00000-0000-4000-8000-000000000001', false) where result = 'exists'), 2,
  'running it again creates no duplicates (AC7.1)');
select is((select fee_basis::text || '|' || calc_note || '|' || amount_due from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1'),
  'prorated|2/4 buổi|600000', 'mid-month start: suggested amount prorated by sessions left (OD-01)');
select is((select due_date from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1'),
  '2026-01-10'::date, 'due date = the configured day (10) of the month (OD-23)');
select throws_ok($$ select * from public.generate_monthly_tuition('2026-01-15', null, true) $$,
  '22023', null, 'billing month must be the first day');
select throws_ok(format('select * from public.generate_monthly_tuition(%L, null, true)', (date_trunc('month', app.business_today()) + interval '13 months')::date),
  '22023', null, 'no more than 12 months ahead');

-- 13: AC7.2 — a later fee change does not touch existing tuition
reset role;
insert into public.class_fees (class_id, monthly_fee, effective_from) values ('ebc00000-0000-4000-8000-000000000001', 2000000, '2026-01-20');
set local role authenticated;
select is((select amount_due from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1' and billing_month = '2026-01-01'),
  1200000::bigint, 'a new class fee never changes existing tuition (AC7.2)');

-- 14–18: single record
select throws_ok($$ select public.create_monthly_tuition('ebe00000-0000-4000-8000-0000000000a2', '2026-01-01') $$,
  'JC010', null, 'no fee and no amount: refused');
select lives_ok($$ select public.create_monthly_tuition('ebe00000-0000-4000-8000-0000000000a2', '2026-01-01', 500000, 'Học phí riêng') $$,
  'teacher creates one record with an amount');
select is((select fee_basis::text || '|' || calc_note from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000a2'),
  'manual|Học phí riêng', 'an amount typed by the teacher is "manual"');
select throws_ok($$ select public.create_monthly_tuition('ebe00000-0000-4000-8000-0000000000a2', '2026-01-01', 1) $$,
  '23505', null, 'one record per enrollment and month (PBR-FEE-02)');
select public.create_monthly_tuition('ebe00000-0000-4000-8000-0000000000a1', '2026-02-01');
select is((select amount_due from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1' and billing_month = '2026-02-01'),
  2000000::bigint, 'February uses the fee in force then');

-- 19–28: payments (OD-38, AC7.3, AC7.5)
select lives_ok($$ select public.record_payment((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1' and billing_month = '2026-01-01'), '2026-01-08', 'bank_transfer', 'CK 123') $$,
  'teacher records a payment');
select is((select p.amount from public.payments p join public.monthly_tuitions t on t.id = p.monthly_tuition_id where t.enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1' and t.billing_month = '2026-01-01'),
  1200000::bigint, 'the payment is the amount due, in full');
select throws_ok($$ select public.record_payment((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1' and billing_month = '2026-01-01'), '2026-01-09', 'cash') $$,
  'JC011', null, 'a second payment is refused (AC7.3)');
select throws_ok($$ select public.adjust_tuition((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1' and billing_month = '2026-01-01'), 1000000, '2026-01-10', 'giảm') $$,
  'JC011', null, 'the amount of a paid record cannot change');
select throws_ok($$ select public.waive_tuition((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1' and billing_month = '2026-01-01'), 'miễn') $$,
  'JC011', null, 'a paid record cannot be waived');
select throws_ok($$ select public.record_payment((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1'), app.business_today() + 1, 'cash') $$,
  '22023', null, 'no payment dated in the future');
select throws_ok($$ select public.void_payment((select p.id from public.payments p join public.monthly_tuitions t on t.id = p.monthly_tuition_id where t.enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1'), '  ') $$,
  '22023', null, 'voiding needs a reason');
select lives_ok($$ select public.void_payment((select p.id from public.payments p join public.monthly_tuitions t on t.id = p.monthly_tuition_id where t.enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1'), 'Ghi nhầm') $$,
  'teacher voids a payment with a reason');
select lives_ok($$ select public.record_payment((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1' and billing_month = '2026-01-01'), '2026-01-09', 'cash') $$,
  'after a void the payment can be recorded again');
select is((select string_agg(coalesce(void_reason, 'valid'), ',' order by recorded_at, voided_at nulls last) from public.payments p join public.monthly_tuitions t on t.id = p.monthly_tuition_id where t.enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1'),
  'Ghi nhầm,valid', 'the voided payment stays, with its reason (AC7.5)');

-- 29–35: waive and adjust
select throws_ok($$ select public.waive_tuition((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1'), null) $$,
  '22023', null, 'waiving needs a reason');
select lives_ok($$ select public.waive_tuition((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1'), 'Học bổng') $$,
  'teacher waives a record');
select throws_ok($$ select public.record_payment((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1'), '2026-01-20', 'cash') $$,
  'JC012', null, 'a waived record takes no payment');
select lives_ok($$ select public.unwaive_tuition((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1'), 'Nhầm') $$,
  'teacher undoes a waiver with a reason');
select lives_ok($$ select public.adjust_tuition((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1'), 700000, '2026-01-20', 'Cô quyết định') $$,
  'teacher adjusts the amount with a reason (OD-01, OD-05)');
select is((select fee_basis::text || '|' || calc_note || '|' || amount_due || '|' || due_date from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1'),
  'manual|Cô quyết định|700000|2026-01-20', 'adjusted amount, basis and due date are stored');
select throws_ok($$ select public.adjust_tuition((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1'), 1000000001, null, 'quá lớn') $$,
  '23514', null, 'amount above the limit is refused');

-- 36–38: zero amount, due day, audit
select lives_ok($$ select public.adjust_tuition((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000a2'), 0, null, 'Tháng miễn phí') $$,
  'an amount of 0 is allowed');
select throws_ok($$ select public.record_payment((select id from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000a2'), '2026-01-20', 'cash') $$,
  '22023', null, 'nothing to pay on a 0 record (it is Paid)');
select ok((select count(*) from public.audit_logs where table_name in ('monthly_tuitions', 'payments') and reason in ('Ghi nhầm', 'Học bổng', 'Cô quyết định')) >= 3,
  'tuition and payment changes are audited with their reason');

-- 39–41: settings and enrollment deletion
select throws_ok($$ select public.set_tuition_due_day(0::smallint) $$, '22023', null, 'due day is 1–28');
select lives_ok($$ select public.set_tuition_due_day(15::smallint) $$, 'teacher changes the due day');
select throws_ok($$ select public.delete_enrollment_mistake('ebe00000-0000-4000-8000-0000000000a1') $$,
  'JC003', null, 'an enrollment with tuition cannot be deleted as a mistake');

-- 42–45: no direct writes, even for the teacher
select throws_ok($$ insert into public.payments (monthly_tuition_id, amount, paid_on, method) select id, amount_due, '2026-01-20', 'cash' from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1' $$,
  '42501', null, 'teacher cannot insert a payment directly');
select throws_ok($$ update public.payments set note = 'x' $$, '42501', null, 'teacher cannot update payments directly');
select throws_ok($$ delete from public.monthly_tuitions $$, '42501', null, 'teacher cannot delete tuition');
select throws_ok($$ update public.app_settings set tuition_due_day = 3 $$, '42501', null, 'settings change only through the function');

-- ---------------------------------------------------------------------------
-- 46–49: owner-level guards (whoever writes)
-- ---------------------------------------------------------------------------
reset role;
select throws_ok($$ insert into public.payments (monthly_tuition_id, amount, paid_on, method) select id, amount_due - 1, '2026-01-20', 'cash' from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1' $$,
  '22023', null, 'payment of due − 1 is refused (OD-38)');
select throws_ok($$ insert into public.payments (monthly_tuition_id, amount, paid_on, method) select id, amount_due + 1, '2026-01-20', 'cash' from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1' $$,
  '22023', null, 'payment of due + 1 is refused (OD-38)');
select throws_ok($$ update public.payments set amount = 1 where voided_at is null and monthly_tuition_id in (select t.id from public.monthly_tuitions t where t.enrollment_id = 'ebe00000-0000-4000-8000-0000000000a1') $$,
  '55000', null, 'payments are append-only (AC7.5)');
select throws_ok($$ delete from public.monthly_tuitions where enrollment_id = 'ebe00000-0000-4000-8000-0000000000b1' $$,
  '55000', null, 'tuition is never deleted');

-- ---------------------------------------------------------------------------
-- 50–57: students, inactive user, anon (AC7.6, OD-36)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"fb222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.monthly_tuitions) + (select count(*)::int from public.payments) + (select count(*)::int from public.app_settings), 0,
  'student A reads no tuition, payment or settings row, not even their own (OD-36)');
select throws_ok($$ select public.record_payment((select id from public.monthly_tuitions limit 1), app.business_today(), 'cash') $$,
  '42501', null, 'student A cannot record a payment');
select throws_ok($$ select * from public.generate_monthly_tuition('2026-01-01', null, true) $$,
  '42501', null, 'student A cannot preview tuition');

set local request.jwt.claims = '{"sub":"fb333333-3333-4333-8333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.monthly_tuitions) + (select count(*)::int from public.payments), 0,
  'student B reads nothing');
select throws_ok($$ select public.void_payment('00000000-0000-4000-8000-000000000000', 'x') $$,
  '42501', null, 'student B cannot void a payment');

set local request.jwt.claims = '{"sub":"fb444444-4444-4444-8444-444444444444","role":"authenticated"}';
select is((select count(*)::int from public.monthly_tuitions) + (select count(*)::int from public.payments), 0,
  'inactive user reads nothing');

reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select count(*) from public.monthly_tuitions $$, '42501', null, 'anon cannot read tuition');
select throws_ok($$ select count(*) from public.payments $$, '42501', null, 'anon cannot read payments');

select * from finish();
rollback;
