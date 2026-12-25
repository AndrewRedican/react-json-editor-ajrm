#!/usr/bin/env bash
# Prepare a fresh container for work on react-json-editor-ajrm.
#
# One Node serves the whole repository: the devcontainer feature installs 24.24.0, and the
# legacy Babel build was measured to produce identical bytes on it.
#
# Idempotent. Pass --soft-fail to report problems and still exit 0: postCreateCommand uses
# it, because an optional step must never be the reason a container build fails.
#
#   bash .devcontainer/post-create.sh
set -Eeuo pipefail

soft_fail=0
for arg in "$@"; do
  case "$arg" in
    --soft-fail) soft_fail=1 ;;
    *) ;;
  esac
done

problems=0
warn() {
  echo "post-create: $1" >&2
  problems=$((problems + 1))
}

# Install scripts stay off: the legacy development tree is from 2018 and nothing in it needs
# one to build or test.
if [[ -f package-lock.json ]]; then
  npm ci --ignore-scripts --no-audit --no-fund || warn "npm ci failed; if the error is a 404 for mitsuketa, roadmap step B0 has not been done yet"
fi

# The Git hooks are hyperfrontend's: hooks.config.ts names their steps, and `hf generate hooks`
# writes the stubs into .git/hooks. A `prepare` script would do it, and --ignore-scripts has
# just skipped every script, so it is done here. The generator writes into core.hooksPath when
# one is set, and a clone made before the workspace was adopted has it set to .githooks, where
# the steps' own scripts live; it is cleared first.
if [[ -f hooks.config.ts ]] && [[ -x node_modules/.bin/hf ]]; then
  if [[ "$(git config --get core.hooksPath || true)" == *.githooks ]]; then
    git config --unset core.hooksPath || warn "could not clear core.hooksPath"
  fi
  npx hf generate hooks || warn "could not install the Git hooks"
fi

# The browser suite keeps its own Playwright, apart from the root's dependencies; the browsers
# and the system libraries they need come with it.
if [[ -f e2e/browser/package-lock.json ]]; then
  (cd e2e/browser && npm ci --ignore-scripts --no-audit --no-fund && npx playwright install --with-deps chromium firefox webkit) ||
    warn "could not install Playwright and its browsers; see e2e/browser/README.md"
fi

echo "post-create: node $(node --version), npm $(npm --version)"

if [[ $problems -gt 0 ]]; then
  echo "post-create: finished with $problems problem(s)" >&2
  [[ $soft_fail -eq 1 ]] && exit 0
  exit 1
fi
