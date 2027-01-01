#!/usr/bin/env bash
# Bake the JS choreography into editable Blender actions. Studio definitions
# stay in the same file. Everything visible uses linked data and local poses.
set -euo pipefail
source ./env.sh
mkdir -p build work review/06-browser
export TAKE="${TAKE:-60}" STRIDE="${STRIDE:-1}"
export OUT="${OUT:-build/Le-Quartier.blend}"
export PACKETS="${PACKETS:-work/take.jsonl}"
export ASSEMBLY_REPORT="${ASSEMBLY_REPORT:-review/06-browser/assembly.json}"
export CAST_SCENE="${CAST_SCENE:-build/Population.blend}"
src="${SCENE:-build/Static.blend}"
if [[ "${RECHECK:-0}" == 0 ]]; then
    node scripts/snapshot.mjs >work/take.log
    tail -1 work/take.log
    blender -b "$src" -t 2 --python-exit-code 1 -P scripts/assemble.py >work/assemble.log 2>&1 || { tail -18 work/assemble.log; exit 1; }
    grep '^Take' work/assemble.log | tail -7
fi
blender -b "$OUT" --disable-autoexec -t 2 --python-exit-code 1 -P scripts/check_release.py >work/reopen.log 2>&1 || { tail -18 work/reopen.log; exit 1; }
grep '^Reopen' work/reopen.log

