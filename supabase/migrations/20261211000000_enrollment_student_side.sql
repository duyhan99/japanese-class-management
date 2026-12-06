-- Phase 4b — Enrollment, student side: catalogue (OD-21), request / cancel
-- (BR-ENR-07/08, AC4.1–4.2, AC4.6–4.7), the student's own classes (OD-08).
--
-- Students still have no SELECT on classes, locations or class_fees: they see
-- classes only through these SECURITY DEFINER functions, which return the
-- OD-21 fields and nothing else (no fee — OD-36, no other students' names).
--
-- Error codes (in addition to 20261210000000):
--   JC004 already active in the class
--   23505 a pending request for this class already exists

-- ---------------------------------------------------------------------------
-- Catalogue: Open and In-progress classes, with the caller's own state.
-- my_request_* is the student's latest request for the class (BR-ENR-09:
-- a rejection reason is shown to the student).
-- ---------------------------------------------------------------------------
create function public.get_class_catalog()
returns table (
  id uuid,
  code text,
  name text,
  level text,
  description text,
  status public.class_status,
  start_date date,
  end_date date,
  location_name text,
  location_address text,
  location_map_url text,
  has_seats boolean,
  is_enrolled boolean,
  my_request_id uuid,
  my_request_status public.request_status,
  my_request_reason text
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
  return query
  select c.id, c.code, c.name, c.level, c.description, c.status, c.start_date, c.end_date,
         l.name, l.address, l.map_url,
         (c.capacity is null or (
            select count(*) from public.enrollments e
            where e.class_id = c.id and e.status = 'active') < c.capacity),
         exists (
           select 1 from public.enrollments e
           where e.class_id = c.id and e.student_id = v_student and e.status = 'active'),
         r.id, r.status, r.decision_reason
  from public.classes c
  left join public.locations l on l.id = c.default_location_id
  left join lateral (
    select q.id, q.status, q.decision_reason
    from public.enrollment_requests q
    where q.class_id = c.id and q.student_id = v_student
    order by q.created_at desc
    limit 1
  ) r on true
  where c.status in ('open', 'in_progress')
  order by c.start_date nulls last, c.code;
end;
$$;

-- The caller's enrollments, history included (OD-08: withdrawn students keep
-- read access to their own records).
create function public.get_my_classes()
returns table (
  enrollment_id uuid,
  enrollment_status public.enrollment_status,
  enrolled_from date,
  enrolled_until date,
  class_id uuid,
  code text,
  name text,
  level text,
  class_status public.class_status,
  start_date date,
  end_date date,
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
  return query
  select e.id, e.status, e.start_date, e.end_date,
         c.id, c.code, c.name, c.level, c.status, c.start_date, c.end_date,
         l.name, l.address, l.map_url
  from public.enrollments e
  join public.classes c on c.id = e.class_id
  left join public.locations l on l.id = c.default_location_id
  where e.student_id = v_student
  order by (e.status = 'active') desc, e.start_date desc;
end;
$$;

-- A student asks to join an Open or In-progress class (BR-ENR-08). A full
-- class still takes requests: the Teacher decides (OD-07 over-capacity
-- confirmation). A request gives no access to class content (BR-ENR-10).
create function public.request_enrollment(p_class_id uuid, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := app.current_student_id();
  v_note text := nullif(regexp_replace(btrim(coalesce(p_note, '')), '\s+', ' ', 'g'), '');
  v_id uuid;
begin
  if v_student is null then
    raise exception 'not an active student' using errcode = '42501';
  end if;
  if char_length(v_note) > 500 then
    raise exception 'note too long' using errcode = '22023';
  end if;
  -- Same answer for a missing, draft or closed class: nothing to learn about hidden classes.
  if not exists (
    select 1 from public.classes c where c.id = p_class_id and c.status in ('open', 'in_progress')
  ) then
    raise exception 'class is not accepting requests' using errcode = 'JC002';
  end if;
  if exists (
    select 1 from public.enrollments e
    where e.class_id = p_class_id and e.student_id = v_student and e.status = 'active'
  ) then
    raise exception 'already in the class' using errcode = 'JC004';
  end if;

  insert into public.enrollment_requests (student_id, class_id, note)
  values (v_student, p_class_id, v_note)
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'a pending request already exists' using errcode = '23505';
end;
$$;

-- Only the student's own pending request (BR-ENR-07, AC4.7). Someone else's
-- request reads as "not found".
create function public.cancel_my_enrollment_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := app.current_student_id();
begin
  if v_student is null then
    raise exception 'not an active student' using errcode = '42501';
  end if;
  update public.enrollment_requests
     set status = 'cancelled', decided_at = now(), decided_by = auth.uid(),
         decision_reason = null
   where id = p_request_id and student_id = v_student and status = 'pending';
  if not found then
    raise exception 'pending request not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.get_class_catalog() from public, anon;
revoke all on function public.get_my_classes() from public, anon;
revoke all on function public.request_enrollment(uuid, text) from public, anon;
revoke all on function public.cancel_my_enrollment_request(uuid) from public, anon;
grant execute on function public.get_class_catalog() to authenticated;
grant execute on function public.get_my_classes() to authenticated;
grant execute on function public.request_enrollment(uuid, text) to authenticated;
grant execute on function public.cancel_my_enrollment_request(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- E-07: deactivating a student record cancels their pending requests.
-- Active enrollments stay (the Teacher withdraws them, OD-08).
-- ---------------------------------------------------------------------------
create function app.students_after_deactivate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('app.change_reason', 'student deactivated', true);
  update public.enrollment_requests
     set status = 'cancelled', decided_at = now(), decided_by = auth.uid(),
         decision_reason = 'student deactivated'
   where student_id = new.id and status = 'pending';
  perform set_config('app.change_reason', '', true);
  return null;
end;
$$;
revoke all on function app.students_after_deactivate() from public, anon, authenticated;

create trigger students_after_deactivate
after update of status on public.students
for each row
when (old.status = 'active' and new.status = 'inactive')
execute function app.students_after_deactivate();
