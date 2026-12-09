-- Phase 10: bank account for VietQR tuition QR codes (OD-41, owner 09-Dec-2026).
--
-- Only the Teacher sees the QR: she shows it on her phone or sends the image
-- to the student. Students still see no tuition data (OD-36), so the bank
-- details live in the teacher-only app_settings row and change only through
-- set_bank_account().

alter table public.app_settings
  add column bank_bin text check (bank_bin ~ '^[0-9]{6}$'),
  add column bank_account text check (bank_account ~ '^[0-9A-Za-z]{4,19}$'),
  add column bank_holder text check (bank_holder ~ '^[A-Z][A-Z ]{0,48}[A-Z]$'),
  add constraint app_settings_bank_all_or_none check (
    (bank_bin is null and bank_account is null and bank_holder is null)
    or (bank_bin is not null and bank_account is not null and bank_holder is not null)
  );

-- Set the bank (BIN, account number, holder in capitals without accents), or
-- clear it with three nulls.
create function public.set_bank_account(p_bin text, p_account text, p_holder text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.require_teacher();
  if not (
    (p_bin is null and p_account is null and p_holder is null)
    or coalesce(p_bin ~ '^[0-9]{6}$'
        and p_account ~ '^[0-9A-Za-z]{4,19}$'
        and p_holder ~ '^[A-Z][A-Z ]{0,48}[A-Z]$', false)
  ) then
    raise exception 'invalid bank account' using errcode = '22023';
  end if;
  update public.app_settings
     set bank_bin = p_bin, bank_account = p_account, bank_holder = p_holder,
         updated_by = auth.uid(), updated_at = now()
   where id = 1;
end;
$$;
revoke all on function public.set_bank_account(text, text, text) from public, anon;
grant execute on function public.set_bank_account(text, text, text) to authenticated;
