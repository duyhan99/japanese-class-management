-- Phase 1 — health_check() for the keep-alive workflow (OPS-01) and the
-- deployment spike (AC1.5). Read-only, returns a constant, touches no data.

create or replace function public.health_check()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select 'ok'::text;
$$;

comment on function public.health_check() is
  'Keep-alive / latency probe (OPS-01). Returns ''ok''. No data access.';

revoke all on function public.health_check() from public;
grant execute on function public.health_check() to anon, authenticated;
