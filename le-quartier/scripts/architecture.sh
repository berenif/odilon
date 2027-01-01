#!/usr/bin/env bash
# Phase 2 comparison, furniture checks and the shared geometry export.
set -euo pipefail
source ./env.sh
mkdir -p build review/02-architecture
python scripts/furniture_plan.py
export OUT="$PWD/build/Architecture.blend"
PARTS=street,shops,residence,parcels,gardens,patina blender -b -t 4 --python-exit-code 1 -P model/generate.py >work/architecture-build.log 2>&1
grep 'Quartier' work/architecture-build.log
blender -b "$OUT" -t 2 --python-exit-code 1 -P scripts/check_rays.py >work/architecture-rays.log 2>&1 &
check=$!
blender -b "$OUT" -t 3 --python-exit-code 1 -P lighting/geometry.py >work/architecture-geometry.log 2>&1
tail -6 work/architecture-geometry.log
EXR=work/architecture.exr SIZE=3840 SPP=${SPP:-32} TILE=2048 STATIC=0 BOUNCES=4 THRESHOLD=.035 blender -b "$OUT" -t 4 --python-exit-code 1 -P lighting/render.py >work/architecture-render.log 2>&1
wait "$check"
tail -8 work/architecture-render.log
python lighting/develop.py work/architecture.exr review/02-architecture/warm-daylight.png
python scripts/architectural_sheet.py
python scripts/plan_sheet.py

