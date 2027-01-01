#!/usr/bin/env bash
# Final static model. Export true camera paths, hinge objects and receiving geometry.
set -euo pipefail
source ./env.sh
mkdir -p build "$QUARTIER_ASSETS/bakes"
export GEOMETRY="${GEOMETRY:-work/geometry}"
export MAPS="${MAPS:-work/maps}"
export OUT="$PWD/build/Static.blend"
if [[ "${REUSE:-0}" == 0 ]]; then
    PARTS=street,shops,residence,parcels,gardens,patina blender -b -t 3 --python-exit-code 1 -P model/generate.py >work/static-build.log 2>&1
    grep Quartier work/static-build.log
fi
blender -b "$OUT" -t 3 --python-exit-code 1 -P lighting/geometry.py >work/static-geometry.log 2>&1
grep 'Embree source' work/static-geometry.log
python scripts/domestic_paths.py >work/static-fit.log
python scripts/clearance.py >work/static-clearance.log
python scripts/visibility.py >work/static-visibility.log
python scripts/access_sheet.py
SET=elements blender -b "$OUT" -t 2 --python-exit-code 1 -P lighting/elements.py >work/elements.log 2>&1
SET=probe blender -b -t 1 --python-exit-code 1 -P lighting/elements.py >work/element-probe.log 2>&1
python lighting/pack.py elements probe
blender -b "$OUT" -t 2 --python-exit-code 1 -P scripts/check_rays.py >work/static-rays.log 2>&1
python scripts/export_manifest.py
python scripts/shop_paths.py --force >work/static-shop-paths.log
tail -1 work/static-shop-paths.log
if [[ "${MAP_BUILD:-1}" == 1 ]]; then
    python -u lighting/atlas.py primary masks >work/static-atlas.log
    tail -3 work/static-atlas.log
    python -u lighting/wet.py
    python -u lighting/shelter.py
    python -u scripts/window_access.py
    python scripts/export_manifest.py
fi
