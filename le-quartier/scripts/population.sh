#!/usr/bin/env bash
# Build the independent high-detail cast once, then append it to the street.
set -euo pipefail
source ./env.sh
mkdir -p work build "$QUARTIER_ASSETS"
actors="${CAST_SCENE:-build/Population.blend}"
if [[ "${REUSE:-0}" == 0 ]]; then
    PARTS=actors OUT="$actors" THREADS=2 blender -b -t 2 --python-exit-code 1 -P model/generate.py >work/actors.log 2>&1
    grep 'Quartier' work/actors.log
fi
SET=actors blender -b "$actors" -t 2 --python-exit-code 1 -P lighting/elements.py >work/cast-export.log 2>&1
grep 'meshes' work/cast-export.log | tail -1
python -u lighting/pack.py actors

