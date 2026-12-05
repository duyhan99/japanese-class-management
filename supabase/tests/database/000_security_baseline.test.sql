-- Security guard rails that apply to the whole schema (ADR-002, SEC-04, SEC-05).
-- These must stay green as tables, views and functions are added in later phases.
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

-- 1. RLS is enabled on every table in public (default deny).
select is(
  (select count(*)::int
     from pg_catalog.pg_class c
     join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and not c.relrowsecurity),
  0,
  'every table in public has RLS enabled'
);

-- 2. Every view in public runs with the caller's rights.
select is(
  (select count(*)::int
     from pg_catalog.pg_class c
     join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'v'
      and not coalesce(
        (select bool_or(opt in ('security_invoker=true', 'security_invoker=on', 'security_invoker=1'))
           from unnest(c.reloptions) as opt),
        false)),
  0,
  'every view in public uses security_invoker'
);

-- 3. SECURITY DEFINER functions pin an empty search_path.
select is(
  (select count(*)::int
     from pg_catalog.pg_proc p
     join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'app')
      and p.prosecdef
      and not coalesce(p.proconfig @> array['search_path=""'], false)),
  0,
  'SECURITY DEFINER functions set search_path = '''''
);

-- 4. SECURITY DEFINER functions are not executable by anon.
select is(
  (select count(*)::int
     from pg_catalog.pg_proc p
     join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'app')
      and p.prosecdef
      and has_function_privilege('anon', p.oid, 'execute')),
  0,
  'anon cannot execute SECURITY DEFINER functions'
);

-- 5–7. health_check() exists, works, and is callable by anon (keep-alive).
select has_function('public', 'health_check', array[]::text[], 'health_check() exists');
select is(public.health_check(), 'ok', 'health_check() returns ok');

set local role anon;
select is(public.health_check(), 'ok', 'anon can call health_check()');
reset role;

select * from finish();
rollback;
