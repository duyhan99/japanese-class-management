-- Phase 5 — Weekly slots and lesson sessions (DATABASE-DESIGN §5.8–5.9,
-- BR-SCH-*, AC5.x). Decisions (owner, 06-Dec-2026):
--   OD-09  only the Teacher creates flexible (one-off) sessions.
--   OD-20  1:1 tuition is a class with capacity 1: no extra session type.
--   OD-33  overlapping sessions are BLOCKED. There is one teacher, so any two
--          scheduled sessions that overlap in time conflict, whatever the
--          class or location (exclusion constraint, race-free).
--   OD-37  no attendance: sessions have no check-in code; statuses are
--          Scheduled and Cancelled ("done" = a scheduled session in the past).
--
-- Time: slots are local wall-clock (weekday, time) in Asia/Ho_Chi_Minh;
-- sessions are timestamptz. A session lies within one local calendar day and
-- lasts at most 12 h (BR-SCH-11).
--
-- Error codes: 23P01 overlaps another session (OD-33), 23514 bad times,
-- 55000 class closed/archived (no new slots/sessions) or session cancelled,
-- 22023 bad input to a function.

create type public.session_status as enum ('scheduled', 'cancelled');

-- ---------------------------------------------------------------------------
-- class_schedules: weekly slots
-- ---------------------------------------------------------------------------
create table public.class_schedules (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7), -- ISO: Monday = 1
  start_time time not null,
  end_time time not null,
  location_id uuid not null references public.locations (id) on delete restrict,
  effective_from date not null check (effective_from >= date '2000-01-01'),
  effective_to date,
  is_active boolean not null default true,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_schedules_times check (end_time > start_time),
  constraint class_schedules_range check (effective_to is null or effective_to >= effective_from)
);

create index class_schedules_class_idx on public.class_schedules (class_id);

create trigger class_schedules_set_updated_at
before update on public.class_schedules
for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- lesson_sessions
-- ---------------------------------------------------------------------------
create table public.lesson_sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  schedule_id uuid references public.class_schedules (id) on delete set null,
  occurrence_date date,
  start_at timestamptz not null,
  end_at timestamptz not null,
  original_start_at timestamptz,
  location_id uuid not null references public.locations (id) on delete restrict,
  status public.session_status not null default 'scheduled',
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 500),
  cancelled_at timestamptz,
  topic text check (topic is null or char_length(topic) <= 200),
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lesson_sessions_times check (end_at > start_at and end_at - start_at <= interval '12 hours'),
  constraint lesson_sessions_one_day check (
    (start_at at time zone 'Asia/Ho_Chi_Minh')::date = (end_at at time zone 'Asia/Ho_Chi_Minh')::date
  ),
  constraint lesson_sessions_cancel_reason check (
    (status = 'cancelled') = (cancel_reason is not null and cancelled_at is not null)
  ),
  -- Idempotent generation (BR-SCH-07). A session generated from a slot keeps
  -- its occurrence date even if the slot is later removed (schedule_id → null).
  constraint lesson_sessions_generated_once unique (schedule_id, occurrence_date),
  -- OD-33 (owner): no two scheduled sessions overlap. Back-to-back is fine ('[)').
  constraint lesson_sessions_no_overlap exclude using gist (
    tstzrange(start_at, end_at, '[)') with &&
  ) where (status = 'scheduled')
);

create index lesson_sessions_class_start_idx on public.lesson_sessions (class_id, start_at);
create index lesson_sessions_start_idx on public.lesson_sessions (start_at);
create index lesson_sessions_schedule_idx on public.lesson_sessions (schedule_id);

create trigger lesson_sessions_set_updated_at
before update on public.lesson_sessions
for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- Guards: no new slot/session for a closed or archived class (read-only for
-- archived, AC3.5); a cancelled session is final; rescheduling keeps the first
-- original start (AC5.4).
-- ---------------------------------------------------------------------------
create function app.schedule_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status public.class_status;
begin
  select c.status into v_status from public.classes c where c.id = new.class_id;
  if v_status = 'archived' then
    raise exception 'archived class is read-only' using errcode = '55000';
  end if;
  if tg_op = 'INSERT' and v_status = 'closed' then
    raise exception 'class is closed' using errcode = '55000';
  end if;
  if tg_op = 'UPDATE' and new.class_id is distinct from old.class_id then
    raise exception 'class cannot change' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function app.schedule_guard() from public, anon, authenticated;

create trigger class_schedules_guard
before insert or update on public.class_schedules
for each row execute function app.schedule_guard();

create function app.lesson_sessions_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if old.status = 'cancelled' then
      raise exception 'a cancelled session cannot change' using errcode = '55000';
    end if;
    if new.schedule_id is distinct from old.schedule_id
       or new.occurrence_date is distinct from old.occurrence_date then
      raise exception 'slot link cannot change' using errcode = '22023';
    end if;
    if new.start_at is distinct from old.start_at and old.original_start_at is null then
      new.original_start_at := old.start_at;
    end if;
    if new.status = 'cancelled' and old.status = 'scheduled' then
      new.cancelled_at := coalesce(new.cancelled_at, now());
    end if;
  else
    new.original_start_at := null;
  end if;
  return new;
end;
$$;
revoke all on function app.lesson_sessions_guard() from public, anon, authenticated;

create trigger lesson_sessions_guard
before insert or update on public.lesson_sessions
for each row execute function app.lesson_sessions_guard();

create trigger lesson_sessions_class_guard
before insert or update on public.lesson_sessions
for each row execute function app.schedule_guard();

create trigger class_schedules_audit
after insert or update or delete on public.class_schedules
for each row execute function app.audit_row();

create trigger lesson_sessions_audit
after insert or update or delete on public.lesson_sessions
for each row execute function app.audit_row();

-- ---------------------------------------------------------------------------
-- Generation (BR-SCH-07): teacher-triggered, for a date range, idempotent.
-- With p_dry_run the same work is done and rolled back, so the preview shows
-- exactly what "create" would do, including OD-33 conflicts (which are
-- skipped, never forced).
-- result: 'created' | 'exists' | 'conflict'
-- ---------------------------------------------------------------------------
create function public.generate_sessions(
  p_class_id uuid,
  p_from date,
  p_to date,
  p_dry_run boolean default true
)
returns table (
  occurrence_date date,
  start_at timestamptz,
  end_at timestamptz,
  schedule_id uuid,
  location_id uuid,
  result text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.class_status;
  v_dates date[] := '{}';
  v_starts timestamptz[] := '{}';
  v_ends timestamptz[] := '{}';
  v_slots uuid[] := '{}';
  v_locs uuid[] := '{}';
  v_results text[] := '{}';
  r record;
  v_start timestamptz;
  v_end timestamptz;
  v_result text;
begin
  perform app.require_teacher();
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'date range must be 1 to 367 days' using errcode = '22023';
  end if;
  select c.status into v_status from public.classes c where c.id = p_class_id;
  if not found then
    raise exception 'class not found' using errcode = 'P0002';
  end if;
  if v_status in ('closed', 'archived') then
    raise exception 'class is closed' using errcode = '55000';
  end if;

  begin
    for r in
      select d::date as d, s.id as sid, s.start_time, s.end_time, s.location_id as loc
      from generate_series(p_from, p_to, interval '1 day') d
      join public.class_schedules s
        on s.class_id = p_class_id
       and s.is_active
       and s.weekday = extract(isodow from d)::smallint
       and d::date >= s.effective_from
       and (s.effective_to is null or d::date <= s.effective_to)
      order by d, s.start_time
    loop
      v_start := (r.d + r.start_time) at time zone 'Asia/Ho_Chi_Minh';
      v_end := (r.d + r.end_time) at time zone 'Asia/Ho_Chi_Minh';
      if exists (
        select 1 from public.lesson_sessions x where x.schedule_id = r.sid and x.occurrence_date = r.d
      ) then
        v_result := 'exists';
      else
        begin
          insert into public.lesson_sessions (class_id, schedule_id, occurrence_date, start_at, end_at, location_id)
          values (p_class_id, r.sid, r.d, v_start, v_end, r.loc);
          v_result := 'created';
        exception
          when exclusion_violation then v_result := 'conflict';
          when unique_violation then v_result := 'exists'; -- generated concurrently
        end;
      end if;
      v_dates := v_dates || r.d;
      v_starts := v_starts || v_start;
      v_ends := v_ends || v_end;
      v_slots := v_slots || r.sid;
      v_locs := v_locs || r.loc;
      v_results := v_results || v_result;
    end loop;
    if p_dry_run then
      raise exception 'dry run' using errcode = 'JC099';
    end if;
  exception when sqlstate 'JC099' then
    null; -- preview: undo the inserts, keep the collected results
  end;

  return query
  select * from unnest(v_dates, v_starts, v_ends, v_slots, v_locs, v_results);
end;
$$;

-- Bulk cancel (E-14, e.g. Tết): every scheduled session starting in the local
-- date range, for one class or (null) all classes. Returns how many.
create function public.cancel_sessions_in_range(
  p_from date,
  p_to date,
  p_reason text,
  p_class_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(regexp_replace(btrim(coalesce(p_reason, '')), '\s+', ' ', 'g'), '');
  v_count integer;
begin
  perform app.require_teacher();
  if v_reason is null or char_length(v_reason) > 500 then
    raise exception 'a reason (1–500 characters) is required' using errcode = '22023';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'date range must be 1 to 367 days' using errcode = '22023';
  end if;
  perform set_config('app.change_reason', v_reason, true);
  update public.lesson_sessions s
     set status = 'cancelled', cancel_reason = v_reason, cancelled_at = now()
   where s.status = 'scheduled'
     and (s.start_at at time zone 'Asia/Ho_Chi_Minh')::date between p_from and p_to
     and (p_class_id is null or s.class_id = p_class_id)
     and exists (select 1 from public.classes c where c.id = s.class_id and c.status <> 'archived');
  get diagnostics v_count = row_count;
  perform set_config('app.change_reason', '', true);
  return v_count;
end;
$$;

revoke all on function public.generate_sessions(uuid, date, date, boolean) from public, anon;
revoke all on function public.cancel_sessions_in_range(date, date, text, uuid) from public, anon;
grant execute on function public.generate_sessions(uuid, date, date, boolean) to authenticated;
grant execute on function public.cancel_sessions_in_range(date, date, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Student view (AC5.5): sessions of the caller's classes, with location.
-- Active enrollment: sessions from its start date on. Withdrawn/completed
-- (OD-08 history): sessions between its start and end dates.
-- ---------------------------------------------------------------------------
create function public.get_my_sessions(p_from date, p_to date)
returns table (
  id uuid,
  class_id uuid,
  class_code text,
  class_name text,
  start_at timestamptz,
  end_at timestamptz,
  original_start_at timestamptz,
  status public.session_status,
  cancel_reason text,
  topic text,
  location_name text,
  location_address text,
  location_map_url text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_student uuid := app.current_student_id();
begin
  if v_student is null then
    raise exception 'not an active student' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'date range must be 1 to 367 days' using errcode = '22023';
  end if;
  return query
  select s.id, c.id, c.code, c.name, s.start_at, s.end_at, s.original_start_at,
         s.status, s.cancel_reason, s.topic, l.name, l.address, l.map_url
  from public.lesson_sessions s
  join public.classes c on c.id = s.class_id
  join public.locations l on l.id = s.location_id
  where (s.start_at at time zone 'Asia/Ho_Chi_Minh')::date between p_from and p_to
    and exists (
      select 1 from public.enrollments e
      where e.student_id = v_student
        and e.class_id = s.class_id
        and (s.start_at at time zone 'Asia/Ho_Chi_Minh')::date >= e.start_date
        and (e.end_date is null or (s.start_at at time zone 'Asia/Ho_Chi_Minh')::date <= e.end_date)
    )
  order by s.start_at;
end;
$$;
revoke all on function public.get_my_sessions(date, date) from public, anon;
grant execute on function public.get_my_sessions(date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges and RLS: teacher only on the tables; students use get_my_sessions().
-- Slots are never deleted (end them with effective_to / is_active). A session
-- is deleted only while scheduled and in the future (wrongly generated);
-- otherwise it is cancelled with a reason (AC5.4).
-- ---------------------------------------------------------------------------
revoke all on table public.class_schedules from anon, authenticated;
revoke all on table public.lesson_sessions from anon, authenticated;
grant select, insert, update on table public.class_schedules to authenticated;
grant select, insert, update, delete on table public.lesson_sessions to authenticated;

alter table public.class_schedules enable row level security;
alter table public.lesson_sessions enable row level security;

create policy class_schedules_select_teacher on public.class_schedules
for select to authenticated using ((select app.is_teacher()));
create policy class_schedules_insert_teacher on public.class_schedules
for insert to authenticated with check ((select app.is_teacher()));
create policy class_schedules_update_teacher on public.class_schedules
for update to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));

create policy lesson_sessions_select_teacher on public.lesson_sessions
for select to authenticated using ((select app.is_teacher()));
create policy lesson_sessions_insert_teacher on public.lesson_sessions
for insert to authenticated with check ((select app.is_teacher()));
create policy lesson_sessions_update_teacher on public.lesson_sessions
for update to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));
create policy lesson_sessions_delete_future_teacher on public.lesson_sessions
for delete to authenticated
using ((select app.is_teacher()) and status = 'scheduled' and start_at > now());

-- ---------------------------------------------------------------------------
-- Closing a class (OD-34) also cancels its sessions that have not started yet,
-- so they do not keep blocking the teacher's time (OD-33). Replaces the
-- Phase 4 function; the trigger stays the same.
-- ---------------------------------------------------------------------------
create or replace function app.classes_after_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('app.change_reason', 'class ' || new.status::text, true);
  update public.enrollment_requests
     set status = 'cancelled', decided_at = now(), decided_by = auth.uid(),
         decision_reason = 'class ' || new.status::text
   where class_id = new.id and status = 'pending';
  if new.status = 'closed' then
    update public.enrollments
       set status = 'completed', end_date = greatest(app.business_today(), start_date)
     where class_id = new.id and status = 'active';
    update public.lesson_sessions
       set status = 'cancelled', cancel_reason = 'Lớp đã đóng', cancelled_at = now()
     where class_id = new.id and status = 'scheduled' and start_at > now();
  end if;
  perform set_config('app.change_reason', '', true);
  return null;
end;
$$;
