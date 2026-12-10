-- Assignments: source (textbook) and free-text tags (owner, 10-Dec-2026).
-- Shown on the Teacher's assignment cards and used to filter the list.
-- Tags are typed freely by the Teacher; the app trims them, collapses spaces
-- and drops duplicates (case-insensitive) before saving.

-- True when every tag is trimmed, 1..30 characters and has no line break.
create function app.valid_assignment_tags(p_tags text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(bool_and(
           t is not null
           and t = pg_catalog.btrim(t)
           and pg_catalog.char_length(t) between 1 and 30
           and t !~ '[\r\n]'
         ), true)
  from pg_catalog.unnest(p_tags) as t
$$;

revoke all on function app.valid_assignment_tags(text[]) from public, anon;
grant execute on function app.valid_assignment_tags(text[]) to authenticated;

alter table public.assignments
  add column source text
    check (source is null or (source = btrim(source) and char_length(source) between 1 and 100)),
  add column tags text[] not null default '{}'
    check (cardinality(tags) <= 8 and app.valid_assignment_tags(tags));

comment on column public.assignments.source is 'Textbook or source, e.g. "Kanji Minna N5" (optional).';
comment on column public.assignments.tags is 'Free-text labels typed by the Teacher, e.g. N5, Từ vựng (at most 8).';
