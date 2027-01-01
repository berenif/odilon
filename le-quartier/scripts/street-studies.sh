#!/usr/bin/env bash
# Studio pose packets use the same event clocks and IK as the browser.
set -euo pipefail
source env.sh
export CAST_SCENE="${CAST_SCENE:-build/Population.blend}"
export THREADS="${THREADS:-2}" SPP="${SPP:-8}"
export LABEL="${LABEL:-release}"
for stage in "$@"; do
  export NAME="$stage-$LABEL" POSES="work/$stage-$LABEL.json"
  case "$stage" in
      orders) export W=1664 H=1328; node tests/orders.mjs --study="$POSES" --fps=24 ;;
      cargo) export W=1820 H=1436; node tests/delivery.mjs --study="$POSES" --fps=18 ;;
      handover) export W=1536 H=1176; node tests/delivery.mjs --study="$POSES" --fps=18 ;;
      boarding) export W=1840 H=1460; node tests/cabins.mjs --study="$POSES" --ts=-.792,.266,.817,1.449 ;;
      leaving) export W=1840 H=1460; node tests/cabins.mjs --study="$POSES" --car=van --ts=-.533,.31,.781,1.246 ;;
      boardingVan) export W=1840 H=1460; node tests/cabins.mjs --study="$POSES" --car=van --return=true --ts=.927,.822,.760417,.698 ;;
      umbrellas) export W=1944 H=904; node tests/canopies.mjs "$POSES" ;;
      *) echo "Use orders, cargo, handover, boarding, leaving, boardingVan or umbrellas"; exit 1 ;;
  esac
  bash scripts/studio.sh alight
done

