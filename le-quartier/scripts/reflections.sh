#!/usr/bin/env bash
# Eight street-level floating-point environment probes for dynamic paintwork.
set -euo pipefail
source env.sh
mkdir -p work/argent
if [[ "${REDEVELOP:-0}" == 0 ]]; then
    MODE=passes STATIC=1 SPHERICAL=1 SIZE=${SIZE:-896} SPP=${SPP:-16} THRESHOLD=.053 \
    BOUNCES=3 THREADS=${THREADS:-4} STATIONS="${STATIONS:-}" blender -b "${SCENE:-build/Static.blend}" \
    -t "${THREADS:-4}" --python-exit-code 1 -P lighting/render.py >work/argent/render.log 2>&1
fi
IFS=',' read -r -a stations <<< "${STATIONS:-}"
python -u lighting/argent.py "${stations[@]}"
