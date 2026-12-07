#!/usr/bin/env bash
# ADR-013: the compressed Worker must stay under the Cloudflare limit
# (3 MiB on Workers Free, 10 MiB on Workers Paid). Run after `npm run cf:build`.
# Fails above LIMIT_KIB (default: the Free limit, with a small margin).
set -euo pipefail
LIMIT_KIB="${LIMIT_KIB:-2900}"
out="$(npx wrangler deploy --dry-run --outdir .wrangler/dry-run 2>&1)" || {
  echo "$out"
  exit 1
}
line="$(grep -o 'Total Upload: .*' <<<"$out" || true)"
gzip_kib="$(sed -E 's/.*gzip: ([0-9.]+) KiB.*/\1/' <<<"$line")"
if [ -z "$line" ] || [ -z "$gzip_kib" ]; then
  echo "Could not read the Worker size from wrangler:"
  echo "$out"
  exit 1
fi
echo "Worker size: $line (limit ${LIMIT_KIB} KiB gzip)"
awk -v s="$gzip_kib" -v l="$LIMIT_KIB" 'BEGIN { exit !(s <= l) }' || {
  echo "Worker too large for the plan limit."
  exit 1
}
