#!/usr/bin/env bash
# Optional incremental lighting for the counter refinishing study.
# Requires the *earlier* full linear bake. Omit on a clean full build.
set -euo pipefail
source env.sh
scene="${SCENE:-build/Static.blend}"
threads="${THREADS:-3}"
mkdir -p work/retail
case "${1:-all}" in
  render|all)
    python -u lighting/retail.py check
    python -u lighting/retail.py render --scene "$scene" --threads "$threads" --season summer --spp 52
    python -u lighting/retail.py render --scene "$scene" --threads "$threads" --season winter --spp 25
    ;;
  develop) ;;
  *) echo "Use render, develop or all" >&2; exit 2 ;;
esac
if [[ "${1:-all}" != render ]]; then
    python -u lighting/retail.py merge
    python -u lighting/process.py --master --encode
    python -u lighting/process.py --winter --encode --proof
fi

