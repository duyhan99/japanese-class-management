-- Phase 3b — Locations and classes.
-- Decisions: OD-07 (capacity optional, 1–100, form pre-fills 10), OD-34 (class
-- lifecycle), BUSINESS-RULES-REVIEW §1.3 / §2, DATABASE-DESIGN §5.3–5.4.
--
-- Teacher only for now. Students get the class catalogue (OD-21) and their own
-- classes in Phase 4, and locations through their sessions in Phase 5.
-- Phase 4 adds what depends on enrollments: capacity not below the active
-- count, and the side effects of closing/archiving (cancel pending requests,
-- complete active enrollments — OD-34).

-- ---------------------------------------------------------------------------
-- locations
-- ---------------------------------------------------------------------------
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  address text check (address is null or char_length(address) <= 300),
  map_url text check (map_url is null or (map_url ~ '^https://[^[:space:]]+$' and char_length(map_url) <= 2000)),
  notes text check (notes is null or char_length(notes) <= 1000),
  is_active boolean not null default true,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Case-insensitive unique name (DATABASE-DESIGN §5.3).
create unique index locations_name_lower_key on public.locations (lower(btrim(name)));

create trigger locations_set_updated_at
before update on public.locations
for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- classes
-- ---------------------------------------------------------------------------
create type public.class_status as enum ('draft', 'open', 'in_progress', 'closed', 'archived');

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9-]{2,20}$'),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  level text check (level is null or char_length(level) <= 50),
  description text check (description is null or char_length(description) <= 2000),
  capacity integer check (capacity is null or capacity between 1 and 100),
  status public.class_status not null default 'draft',
  start_date date,
  end_date date,
  default_location_id uuid references public.locations (id) on delete restrict,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint classes_dates_order check (start_date is null or end_date is null or end_date >= start_date)
);

create index classes_default_location_idx on public.classes (default_location_id);
create index classes_status_idx on public.classes (status);

create trigger classes_set_updated_at
before update on public.classes
for each row execute function app.set_updated_at();

-- Lifecycle (OD-34): Draft → Open → In progress → Closed → Archived, plus
-- In progress → Open, and (owner, 06-Dec-2026) Draft/Open → Closed for a class
-- cancelled before it starts. A class is created as Draft. Archived is
-- read-only (AC3.5). Error codes: 55000 = archived/read-only, 22023 = bad transition.
create function app.class_status_allowed(p_from public.class_status, p_to public.class_status)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (p_from, p_to) in (
    ('draft'::public.class_status, 'open'::public.class_status),
    ('draft', 'closed'),
    ('open', 'in_progress'),
    ('open', 'closed'),
    ('in_progress', 'open'),
    ('in_progress', 'closed'),
    ('closed', 'archived')
  );
$$;

create function app.classes_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft' then
      raise exception 'a new class starts as draft' using errcode = '22023';
    end if;
    return new;
  end if;

  if old.status = 'archived' then
    raise exception 'archived class is read-only' using errcode = '55000';
  end if;
  if new.status is distinct from old.status
     and not app.class_status_allowed(old.status, new.status) then
    raise exception 'class status cannot change from % to %', old.status, new.status
      using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function app.class_status_allowed(public.class_status, public.class_status) from public, anon;
grant execute on function app.class_status_allowed(public.class_status, public.class_status) to authenticated;
revoke all on function app.classes_guard() from public, anon, authenticated;

create trigger classes_guard
before insert or update on public.classes
for each row execute function app.classes_guard();

-- ---------------------------------------------------------------------------
-- Privileges and RLS: teacher only. Nobody deletes locations (history); the
-- teacher may delete a class only while it is Draft (owner, 06-Dec-2026): a
-- draft was never visible to students, so it has no history to keep.
-- ---------------------------------------------------------------------------
revoke all on table public.locations from anon, authenticated;
grant select, insert, update on table public.locations to authenticated;

revoke all on table public.classes from anon, authenticated;
grant select, insert, update, delete on table public.classes to authenticated;

alter table public.locations enable row level security;
alter table public.classes enable row level security;

create policy locations_select_teacher on public.locations
for select to authenticated
using ((select app.is_teacher()));

create policy locations_insert_teacher on public.locations
for insert to authenticated
with check ((select app.is_teacher()));

create policy locations_update_teacher on public.locations
for update to authenticated
using ((select app.is_teacher()))
with check ((select app.is_teacher()));

create policy classes_select_teacher on public.classes
for select to authenticated
using ((select app.is_teacher()));

create policy classes_insert_teacher on public.classes
for insert to authenticated
with check ((select app.is_teacher()));

create policy classes_update_teacher on public.classes
for update to authenticated
using ((select app.is_teacher()))
with check ((select app.is_teacher()));

create policy classes_delete_draft_teacher on public.classes
for delete to authenticated
using ((select app.is_teacher()) and status = 'draft');
