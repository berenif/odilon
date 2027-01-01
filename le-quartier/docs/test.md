# Verification guide

The [release notebook](../review/07-release/README.md) records the inspected build, measured values and outstanding limitations. These commands start in the Le Quartier source directory. Use the versions and Python environment in the [build guide](build.md). The web distribution can be rebuilt from the processed assets without opening Blender.

## Logic and physics

```bash
source env.sh
npm test
bash scripts/safety.sh
CADENCE=10 node tests/occupancy.mjs
python scripts/census.py
node scripts/life.mjs
node scripts/replay.mjs
```

The safety run visits every 100 ms tick. It begins at Paris midnight on 15 June 2026 with seed 173618. The seven local days use clear, rain, clear, seeded local conditions, cloud, wind and fog in sequence. The two shorter runs bracket the spring and autumn time changes from local midnight to local midnight. To run just one interval use its corresponding command.

```bash
node tests/week.mjs --out=review/07-release/physics/week.json
node tests/week.mjs --date=2026-03-29 --days=1 --seed=24103 --weather=rain --out=review/07-release/physics/spring.json
node tests/week.mjs --date=2026-10-25 --days=1 --seed=913174 --weather=cloud --out=review/07-release/physics/autumn.json
```

The JSON contains `replaySeed`, hourly UTC and Paris checkpoints, the number of evaluated steps, event counts, sample trip IDs, measured minima and the incident list. A failing run returns a nonzero exit code. Keep the whole date range and ordered weather list when reproducing a mixed-weather run. For single-condition experiments the tests also accept `--time=08:10 --hours=2` and an integer `--seed`.

The simulator reserves continuous traffic and walking paths. The audit separately evaluates collision shapes, right of way, following, route membership, valid transitions, shop admission, service coverage and unexpected stoppage. Its traffic envelopes are in metres. Clothing, fingers, products and other surface contacts require the separate geometric tests below. The visible occupancy survey is a ten-second sample of the reset crop. The safety checks run at full simulation cadence regardless of that survey.

## Blender and moving surfaces

For the mesh tests, keep the evaluated triangles and depth maps produced by `scripts/prelight.sh`. The remaining tests of the packed assets can run from a source checkout with those assets in place.

```bash
source env.sh
node tests/approaches.mjs
python tests/approaches.py
bash scripts/check_cast.sh
LABEL=release SPP=14 bash scripts/street-studies.sh orders boarding cargo handover leaving
python scripts/transactions.py
RECHECK=1 bash scripts/take.sh
```

The checks follow vehicle steering and rolling, driver transfer and step height, landing feet and ground clearance, jacket and coat deformation, parcels at the sliding shelf and passing door, and retail purchases. The studio plates isolate the deployed models in neutral light. The four close studies use the same poses as the browser and the bakery's own pastry counter cut in section. The recheck opens the saved take with automatic scripts disabled. Keep the packet file used for that take in `work/`.

## Browser tests

Build and serve the production tree on the default port in one terminal.

```bash
node scripts/build.mjs
HOST=127.0.0.1 PORT=4173 node scripts/serve.mjs dist/site
```

In a second terminal select the Playwright browser or set `CHROMIUM` to an installed executable. The fixture profile launches a separate, headless browser for each command.

```bash
source env.sh
export CHROMIUM=playwright
python tests/controls.py
python tests/occlusion.py
python tests/ground_cache.py
python tests/offline.py
```

* The input suite exercises desktop at 1280 × 720 and 720 × 1080 and touch emulation at 390 × 844 and 844 × 390. Each orientation has 1×, 2× and 3× captures. It checks the fixed opening anchor, canvas bounds, pan limits, gestures, keyboard reset, hidden controls, a manual Paris date, reduced motion and return to live time.
* The weather fixture intercepts Open-Meteo and supplies malformed, stale, fresh and timed-out responses. The published page uses the real API. The automated test of failure and recovery does not depend on a particular forecast.
* Occlusion tests compare isolated actor pixels with pixels visible through the production depth, glazing and moving geometry, then save the actual view and diagnostic masks. They force direct WebGL triangles for the diagnostic pass.
* The offline test opens `dist/Le-Quartier.html` by file URL in a fresh context. Chromium networking is disabled. The test verifies local weather, movement, key commands, reset, settings and a date change. It fails on an external request.

By default, automation selects SwiftShader for predictable software rendering. An alternative for Linux is Mesa with Xvfb. Both are software paths.

```bash
MESA_X11=1 LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=3 xvfb-run -a python tests/controls.py
```

Use `SITE` for a different local base URL, with its trailing slash. The separate lighting lab, the early depth markers and the native close views are described in [the build guide](build.md).

## Matched captures and replay

```bash
for stage in framing craft access life conditions
do
    python tests/release_views.py "$stage"
done
python tests/release_views.py conditions --mobile --width 430 --height 932 --dpr 2 --quality light --edition phone
python tests/seasons.py
python tests/film.py all --stills
python tests/film.py crossing shower turns parking parcel coffee watering --width 1280 --fps 24
python scripts/folio.py
```

Film names come from [the street](../review/04-street/replays.json) and [the households and shops](../review/05-life/replays.json). Each record contains the seed, UTC instant, Paris clock, weather, focus and tracked IDs. A clip such as `crossing/2/12` renders seconds 2 through 12. The video command supersedes that clip's contact sheet and metadata. The replay URLs work in the distributed HTML as well as over HTTP.

Film captures sample evenly spaced presentation times, including on a machine that takes longer than one video frame to render a picture. The script uses FFmpeg and verifies the frame count with FFprobe. Video playback speed cannot establish real-time performance. To compare a revision to a previous site use `SITE=http://127.0.0.1:4174/ python tests/seasons.py --edition before` first. The winter test compares two fixed crops and the same June bakery view in each edition.

## Real-time measurements

```bash
python tests/performance.py --cases desktop phone landscape
```

The measurement loads the Tuesday rain scene on 16 June 2026 at 08:25:30 UTC, warms up for at least five seconds, rewinds the same event, then times the application's actual animation loop for at least 22 seconds. The default minimum warm-up and measured intervals are 36 and 64 on software, 135 and 400 otherwise. The results include CPU and graphics adapter, Chromium version, device scale, CSS size, actual drawing-buffer sizes, quality, adaptive transitions, median FPS and the 95th percentile of intervals between accepted draws. Measure without an offline render, video encoding or another benchmark running.

For a separate hardware run on a GPU-equipped system use the browser's normal graphics selection and keep its results in a different folder.

```bash
HARDWARE=1 python tests/performance.py --cases desktop --out work/performance-hardware
```

Inspect the reported adapter before attributing a result to a GPU. A phone-sized viewport in Chromium exercises layout and pixel demand. Confirming a mobile performance target requires a physical device.

## Odilon and publication

```bash
node tests/pages.mjs .. dist/files.json
python tests/published.py --both --refresh
```

The first command compares the actual Odilon navigation and Pages assets with the local production build. It expects the parent folder to be the Odilon repository. The second follows the two public settings links and checks the page, assets and keyboard shortcut after deployment. It needs network access. The offline test above is independent of both commands.
