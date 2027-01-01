#!/usr/bin/env bash
# The full, populated Blender comparison plate at frame one. Light intensities
# already come from the simulation in this file. Keep every keyed fixture.
set -euo pipefail
source ./env.sh
mkdir -p work review/06-browser
src="${SCENE:-build/Le-Quartier.blend}"
export SIZE="${SIZE:-3840}" SPP="${SPP:-32}" THREADS="${THREADS:-4}"
export BOUNCES="${BOUNCES:-4}" STATIC=0 MODE=preview DARK=''
export EXR="${EXR:-work/integrated.exr}"
out="${OUT:-review/06-browser/integrated.png}"
mkdir -p "$(dirname "$out")"
blender -b "$src" -t "$THREADS" --python-exit-code 1 -P lighting/render.py >work/integrated.log 2>&1 || { tail -14 work/integrated.log; exit 1; }
python lighting/develop.py "$EXR" "$out"

