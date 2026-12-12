-- Notification for the student when the Teacher approves or rejects an
-- enrollment request (owner, 12-Dec-2026; extends OD-43's five events).
--
-- Written by a SECURITY DEFINER trigger like the other events. The row stores
-- only facts: the class code, the outcome and the Teacher's reason (a
-- rejected student already reads that reason on the class card). A student
-- without an active login gets nothing.

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'assignment_new', 'assignment_due', 'session_changed', 'submission_new', 'request_new',
  'request_decided'));

create function app.notify_request_decided()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'pending' and new.status in ('approved', 'rejected') then
    insert into public.notifications (recipient_id, kind, ref_id, data)
    select s.profile_id, 'request_decided', new.id,
           jsonb_build_object(
             'class_code', c.code,
             'approved', new.status = 'approved',
             'reason', new.decision_reason)
    from public.students s
    join public.profiles p on p.id = s.profile_id and p.status = 'active'
    join public.classes c on c.id = new.class_id
    where s.id = new.student_id and s.anonymized_at is null;
  end if;
  return null;
end;
$$;
revoke all on function app.notify_request_decided() from public, anon, authenticated;

create trigger enrollment_requests_notify_decided
after update of status on public.enrollment_requests
for each row execute function app.notify_request_decided();
