#!/usr/bin/env bash
# Independent renderings of the exported skeletal transforms.
set -euo pipefail
source env.sh
for id in "$@"; do
  export NAME="$id-${LABEL:-rig}"
  export POSES="work/$NAME.json"
  case "$id" in
      yvette|stride) export W=1488 H=1663 ;;
      ride|rideSide|marie) export W=1584 H=1440 ;;
      pair) export W=1456 H=1086 ;;
      marcel) export W=1560 H=845 ;;
      alight) export W=1776 H=1328 ;;
  esac
  node scripts/poses.mjs "$id" "$POSES"
  THREADS=${THREADS:-2} SPP=${SPP:-8} bash scripts/studio.sh "$id"
done

