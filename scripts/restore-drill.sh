#!/usr/bin/env bash
# Restores a backup folder (roles.sql, schema.sql, data.sql, history.sql — as
# written by the "Backup (production)" workflow) and checks that every public
# table has as many rows as the dump says.
#
#   scripts/restore-drill.sh <backup-dir> [<supabase-cli>]
#
# Drill (OPS-05, default): restores into a FRESH, EMPTY local Supabase stack
#   (needs Docker; nothing else on the local Supabase ports). Never touches
#   production. Used by the "Restore drill" workflow.
# Real restore: set TARGET_DB_URL to the connection string of a NEW, EMPTY
#   Supabase project (Session pooler). Refuses a database whose public schema
#   already has tables. Used by the "Restore production" workflow.
#
# Prints a report; exits non-zero on any mismatch.
set -euo pipefail

dump_dir=$(cd "$1" && pwd)
cli=${2:-npx supabase}
for f in roles.sql schema.sql data.sql; do
  [ -s "$dump_dir/$f" ] || { echo "::error::missing $f in $dump_dir"; exit 1; }
done

work=$(mktemp -d)
if [ -n "${TARGET_DB_URL:-}" ]; then
  trap 'rm -rf "$work"' EXIT
  db_url=$TARGET_DB_URL
  echo "== Target: the database in TARGET_DB_URL"
  existing=$(psql "$db_url" -At -c "select count(*) from pg_tables where schemaname = 'public'")
  [ "$existing" = 0 ] || { echo "::error::Target already has $existing public table(s). Restore only into a NEW, EMPTY project."; exit 1; }
else
  cleanup() { (cd "$work" && $cli stop --no-backup >/dev/null 2>&1) || true; rm -rf "$work"; }
  trap cleanup EXIT
  echo "== Fresh empty Supabase project in $work"
  (cd "$work" && $cli init --yes >/dev/null 2>&1 || $cli init >/dev/null)
  # Same project id would collide with a running stack; keep it unique.
  sed -i "s/^project_id = .*/project_id = \"restore-drill\"/" "$work/supabase/config.toml"
  (cd "$work" && $cli start -x realtime,imgproxy,studio,edge-runtime,logflare,vector,supavisor,postgres-meta >/dev/null)
  db_url=$(cd "$work" && $cli status -o env | sed -n 's/^DB_URL="\(.*\)"$/\1/p')
  [ -n "$db_url" ] || { echo "::error::could not read DB_URL"; exit 1; }
fi

echo "== Restore (single transaction, triggers off for data)"
# `GRANT SET ON PARAMETER` needs a superuser; a new Supabase project rejects it
# for `postgres` too, and the platform sets those grants itself.
grep -v '^GRANT SET ON PARAMETER' "$dump_dir/roles.sql" > "$work/roles.sql"
# Empty COPY blocks are dropped: some platform-owned tables (e.g. new storage
# tables) are not writable by `postgres`, and an empty block carries no data.
# In a real restore the Storage object rows are left out: the files are
# uploaded afterwards (supabase storage cp), which recreates those rows.
skip_objects=$([ -n "${TARGET_DB_URL:-}" ] && echo 1 || echo 0)
awk -v skip_objects="$skip_objects" '
  skip_objects == 1 && /^COPY "storage"\."objects" / { skipping = 1; next }
  skipping { if ($0 == "\\.") skipping = 0; next }
  /^COPY / { head = $0; n = 0; buf = ""; inside = 1; next }
  inside && $0 == "\\." { if (n > 0) printf "%s\n%s\\.\n", head, buf; inside = 0; next }
  inside { buf = buf $0 "\n"; n++; next }
  { print }
' "$dump_dir/data.sql" > "$work/data.sql"
psql "$db_url" -q -v ON_ERROR_STOP=1 --single-transaction \
  -f "$work/roles.sql" \
  -f "$dump_dir/schema.sql" \
  -c 'SET session_replication_role = replica' \
  -f "$work/data.sql" >/dev/null
if [ -s "$dump_dir/history.sql" ]; then
  psql "$db_url" -q -v ON_ERROR_STOP=1 --single-transaction \
    -c 'create schema if not exists supabase_migrations' \
    -c 'create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)' \
    -c 'create table if not exists supabase_migrations.seed_files (path text primary key, hash text not null)' \
    -f "$dump_dir/history.sql" >/dev/null
fi

echo "== Row counts: dump vs restored (public schema)"
fail=0
# Rows per table in data.sql: lines between `COPY "public"."t" … FROM stdin;` and `\.`
while read -r table expected; do
  actual=$(psql "$db_url" -At -c "select count(*) from public.\"$table\"")
  mark=ok
  [ "$actual" = "$expected" ] || { mark=MISMATCH; fail=1; }
  printf '%-22s dump=%-6s restored=%-6s %s\n' "$table" "$expected" "$actual" "$mark"
done < <(awk '
  /^COPY "public"\."/ { split($2, a, "\""); t = a[4]; n = 0; inside = 1; next }
  inside && $0 == "\\." { print t, n; inside = 0; next }
  inside { n++ }
' "$dump_dir/data.sql")

users=$(psql "$db_url" -At -c 'select count(*) from auth.users')
objects=$(psql "$db_url" -At -c 'select count(*) from storage.objects')
echo "auth.users=$users storage.objects=$objects (object rows only; files come from the storage sync)"
if [ -s "$dump_dir/history.sql" ]; then
  echo "latest migration: $(psql "$db_url" -At -c 'select max(version) from supabase_migrations.schema_migrations')"
fi
rls_off=$(psql "$db_url" -At -c "select count(*) from pg_tables where schemaname = 'public' and not rowsecurity")
echo "public tables without RLS: $rls_off"
[ "$rls_off" = 0 ] || fail=1

if [ "$fail" = 0 ]; then echo "RESTORE: PASS"; else echo "RESTORE: FAIL"; exit 1; fi
