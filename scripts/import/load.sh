#!/usr/bin/env bash
# Load the SQL files written by run.mjs into D1, in order.
#   scripts/import/load.sh build/sql            # local dev database
#   scripts/import/load.sh build/sql --remote   # the deployed database
set -euo pipefail
dir="${1:?usage: load.sh <sql dir> [--remote|--local]}"
where="${2:---local}"
shopt -s nullglob
files=("$dir"/marks-*.sql "$dir"/companies-*.sql)
if [ ${#files[@]} -eq 0 ]; then echo "no SQL files in $dir" >&2; exit 1; fi
for f in "${files[@]}"; do
  echo "loading $f" >&2
  npx wrangler d1 execute DB "$where" --file "$f" --yes > /dev/null
done
echo "loaded ${#files[@]} files" >&2
