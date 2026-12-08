-- Phase 8d: grades and feedback (OD-11, AC8.4; owner details 08-Dec-2026).
--
-- - The Teacher grades each submission: a score from 0 to the assignment's
--   maximum (required on a scored assignment), with optional feedback; on a
--   feedback-only assignment the feedback is required and there is no score.
-- - Students see nothing until the Teacher presses "Chấm xong" for the whole
--   assignment (results_released_at). Submissions graded after that are
--   visible at once. Grades can be changed after release.
-- - A graded submission cannot be resubmitted (JC033) until the Teacher
--   reopens it ("Cho nộp lại"), which clears the score but keeps the feedback.
-- - Late submissions are not penalised automatically.
-- Students still have no table access: everything goes through the RPCs.

alter table public.submissions
  add column score numeric(6, 2) check (score >= 0),
  add column feedback text check (char_length(feedback) between 1 and 5000),
  add column graded_at timestamptz,
  add column graded_by uuid references public.profiles (id),
  add constraint submissions_score_needs_grade check (score is null or graded_at is not null);

alter table public.assignments
  add column results_released_at timestamptz;

-- The maximum score cannot drop below a score already given, and an assignment
-- with scores cannot become feedback-only.
create function app.assignments_max_score_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.max_score is distinct from old.max_score and exists (
    select 1 from public.submissions s
    where s.assignment_id = new.id and s.score is not null
      and (new.max_score is null or s.score > new.max_score)
  ) then
    raise exception 'scores already given exceed the new maximum' using errcode = 'JC034';
  end if;
  return new;
end;
$$;
revoke all on function app.assignments_max_score_guard() from public, anon, authenticated;

create trigger assignments_max_score_guard
before update of max_score on public.assignments
for each row execute function app.assignments_max_score_guard();

-- ---------------------------------------------------------------------------
-- Teacher RPCs
-- ---------------------------------------------------------------------------

-- Grade (or re-grade) one submission.
create function public.grade_submission(p_submission uuid, p_score numeric, p_feedback text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max numeric;
  v_feedback text := nullif(btrim(coalesce(p_feedback, '')), '');
begin
  if not app.is_teacher() then
    raise exception 'teacher only' using errcode = '42501';
  end if;
  select a.max_score into v_max
  from public.submissions s
  join public.assignments a on a.id = s.assignment_id
  where s.id = p_submission
  for update of s;
  if not found then
    raise exception 'submission not found' using errcode = 'P0002';
  end if;
  if v_feedback is not null and char_length(v_feedback) > 5000 then
    raise exception 'feedback too long' using errcode = '22023';
  end if;
  if v_max is null then
    -- Feedback-only assignment.
    if p_score is not null or v_feedback is null then
      raise exception 'feedback is required, no score' using errcode = '22023';
    end if;
  elsif p_score is null or p_score < 0 or p_score > v_max or p_score <> round(p_score, 2) then
    raise exception 'score must be between 0 and %', v_max using errcode = '22023';
  end if;

  update public.submissions
     set score = p_score, feedback = v_feedback, graded_at = now(), graded_by = auth.uid()
   where id = p_submission;
end;
$$;
revoke all on function public.grade_submission(uuid, numeric, text) from public, anon;
grant execute on function public.grade_submission(uuid, numeric, text) to authenticated;

-- "Cho nộp lại": the student may resubmit; the score goes, the feedback stays.
create function public.reopen_submission(p_submission uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not app.is_teacher() then
    raise exception 'teacher only' using errcode = '42501';
  end if;
  update public.submissions
     set score = null, graded_at = null, graded_by = null
   where id = p_submission;
  if not found then
    raise exception 'submission not found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.reopen_submission(uuid) from public, anon;
grant execute on function public.reopen_submission(uuid) to authenticated;

-- "Chấm xong": students see the results of the whole assignment from now on.
create function public.release_results(p_assignment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not app.is_teacher() then
    raise exception 'teacher only' using errcode = '42501';
  end if;
  update public.assignments
     set results_released_at = coalesce(results_released_at, now())
   where id = p_assignment and status <> 'draft';
  if not found then
    raise exception 'assignment not found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.release_results(uuid) from public, anon;
grant execute on function public.release_results(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Student RPCs: grades only after release.
-- ---------------------------------------------------------------------------

drop function public.get_my_assignments();
create function public.get_my_assignments()
returns table (
  id uuid,
  class_code text,
  class_name text,
  title text,
  due_at timestamptz,
  status public.assignment_status,
  published_at timestamptz,
  submitted_at timestamptz,
  is_late boolean,
  file_count integer,
  max_score numeric,
  is_graded boolean,
  score numeric,
  has_feedback boolean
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
  select a.id, c.code, c.name, a.title, a.due_at, a.status, a.published_at,
         s.submitted_at, s.is_late,
         (select count(*)::int from public.submission_files f where f.submission_id = s.id),
         a.max_score,
         -- Locked for resubmission: the student may know it is being graded.
         s.graded_at is not null,
         case when a.results_released_at is not null then s.score end,
         a.results_released_at is not null and s.feedback is not null
  from public.assignments a
  join public.classes c on c.id = a.class_id
  join public.enrollments e on e.class_id = a.class_id and e.status = 'active' and e.student_id = v_student
  left join public.submissions s on s.assignment_id = a.id and s.student_id = v_student
  where a.status in ('published', 'closed')
  order by (a.status = 'closed'), a.due_at nulls last, a.published_at desc;
end;
$$;
revoke all on function public.get_my_assignments() from public, anon;
grant execute on function public.get_my_assignments() to authenticated;

create or replace function public.get_my_assignment(p_assignment uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_student uuid := app.current_student_id();
  v_result jsonb;
begin
  if v_student is null then
    raise exception 'not an active student' using errcode = '42501';
  end if;
  select jsonb_build_object(
           'id', a.id,
           'class_code', c.code,
           'class_name', c.name,
           'title', a.title,
           'instructions', a.instructions,
           'due_at', a.due_at,
           'status', a.status,
           'published_at', a.published_at,
           'max_score', a.max_score,
           'attachments', coalesce((
             select jsonb_agg(jsonb_build_object(
                      'id', t.id, 'kind', t.kind, 'file_name', t.file_name,
                      'size_bytes', t.size_bytes, 'url', t.url) order by t.created_at, t.id)
             from public.assignment_attachments t where t.assignment_id = a.id), '[]'::jsonb),
           'submission', (
             select jsonb_build_object(
                      'note', s.note,
                      'submitted_at', s.submitted_at,
                      'is_late', s.is_late,
                      'submit_count', s.submit_count,
                      'is_graded', s.graded_at is not null,
                      'score', case when a.results_released_at is not null then s.score end,
                      'feedback', case when a.results_released_at is not null then s.feedback end,
                      'files', coalesce((
                        select jsonb_agg(jsonb_build_object(
                                 'id', f.id, 'path', f.storage_path, 'file_name', f.file_name,
                                 'size_bytes', f.size_bytes) order by f.created_at, f.file_name)
                        from public.submission_files f where f.submission_id = s.id), '[]'::jsonb))
             from public.submissions s
             where s.assignment_id = a.id and s.student_id = v_student))
    into v_result
  from public.assignments a
  join public.classes c on c.id = a.class_id
  join public.enrollments e on e.class_id = a.class_id and e.status = 'active' and e.student_id = v_student
  where a.id = p_assignment
    and a.status in ('published', 'closed')
  limit 1;
  return v_result;
end;
$$;

-- A graded submission cannot be resubmitted (JC033). submit_assignment()
-- updates the submission row before touching its files, so the error rolls
-- the whole resubmission back.
create function app.submissions_lock_graded()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Only a resubmission raises submit_count (erasure clears the note: allowed).
  if old.graded_at is not null and new.submit_count is distinct from old.submit_count then
    raise exception 'submission already graded' using errcode = 'JC033';
  end if;
  return new;
end;
$$;
revoke all on function app.submissions_lock_graded() from public, anon, authenticated;

create trigger submissions_lock_graded
before update on public.submissions
for each row execute function app.submissions_lock_graded();

-- Erasure (OD-19) also clears the feedback written about the student.
create or replace function app.students_erase_submissions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.submissions s set note = null, feedback = null
   where s.student_id = new.id and (s.note is not null or s.feedback is not null);
  delete from public.submission_files f
   using public.submissions s
   where f.submission_id = s.id and s.student_id = new.id;
  return new;
end;
$$;
