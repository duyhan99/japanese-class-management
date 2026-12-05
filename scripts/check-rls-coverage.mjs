// DEVELOPMENT-PLAN §3.2 — every table in `public` must have an RLS matrix test.
// A table counts as tested when some file in supabase/tests/database contains
// the marker line:   -- rls-matrix: <table_name>
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MIGRATIONS = 'supabase/migrations';
const TESTS = 'supabase/tests/database';

const read = (dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .map((f) => readFileSync(join(dir, f), 'utf8'));

const tables = new Set();
for (const sql of read(MIGRATIONS)) {
  for (const m of sql.matchAll(
    /create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z_][a-z0-9_]*)/gi,
  )) {
    tables.add(m[1].toLowerCase());
  }
  for (const m of sql.matchAll(/drop\s+table\s+(?:if\s+exists\s+)?public\.([a-z_][a-z0-9_]*)/gi)) {
    tables.delete(m[1].toLowerCase());
  }
}

const tested = new Set();
for (const sql of read(TESTS)) {
  for (const m of sql.matchAll(/^--\s*rls-matrix:\s*([a-z_][a-z0-9_]*)\s*$/gim)) {
    tested.add(m[1].toLowerCase());
  }
}

const missing = [...tables].filter((t) => !tested.has(t)).sort();
if (missing.length) {
  console.error(
    `RLS coverage FAILED. Tables without an RLS matrix test (add "-- rls-matrix: <table>" to a pgTAP file that tests it):\n- ${missing.join('\n- ')}`,
  );
  process.exit(1);
}
console.log(
  `RLS coverage OK: ${tables.size} table(s) tested (${[...tables].sort().join(', ') || 'none'}).`,
);
