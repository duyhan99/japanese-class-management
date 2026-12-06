-- Phase 9a — Erasing a stopped student's personal data (OD-19).
--
-- No automatic retention period: the Teacher erases (anonymizes) a student on
-- demand. Personal data goes; enrollment, tuition and payment rows stay so
-- past totals do not change. Allowed only for a stopped student with no
-- active enrollment, no pending request and no outstanding tuition.
-- Not reversible: an erased record is frozen.

alter table public.students
  add column anonymized_at timestamptz;

-- ---------------------------------------------------------------------------
-- Guard: an erased record is frozen, and only erase_student_data() marks one.
-- SECURITY INVOKER on purpose: current_user is the API role (authenticated)
-- for direct table writes and the function owner inside erase_student_data().
-- ---------------------------------------------------------------------------
create function app.students_erasure_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if old.anonymized_at is not null then
      raise exception 'student data was erased' using errcode = '55000';
    end if;
    if new.anonymized_at is not null then
      raise exception 'use erase_student_data()' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function app.students_erasure_guard() from public, anon, authenticated;

create trigger students_erasure_guard
before update on public.students
for each row execute function app.students_erasure_guard();

-- The login of an erased student can never be unlocked again.
create function app.profiles_erasure_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'active' and old.status <> 'active' and exists (
    select 1 from public.students s where s.profile_id = new.id and s.anonymized_at is not null
  ) then
    raise exception 'student data was erased' using errcode = '55000';
  end if;
  return new;
end;
$$;
revoke all on function app.profiles_erasure_guard() from public, anon, authenticated;

create trigger profiles_erasure_guard
before update of status on public.profiles
for each row execute function app.profiles_erasure_guard();

-- ---------------------------------------------------------------------------
-- erase_student_data(student): Teacher only. Returns the linked login (if any)
-- and the avatar object to remove; the app then replaces the login's e-mail
-- (Auth admin API) and deletes the avatar file. Re-running on an erased
-- record changes nothing and returns the login again, so the app can retry.
-- Errors: P0002 not found · 22023 student not stopped · JC020 active
-- enrollment or pending request · JC021 outstanding tuition.
-- ---------------------------------------------------------------------------
create function public.erase_student_data(p_student_id uuid)
returns table (profile_id uuid, avatar_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student public.students%rowtype;
  v_avatar text;
  v_label text;
begin
  perform app.require_teacher();

  select * into v_student from public.students s where s.id = p_student_id for update;
  if not found then
    raise exception 'student not found' using errcode = 'P0002';
  end if;
  if v_student.anonymized_at is not null then
    return query select v_student.profile_id, null::text;
    return;
  end if;
  if v_student.status <> 'inactive' then
    raise exception 'stop the student first' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.enrollments e where e.student_id = p_student_id and e.status = 'active'
  ) or exists (
    select 1 from public.enrollment_requests r where r.student_id = p_student_id and r.status = 'pending'
  ) then
    raise exception 'student still has an active enrollment or a pending request' using errcode = 'JC020';
  end if;
  if exists (
    select 1
    from public.monthly_tuitions t
    join public.enrollments e on e.id = t.enrollment_id
    where e.student_id = p_student_id
      and not t.is_waived
      and t.amount_due > 0
      and not exists (
        select 1 from public.payments p where p.monthly_tuition_id = t.id and p.voided_at is null
      )
  ) then
    raise exception 'student has outstanding tuition' using errcode = 'JC021';
  end if;

  v_label := 'Học viên đã xoá ' || upper(left(p_student_id::text, 6));

  perform set_config('app.change_reason', 'personal data erased (OD-19)', true);

  -- Free text the student wrote, or that describes them.
  update public.enrollment_requests r set note = null
   where r.student_id = p_student_id and r.note is not null;
  update public.enrollments e set withdraw_reason = null
   where e.student_id = p_student_id and e.withdraw_reason is not null;

  -- The same text in the audit trail (including the rows just written).
  update public.audit_logs a
     set old_data = a.old_data - array['note', 'withdraw_reason'],
         new_data = a.new_data - array['note', 'withdraw_reason']
   where (a.table_name = 'enrollment_requests'
          and a.record_id in (select r.id from public.enrollment_requests r where r.student_id = p_student_id))
      or (a.table_name = 'enrollments'
          and a.record_id in (select e.id from public.enrollments e where e.student_id = p_student_id));

  -- The record itself (the display-name trigger copies the label to the profile).
  update public.students s
     set full_name = v_label,
         email = null,
         phone = null,
         date_of_birth = null,
         notes = null,
         anonymized_at = now()
   where s.id = p_student_id;

  if v_student.profile_id is not null then
    select p.avatar_path into v_avatar from public.profiles p where p.id = v_student.profile_id;
    update public.profiles p
       set display_name = v_label,
           phone = null,
           avatar_path = null,
           status = 'inactive'
     where p.id = v_student.profile_id;
  end if;

  insert into public.audit_logs (actor_id, table_name, record_id, action, reason)
  values (auth.uid(), 'students', p_student_id, 'update', 'personal data erased (OD-19)');

  perform set_config('app.change_reason', '', true);

  return query select v_student.profile_id, v_avatar;
end;
$$;
revoke all on function public.erase_student_data(uuid) from public, anon;
grant execute on function public.erase_student_data(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- The Teacher may delete avatar files (erasure removes the student's photo).
-- ---------------------------------------------------------------------------
create policy avatars_delete_teacher on storage.objects
for delete to authenticated
using (bucket_id = 'avatars' and (select app.is_teacher()));
