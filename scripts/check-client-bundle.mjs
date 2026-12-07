// AC1.4 / SEC-02 — fail if a secret could reach the browser.
//  1. No NEXT_PUBLIC_* variable may look like a secret.
//  2. The built client bundle (.next/static) must not contain the value of
//     SUPABASE_SECRET_KEY or well-known secret markers. After `npm run cf:build`
//     the public static files of the Worker (.open-next/assets) are checked too.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const errors = [];

for (const name of Object.keys(process.env)) {
  if (name.startsWith('NEXT_PUBLIC_') && /SECRET|SERVICE_ROLE|PRIVATE|PASSWORD/i.test(name)) {
    errors.push(`Environment variable ${name} is public but its name suggests a secret.`);
  }
}

// A secret key is `sb_secret_` followed by key characters. The bare prefix is
// fine: supabase-js (loaded in the browser for direct Storage uploads, OD-40)
// checks for it in `key.startsWith("sb_secret_")`.
const needles = [
  { label: 'sb_secret_ key', pattern: /sb_secret_[A-Za-z0-9_-]{16,}/ },
  { label: 'SUPABASE_SECRET_KEY name', value: 'SUPABASE_SECRET_KEY' },
];
const secret = process.env.SUPABASE_SECRET_KEY;
if (secret && secret.length >= 16)
  needles.push({ label: 'value of SUPABASE_SECRET_KEY', value: secret });

const root = '.next/static';
let scanned = 0;

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      walk(path);
    } else if (/\.(js|mjs|css|html|json|map)$/.test(entry)) {
      scanned++;
      const text = readFileSync(path, 'utf8');
      for (const n of needles) {
        const hit = n.pattern ? n.pattern.test(text) : text.includes(n.value);
        if (hit) errors.push(`${path} contains ${n.label}.`);
      }
    }
  }
}

try {
  walk(root);
} catch (e) {
  console.error(`Cannot read ${root}. Run "npm run build" first.`, e.message);
  process.exit(1);
}
// Cloudflare build (ADR-013): everything under .open-next/assets is public.
if (existsSync('.open-next/assets')) walk('.open-next/assets');

if (errors.length) {
  console.error('Client bundle check FAILED:\n- ' + errors.join('\n- '));
  process.exit(1);
}
console.log(`Client bundle check passed (${scanned} files scanned, ${needles.length} patterns).`);
