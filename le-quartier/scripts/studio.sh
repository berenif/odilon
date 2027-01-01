#!/usr/bin/env bash
# Studio render of a Blender asset in a separate temporary file.
set -euo pipefail
source ./env.sh
export STAGE="${1:-heads}"
export NAME="${NAME:-$STAGE}"
export W="${W:-1440}" H="${H:-900}" SPP="${SPP:-12}"
blender -b -t "${THREADS:-3}" --python-exit-code 1 -P scripts/studio.py >"work/$NAME-stage.log" 2>&1 || { tail -18 "work/$NAME-stage.log"; exit 1; }
grep -E 'Studio|^Time:' "work/$NAME-stage.log"
python lighting/develop.py "work/$NAME.exr" "work/$NAME.png"
