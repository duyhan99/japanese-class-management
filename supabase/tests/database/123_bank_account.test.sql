-- Phase 10: bank account for the tuition QR (OD-41) — set_bank_account()
-- validation, teacher only, students never read it.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

-- Users cc…: teacher, student A, inactive I.
insert into auth.users (id, email, raw_user_meta_data) values
  ('cc111111-1111-4111-8111-111111111111', 't15@test.local', '{"display_name":"Cô"}'),
  ('cc222222-2222-4222-8222-222222222222', 'a15@test.local', '{"display_name":"A"}'),
  ('cc444444-4444-4444-8444-444444444444', 'i15@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'cc111111-1111-4111-8111-111111111111';
update public.profiles set status = 'inactive' where id = 'cc444444-4444-4444-8444-444444444444';
insert into public.students (profile_id, full_name, email) values
  ('cc222222-2222-4222-8222-222222222222', 'A', 'a15@test.local');

-- teacher
set local role authenticated;
set local request.jwt.claims = '{"sub":"cc111111-1111-4111-8111-111111111111","role":"authenticated"}';
select lives_ok($$ select public.set_bank_account('970436', '0123456789', 'NGUYEN THI HUE') $$,
  'teacher sets the bank account');
select ok((select bank_bin = '970436' and bank_account = '0123456789' and bank_holder = 'NGUYEN THI HUE'
           from public.app_settings where id = 1), 'teacher reads it back');
select throws_ok($$ select public.set_bank_account('97043', '0123456789', 'NGUYEN THI HUE') $$,
  '22023', null, 'the BIN has six digits');
select throws_ok($$ select public.set_bank_account('970436', '0123-456', 'NGUYEN THI HUE') $$,
  '22023', null, 'the account number is letters and digits only');
select throws_ok($$ select public.set_bank_account('970436', '0123456789', 'Nguyễn Thị Huế') $$,
  '22023', null, 'the holder is in capitals without accents');
select throws_ok($$ select public.set_bank_account('970436', null, 'NGUYEN THI HUE') $$,
  '22023', null, 'all three fields or none');
select throws_ok($$ update public.app_settings set bank_account = '999999' $$,
  '42501', null, 'the table is changed only through the function');

-- student A, inactive, anon
set local request.jwt.claims = '{"sub":"cc222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.app_settings), 0, 'a student cannot read the bank account');
select throws_ok($$ select public.set_bank_account('970436', '1111', 'A B') $$,
  '42501', null, 'a student cannot set it');
set local request.jwt.claims = '{"sub":"cc444444-4444-4444-8444-444444444444","role":"authenticated"}';
select throws_ok($$ select public.set_bank_account('970436', '1111', 'A B') $$,
  '42501', null, 'an inactive user cannot set it');
reset role;
set local role anon;
select throws_ok($$ select public.set_bank_account('970436', '1111', 'A B') $$,
  '42501', null, 'anon cannot set it');

-- teacher clears it
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"cc111111-1111-4111-8111-111111111111","role":"authenticated"}';
select public.set_bank_account(null, null, null);
select ok((select bank_bin is null and bank_account is null and bank_holder is null
           from public.app_settings where id = 1), 'teacher clears the bank account');

select * from finish();
rollback;
