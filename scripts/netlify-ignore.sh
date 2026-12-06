#!/usr/bin/env bash
# Netlify "ignore" command (netlify.toml). Exit 0 = SKIP the build, exit 1 = BUILD.
# Netlify Free charges 15 credits per production deploy (300/month), so:
#
#   1. Deploy previews / branch deploys: always skipped (OPS-06).
#   2. Production builds start ONLY from the build hook, i.e. the GitHub
#      Actions workflow "Deploy production" (.github/workflows/deploy-production.yml).
#      A merge/push to main does not deploy; merge several PRs, deploy once.
#   3. Even then, the build is skipped when nothing the site is built from has
#      changed since the last production deploy (docs, migrations, tests,
#      workflows, *.md). The workflow's "force" option skips this check.
set -u

if [ "${CONTEXT:-}" != "production" ]; then
  echo "[ignore] $CONTEXT build: skipped (only production is built)."
  exit 0
fi

if [ -z "${INCOMING_HOOK_URL:-}" ]; then
  echo "[ignore] Not started by the build hook: skipped."
  echo "[ignore] Deploy with GitHub → Actions → \"Deploy production\"."
  exit 0
fi

if [ "${INCOMING_HOOK_BODY:-}" = "force" ]; then
  echo "[ignore] Forced deploy: building."
  exit 1
fi

if [ -z "${CACHED_COMMIT_REF:-}" ] || [ -z "${COMMIT_REF:-}" ]; then
  echo "[ignore] No previous deploy to compare with: building."
  exit 1
fi

git diff --quiet "$CACHED_COMMIT_REF" "$COMMIT_REF" -- . \
  ':(exclude)docs' ':(exclude)supabase' ':(exclude)tests' ':(exclude).github' \
  ':(exclude)scripts' ':(exclude)*.md'
rc=$?
if [ "$rc" -eq 0 ]; then
  echo "[ignore] No app changes since ${CACHED_COMMIT_REF:0:7}: skipped (no credits used)."
  exit 0
fi
echo "[ignore] App files changed since ${CACHED_COMMIT_REF:0:7} (git diff exit $rc): building."
exit 1
