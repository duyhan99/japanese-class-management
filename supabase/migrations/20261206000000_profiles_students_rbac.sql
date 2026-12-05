-- Phase 2 — profiles, students (minimal), authorization helpers.
-- ADR-002 (RLS is the authorization boundary), OD-14 (teacher-provisioned
-- accounts with a temporary password, forced change at first sign-in).
--
-- Role is NEVER taken from user_metadata: every new auth user becomes a
-- 'student'; the teacher role is granted only by the bootstrap script
-- (service role). No authenticated user can update profiles.role (column
-- privilege), so neither a student nor a compromised teacher session can
-- change roles.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('teacher', 'student');
create type public.account_status as enum ('active', 'inactive');

-- ---------------------------------------------------------------------------
-- Private helper schema (not exposed through the Data API)
-- ---------------------------------------------------------------------------
create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated;

create function app.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function app.set_updated_at() from public;

-- ---------------------------------------------------------------------------
-- profiles: 1:1 with auth.users
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  role public.user_role not null default 'student',
  status public.account_status not null default 'active',
  display_name text not null check (char_length(display_name) between 1 and 100),
  phone text,
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.profiles.role is 'Never client-writable. Granted only by the service role (bootstrap).';
comment on column public.profiles.must_change_password is 'OD-14: true after account creation or teacher reset; cleared by mark_password_changed().';

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- students (minimal for Phase 2; notes, guardian, date_of_birth come in Phase 3)
-- ---------------------------------------------------------------------------
create table public.students (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete restrict,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 100),
  email text check (email is null or email ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
  phone text,
  status public.account_status not null default 'active',
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index students_email_lower_key on public.students (lower(email)) where email is not null;

create trigger students_set_updated_at
before update on public.students
for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- New auth user → profile (always role 'student'; metadata only for the name)
-- ---------------------------------------------------------------------------
create function app.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(
      coalesce(
        nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
        nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
        'Người dùng'
      ),
      100
    )
  );
  return new;
end;
$$;
revoke all on function app.handle_new_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function app.handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- Authorization helpers (ARCHITECTURE §6.2). STABLE + SECURITY DEFINER so
-- policies can read profiles without recursing into profiles' own RLS.
-- Named my_role() because current_role is a reserved SQL keyword.
-- ---------------------------------------------------------------------------
create function app.my_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid()
    and p.status = 'active';
$$;

create function app.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.my_role() is not null;
$$;

create function app.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(app.my_role() = 'teacher', false);
$$;

create function app.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id
  from public.students s
  join public.profiles p on p.id = s.profile_id
  where s.profile_id = auth.uid()
    and p.status = 'active'
    and s.status = 'active';
$$;

revoke all on function app.my_role() from public, anon;
revoke all on function app.is_active_user() from public, anon;
revoke all on function app.is_teacher() from public, anon;
revoke all on function app.current_student_id() from public, anon;
grant execute on function app.my_role() to authenticated;
grant execute on function app.is_active_user() to authenticated;
grant execute on function app.is_teacher() to authenticated;
grant execute on function app.current_student_id() to authenticated;

-- ---------------------------------------------------------------------------
-- Guard: a user can never change their own account status (e.g. the teacher
-- deactivating the only teacher account).
-- ---------------------------------------------------------------------------
create function app.profiles_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null
     and old.id = auth.uid()
     and new.status is distinct from old.status then
    raise exception 'cannot change own account status'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function app.profiles_guard() from public;

create trigger profiles_guard
before update on public.profiles
for each row execute function app.profiles_guard();

-- ---------------------------------------------------------------------------
-- RPC: the signed-in user clears their own forced-password-change flag after
-- changing their password (OD-14). Residual risk, accepted: a user could call
-- it without changing the password; that only affects their own account.
-- ---------------------------------------------------------------------------
create function public.mark_password_changed()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles
  set must_change_password = false
  where id = auth.uid()
    and status = 'active';
$$;
revoke all on function public.mark_password_changed() from public, anon, authenticated;
grant execute on function public.mark_password_changed() to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges (least privilege; RLS below decides which rows)
-- ---------------------------------------------------------------------------
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (display_name, phone, status, must_change_password) on table public.profiles to authenticated;

revoke all on table public.students from anon, authenticated;
grant select, insert, update on table public.students to authenticated;

-- ---------------------------------------------------------------------------
-- RLS (ARCHITECTURE §6.3)
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.students enable row level security;

-- profiles: teacher reads all; an active user reads their own row.
create policy profiles_select on public.profiles
for select to authenticated
using (
  (select app.is_teacher())
  or (id = (select auth.uid()) and (select app.is_active_user()))
);

-- profiles: only the teacher updates (allowed columns limited by grants above).
create policy profiles_update_teacher on public.profiles
for update to authenticated
using ((select app.is_teacher()))
with check ((select app.is_teacher()));

-- students: teacher only in Phase 2. Students read their own data through a
-- view without teacher notes in Phase 3 (DATABASE-DESIGN §5.2).
create policy students_select_teacher on public.students
for select to authenticated
using ((select app.is_teacher()));

create policy students_insert_teacher on public.students
for insert to authenticated
with check ((select app.is_teacher()));

create policy students_update_teacher on public.students
for update to authenticated
using ((select app.is_teacher()))
with check ((select app.is_teacher()));
