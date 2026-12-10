-- The teacher sets her own avatar (10-Dec-2026): same bucket and RPC as
-- students, own folder only. Identities as in 010 (see README).
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

insert into auth.users (id, email, raw_user_meta_data) values
  ('af111111-1111-4111-8111-111111111111', 't17@test.local', '{"display_name":"Cô"}'),
  ('af222222-2222-4222-8222-222222222222', 'a17@test.local', '{"display_name":"A"}'),
  ('af333333-3333-4333-8333-333333333333', 'i17@test.local', '{"display_name":"I"}');
update public.profiles set role = 'teacher' where id = 'af111111-1111-4111-8111-111111111111';
-- An inactive second teacher account must not write either.
update public.profiles set role = 'teacher', status = 'inactive'
  where id = 'af333333-3333-4333-8333-333333333333';
insert into public.students (id, profile_id, full_name, email) values
  ('ef200000-0000-4000-8000-00000000000a', 'af222222-2222-4222-8222-222222222222', 'A', 'a17@test.local');

insert into storage.objects (bucket_id, name) values
  ('avatars', 'af222222-2222-4222-8222-222222222222/11111111-1111-4111-8111-111111111111.png');

-- Teacher
set local role authenticated;
set local request.jwt.claims = '{"sub":"af111111-1111-4111-8111-111111111111","role":"authenticated"}';

select lives_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'af111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.png') $$,
  'teacher uploads into her own avatar folder');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'af222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.png') $$,
  '42501', null, 'teacher cannot upload into a student folder');
select throws_ok($$ select public.set_my_avatar('af222222-2222-4222-8222-222222222222/11111111-1111-4111-8111-111111111111.png') $$,
  '42501', null, 'teacher cannot point her avatar at a student file');
select throws_ok($$ select public.set_my_avatar('af111111-1111-4111-8111-111111111111/44444444-4444-4444-8444-444444444444.png') $$,
  '22023', null, 'teacher cannot point her avatar at a missing file');
select is(public.set_my_avatar('af111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.png'),
  null, 'teacher sets her avatar (no previous one)');
select is((select avatar_path from public.profiles where id = 'af111111-1111-4111-8111-111111111111'),
  'af111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.png', 'profile now points at the file');
select is(public.set_my_avatar(null),
  'af111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.png', 'clearing returns the previous path');

-- Inactive teacher account
set local request.jwt.claims = '{"sub":"af333333-3333-4333-8333-333333333333","role":"authenticated"}';
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatars', 'af333333-3333-4333-8333-333333333333/55555555-5555-4555-8555-555555555555.png') $$,
  '42501', null, 'inactive teacher cannot upload an avatar');

-- anon
reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$ select public.set_my_avatar(null) $$, '42501', null, 'anon cannot call set_my_avatar');
reset role;

select * from finish();
