-- Phase 8a (OD-39): one online lesson link per class (Google Meet or similar).
-- Teacher edits it with the class (existing RLS on classes: teacher only).
-- Students read it only through get_my_sessions(), i.e. only for sessions of
-- classes they are enrolled in on that date.

alter table public.classes
  add column meeting_url text
  check (meeting_url is null or (meeting_url ~ '^https://[^[:space:]]+$' and char_length(meeting_url) <= 500));

comment on column public.classes.meeting_url is
  'Online lesson link (https). Visible to enrolled students via get_my_sessions() (OD-39).';

-- The return type changes, so the function is dropped and created again.
drop function public.get_my_sessions(date, date);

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
  location_map_url text,
  meeting_url text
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
         s.status, s.cancel_reason, s.topic, l.name, l.address, l.map_url, c.meeting_url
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
