# Source from le-quartier/, alongside scripts/ and model/.
export QUARTIER_ASSETS="$PWD/../docs/le-quartier/assets"
export PYTHONPATH="$PWD/.tools/py:$PWD/model:$PWD/lighting${PYTHONPATH:+:$PYTHONPATH}"
export XDG_CACHE_HOME="$PWD/work/cache"
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$PWD/.tools/browsers}"
export MPLCONFIGDIR="$PWD/work/cache/plot"
export OPENBLAS_NUM_THREADS=1
export OMP_NUM_THREADS=4
export PYTHONDONTWRITEBYTECODE=1
export BLENDER_USER_CONFIG="$PWD/work/blender-config"
export BLENDER_USER_SCRIPTS="$PWD/work/blender-scripts"
export TMPDIR="$PWD/work/tmp"
mkdir -p "$XDG_CACHE_HOME" "$MPLCONFIGDIR" "$TMPDIR" "$BLENDER_USER_CONFIG" "$BLENDER_USER_SCRIPTS"
