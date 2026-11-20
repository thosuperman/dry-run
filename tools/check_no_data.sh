#!/bin/sh
# Fails if any licensed GRID data or GRID-derived pack is staged or tracked.
bad=$(git ls-files --cached --others --exclude-standard 2>/dev/null | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb|pkl)$|stl-hackathon-2026-grid-starter|web/public/packs/local/')
staged=$(git diff --cached --name-only | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb|pkl)$|stl-hackathon-2026-grid-starter|packs/local/')
if [ -n "$bad$staged" ]; then echo "BLOCKED: licensed data would be committed:"; echo "$bad"; echo "$staged"; exit 1; fi
# Synthetic packs must declare mode "synthetic"
for f in $(git ls-files web/public/packs 2>/dev/null; git diff --cached --name-only | grep '^web/public/packs/' ); do
  case "$f" in *.json) grep -q '"mode": *"synthetic"' "$f" || grep -q '"kind": *"index"' "$f" || { echo "BLOCKED: $f is not a synthetic pack"; exit 1; } ;; esac
done
echo "ok: no licensed data tracked or staged"
