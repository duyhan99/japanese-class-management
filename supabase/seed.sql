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

-- Phase 3b: locations and classes (local only).
insert into public.locations (id, name, address, map_url, created_by) values
  ('55555555-0000-4000-8000-000000000001', 'Phòng học Lê Lợi', '12 Lê Lợi, TP Huế', 'https://maps.google.com/?q=12+Le+Loi+Hue', '11111111-1111-4111-8111-111111111111'),
  ('55555555-0000-4000-8000-000000000002', 'Online (Google Meet)', null, null, '11111111-1111-4111-8111-111111111111');

insert into public.classes (id, code, name, level, capacity, start_date, end_date, default_location_id, created_by) values
  ('66666666-0000-4000-8000-000000000001', 'N5-2027-01', 'Tiếng Nhật sơ cấp N5 — tối thứ 2, 4', 'N5', 10, '2027-01-04', '2027-06-30', '55555555-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111'),
  ('66666666-0000-4000-8000-000000000002', 'N4-2027-01', 'Tiếng Nhật N4 にほんご', 'N4', null, null, null, '55555555-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111');
update public.classes set status = 'open' where id = '66666666-0000-4000-8000-000000000001';

-- Phase 3c: class fees (teacher only, OD-36). One in force, one upcoming.
insert into public.class_fees (class_id, monthly_fee, effective_from, note, created_by) values
  ('66666666-0000-4000-8000-000000000001', 1200000, '2026-12-01', null, '11111111-1111-4111-8111-111111111111'),
  ('66666666-0000-4000-8000-000000000001', 1500000, '2027-07-01', 'Tăng học phí từ tháng 7', '11111111-1111-4111-8111-111111111111');

-- Phase 4a: Mai is in N5 (added by the teacher); Khoa has a pending request for N5.
insert into public.enrollments (student_id, class_id, source, created_by)
select s.id, '66666666-0000-4000-8000-000000000001', 'direct', '11111111-1111-4111-8111-111111111111'
from public.students s where s.profile_id = '22222222-2222-4222-8222-222222222222';
insert into public.enrollment_requests (student_id, class_id, note, created_by)
select s.id, '66666666-0000-4000-8000-000000000001', 'Em muốn học buổi tối.', '33333333-3333-4333-8333-333333333333'
from public.students s where s.profile_id = '33333333-3333-4333-8333-333333333333';

-- Phase 5: N5 meets Monday and Wednesday 18:00–19:30 at Lê Lợi, from today;
-- sessions for the next four weeks (what generate_sessions would create).
insert into public.class_schedules (class_id, weekday, start_time, end_time, location_id, effective_from, created_by)
select '66666666-0000-4000-8000-000000000001', w, '18:00', '19:30',
       '55555555-0000-4000-8000-000000000001', current_date, '11111111-1111-4111-8111-111111111111'
from unnest(array[1, 3]) as w;
insert into public.lesson_sessions (class_id, schedule_id, occurrence_date, start_at, end_at, location_id, created_by)
select cs.class_id, cs.id, d::date,
       (d::date + cs.start_time) at time zone 'Asia/Ho_Chi_Minh',
       (d::date + cs.end_time) at time zone 'Asia/Ho_Chi_Minh',
       cs.location_id, cs.created_by
from public.class_schedules cs
cross join generate_series(current_date, current_date + 27, interval '1 day') as d
where extract(isodow from d) = cs.weekday;
