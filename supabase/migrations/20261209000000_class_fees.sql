-- Phase 3c — Effective-dated class fees (DATABASE-DESIGN §5.5, BR-FEE-12, AC3.3).
-- Policy-neutral for OD-06 (still OPEN): only the fee history is stored here;
-- which value a monthly tuition uses is decided in Phase 7. Tuition stores its
-- own amount snapshot (BR-FEE-11), so this history never changes billed amounts.
--
-- OD-36 (owner, 06-Dec-2026): fees and tuition are visible to the teacher only.
-- Students have no access to this table.

-- "Today" in the business time zone (Asia/Ho_Chi_Minh, src/lib/time.ts BUSINESS_TZ).
create function app.business_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Ho_Chi_Minh')::date;
$$;
revoke all on function app.business_today() from public, anon;
grant execute on function app.business_today() to authenticated;

create table public.class_fees (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete restrict,
  monthly_fee bigint not null check (monthly_fee between 0 and 100000000),
  effective_from date not null check (effective_from >= date '2000-01-01'),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  constraint class_fees_class_effective_key unique (class_id, effective_from)
);

-- No fee can be added to an archived class (read-only, AC3.5).
create function app.class_fees_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.classes c where c.id = new.class_id and c.status = 'archived') then
    raise exception 'archived class is read-only' using errcode = '55000';
  end if;
  return new;
end;
$$;
revoke all on function app.class_fees_guard() from public, anon, authenticated;

create trigger class_fees_guard
before insert on public.class_fees
for each row execute function app.class_fees_guard();

-- A class deleted while Draft takes its (never used) fees with it; any other
-- class cannot be deleted (RLS), so the ON DELETE RESTRICT above still guards history.
create function app.delete_draft_class_fees()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.class_fees where class_id = old.id;
  return old;
end;
$$;
revoke all on function app.delete_draft_class_fees() from public, anon, authenticated;

create trigger classes_delete_fees
before delete on public.classes
for each row execute function app.delete_draft_class_fees();

-- Fee in force for a class on a date: the row with the latest effective_from
-- on or before that date (OD-06 option 2 shape; Phase 7 decides how it is used).
-- SECURITY INVOKER: callers only see what RLS lets them see.
create function app.class_fee_on(p_class_id uuid, p_on date)
returns bigint
language sql
stable
set search_path = ''
as $$
  select f.monthly_fee
  from public.class_fees f
  where f.class_id = p_class_id and f.effective_from <= p_on
  order by f.effective_from desc
  limit 1;
$$;
revoke all on function app.class_fee_on(uuid, date) from public, anon;
grant execute on function app.class_fee_on(uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges and RLS: teacher only (OD-36). Append-only history: no UPDATE.
-- A fee that has not taken effect yet (effective_from after today) may be
-- deleted, to correct a mistake; a fee already in force never is.
-- ---------------------------------------------------------------------------
revoke all on table public.class_fees from anon, authenticated;
grant select, insert, delete on table public.class_fees to authenticated;

alter table public.class_fees enable row level security;

create policy class_fees_select_teacher on public.class_fees
for select to authenticated
using ((select app.is_teacher()));

create policy class_fees_insert_teacher on public.class_fees
for insert to authenticated
with check ((select app.is_teacher()));

create policy class_fees_delete_future_teacher on public.class_fees
for delete to authenticated
using ((select app.is_teacher()) and effective_from > (select app.business_today()));
