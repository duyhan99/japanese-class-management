-- Phase 8c follow-up (owner, 08-Dec-2026): an assignment can carry the
-- exercise itself as files (PDF, Word, images, audio) or https links. Students
-- of the class download it, do it and submit as before.
--
-- Files live in the private bucket `assignments`, path `<attachment id>/<safe
-- name>`. The Teacher manages them; a student reads them only while the
-- assignment is published or closed and they are actively enrolled in its
-- class (same visibility as get_my_assignment()).

create table public.assignment_attachments (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  kind text not null check (kind in ('file', 'link')),
  storage_path text unique,
  file_name text check (char_length(file_name) between 1 and 200),
  mime_type text,
  size_bytes integer check (size_bytes between 1 and 20971520),
  url text check (url ~ '^https://' and char_length(url) <= 2000),
  created_by uuid default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint assignment_attachments_kind_fields check (
    (kind = 'file' and storage_path is not null and file_name is not null
       and mime_type is not null and size_bytes is not null and url is null)
    or (kind = 'link' and url is not null and storage_path is null
       and file_name is null and mime_type is null and size_bytes is null)
  ),
  constraint assignment_attachments_path_shape check (
    storage_path is null
    or storage_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]{1,100}$'
  )
);
comment on table public.assignment_attachments is
  'Exercise files (bucket assignments) or https links attached to an assignment (Phase 8c).';
create index assignment_attachments_assignment_idx on public.assignment_attachments (assignment_id);

-- At most 10 per assignment.
create function app.assignment_attachments_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.assignment_attachments where assignment_id = new.assignment_id) >= 10 then
    raise exception 'too many attachments' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function app.assignment_attachments_limit() from public, anon;

create trigger assignment_attachments_limit
before insert on public.assignment_attachments
for each row execute function app.assignment_attachments_limit();

alter table public.assignment_attachments enable row level security;

-- Teacher: select, insert, delete (no update: replace = delete + add).
-- Students have no table access; they read through get_my_assignment().
revoke all on public.assignment_attachments from anon, authenticated;
grant select, insert, delete on public.assignment_attachments to authenticated;

create policy assignment_attachments_select_teacher on public.assignment_attachments
for select to authenticated using ((select app.is_teacher()));
create policy assignment_attachments_insert_teacher on public.assignment_attachments
for insert to authenticated with check ((select app.is_teacher()));
create policy assignment_attachments_delete_teacher on public.assignment_attachments
for delete to authenticated using ((select app.is_teacher()));

-- ---------------------------------------------------------------------------
-- Student visibility (published or closed, active enrollment in the class).
-- ---------------------------------------------------------------------------
create function app.student_can_see_assignment(p_assignment uuid)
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
      and a.status in ('published', 'closed')
      and e.status = 'active'
      and e.student_id = app.current_student_id()
  );
$$;
revoke all on function app.student_can_see_assignment(uuid) from public, anon;
grant execute on function app.student_can_see_assignment(uuid) to authenticated;

create function app.student_can_read_assignment_object(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.assignment_attachments t
    where t.storage_path = p_path
      and app.student_can_see_assignment(t.assignment_id)
  );
$$;
revoke all on function app.student_can_read_assignment_object(text) from public, anon;
grant execute on function app.student_can_read_assignment_object(text) to authenticated;

-- One attachment file for the download route: the Teacher, or a student who
-- can see the assignment. Nothing for anyone else.
create function public.get_assignment_attachment(p_attachment uuid)
returns table (storage_path text, file_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return query
  select t.storage_path, t.file_name
  from public.assignment_attachments t
  where t.id = p_attachment
    and t.kind = 'file'
    and (app.is_teacher() or app.student_can_see_assignment(t.assignment_id));
end;
$$;
revoke all on function public.get_assignment_attachment(uuid) from public, anon;
grant execute on function public.get_assignment_attachment(uuid) to authenticated;

-- get_my_assignment() now also returns the attachments (no storage paths).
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

-- ---------------------------------------------------------------------------
-- Storage: private bucket, 20 MB, the same types as materials. Never HTML,
-- SVG or executables.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('assignments', 'assignments', false, 20971520, array[
  'application/pdf',
  'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac'
])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy assignments_objects_select on storage.objects
for select to authenticated
using (
  bucket_id = 'assignments'
  and ((select app.is_teacher()) or app.student_can_read_assignment_object(name))
);

create policy assignments_objects_insert_teacher on storage.objects
for insert to authenticated
with check (bucket_id = 'assignments' and (select app.is_teacher()));

create policy assignments_objects_delete_teacher on storage.objects
for delete to authenticated
using (bucket_id = 'assignments' and (select app.is_teacher()));
