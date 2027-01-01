#!/usr/bin/env bash
# Run after prelight.sh. Set REDEVELOP=1 to process already rendered EXRs.
set -euo pipefail
source ./env.sh
mkdir -p work/linear "$QUARTIER_ASSETS/bakes" review/03-light
scene="${SCENE:-build/Static.blend}"
mode="${1:-all}"
if [[ $mode == all || $mode == summer ]]; then
    if [[ "${REDEVELOP:-0}" == 0 ]]; then
        MODE=passes STATIC=1 SIZE=3840 OVERSCAN=1.25 EXR=work/passes.exr TILE=1792 SPP=${SPP:-32} THRESHOLD=.04 BOUNCES=4 blender -b "$scene" -t 4 --python-exit-code 1 -P lighting/render.py >work/passes.log 2>&1
    fi
    python -u lighting/process.py --input work/passes.exr --master --encode --proof >work/process.log 2>&1
    tail -10 work/process.log
fi
if [[ $mode == all || $mode == winter ]]; then
    if [[ "${REDEVELOP:-0}" == 0 ]]; then
        MODE=passes STATIC=1 NOCROWN=1 SIZE=2560 OVERSCAN=1.25 EXR=work/winter.exr TILE=1792 SPP=${WINTER_SPP:-14} THRESHOLD=.052 BOUNCES=4 blender -b "$scene" -t 4 --python-exit-code 1 -P lighting/render.py >work/winter.log 2>&1
    fi
    python -u lighting/process.py --input work/winter.exr --winter --encode --proof >work/winter-process.log 2>&1
    tail -5 work/winter-process.log
fi
