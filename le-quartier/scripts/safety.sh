#!/usr/bin/env bash
# All production ticks including two separate changes of Paris clocks.
set -euo pipefail
out="${RESULTS:-review/07-release/physics}"
mkdir -p "$out" work
node tests/week.mjs --out="$out/week.json"
node tests/week.mjs --date=2026-03-29 --days=1 --seed=24103 --weather=rain --out="$out/spring.json"
node tests/week.mjs --date=2026-10-25 --days=1 --seed=913174 --weather=cloud --out="$out/autumn.json"

