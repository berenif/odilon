#!/usr/bin/env bash
# Quick turnarounds in the locked projection. NAME [PARTS] [WIDTH] [SPP] [RESET_CROP]
set -euo pipefail
source ./env.sh
key="${1:-study}"
export PARTS="${2:-street,shops,residence,parcels,gardens,patina}"
export SIZE="${3:-1280}"
export SPP="${4:-4}"
export RECT="${5:-0,0,1,1}"
export STATIC="${STATIC:-0}"
export OUT="$PWD/work/$key.blend"
export EXR="$PWD/work/$key.exr"
if [[ "${REUSE:-0}" == 0 ]]; then
blender -b -t 4 --python-exit-code 1 -P model/generate.py >"work/$key-model.log" 2>&1 || { tail -30 "work/$key-model.log"; exit 1; }
grep Quartier "work/$key-model.log"
fi
blender -b "$OUT" -t 4 --python-exit-code 1 -P lighting/render.py >"work/$key-render.log" 2>&1 || { tail -30 "work/$key-render.log"; exit 1; }
tail -6 "work/$key-render.log"
python lighting/develop.py "$EXR" "work/$key.png"

