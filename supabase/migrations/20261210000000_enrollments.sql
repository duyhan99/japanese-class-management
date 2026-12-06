-- Phase 4a — Enrollment requests, enrollments, audit log (teacher side).
-- DATABASE-DESIGN §5.6–5.7, BR-ENR-*, AC4.x. Decisions (owner, 06-Dec-2026):
--   OD-07  capacity is soft: over capacity needs the teacher's confirmation
--          (p_allow_over_capacity), never a silent overflow.
--   OD-08  only the teacher withdraws; re-enrolling makes a new enrollment row;
--          history is kept (status withdrawn/completed).
--   OD-22  the teacher may enroll a student directly (source 'direct'), audited.
--   BR-CLS-04 dropped: capacity may be set below the active count.
--   Exception to "no hard deletes": an enrollment the teacher added by mistake
--   (source 'direct', still active) may be deleted; the audit log keeps a copy.
--
-- All writes go through SECURITY DEFINER functions that check the caller. The
-- class row is locked (FOR UPDATE) before counting, so two concurrent approvals
-- cannot both take the last seat (AC4.4).
--
-- Error codes for the app:
--   42501 not allowed · P0002 not found · 23505 already active in the class
--   22023 wrong state (request not pending, enrollment not active, student inactive)
--   JC001 class full (retry with p_allow_over_capacity = true)
--   JC002 class not accepting students (status not open / in progress)
--   JC003 only a direct, active enrollment can be deleted as a mistake

create type public.request_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type public.enrollment_status as enum ('active', 'withdrawn', 'completed');

-- ---------------------------------------------------------------------------
-- enrollment_requests
-- ---------------------------------------------------------------------------
create table public.enrollment_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete restrict,
  class_id uuid not null references public.classes (id) on delete restrict,
  status public.request_status not null default 'pending',
  note text check (note is null or char_length(note) <= 500),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id),
  decision_reason text check (decision_reason is null or char_length(decision_reason) <= 500),
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint enrollment_requests_decided check ((status = 'pending') = (decided_at is null))
);

-- One pending request per student and class (BR-ENR-02).
create unique index enrollment_requests_one_pending_key
  on public.enrollment_requests (student_id, class_id) where status = 'pending';
create index enrollment_requests_class_idx on public.enrollment_requests (class_id);
create index enrollment_requests_pending_idx on public.enrollment_requests (created_at) where status = 'pending';

create trigger enrollment_requests_set_updated_at
before update on public.enrollment_requests
for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- enrollments
-- ---------------------------------------------------------------------------
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete restrict,
  class_id uuid not null references public.classes (id) on delete restrict,
  status public.enrollment_status not null default 'active',
  source text not null check (source in ('request', 'direct')),
  request_id uuid unique references public.enrollment_requests (id) on delete restrict,
  start_date date not null default app.business_today(),
  end_date date,
  withdrawn_at timestamptz,
  withdraw_reason text check (withdraw_reason is null or char_length(withdraw_reason) <= 500),
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint enrollments_dates_order check (end_date is null or end_date >= start_date),
  constraint enrollments_active_open check ((status = 'active') = (end_date is null)),
  constraint enrollments_request_source check ((source = 'request') = (request_id is not null))
);

-- A student is active in a class at most once (BR-ENR-03); history rows may repeat.
create unique index enrollments_one_active_key
  on public.enrollments (student_id, class_id) where status = 'active';
create index enrollments_class_active_idx on public.enrollments (class_id) where status = 'active';
create index enrollments_student_idx on public.enrollments (student_id);

create trigger enrollments_set_updated_at
before update on public.enrollments
for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- audit_logs (SEC-07): written only by triggers; the teacher reads it.
-- A reason for a change can be passed with set_config('app.change_reason', …, true).
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id uuid,
  table_name text not null,
  record_id uuid,
  action text not null check (action in ('insert', 'update', 'delete')),
  old_data jsonb,
  new_data jsonb,
  reason text
);

create index audit_logs_record_idx on public.audit_logs (table_name, record_id);
create index audit_logs_occurred_idx on public.audit_logs (occurred_at desc);

create function app.audit_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
begin
  insert into public.audit_logs (actor_id, table_name, record_id, action, old_data, new_data, reason)
  values (
    auth.uid(),
    tg_table_name,
    coalesce(v_new ->> 'id', v_old ->> 'id')::uuid,
    lower(tg_op),
    v_old,
    v_new,
    nullif(current_setting('app.change_reason', true), '')
  );
  return null;
end;
$$;
revoke all on function app.audit_row() from public, anon, authenticated;

create trigger enrollment_requests_audit
after insert or update or delete on public.enrollment_requests
for each row execute function app.audit_row();

create trigger enrollments_audit
after insert or update or delete on public.enrollments
for each row execute function app.audit_row();

create trigger class_fees_audit
after insert or delete on public.class_fees
for each row execute function app.audit_row();

create trigger classes_audit_status_capacity
after update of status, capacity on public.classes
for each row
when (old.status is distinct from new.status or old.capacity is distinct from new.capacity)
execute function app.audit_row();

-- ---------------------------------------------------------------------------
-- Closing / archiving a class (OD-34): pending requests are cancelled; closing
-- completes the active enrollments (end date = today in the business time zone).
-- ---------------------------------------------------------------------------
create function app.classes_after_close()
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
  end if;
  perform set_config('app.change_reason', '', true);
  return null;
end;
$$;
revoke all on function app.classes_after_close() from public, anon, authenticated;

create trigger classes_after_close
after update of status on public.classes
for each row
when (new.status in ('closed', 'archived') and old.status is distinct from new.status)
execute function app.classes_after_close();

-- ---------------------------------------------------------------------------
-- Internal: add an active enrollment after all checks. Caller has checked the
-- teacher. Locks the class row so the seat count is serialized.
-- ---------------------------------------------------------------------------
create function app.enroll_checked(
  p_class_id uuid,
  p_student_id uuid,
  p_allow_over_capacity boolean,
  p_source text,
  p_request_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_class public.classes%rowtype;
  v_active integer;
  v_id uuid;
begin
  select * into v_class from public.classes where id = p_class_id for update;
  if not found then
    raise exception 'class not found' using errcode = 'P0002';
  end if;
  if v_class.status not in ('open', 'in_progress') then
    raise exception 'class is not accepting students' using errcode = 'JC002';
  end if;
  if not exists (select 1 from public.students s where s.id = p_student_id and s.status = 'active') then
    raise exception 'student record is not active' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.enrollments e
    where e.class_id = p_class_id and e.student_id = p_student_id and e.status = 'active'
  ) then
    raise exception 'student is already in the class' using errcode = '23505';
  end if;
  if v_class.capacity is not null and not coalesce(p_allow_over_capacity, false) then
    select count(*) into v_active
    from public.enrollments e
    where e.class_id = p_class_id and e.status = 'active';
    if v_active >= v_class.capacity then
      raise exception 'class is full (% of %)', v_active, v_class.capacity using errcode = 'JC001';
    end if;
  end if;

  insert into public.enrollments (student_id, class_id, source, request_id)
  values (p_student_id, p_class_id, p_source, p_request_id)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function app.enroll_checked(uuid, uuid, boolean, text, uuid) from public, anon, authenticated;

create function app.require_teacher()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not coalesce(app.is_teacher(), false) then
    raise exception 'teacher only' using errcode = '42501';
  end if;
end;
$$;
revoke all on function app.require_teacher() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Teacher RPCs
-- ---------------------------------------------------------------------------

-- Direct enrollment (OD-22). A pending request from the same student for the
-- same class is approved by it rather than left dangling.
create function public.teacher_enroll_student(
  p_class_id uuid,
  p_student_id uuid,
  p_allow_over_capacity boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request uuid;
  v_id uuid;
begin
  perform app.require_teacher();
  select r.id into v_request
  from public.enrollment_requests r
  where r.class_id = p_class_id and r.student_id = p_student_id and r.status = 'pending'
  for update;

  v_id := app.enroll_checked(
    p_class_id, p_student_id, p_allow_over_capacity,
    case when v_request is null then 'direct' else 'request' end, v_request);

  if v_request is not null then
    update public.enrollment_requests
       set status = 'approved', decided_at = now(), decided_by = auth.uid()
     where id = v_request;
  end if;
  return v_id;
end;
$$;

create function public.approve_enrollment_request(
  p_request_id uuid,
  p_allow_over_capacity boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.enrollment_requests%rowtype;
  v_id uuid;
begin
  perform app.require_teacher();
  select * into v_request from public.enrollment_requests where id = p_request_id for update;
  if not found then
    raise exception 'request not found' using errcode = 'P0002';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'request is no longer pending' using errcode = '22023';
  end if;

  v_id := app.enroll_checked(v_request.class_id, v_request.student_id, p_allow_over_capacity, 'request', v_request.id);
  update public.enrollment_requests
     set status = 'approved', decided_at = now(), decided_by = auth.uid()
   where id = v_request.id;
  return v_id;
end;
$$;

create function public.reject_enrollment_request(p_request_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  perform app.require_teacher();
  if char_length(v_reason) > 500 then
    raise exception 'reason too long' using errcode = '22023';
  end if;
  update public.enrollment_requests
     set status = 'rejected', decided_at = now(), decided_by = auth.uid(), decision_reason = v_reason
   where id = p_request_id and status = 'pending';
  if not found then
    if exists (select 1 from public.enrollment_requests where id = p_request_id) then
      raise exception 'request is no longer pending' using errcode = '22023';
    end if;
    raise exception 'request not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Withdraw (OD-08): history is kept; the student may be enrolled again later.
create function public.withdraw_enrollment(p_enrollment_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  perform app.require_teacher();
  if char_length(v_reason) > 500 then
    raise exception 'reason too long' using errcode = '22023';
  end if;
  perform set_config('app.change_reason', coalesce(v_reason, ''), true);
  update public.enrollments
     set status = 'withdrawn', withdrawn_at = now(), withdraw_reason = v_reason,
         end_date = greatest(app.business_today(), start_date)
   where id = p_enrollment_id and status = 'active';
  if not found then
    if exists (select 1 from public.enrollments where id = p_enrollment_id) then
      raise exception 'enrollment is not active' using errcode = '22023';
    end if;
    raise exception 'enrollment not found' using errcode = 'P0002';
  end if;
  perform set_config('app.change_reason', '', true);
end;
$$;

-- Hard delete of a mistaken direct enrollment (owner, 06-Dec-2026). Later
-- phases add attendance/tuition rows that reference enrollments with
-- ON DELETE RESTRICT, so an enrollment with real history can never go.
create function public.delete_enrollment_mistake(p_enrollment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.require_teacher();
  perform set_config('app.change_reason', 'added by mistake', true);
  delete from public.enrollments
   where id = p_enrollment_id and status = 'active' and source = 'direct';
  if not found then
    if exists (select 1 from public.enrollments where id = p_enrollment_id) then
      raise exception 'only an active direct enrollment can be deleted' using errcode = 'JC003';
    end if;
    raise exception 'enrollment not found' using errcode = 'P0002';
  end if;
  perform set_config('app.change_reason', '', true);
end;
$$;

revoke all on function public.teacher_enroll_student(uuid, uuid, boolean) from public, anon;
revoke all on function public.approve_enrollment_request(uuid, boolean) from public, anon;
revoke all on function public.reject_enrollment_request(uuid, text) from public, anon;
revoke all on function public.withdraw_enrollment(uuid, text) from public, anon;
revoke all on function public.delete_enrollment_mistake(uuid) from public, anon;
grant execute on function public.teacher_enroll_student(uuid, uuid, boolean) to authenticated;
grant execute on function public.approve_enrollment_request(uuid, boolean) to authenticated;
grant execute on function public.reject_enrollment_request(uuid, text) to authenticated;
grant execute on function public.withdraw_enrollment(uuid, text) to authenticated;
grant execute on function public.delete_enrollment_mistake(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges and RLS: read only; every write goes through the functions above.
-- A student reads their own requests and enrollments (Phase 4b), never others'.
-- ---------------------------------------------------------------------------
revoke all on table public.enrollment_requests from anon, authenticated;
revoke all on table public.enrollments from anon, authenticated;
revoke all on table public.audit_logs from anon, authenticated;
grant select on table public.enrollment_requests to authenticated;
grant select on table public.enrollments to authenticated;
grant select on table public.audit_logs to authenticated;

alter table public.enrollment_requests enable row level security;
alter table public.enrollments enable row level security;
alter table public.audit_logs enable row level security;

create policy enrollment_requests_select on public.enrollment_requests
for select to authenticated
using ((select app.is_teacher()) or student_id = (select app.current_student_id()));

create policy enrollments_select on public.enrollments
for select to authenticated
using ((select app.is_teacher()) or student_id = (select app.current_student_id()));

create policy audit_logs_select_teacher on public.audit_logs
for select to authenticated
using ((select app.is_teacher()));
