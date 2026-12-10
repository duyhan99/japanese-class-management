-- The teacher can set her own avatar too (students already can, OD-31).
-- The avatars bucket and the RPC were student-only; allow an active teacher in
-- her own folder. Students are unchanged; nobody can write another folder.

create or replace function public.set_my_avatar(p_path text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
begin
  if auth.uid() is null
     or not (app.is_teacher() or app.current_student_id() is not null) then
    raise exception 'not an active student or teacher' using errcode = '42501';
  end if;
  if p_path is not null then
    if split_part(p_path, '/', 1) <> auth.uid()::text then
      raise exception 'avatar must be in own folder' using errcode = '42501';
    end if;
    if not exists (
      select 1 from storage.objects o where o.bucket_id = 'avatars' and o.name = p_path
    ) then
      raise exception 'avatar file not found' using errcode = '22023';
    end if;
  end if;
  select p.avatar_path into v_old from public.profiles p where p.id = auth.uid();
  update public.profiles set avatar_path = p_path where id = auth.uid();
  return v_old;
end;
$$;

revoke all on function public.set_my_avatar(text) from public, anon;
grant execute on function public.set_my_avatar(text) to authenticated;

drop policy avatars_insert_own on storage.objects;
drop policy avatars_update_own on storage.objects;
drop policy avatars_delete_own on storage.objects;

create policy avatars_insert_own on storage.objects
for insert to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and ((select app.current_student_id()) is not null or (select app.is_teacher()))
);

create policy avatars_update_own on storage.objects
for update to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and ((select app.current_student_id()) is not null or (select app.is_teacher()))
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy avatars_delete_own on storage.objects
for delete to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and ((select app.current_student_id()) is not null or (select app.is_teacher()))
);
