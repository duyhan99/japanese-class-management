-- Local development / test seed only. NEVER production data (DEVELOPMENT-PLAN §3.4).
-- Applied by `supabase start` / `supabase db reset`. Synthetic Vietnamese names.
--
-- Sign-in accounts (all use the local-only password below):
--   teacher   co.giao@example.com      → /t
--   student A hocvien.a@example.com    → /s
--   student B hocvien.b@example.com    → /s
--   inactive  hocvien.nghi@example.com → blocked (status inactive + banned)
-- Password: MatKhau-Local-2026   (local stack only; production accounts are
-- created with scripts/bootstrap-teacher.mjs and the teacher's "Học viên" page)

with seed_users (id, email, display_name) as (
  values
    ('11111111-1111-4111-8111-111111111111'::uuid, 'co.giao@example.com', 'Cô Huế (local)'),
    ('22222222-2222-4222-8222-222222222222'::uuid, 'hocvien.a@example.com', 'Nguyễn Thị Mai'),
    ('33333333-3333-4333-8333-333333333333'::uuid, 'hocvien.b@example.com', 'Trần Minh Khoa'),
    ('44444444-4444-4444-8444-444444444444'::uuid, 'hocvien.nghi@example.com', 'Lê Văn Nghỉ')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new,
  email_change_token_current, reauthentication_token, phone_change, phone_change_token
)
select
  '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
  extensions.crypt('MatKhau-Local-2026', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('display_name', display_name), now(), now(),
  '', '', '', '', '', '', '', ''
from seed_users;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@example.com';

-- Profiles were created by the on_auth_user_created trigger (all students).
update public.profiles set role = 'teacher' where id = '11111111-1111-4111-8111-111111111111';
update public.profiles set must_change_password = false
where id in (
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333'
);
update public.profiles set status = 'inactive' where id = '44444444-4444-4444-8444-444444444444';
-- Same shape as the app's lock (ban_duration '876000h' ≈ 100 years). Do NOT use
-- 'infinity': GoTrue cannot read it and sign-in fails with 500 "Database error
-- querying schema" instead of user_banned.
update auth.users set banned_until = now() + interval '876000 hours'
where id = '44444444-4444-4444-8444-444444444444';

insert into public.students (profile_id, full_name, email, phone, date_of_birth, notes, status, created_by) values
  ('22222222-2222-4222-8222-222222222222', 'Nguyễn Thị Mai', 'hocvien.a@example.com', '+84905123456', '2001-04-15', 'Ghi chú riêng của cô giáo (học viên không thấy).', 'active', '11111111-1111-4111-8111-111111111111'),
  ('33333333-3333-4333-8333-333333333333', 'Trần Minh Khoa', 'hocvien.b@example.com', null, null, null, 'active', '11111111-1111-4111-8111-111111111111'),
  ('44444444-4444-4444-8444-444444444444', 'Lê Văn Nghỉ', 'hocvien.nghi@example.com', null, null, null, 'inactive', '11111111-1111-4111-8111-111111111111'),
  (null, 'Phạm Thu Hà', null, '+84912345678', null, null, 'active', '11111111-1111-4111-8111-111111111111');
