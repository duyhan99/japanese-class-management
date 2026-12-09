-- Phase 11: in-app notifications (OD-42 in-app only, OD-43 five events;
-- owner 09-Dec-2026).
--
-- Students: new assignment published for their class; assignment due soon
-- and not submitted; lesson session cancelled or moved.
-- Teacher: new submission (or resubmission); new enrollment request.
--
-- Rows are written by triggers (SECURITY DEFINER) and, for "due soon", by
-- my_notification_count() when the student opens the app: no scheduled job.
-- A row stores the kind and the facts (data); the app writes the Vietnamese
-- text and the link. Users read only their own rows, through RLS or the
-- RPCs; nobody inserts, updates or deletes them directly.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in (
    'assignment_new', 'assignment_due', 'session_changed', 'submission_new', 'request_new')),
  ref_id uuid not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
comment on table public.notifications is
  'In-app notifications (Phase 11, OD-42/OD-43). Written by triggers and RPCs only.';
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
-- One "due soon" reminder per student and assignment.
create unique index notifications_due_once on public.notifications (recipient_id, kind, ref_id)
  where kind = 'assignment_due';

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;

create policy notifications_select_own on public.notifications
for select to authenticated
using (recipient_id = (select auth.uid()) and (select app.is_active_user()));

-- ---------------------------------------------------------------------------
-- Recipients
-- ---------------------------------------------------------------------------

-- Profiles of the students actively enrolled in a class, with an active login.
create function app.class_student_profiles(p_class uuid)
returns table (profile_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct s.profile_id
  from public.enrollments e
  join public.students s on s.id = e.student_id
  join public.profiles p on p.id = s.profile_id
  where e.class_id = p_class
    and e.status = 'active'
    and p.status = 'active';
$$;
revoke all on function app.class_student_profiles(uuid) from public, anon, authenticated;

create function app.active_teacher_profiles()
returns table (profile_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.profiles p where p.role = 'teacher' and p.status = 'active';
$$;
revoke all on function app.active_teacher_profiles() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- New assignment: the first time it leaves the draft state (not a reopen).
create function app.notify_assignment_new()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status = 'draft') then
    insert into public.notifications (recipient_id, kind, ref_id, data)
    select r.profile_id, 'assignment_new', new.id,
           jsonb_build_object('title', new.title, 'class_code', c.code, 'due_at', new.due_at)
    from app.class_student_profiles(new.class_id) r
    cross join public.classes c
    where c.id = new.class_id;
  end if;
  return null;
end;
$$;
revoke all on function app.notify_assignment_new() from public, anon, authenticated;

create trigger assignments_notify_new
after insert or update of status on public.assignments
for each row execute function app.notify_assignment_new();

-- Session cancelled, or its time changed, while it is still ahead.
create function app.notify_session_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cancelled boolean := new.status = 'cancelled' and old.status <> 'cancelled';
  v_moved boolean := new.status = 'scheduled'
    and (new.start_at is distinct from old.start_at or new.end_at is distinct from old.end_at);
begin
  if (v_cancelled or v_moved) and greatest(old.start_at, new.start_at) > now() then
    insert into public.notifications (recipient_id, kind, ref_id, data)
    select r.profile_id, 'session_changed', new.id,
           jsonb_build_object(
             'class_code', c.code,
             'cancelled', v_cancelled,
             'start_at', new.start_at,
             'end_at', new.end_at,
             'old_start_at', old.start_at)
    from app.class_student_profiles(new.class_id) r
    cross join public.classes c
    where c.id = new.class_id;
  end if;
  return null;
end;
$$;
revoke all on function app.notify_session_changed() from public, anon, authenticated;

create trigger lesson_sessions_notify_changed
after update of status, start_at, end_at on public.lesson_sessions
for each row execute function app.notify_session_changed();

-- New submission or resubmission: the Teacher.
create function app.notify_submission_new()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.submit_count is distinct from old.submit_count then
    insert into public.notifications (recipient_id, kind, ref_id, data)
    select r.profile_id, 'submission_new', new.assignment_id,
           jsonb_build_object(
             'student_id', s.id,
             'student_name', s.full_name,
             'title', a.title,
             'class_code', c.code,
             'resubmitted', tg_op = 'UPDATE')
    from app.active_teacher_profiles() r
    cross join public.students s
    cross join public.assignments a
    join public.classes c on c.id = a.class_id
    where s.id = new.student_id and a.id = new.assignment_id;
  end if;
  return null;
end;
$$;
revoke all on function app.notify_submission_new() from public, anon, authenticated;

create trigger submissions_notify_new
after insert or update of submit_count on public.submissions
for each row execute function app.notify_submission_new();

-- New enrollment request: the Teacher.
create function app.notify_request_new()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'pending' then
    insert into public.notifications (recipient_id, kind, ref_id, data)
    select r.profile_id, 'request_new', new.id,
           jsonb_build_object('student_id', s.id, 'student_name', s.full_name, 'class_code', c.code)
    from app.active_teacher_profiles() r
    cross join public.students s
    cross join public.classes c
    where s.id = new.student_id and c.id = new.class_id;
  end if;
  return null;
end;
$$;
revoke all on function app.notify_request_new() from public, anon, authenticated;

create trigger enrollment_requests_notify_new
after insert on public.enrollment_requests
for each row execute function app.notify_request_new();

-- Erasure (OD-19): the student's own notifications and the Teacher's
-- notifications naming the student go too.
create function app.students_erase_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications n
   where n.recipient_id = old.profile_id
      or n.data ->> 'student_id' = new.id::text;
  return new;
end;
$$;
revoke all on function app.students_erase_notifications() from public, anon, authenticated;

create trigger students_erase_notifications
after update of anonymized_at on public.students
for each row
when (old.anonymized_at is null and new.anonymized_at is not null)
execute function app.students_erase_notifications();

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Unread count for the bell. For a student it first adds "due soon"
-- reminders (published, due within 48 hours, not submitted; once per
-- assignment). It also drops the caller's rows older than 90 days.
create function public.my_notification_count()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_student uuid := app.current_student_id();
begin
  if v_user is null or not app.is_active_user() then
    return 0;
  end if;
  if v_student is not null then
    insert into public.notifications (recipient_id, kind, ref_id, data)
    select v_user, 'assignment_due', a.id,
           jsonb_build_object('title', a.title, 'class_code', c.code, 'due_at', a.due_at)
    from public.assignments a
    join public.classes c on c.id = a.class_id
    join public.enrollments e
      on e.class_id = a.class_id and e.status = 'active' and e.student_id = v_student
    where a.status = 'published'
      and a.due_at > now()
      and a.due_at <= now() + interval '48 hours'
      and not exists (
        select 1 from public.submissions s
        where s.assignment_id = a.id and s.student_id = v_student)
    on conflict (recipient_id, kind, ref_id) where kind = 'assignment_due' do nothing;
  end if;
  delete from public.notifications
   where recipient_id = v_user and created_at < now() - interval '90 days';
  return (select count(*)::int from public.notifications
          where recipient_id = v_user and read_at is null);
end;
$$;
revoke all on function public.my_notification_count() from public, anon;
grant execute on function public.my_notification_count() to authenticated;

-- The latest 50 notifications, as they were (read_at null = new), then all
-- marked read: opening the list reads them.
create function public.get_my_notifications()
returns table (
  id uuid,
  kind text,
  ref_id uuid,
  data jsonb,
  created_at timestamptz,
  read_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or not app.is_active_user() then
    raise exception 'not an active user' using errcode = '42501';
  end if;
  return query
  select n.id, n.kind, n.ref_id, n.data, n.created_at, n.read_at
  from public.notifications n
  where n.recipient_id = v_user
  order by n.created_at desc, n.id
  limit 50;
  update public.notifications n
     set read_at = now()
   where n.recipient_id = v_user and n.read_at is null;
end;
$$;
revoke all on function public.get_my_notifications() from public, anon;
grant execute on function public.get_my_notifications() to authenticated;
