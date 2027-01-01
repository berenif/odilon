# Building Le Quartier

Run these commands from `le-quartier/` in the Odilon checkout or unpacked source archive. Keep the sibling `docs/` tree in place. The delivered HTML can be used without installing the tools below. The artwork and lighting were made with Blender and Cycles. None of the input photographs are required by the scene generator.

## From processed assets to both browser editions

The [browser source](../../docs/le-quartier/) contains `index.html`, `app/` and all of `assets/`, including the schedules, packed geometry, lighting, thumbnails and coverage module. The [shared modules](../../docs/shared/) also power Rue Laffitte. Both builds, tests, Blender exports and the lighting lab use those files directly. New bakes and cast exports update the files served by Pages, so check the diff before committing them.

Both editions include 40 close-up tiles in two resolutions. The default build checks the entire grid and file hashes. For a partial study during a rebake, use `npm run build:study` explicitly. For a full release use the commands below.

```bash
node --version
node scripts/build.mjs
HOST=127.0.0.1 PORT=4173 node scripts/serve.mjs dist/site
```

With a processed folder stored elsewhere, set both paths explicitly.

```bash
PROCESSED=/path/to/site/assets OUTPUT=work/web-copy node scripts/build.mjs
```

The build reads and checks the mesh indices, compressed buffers, visibility data, seasonal layers and 40 detail pages, then resolves the JavaScript module graphs. The file edition bundles its worker separately. It decodes the embedded byte streams directly using the browser's built-in decompressor and WebP support. The coverage stage is a self-contained, freestanding WebAssembly module. HTTP uses ordinary ES modules and a module worker. The server supplies a MIME type for gzip files without declaring an extra transport encoding. The browser has to see the compressed byte stream.

Retain a complete copy of the output when deploying the site. Keep the two JSON manifests and associated data in sync. The published file edition uses its own embedded copy, so rerun the build after changing the calendar. No npm install is needed.

## Authoring machine

The production machine used Linux, Blender 4.3.2, Python 3.12, Node.js 24.22.3 and the packages pinned in [requirements.txt](../requirements.txt). The shell scripts use Bash. Install Liberation Serif and Sans in `/usr/share/fonts/truetype/liberation` or change the corresponding paths in the lettering and plate scripts. The Blender file packs the fonts that it uses. The Python interpreter bundled with Blender supplies its own NumPy. Keep it separate from the Python 3.12 site packages below. The CPU render passes are denoised externally with Open Image Denoise 2.5.1 using the albedo and normal guides. This also works with a Blender build compiled without the OIDN option.

```bash
mkdir -p .tools/py .tools/zig work build ../docs/le-quartier/assets/bakes
python3.12 -m pip install --target .tools/py -r requirements.txt
python3.12 -m pip install --target .tools/zig ziglang==0.14.1
source env.sh
python -m playwright install --only-shell chromium
export CHROMIUM=playwright
blender -b --version
```

A `python` executable for Python 3.12 is used in the shell scripts. Set `ZIG` to an existing Zig 0.14.1 executable if preferred. Install FFmpeg with H.264 support for the silent review movies. Headless browser tests need Chromium system libraries, a usable sandbox or isolated test environment, and WebGL 2. The tests can also use an installed Chromium by setting `CHROMIUM` to its full path.

The images in `model/textures/`, material definitions, [anatomy data](../model/anatomy.npz), furniture layout and window routes are source inputs. They are included. [Credits](credits.md) cover the creators and extraction sources. Regenerating these inputs can change art direction. Keep an existing release intact by working in a second copy.

## Geometry and surveys

Start in a new shell with `source env.sh`. The neutral massing studies are optional on a clean production rebuild.

```bash
blender -b -t 4 --python-exit-code 1 -P model/massing.py
python scripts/plan_sheet.py
python scripts/compare.py review/01-model/recessed.png review/01-model
```

The [plan](../model/plan.py) owns the dimensional assumptions, camera, residential apertures, doors, lanes and street objects. [Lane geometry](../model/lanes.py) and [shop approaches](../model/services.py) share those positions. The generator batches meshes by architectural feature. The final assembly reconciles the Blender guide splines against the manifest. The model uses the same dimensions in all phases.

```bash
bash scripts/prelight.sh
bash scripts/population.sh
bash scripts/coverage.sh
```

The first command produces `build/Static.blend`, the editable buildings, streets and hardware. It exports every evaluated fixed triangle and material tag to `work/geometry/`, validates paths, computes optical intersections and exports the movable elements. It also recomputes routes to the windows. The second produces `build/Population.blend` and both actor resolutions. The third rebuilds the optional browser software geometry path. In both paths, bodies, doors and props use the same positions and skin weights.

For a new room arrangement, first run `python scripts/furniture_plan.py`. The full geometry and survey step must then run again. For a separate, unpopulated daylight plate, `bash scripts/architecture.sh` reruns the furniture solver and the phase 2 checks. This overwrites the corresponding historical plates in the working copy.

## Scene-linear lighting and close views

```bash
source env.sh
SPP=40 WINTER_SPP=18 bash scripts/lighting.sh
python -u lighting/solstice.py --force
SPP=15 bash scripts/reflections.sh
python -u lighting/tiles.py --spp 9 --threads 4 --force
```

These CPU jobs can take hours. Run them sequentially on a memory-limited computer. The intermediate EXRs, optical atlases, unpacked triangles and linear arrays require several gigabytes more space than the finished files. Set aside at least 20 GB of working space for a comfortable full rebuild, more if retaining every intermediate take.

### Regenerate selected tiles

For a tile-only rebuild, create the static model and render just the selected slots. This skips the unrelated street surveys, lighting atlas and cast export. The indexer retains the other published records after verifying both files against their SHA-256 hashes. Keep the existing manifest and detail folder together. If the Liberation fonts are in a different directory, set `LIBERATION_FONTS` before generating the model. The commands below reproduce the five corner tiles rendered with Blender 5.3.1 on an NVIDIA GPU. Omit `QUARTIER_GPU=OPTIX` for CPU rendering.

```bash
source env.sh
mkdir -p build
PARTS=street,shops,residence,parcels,gardens,patina OUT="$PWD/build/Static.blend" \
  blender -b --factory-startup --python-exit-code 1 -P model/generate.py
QUARTIER_GPU=OPTIX python -u lighting/tiles.py 24 31 32 33 39 --spp 9 --threads 10 --force
npm run build
```

### Lighting and detail formats

* The main 4800 × 2700 render includes panning margins around the 3840 × 2160 comparison area. The scene-linear EXR uses the central area. `Warm` is the daylight sum of `Sky`, `Sun` and `Shop`. `Reflection` is the glossy component already included in the groups. Do not add it a second time. Depth values measure distance along camera rays, in metres. The extra bare-tree pass is 3200 × 1800.
* A coating or local circuit revision can be rerendered as an off-axis Cycles crop with the same scale. The optional [retail utility](../lighting/retail.py) checks all static vertices, semantic tags and camera data against the earlier bake before combining filtered linear values. A clean render of the final model includes the refinished counter and the changed lamps in a single pass. Small differences in samples, denoising and compression are expected.
* Solar visibility uses 13 declinations and 128 hour angles per declination. Embree traces the scene at 1600 × 900. A second 800 × 450 edition reduces memory on small screens. At runtime the shader interpolates hour angle and declination. Diffuse indirect light and glossy response are approximations between physical bakes.
* Eight street-level panoramic cameras supply sky, sun and practical-light reflections. Vehicles blend the closest two station views, correcting direction for street width and ground height. Rain uses the vertical roof and foliage survey, wet reflection distances and the moving geometry.
* Each of the 40 native close pages covers 1800 × 1620 samples plus a 24-pixel guard on each side. Combined they represent 14400 × 8100 samples including the pan margin, equivalent to 11520 × 6480 at reset. Each page carries high-frequency luminance relative to the parent image. The light groups continue to supply colour and changing illumination. The compact pages retain less high-frequency detail. To rebuild selected pages after a local change, pass their indices, for example `python lighting/tiles.py 18 19 20 27 --force`. Omitting `--force` resumes an interrupted build with the same source scene.

## Rehearse the time of day

The preview images come from the same model. Keep the supplied ones or generate fresh plates with Chromium. In the first shell run the local laboratory server. This mode permits symlinks to the scene and is intended only for the loopback test lab.

```bash
source env.sh
python scripts/laboratory.py --full
HOST=127.0.0.1 PORT=4183 LAB=1 node scripts/serve.mjs work/lab
```

In a second shell run the following.

```bash
source env.sh
export CHROMIUM=playwright
python tests/optics.py
python tests/light_study.py
python scripts/arrival.py
node scripts/build.mjs
```

## Edit or render a Blender take

```bash
source env.sh
TAKE=60 FPS=24 STRIDE=1 bash scripts/take.sh
SIZE=3840 SPP=40 THREADS=4 bash scripts/integrated.sh
```

The first command samples the JS simulation, links the cast into the static scene, bakes all poses and light levels, saves `build/Le-Quartier.blend` and verifies it in a second process with automatic scripts disabled. The second renders the integrated comparison frame, then denoises and develops the EXR. The saved take is playable without Node.js, Python drivers, add-ons or external files. When editing a take, work on a duplicate. The next assembly replaces the output at the selected path.

For an alternate weather take, use a UTC instant. This example includes the busy wet junction. The packet file (about 52 MB for this take) holds the reference transforms used in the reopen checks.

```bash
INSTANT=2026-06-16T08:25:30Z TAKE=18 WEATHER=rain FPS=24 STRIDE=1 \
PACKETS=work/rain-take.jsonl ASSEMBLY_REPORT=review/06-browser/rain/assembly.json \
OUT=build/Pluie.blend bash scripts/take.sh
SCENE=build/Pluie.blend SIZE=1680 SPP=14 OUT=review/06-browser/rain/crossing.png \
EXR=work/rain-example.exr bash scripts/integrated.sh
```

The default camera, dimensions and UTC reference in the scene manifest are unchanged by a different take. Both Blender scripts share log names, so finish the first invocation before beginning another. The Blender and browser renderers use different lighting algorithms. Expect small material, shadow, fog and foliage differences at equal times.

The [verification guide](test.md) covers replay generation, fixed-step audits, browser checks, offline tests and performance measurements.

