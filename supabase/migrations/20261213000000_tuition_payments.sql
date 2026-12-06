-- Phase 7 — Monthly tuition and payments. Teacher only (OD-36): students have
-- no access to any row here.
--
-- Owner decisions (06-Dec-2026):
--   OD-01 mid-month start: the Teacher decides; the system suggests an amount
--         prorated by the class's sessions left in the month (rounded to 1.000 ₫).
--   OD-02 the Teacher generates a month for all classes or one class (preview
--         first, idempotent), or creates one record; no scheduled job.
--   OD-05 withdrawal: no automatic refund; the Teacher adjusts or waives with a reason.
--   OD-06 amount = class fee in force (snapshot); no per-student override.
--   OD-23 due date = a configurable day of the billing month (default 10).
--   OD-24 cancelled sessions have no automatic effect on tuition.
--   OD-30 one payment per month; paying ahead = one record and payment per month.
--   OD-38 paid in full: one non-voided payment, equal to the amount due.
--
-- Writes go only through the SECURITY DEFINER functions below; the tables are
-- read-only to clients. Payments are append-only (void with a reason) and no
-- tuition or payment row is ever deleted.
--
-- Error codes (in addition to earlier phases):
--   JC010 no class fee in force for the month
--   JC011 the tuition already has a valid payment
--   JC012 the tuition is waived
--   JC003 (existing) an enrollment with tuition cannot be deleted as a mistake

create type public.fee_basis as enum ('class_fee', 'prorated', 'manual');
create type public.payment_method as enum ('cash', 'bank_transfer', 'other');

-- ---------------------------------------------------------------------------
-- Settings (single row). Only the tuition due day for now (OD-23).
-- ---------------------------------------------------------------------------
create table public.app_settings (
  id smallint primary key default 1 check (id = 1),
  tuition_due_day smallint not null default 10 check (tuition_due_day between 1 and 28),
  updated_by uuid references public.profiles (id) default auth.uid(),
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.monthly_tuitions (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete restrict,
  billing_month date not null,
  amount_due bigint not null check (amount_due between 0 and 1000000000),
  fee_basis public.fee_basis not null,
  calc_note text check (calc_note is null or char_length(calc_note) <= 500),
  due_date date,
  is_waived boolean not null default false,
  waived_reason text check (waived_reason is null or char_length(waived_reason) <= 500),
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint monthly_tuitions_month_first_day check (
    billing_month = date_trunc('month', billing_month)::date and billing_month >= date '2000-01-01'),
  constraint monthly_tuitions_due_in_range check (due_date is null or due_date >= billing_month),
  constraint monthly_tuitions_waived_reason check (is_waived = (waived_reason is not null)),
  constraint monthly_tuitions_enrollment_month_key unique (enrollment_id, billing_month)
);
create index monthly_tuitions_month_idx on public.monthly_tuitions (billing_month);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  monthly_tuition_id uuid not null references public.monthly_tuitions (id) on delete restrict,
  amount bigint not null check (amount > 0),
  paid_on date not null check (paid_on >= date '2000-01-01'),
  method public.payment_method not null,
  reference text check (reference is null or char_length(reference) <= 100),
  note text check (note is null or char_length(note) <= 500),
  recorded_by uuid references public.profiles (id) default auth.uid(),
  recorded_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references public.profiles (id),
  void_reason text check (void_reason is null or char_length(void_reason) <= 500),
  constraint payments_void_reason check ((voided_at is null) = (void_reason is null))
);
-- OD-38 / AC7.3: at most one valid payment per tuition, also under concurrent inserts.
create unique index payments_one_valid_key on public.payments (monthly_tuition_id)
  where voided_at is null;

create trigger monthly_tuitions_set_updated_at
before update on public.monthly_tuitions
for each row execute function app.set_updated_at();

-- ---------------------------------------------------------------------------
-- Guards (whoever writes: the functions below, or the owner in SQL)
-- ---------------------------------------------------------------------------
create function app.monthly_tuitions_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enr record;
begin
  if tg_op = 'DELETE' then
    raise exception 'tuition records are never deleted' using errcode = '55000';
  end if;
  select e.start_date, e.end_date, c.status as class_status
    into v_enr
    from public.enrollments e join public.classes c on c.id = e.class_id
   where e.id = new.enrollment_id;
  if v_enr.class_status = 'archived' then
    raise exception 'class is archived' using errcode = '55000';
  end if;
  if tg_op = 'INSERT' then
    -- BR-FEE-17: only months the enrollment covers.
    if new.billing_month < date_trunc('month', v_enr.start_date)::date
       or (v_enr.end_date is not null and new.billing_month > v_enr.end_date) then
      raise exception 'month outside the enrollment' using errcode = '22023';
    end if;
    return new;
  end if;
  if new.enrollment_id <> old.enrollment_id or new.billing_month <> old.billing_month then
    raise exception 'enrollment and month cannot change' using errcode = '22023';
  end if;
  -- AC7.2 / tests: a paid record keeps its amount and cannot be waived.
  if (new.amount_due <> old.amount_due or (new.is_waived and not old.is_waived))
     and exists (select 1 from public.payments p
                 where p.monthly_tuition_id = new.id and p.voided_at is null) then
    raise exception 'tuition already paid' using errcode = 'JC011';
  end if;
  return new;
end;
$$;
revoke all on function app.monthly_tuitions_guard() from public, anon, authenticated;

create trigger monthly_tuitions_guard
before insert or update or delete on public.monthly_tuitions
for each row execute function app.monthly_tuitions_guard();

create function app.payments_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t record;
begin
  if tg_op = 'DELETE' then
    raise exception 'payments are append-only' using errcode = '55000';
  end if;
  if tg_op = 'UPDATE' then
    -- Only voiding, once (AC7.5).
    if old.voided_at is not null
       or new.voided_at is null
       or (to_jsonb(new) - array['voided_at', 'voided_by', 'void_reason'])
          is distinct from (to_jsonb(old) - array['voided_at', 'voided_by', 'void_reason']) then
      raise exception 'payments are append-only' using errcode = '55000';
    end if;
    return new;
  end if;
  -- INSERT: lock the tuition so concurrent payments serialise.
  select t.amount_due, t.is_waived, c.status as class_status
    into v_t
    from public.monthly_tuitions t
    join public.enrollments e on e.id = t.enrollment_id
    join public.classes c on c.id = e.class_id
   where t.id = new.monthly_tuition_id
   for update of t;
  if not found then
    raise exception 'tuition not found' using errcode = 'P0002';
  end if;
  if v_t.class_status = 'archived' then
    raise exception 'class is archived' using errcode = '55000';
  end if;
  if v_t.is_waived then
    raise exception 'tuition is waived' using errcode = 'JC012';
  end if;
  if new.amount <> v_t.amount_due then
    raise exception 'payment must equal the amount due' using errcode = '22023';
  end if;
  if new.paid_on > app.business_today() then
    raise exception 'payment date in the future' using errcode = '22023';
  end if;
  new.voided_at := null;
  new.voided_by := null;
  new.void_reason := null;
  return new;
end;
$$;
revoke all on function app.payments_guard() from public, anon, authenticated;

create trigger payments_guard
before insert or update or delete on public.payments
for each row execute function app.payments_guard();

-- An enrollment with tuition is history: delete_enrollment_mistake() refuses it.
create function app.enrollments_before_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.monthly_tuitions t where t.enrollment_id = old.id) then
    raise exception 'enrollment has tuition records' using errcode = 'JC003';
  end if;
  return old;
end;
$$;
revoke all on function app.enrollments_before_delete() from public, anon, authenticated;

create trigger enrollments_before_delete
before delete on public.enrollments
for each row execute function app.enrollments_before_delete();

create trigger monthly_tuitions_audit
after insert or update on public.monthly_tuitions
for each row execute function app.audit_row();

create trigger payments_audit
after insert or update on public.payments
for each row execute function app.audit_row();

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create function app.tuition_due_date(p_month date)
returns date
language sql
stable
set search_path = ''
as $$
  select p_month + (s.tuition_due_day - 1)
  from public.app_settings s
  where s.id = 1;
$$;
revoke all on function app.tuition_due_date(date) from public, anon, authenticated;

-- Suggested amount for one enrollment and month (OD-01, OD-06):
-- the class fee in force on the first billed day of the month (or, failing
-- that, on the last day); prorated by the class's non-cancelled sessions on or
-- after a mid-month start, rounded to 1.000 ₫. amount is null when no fee exists.
create function app.suggest_tuition(p_enrollment_id uuid, p_month date)
returns table (amount bigint, basis public.fee_basis, note text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_class uuid;
  v_start date;
  v_month_end date := (p_month + interval '1 month' - interval '1 day')::date;
  v_from date;
  v_fee bigint;
  v_total int;
  v_left int;
begin
  select e.class_id, e.start_date into v_class, v_start
    from public.enrollments e where e.id = p_enrollment_id;
  v_from := greatest(p_month, v_start);
  v_fee := coalesce(app.class_fee_on(v_class, v_from), app.class_fee_on(v_class, v_month_end));
  if v_fee is null then
    return query select null::bigint, 'class_fee'::public.fee_basis, null::text;
    return;
  end if;
  if v_start > p_month then
    select count(*), count(*) filter (where (s.start_at at time zone 'Asia/Ho_Chi_Minh')::date >= v_start)
      into v_total, v_left
      from public.lesson_sessions s
     where s.class_id = v_class
       and s.status = 'scheduled'
       and (s.start_at at time zone 'Asia/Ho_Chi_Minh')::date between p_month and v_month_end;
    if v_total > 0 and v_left < v_total then
      return query select
        (round(v_fee::numeric * v_left / v_total, -3))::bigint,
        'prorated'::public.fee_basis,
        format('%s/%s buổi', v_left, v_total);
      return;
    end if;
  end if;
  return query select v_fee, 'class_fee'::public.fee_basis, null::text;
end;
$$;
revoke all on function app.suggest_tuition(uuid, date) from public, anon, authenticated;

create function app.check_billing_month(p_month date)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_month is null
     or p_month <> date_trunc('month', p_month)::date
     or p_month < date '2000-01-01'
     or p_month > (date_trunc('month', app.business_today()) + interval '12 months')::date then
    raise exception 'invalid billing month' using errcode = '22023';
  end if;
end;
$$;
revoke all on function app.check_billing_month(date) from public, anon, authenticated;

create function app.clean_reason(p_text text, p_required boolean)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := nullif(regexp_replace(btrim(coalesce(p_text, '')), '\s+', ' ', 'g'), '');
begin
  if (p_required and v is null) or char_length(v) > 500 then
    raise exception 'a reason (up to 500 characters) is required' using errcode = '22023';
  end if;
  return v;
end;
$$;
revoke all on function app.clean_reason(text, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Teacher RPCs
-- ---------------------------------------------------------------------------

-- OD-02: preview (dry run) or create the month's tuition for every active
-- enrollment (all classes, or one). Idempotent (AC7.1).
create function public.generate_monthly_tuition(
  p_billing_month date,
  p_class_id uuid default null,
  p_dry_run boolean default true
)
returns table (
  enrollment_id uuid,
  student_name text,
  class_code text,
  amount_due bigint,
  fee_basis public.fee_basis,
  calc_note text,
  result text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_due date;
  v_id uuid;
begin
  perform app.require_teacher();
  perform app.check_billing_month(p_billing_month);
  v_due := app.tuition_due_date(p_billing_month);
  for r in
    select e.id, s.full_name, c.code, g.amount, g.basis, g.note,
           exists (select 1 from public.monthly_tuitions t
                   where t.enrollment_id = e.id and t.billing_month = p_billing_month) as has_one
      from public.enrollments e
      join public.students s on s.id = e.student_id
      join public.classes c on c.id = e.class_id
      cross join lateral app.suggest_tuition(e.id, p_billing_month) g
     where e.status = 'active'
       and c.status <> 'archived'
       and (p_class_id is null or e.class_id = p_class_id)
       and e.start_date < (p_billing_month + interval '1 month')::date
     order by c.code, s.full_name
  loop
    enrollment_id := r.id;
    student_name := r.full_name;
    class_code := r.code;
    amount_due := r.amount;
    fee_basis := r.basis;
    calc_note := r.note;
    if r.has_one then
      result := 'exists';
    elsif r.amount is null then
      result := 'no_fee';
    elsif p_dry_run then
      result := 'created';
    else
      insert into public.monthly_tuitions (enrollment_id, billing_month, amount_due, fee_basis, calc_note, due_date)
      values (r.id, p_billing_month, r.amount, r.basis, r.note, v_due)
      on conflict on constraint monthly_tuitions_enrollment_month_key do nothing
      returning id into v_id;
      result := case when v_id is null then 'exists' else 'created' end;
      v_id := null;
    end if;
    return next;
  end loop;
end;
$$;

-- One record (any enrollment status, within its months — BR-FEE-17). With no
-- amount, the suggestion is used; with an amount, the basis is 'manual'.
create function public.create_monthly_tuition(
  p_enrollment_id uuid,
  p_billing_month date,
  p_amount bigint default null,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text := app.clean_reason(p_note, false);
  v_amount bigint := p_amount;
  v_basis public.fee_basis := 'manual';
  v_id uuid;
begin
  perform app.require_teacher();
  perform app.check_billing_month(p_billing_month);
  if not exists (select 1 from public.enrollments e where e.id = p_enrollment_id) then
    raise exception 'enrollment not found' using errcode = 'P0002';
  end if;
  if p_amount is null then
    select g.amount, g.basis, coalesce(v_note, g.note) into v_amount, v_basis, v_note
      from app.suggest_tuition(p_enrollment_id, p_billing_month) g;
    if v_amount is null then
      raise exception 'no class fee for the month' using errcode = 'JC010';
    end if;
  end if;
  insert into public.monthly_tuitions (enrollment_id, billing_month, amount_due, fee_basis, calc_note, due_date)
  values (p_enrollment_id, p_billing_month, v_amount, v_basis, v_note, app.tuition_due_date(p_billing_month))
  returning id into v_id;
  return v_id;
end;
$$;

-- Change the amount and/or due date with a reason (BR-FEE-11, OD-01, OD-05, OD-24).
create function public.adjust_tuition(
  p_tuition_id uuid,
  p_amount bigint,
  p_due_date date,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := app.clean_reason(p_reason, true);
  v_old record;
begin
  perform app.require_teacher();
  select t.amount_due, t.is_waived into v_old
    from public.monthly_tuitions t where t.id = p_tuition_id for update;
  if not found then
    raise exception 'tuition not found' using errcode = 'P0002';
  end if;
  if v_old.is_waived then
    raise exception 'tuition is waived' using errcode = 'JC012';
  end if;
  perform set_config('app.change_reason', v_reason, true);
  update public.monthly_tuitions
     set amount_due = p_amount,
         due_date = p_due_date,
         fee_basis = case when p_amount <> v_old.amount_due then 'manual' else fee_basis end,
         calc_note = case when p_amount <> v_old.amount_due then v_reason else calc_note end
   where id = p_tuition_id;
  perform set_config('app.change_reason', '', true);
end;
$$;

create function public.waive_tuition(p_tuition_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := app.clean_reason(p_reason, true);
begin
  perform app.require_teacher();
  perform set_config('app.change_reason', v_reason, true);
  update public.monthly_tuitions
     set is_waived = true, waived_reason = v_reason
   where id = p_tuition_id and not is_waived;
  if not found then
    raise exception 'tuition not found or already waived' using errcode = 'P0002';
  end if;
  perform set_config('app.change_reason', '', true);
end;
$$;

create function public.unwaive_tuition(p_tuition_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := app.clean_reason(p_reason, true);
begin
  perform app.require_teacher();
  perform set_config('app.change_reason', v_reason, true);
  update public.monthly_tuitions
     set is_waived = false, waived_reason = null
   where id = p_tuition_id and is_waived;
  if not found then
    raise exception 'waived tuition not found' using errcode = 'P0002';
  end if;
  perform set_config('app.change_reason', '', true);
end;
$$;

-- OD-38: the payment is the amount due, in full.
create function public.record_payment(
  p_tuition_id uuid,
  p_paid_on date,
  p_method public.payment_method,
  p_reference text default null,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_amount bigint;
  v_ref text := nullif(btrim(coalesce(p_reference, '')), '');
  v_id uuid;
begin
  perform app.require_teacher();
  select t.amount_due into v_amount from public.monthly_tuitions t where t.id = p_tuition_id;
  if not found then
    raise exception 'tuition not found' using errcode = 'P0002';
  end if;
  if v_amount = 0 then
    raise exception 'nothing to pay' using errcode = '22023';
  end if;
  if char_length(v_ref) > 100 then
    raise exception 'reference too long' using errcode = '22023';
  end if;
  insert into public.payments (monthly_tuition_id, amount, paid_on, method, reference, note)
  values (p_tuition_id, v_amount, p_paid_on, p_method, v_ref, app.clean_reason(p_note, false))
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'tuition already paid' using errcode = 'JC011';
end;
$$;

create function public.void_payment(p_payment_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := app.clean_reason(p_reason, true);
begin
  perform app.require_teacher();
  perform set_config('app.change_reason', v_reason, true);
  update public.payments
     set voided_at = now(), voided_by = auth.uid(), void_reason = v_reason
   where id = p_payment_id and voided_at is null;
  if not found then
    raise exception 'valid payment not found' using errcode = 'P0002';
  end if;
  perform set_config('app.change_reason', '', true);
end;
$$;

create function public.set_tuition_due_day(p_day smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.require_teacher();
  if p_day is null or p_day not between 1 and 28 then
    raise exception 'due day must be 1–28' using errcode = '22023';
  end if;
  update public.app_settings
     set tuition_due_day = p_day, updated_by = auth.uid(), updated_at = now()
   where id = 1;
end;
$$;

revoke all on function public.generate_monthly_tuition(date, uuid, boolean) from public, anon;
revoke all on function public.create_monthly_tuition(uuid, date, bigint, text) from public, anon;
revoke all on function public.adjust_tuition(uuid, bigint, date, text) from public, anon;
revoke all on function public.waive_tuition(uuid, text) from public, anon;
revoke all on function public.unwaive_tuition(uuid, text) from public, anon;
revoke all on function public.record_payment(uuid, date, public.payment_method, text, text) from public, anon;
revoke all on function public.void_payment(uuid, text) from public, anon;
revoke all on function public.set_tuition_due_day(smallint) from public, anon;
grant execute on function public.generate_monthly_tuition(date, uuid, boolean) to authenticated;
grant execute on function public.create_monthly_tuition(uuid, date, bigint, text) to authenticated;
grant execute on function public.adjust_tuition(uuid, bigint, date, text) to authenticated;
grant execute on function public.waive_tuition(uuid, text) to authenticated;
grant execute on function public.unwaive_tuition(uuid, text) to authenticated;
grant execute on function public.record_payment(uuid, date, public.payment_method, text, text) to authenticated;
grant execute on function public.void_payment(uuid, text) to authenticated;
grant execute on function public.set_tuition_due_day(smallint) to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges and RLS: read-only, teacher only (OD-36). Every write goes
-- through the functions above.
-- ---------------------------------------------------------------------------
revoke all on table public.app_settings from anon, authenticated;
revoke all on table public.monthly_tuitions from anon, authenticated;
revoke all on table public.payments from anon, authenticated;
grant select on table public.app_settings to authenticated;
grant select on table public.monthly_tuitions to authenticated;
grant select on table public.payments to authenticated;

alter table public.app_settings enable row level security;
alter table public.monthly_tuitions enable row level security;
alter table public.payments enable row level security;

create policy app_settings_select on public.app_settings
for select to authenticated using ((select app.is_teacher()));
create policy monthly_tuitions_select on public.monthly_tuitions
for select to authenticated using ((select app.is_teacher()));
create policy payments_select on public.payments
for select to authenticated using ((select app.is_teacher()));
