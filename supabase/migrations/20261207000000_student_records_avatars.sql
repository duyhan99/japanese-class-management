-- Phase 3a — Student records, own-profile access, name self-edit, avatars.
-- Decisions: OD-25 (record without login; no guardian data), OD-31 (student edits
-- own name — ONE name seen everywhere — and avatar), DATABASE-DESIGN §5.2.
--
-- Teacher notes must never reach a student (AC3.4). RLS is row-level, so
-- students get NO select on public.students at all; they read their own record
-- through public.get_my_student_profile(), which returns no notes column.

-- ---------------------------------------------------------------------------
-- students: full record
-- ---------------------------------------------------------------------------
alter table public.students
  add column date_of_birth date
    check (date_of_birth is null or date_of_birth >= date '1900-01-01'),
  add column notes text
    check (notes is null or char_length(notes) <= 2000);

-- Avatar belongs to the login (profiles), so pages get it with the profile row
-- they already read (no extra round trip, OD-35). Path: <profile_id>/<uuid>.<ext>
alter table public.profiles
  add column avatar_path text
    check (avatar_path is null or avatar_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$');

-- Phone is stored normalized as +84 followed by 9 digits (src/features/students/logic.ts).
alter table public.students
  add constraint students_phone_format check (phone is null or phone ~ '^\+84[0-9]{9}$');

create index students_full_name_lower_idx on public.students (lower(full_name));

-- ---------------------------------------------------------------------------
-- One name (OD-31): students.full_name is the name; the linked profile's
-- display_name follows it, whoever changes it (teacher or the student).
-- ---------------------------------------------------------------------------
create function app.sync_student_display_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.profile_id is not null
     and (tg_op = 'INSERT' or new.full_name is distinct from old.full_name
          or new.profile_id is distinct from old.profile_id) then
    update public.profiles
    set display_name = new.full_name
    where id = new.profile_id
      and display_name is distinct from new.full_name;
  end if;
  return new;
end;
$$;
revoke all on function app.sync_student_display_name() from public, anon, authenticated;

create trigger students_sync_display_name
after insert or update of full_name, profile_id on public.students
for each row execute function app.sync_student_display_name();

-- ---------------------------------------------------------------------------
-- Student-facing RPCs (SECURITY DEFINER; act only on app.current_student_id())
-- ---------------------------------------------------------------------------
create function public.get_my_student_profile()
returns table (
  id uuid,
  full_name text,
  email text,
  phone text,
  date_of_birth date
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.full_name, s.email, s.phone, s.date_of_birth
  from public.students s
  where s.id = app.current_student_id();
$$;

create function public.update_my_name(p_full_name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := app.current_student_id();
  v_name text := regexp_replace(btrim(coalesce(p_full_name, '')), '\s+', ' ', 'g');
begin
  if v_student is null then
    raise exception 'not an active student' using errcode = '42501';
  end if;
  if char_length(v_name) not between 1 and 100 then
    raise exception 'invalid name' using errcode = '22023';
  end if;
  update public.students set full_name = v_name where id = v_student;
end;
$$;

-- Sets (or clears, with NULL) the caller's avatar (active students only, OD-31).
-- The object must already be uploaded under the caller's own folder
-- (<auth.uid()>/…). Returns the previous path so the app can remove the old file.
create function public.set_my_avatar(p_path text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := app.current_student_id();
  v_old text;
begin
  if v_student is null then
    raise exception 'not an active student' using errcode = '42501';
  end if;
  if p_path is not null then
    if split_part(p_path, '/', 1) <> auth.uid()::text then
      raise exception 'avatar must be in own folder' using errcode = '42501';
    end if;
    if not exists (
      select 1 from storage.objects o where o.bucket_id = 'avatars' and o.name = p_path
    ) then
      raise exception 'avatar file not found' using errcode = '22023';
    end if;
  end if;
  select p.avatar_path into v_old from public.profiles p where p.id = auth.uid();
  update public.profiles set avatar_path = p_path where id = auth.uid();
  return v_old;
end;
$$;

revoke all on function public.get_my_student_profile() from public, anon;
revoke all on function public.update_my_name(text) from public, anon;
revoke all on function public.set_my_avatar(text) from public, anon;
grant execute on function public.get_my_student_profile() to authenticated;
grant execute on function public.update_my_name(text) to authenticated;
grant execute on function public.set_my_avatar(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Avatars: private bucket, 2 MB, JPG/PNG/WebP (OD-31). Path: <profile_id>/<uuid>.<ext>
-- A student writes only in their own folder; the teacher reads every avatar.
-- Served by the app route /api/avatars/[profileId], which downloads with the
-- caller's session (these policies decide) — never a public URL.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy avatars_select on storage.objects
for select to authenticated
using (
  bucket_id = 'avatars'
  and (
    (select app.is_teacher())
    or (
      (storage.foldername(name))[1] = (select auth.uid())::text
      and (select app.current_student_id()) is not null
    )
  )
);

create policy avatars_insert_own on storage.objects
for insert to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select app.current_student_id()) is not null
);

create policy avatars_update_own on storage.objects
for update to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select app.current_student_id()) is not null
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select app.current_student_id()) is not null
);

create policy avatars_delete_own on storage.objects
for delete to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select app.current_student_id()) is not null
);
