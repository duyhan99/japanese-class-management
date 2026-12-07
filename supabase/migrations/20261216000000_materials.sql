-- Phase 8b: learning materials (OD-11 file rules, OD-40 sharing).
--
-- A material is a file in the private bucket `materials` or an https link.
-- The Teacher shares it with one or more classes and publishes it. A student
-- sees a published material while they have an ACTIVE enrollment in one of
-- its classes (withdrawn/completed students lose access, OD-08).
--
-- Students have no table access: they list through get_my_materials() and
-- download a file with a short-lived signed URL, which Storage only issues
-- when the storage.objects policy below (app.student_can_read_material) allows.
-- Uploads go from the browser straight to Storage with a signed upload URL
-- created under the Teacher's session (insert policy: teacher only).

create type public.material_kind as enum ('file', 'link');

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text check (description is null or char_length(description) <= 2000),
  kind public.material_kind not null,
  url text check (url is null or (url ~ '^https://[^[:space:]]+$' and char_length(url) <= 2000)),
  storage_path text unique check (storage_path is null or storage_path ~ '^[0-9a-f-]{36}/[^/]{1,200}$'),
  file_name text check (file_name is null or char_length(file_name) between 1 and 200),
  mime_type text check (mime_type is null or char_length(mime_type) <= 200),
  size_bytes bigint check (size_bytes is null or size_bytes between 1 and 20971520),
  is_published boolean not null default false,
  published_at timestamptz,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint materials_kind_fields check (
    (kind = 'link' and url is not null and storage_path is null and file_name is null)
    or (kind = 'file' and url is null and storage_path is not null and file_name is not null and size_bytes is not null)
  ),
  constraint materials_published_at check (is_published = (published_at is not null))
);

comment on table public.materials is 'Teacher materials: a file in bucket materials or an https link (Phase 8b, OD-40).';

create trigger materials_set_updated_at
before update on public.materials
for each row execute function app.set_updated_at();

-- Published materials keep the first publication time; unpublishing clears it.
create function app.materials_publish_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_published and (tg_op = 'INSERT' or not old.is_published) then
    new.published_at := now();
  elsif not new.is_published then
    new.published_at := null;
  end if;
  return new;
end;
$$;

create trigger materials_publish_stamp
before insert or update of is_published on public.materials
for each row execute function app.materials_publish_stamp();

create table public.material_classes (
  material_id uuid not null references public.materials (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (material_id, class_id)
);

create index material_classes_class_idx on public.material_classes (class_id);

-- ---------------------------------------------------------------------------
-- Privileges and RLS: teacher only on the tables.
-- ---------------------------------------------------------------------------
revoke all on table public.materials from anon, authenticated;
revoke all on table public.material_classes from anon, authenticated;
grant select, insert, update, delete on table public.materials to authenticated;
grant select, insert, delete on table public.material_classes to authenticated;

alter table public.materials enable row level security;
alter table public.material_classes enable row level security;

create policy materials_select_teacher on public.materials
for select to authenticated using ((select app.is_teacher()));
create policy materials_insert_teacher on public.materials
for insert to authenticated with check ((select app.is_teacher()));
create policy materials_update_teacher on public.materials
for update to authenticated using ((select app.is_teacher())) with check ((select app.is_teacher()));
create policy materials_delete_teacher on public.materials
for delete to authenticated using ((select app.is_teacher()));

create policy material_classes_select_teacher on public.material_classes
for select to authenticated using ((select app.is_teacher()));
create policy material_classes_insert_teacher on public.material_classes
for insert to authenticated with check ((select app.is_teacher()));
create policy material_classes_delete_teacher on public.material_classes
for delete to authenticated using ((select app.is_teacher()));

-- ---------------------------------------------------------------------------
-- Student access
-- ---------------------------------------------------------------------------

-- True when the current user is an active student with an active enrollment
-- in a class that the published material is shared with.
create function app.student_can_read_material(p_material uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.materials m
    join public.material_classes mc on mc.material_id = m.id
    join public.enrollments e on e.class_id = mc.class_id
    where m.id = p_material
      and m.is_published
      and e.status = 'active'
      and e.student_id = app.current_student_id()
  );
$$;
revoke all on function app.student_can_read_material(uuid) from public, anon;
grant execute on function app.student_can_read_material(uuid) to authenticated;

-- Same check for a Storage object path (used by the storage.objects policy).
create function app.student_can_read_material_object(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.materials m
    where m.storage_path = p_path
      and app.student_can_read_material(m.id)
  );
$$;
revoke all on function app.student_can_read_material_object(text) from public, anon;
grant execute on function app.student_can_read_material_object(text) to authenticated;

-- Published materials of the student's active classes (no teacher fields).
create function public.get_my_materials()
returns table (
  id uuid,
  title text,
  description text,
  kind public.material_kind,
  url text,
  file_name text,
  mime_type text,
  size_bytes bigint,
  published_at timestamptz,
  class_codes text[]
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
  select m.id, m.title, m.description, m.kind, m.url, m.file_name, m.mime_type, m.size_bytes,
         m.published_at, array_agg(distinct c.code order by c.code)
  from public.materials m
  join public.material_classes mc on mc.material_id = m.id
  join public.classes c on c.id = mc.class_id
  join public.enrollments e on e.class_id = mc.class_id
  where m.is_published
    and e.status = 'active'
    and e.student_id = v_student
  group by m.id
  order by m.published_at desc, m.title;
end;
$$;
revoke all on function public.get_my_materials() from public, anon;
grant execute on function public.get_my_materials() to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: private bucket, 20 MB, allow-listed types (OD-11). Never HTML,
-- SVG or executables. Path: <uuid>/<file name>.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materials', 'materials', false, 20971520, array[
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

create policy materials_objects_select on storage.objects
for select to authenticated
using (
  bucket_id = 'materials'
  and ((select app.is_teacher()) or app.student_can_read_material_object(name))
);

create policy materials_objects_insert_teacher on storage.objects
for insert to authenticated
with check (bucket_id = 'materials' and (select app.is_teacher()));

create policy materials_objects_delete_teacher on storage.objects
for delete to authenticated
using (bucket_id = 'materials' and (select app.is_teacher()));

-- File of one material for the download route: the Teacher, or a student who
-- may read it (published + active enrollment). Nothing for anyone else.
create function public.get_material_file(p_material uuid)
returns table (storage_path text, file_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (app.is_teacher() or app.student_can_read_material(p_material)) then
    return;
  end if;
  return query
  select m.storage_path, m.file_name
  from public.materials m
  where m.id = p_material and m.kind = 'file';
end;
$$;
revoke all on function public.get_material_file(uuid) from public, anon;
grant execute on function public.get_material_file(uuid) to authenticated;
