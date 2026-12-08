-- Phase 8c: assignments and submissions (OD-11, OD-40).
--
-- The Teacher creates an assignment for ONE class, publishes it and closes it.
-- A student with an active enrollment in that class submits a note and/or up
-- to 5 files (10 MB each). Late submissions are allowed and flagged; after
-- closing nothing more is accepted. Resubmitting replaces the previous
-- submission (one row per student and assignment). Grades come in 8d.
--
-- Students have no table access: they read through get_my_assignments() /
-- get_my_assignment() and write only through submit_assignment(). Files go
-- from the browser straight to the private bucket `submissions` with a signed
-- upload URL issued under the student's session (storage insert policy).
-- Object path: <assignment id>/<student id>/<uuid>.<ext>.

create type public.assignment_status as enum ('draft', 'published', 'closed');

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  instructions text check (instructions is null or char_length(instructions) <= 5000),
  due_at timestamptz,
  -- Maximum score (OD-11, default 10); null = feedback only. Used by 8d.
  max_score numeric(6, 2) default 10 check (max_score is null or (max_score > 0 and max_score <= 1000)),
  status public.assignment_status not null default 'draft',
  published_at timestamptz,
  closed_at timestamptz,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.assignments is 'Assignments for one class: draft → published → closed (reopen allowed). Phase 8c, OD-11.';

create index assignments_class_idx on public.assignments (class_id);

create trigger assignments_set_updated_at
before update on public.assignments
for each row execute function app.set_updated_at();

-- Lifecycle: draft → published → closed → published (reopen). Never back to
-- draft once published (students may have submitted). The class cannot
-- change, and a new or (re)published assignment needs a class that is still
-- running (draft, open, in progress).
create function app.assignments_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_class public.class_status;
begin
  if tg_op = 'UPDATE' then
    if new.class_id <> old.class_id then
      raise exception 'the class of an assignment cannot change' using errcode = 'JC032';
    end if;
    if new.status <> old.status and not (
      (old.status = 'draft' and new.status = 'published')
      or (old.status = 'published' and new.status = 'closed')
      or (old.status = 'closed' and new.status = 'published')
    ) then
      raise exception 'assignment cannot go from % to %', old.status, new.status using errcode = 'JC032';
    end if;
  elsif new.status = 'closed' then
    raise exception 'a new assignment cannot be closed' using errcode = 'JC032';
  end if;

  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    select c.status into v_class from public.classes c where c.id = new.class_id;
    if v_class not in ('draft', 'open', 'in_progress') then
      raise exception 'the class has ended' using errcode = 'JC030';
    end if;
  end if;
  if tg_op = 'INSERT' then
    select c.status into v_class from public.classes c where c.id = new.class_id;
    if v_class not in ('draft', 'open', 'in_progress') then
      raise exception 'the class has ended' using errcode = 'JC030';
    end if;
  end if;

  if new.status = 'published' then
    new.published_at := coalesce(case when tg_op = 'UPDATE' then old.published_at end, now());
    new.closed_at := null;
  elsif new.status = 'closed' then
    new.closed_at := coalesce(case when tg_op = 'UPDATE' and old.status = 'closed' then old.closed_at end, now());
  else
    new.published_at := null;
    new.closed_at := null;
  end if;
  return new;
end;
$$;

create trigger assignments_guard
before insert or update on public.assignments
for each row execute function app.assignments_guard();

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  student_id uuid not null references public.students (id),
  note text check (note is null or char_length(note) <= 5000),
  -- Time of the latest (re)submission; is_late compares it with the due time.
  submitted_at timestamptz not null default now(),
  is_late boolean not null default false,
  first_submitted_at timestamptz not null default now(),
  submit_count integer not null default 1 check (submit_count >= 1),
  unique (assignment_id, student_id)
);

comment on table public.submissions is 'One submission per student and assignment; resubmitting replaces it (OD-11). Written only by submit_assignment().';

create index submissions_student_idx on public.submissions (student_id);

create table public.submission_files (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions (id) on delete cascade,
  storage_path text not null unique
    check (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{1,5}$'),
  file_name text not null check (char_length(file_name) between 1 and 200),
  mime_type text not null check (char_length(mime_type) <= 200),
  size_bytes bigint not null check (size_bytes between 1 and 10485760),
  created_at timestamptz not null default now()
);

create index submission_files_submission_idx on public.submission_files (submission_id);

-- ---------------------------------------------------------------------------
-- Privileges and RLS: the Teacher manages assignments and reads submissions.
-- ---------------------------------------------------------------------------
revoke all on table public.assignments from anon, authenticated;
revoke all on table public.submissions from anon, authenticated;
revoke all on table public.submission_files from anon, authenticated;
grant select, insert, update, delete on table public.assignments to authenticated;
grant select on table public.submissions to authenticated;
grant select on table public.submission_files to authenticated;

alter table public.assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_files enable row level security;

create policy assignments_select_teacher on public.assignments
for select to authenticated using ((select app.is_teacher()));
create policy assignments_insert_teacher on public.assignments
for insert to authenticated with check ((select app.is_teacher()));
create policy assignments_update_teacher on public.assignments
for update to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));
-- Only drafts can be deleted: a published assignment may have submissions.
create policy assignments_delete_teacher on public.assignments
for delete to authenticated using ((select app.is_teacher()) and status = 'draft');

create policy submissions_select_teacher on public.submissions
for select to authenticated using ((select app.is_teacher()));
create policy submission_files_select_teacher on public.submission_files
for select to authenticated using ((select app.is_teacher()));

-- ---------------------------------------------------------------------------
-- Student side
-- ---------------------------------------------------------------------------

-- True when the current user is an active student with an active enrollment
-- in the class of this published (not closed) assignment.
create function app.student_can_submit(p_assignment uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.assignments a
    join public.enrollments e on e.class_id = a.class_id
    where a.id = p_assignment
      and a.status = 'published'
      and e.status = 'active'
      and e.student_id = app.current_student_id()
  );
$$;
revoke all on function app.student_can_submit(uuid) from public, anon;
grant execute on function app.student_can_submit(uuid) to authenticated;

-- Storage check for a submission object path: <assignment>/<own student id>/…
-- of an assignment the student can still submit to.
create function app.student_can_write_submission_object(p_path text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_student uuid := app.current_student_id();
begin
  if v_student is null
     or p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{1,5}$'
     or split_part(p_path, '/', 2) <> v_student::text then
    return false;
  end if;
  return app.student_can_submit(split_part(p_path, '/', 1)::uuid);
exception when invalid_text_representation then
  return false;
end;
$$;
revoke all on function app.student_can_write_submission_object(text) from public, anon;
grant execute on function app.student_can_write_submission_object(text) to authenticated;

-- Published and closed assignments of the student's active classes, with the
-- student's own submission summary. Drafts never show.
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
  file_count integer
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
         (select count(*)::int from public.submission_files f where f.submission_id = s.id)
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

-- One assignment with the student's own submission and files (jsonb), or null
-- when the student may not see it.
create function public.get_my_assignment(p_assignment uuid)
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
           'submission', (
             select jsonb_build_object(
                      'note', s.note,
                      'submitted_at', s.submitted_at,
                      'is_late', s.is_late,
                      'submit_count', s.submit_count,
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
revoke all on function public.get_my_assignment(uuid) from public, anon;
grant execute on function public.get_my_assignment(uuid) to authenticated;

-- Submit or resubmit. p_files: [{"path": "...", "name": "Bài làm.pdf"}], at
-- most 5; every path must be an uploaded object under <assignment>/<student>/.
-- Size and type come from Storage, not from the client. Returns the paths of
-- the previous files that are no longer part of the submission, for the app to
-- remove from Storage.
create function public.submit_assignment(p_assignment uuid, p_note text, p_files jsonb)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := app.current_student_id();
  v_assignment public.assignments%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_prefix text;
  v_paths text[];
  v_submission uuid;
  v_removed text[];
  v_file jsonb;
  v_object record;
begin
  if v_student is null then
    raise exception 'not an active student' using errcode = '42501';
  end if;

  select a.* into v_assignment from public.assignments a where a.id = p_assignment for share;
  if not found or not exists (
    select 1 from public.enrollments e
    where e.class_id = v_assignment.class_id and e.student_id = v_student and e.status = 'active'
  ) or v_assignment.status = 'draft' then
    raise exception 'assignment not found' using errcode = 'P0002';
  end if;
  if v_assignment.status = 'closed' then
    raise exception 'assignment is closed' using errcode = 'JC031';
  end if;

  if p_files is null or jsonb_typeof(p_files) <> 'array' or jsonb_array_length(p_files) > 5 then
    raise exception 'at most 5 files' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 5000 then
    raise exception 'note too long' using errcode = '22023';
  end if;
  if v_note is null and jsonb_array_length(p_files) = 0 then
    raise exception 'empty submission' using errcode = '22023';
  end if;

  v_prefix := p_assignment::text || '/' || v_student::text || '/';
  select coalesce(array_agg(x ->> 'path'), '{}') into v_paths from jsonb_array_elements(p_files) x;
  if (select count(distinct p) from unnest(v_paths) p) <> cardinality(v_paths) then
    raise exception 'duplicate file' using errcode = '22023';
  end if;
  for v_file in select * from jsonb_array_elements(p_files) loop
    if coalesce(v_file ->> 'path', '') !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{1,5}$'
       or left(v_file ->> 'path', length(v_prefix)) <> v_prefix
       or char_length(btrim(coalesce(v_file ->> 'name', ''))) not between 1 and 200 then
      raise exception 'invalid file' using errcode = '22023';
    end if;
    select (o.metadata ->> 'size')::bigint as size, o.metadata ->> 'mimetype' as mime into v_object
    from storage.objects o
    where o.bucket_id = 'submissions' and o.name = v_file ->> 'path';
    if not found then
      raise exception 'file not uploaded' using errcode = '22023';
    end if;
  end loop;

  insert into public.submissions as s (assignment_id, student_id, note, submitted_at, is_late)
  values (p_assignment, v_student, v_note, now(),
          v_assignment.due_at is not null and now() > v_assignment.due_at)
  on conflict (assignment_id, student_id) do update
    set note = excluded.note,
        submitted_at = excluded.submitted_at,
        is_late = excluded.is_late,
        submit_count = s.submit_count + 1
  returning s.id into v_submission;

  with gone as (
    delete from public.submission_files f
    where f.submission_id = v_submission and not (f.storage_path = any (v_paths))
    returning f.storage_path
  )
  select coalesce(array_agg(storage_path), '{}') into v_removed from gone;

  insert into public.submission_files (submission_id, storage_path, file_name, mime_type, size_bytes)
  select v_submission, x ->> 'path', btrim(x ->> 'name'),
         coalesce(o.metadata ->> 'mimetype', 'application/octet-stream'),
         coalesce((o.metadata ->> 'size')::bigint, 1)
  from jsonb_array_elements(p_files) x
  join storage.objects o on o.bucket_id = 'submissions' and o.name = x ->> 'path'
  on conflict (storage_path) do nothing;

  return v_removed;
end;
$$;
revoke all on function public.submit_assignment(uuid, text, jsonb) from public, anon;
grant execute on function public.submit_assignment(uuid, text, jsonb) to authenticated;

-- File of a submission for the download route: the Teacher, or the student
-- who submitted it. Nothing for anyone else.
create function public.get_submission_file(p_file uuid)
returns table (storage_path text, file_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return query
  select f.storage_path, f.file_name
  from public.submission_files f
  join public.submissions s on s.id = f.submission_id
  where f.id = p_file
    and (app.is_teacher() or s.student_id = app.current_student_id());
end;
$$;
revoke all on function public.get_submission_file(uuid) from public, anon;
grant execute on function public.get_submission_file(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: private bucket, 10 MB, the OD-11 student types only. Never HTML,
-- SVG or executables.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('submissions', 'submissions', false, 10485760, array[
  'application/pdf',
  'image/jpeg', 'image/png', 'image/heic', 'image/heif',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'audio/mpeg', 'audio/mp4', 'audio/x-m4a'
])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Read: the Teacher, or the student whose folder it is (own files only, AC8.2).
create policy submissions_objects_select on storage.objects
for select to authenticated
using (
  bucket_id = 'submissions'
  and ((select app.is_teacher()) or split_part(name, '/', 2) = (select app.current_student_id())::text)
);

-- Upload: only into the student's own folder of an assignment still open to them.
create policy submissions_objects_insert_student on storage.objects
for insert to authenticated
with check (bucket_id = 'submissions' and app.student_can_write_submission_object(name));

-- Delete: the student while the assignment is open (replacing files), or the
-- Teacher (erasure, OD-19).
create policy submissions_objects_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'submissions'
  and ((select app.is_teacher()) or app.student_can_write_submission_object(name))
);

-- ---------------------------------------------------------------------------
-- Erasure (OD-19): what a student wrote or uploaded is personal data. When
-- erase_student_data() anonymizes a student, their submission notes and file
-- rows go too (the app removes the Storage objects it listed beforehand).
-- ---------------------------------------------------------------------------
create function app.students_erase_submissions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.submissions s set note = null where s.student_id = new.id and s.note is not null;
  delete from public.submission_files f
   using public.submissions s
   where f.submission_id = s.id and s.student_id = new.id;
  return new;
end;
$$;
revoke all on function app.students_erase_submissions() from public, anon, authenticated;

create trigger students_erase_submissions
after update of anonymized_at on public.students
for each row
when (old.anonymized_at is null and new.anonymized_at is not null)
execute function app.students_erase_submissions();
