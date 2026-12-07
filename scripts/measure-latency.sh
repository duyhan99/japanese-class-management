#!/usr/bin/env bash
# AC1.5 / OPS-08 — measure median page response time, run FROM VIET NAM.
#
# Usage:
#   scripts/measure-latency.sh https://haku.<account>.workers.dev [runs] [cookie-header]
#
# Without a cookie it measures the public home page and the sign-in page; with a cookie also the student home /s.
# To measure the protected page, copy the "Cookie" request header from the
# browser's DevTools after signing in and pass it as the 3rd argument.
# Record the results in docs/phase-1/DEPLOYMENT-SPIKE.md.
set -euo pipefail

BASE_URL="${1:?base URL required}"
RUNS="${2:-20}"
COOKIE="${3:-}"

measure() {
  local path="$1"; shift
  local times=()
  for _ in $(seq 1 "$RUNS"); do
    t=$(curl -s -o /dev/null -w '%{time_starttransfer}' "$@" "$BASE_URL$path")
    times+=("$t")
  done
  printf '%s\n' "${times[@]}" | sort -n | awk -v p="$path" '
    { a[NR] = $1 }
    END {
      med = (NR % 2) ? a[(NR + 1) / 2] : (a[NR / 2] + a[NR / 2 + 1]) / 2
      printf "%-10s runs=%d  median TTFB=%.0f ms  min=%.0f ms  max=%.0f ms\n", p, NR, med * 1000, a[1] * 1000, a[NR] * 1000
    }'
}

echo "Target: $BASE_URL  ($(date -u +%FT%TZ))"
measure /
measure /login
if [ -n "$COOKIE" ]; then
  measure /s -H "Cookie: $COOKIE"
else
  echo "(no cookie given — skipping authenticated /s)"
fi
