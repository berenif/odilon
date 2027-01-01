# Measuring pedestrians on one Paris sidewalk

The local studio and command line use the same Python analyzer. A fixed camera, one sidewalk and a visible line across the walking path are enough to count passages. Speed estimates also need a distance scale. Record the original time in Paris with its UTC offset.

## Install once

From the project root on Windows, use Python 3.12 and the project’s existing Node environment.

```powershell
py -3.12 -m venv dist/vie-venv
dist/vie-venv/Scripts/python.exe -m pip install --only-binary=:all: -r scripts/footage/requirements.txt
dist/vie-venv/Scripts/python.exe -m unittest discover -s scripts/footage
node scripts/vie.mjs serve
```

On macOS or Linux use `python3.12` to create the environment and `dist/vie-venv/bin/python` for the other Python commands. The server finds this environment automatically. Set `ODILON_PYTHON` to an interpreter path if it lives elsewhere.

Open the localhost address printed by the server, choose **Add footage**, then select a local clip. OpenCV includes the FFmpeg decoder in the tested Windows package. No standalone FFmpeg command, cloud account or additional model download is needed for the default detector.

## Frame the measurement

1. Select an uninterrupted shot with the camera fixed. Prefer a side view with clearly separated, upright people. Include quiet stretches. Use another recording for the holdout check.
2. Enter the time at the **beginning of the recording**, including its offset, for example `2026-05-22T08:30:00+02:00`. The start offset selects a later interval automatically.
3. Drag a rectangle around the pavement where pedestrians’ feet appear. Exclude roadway traffic and the far sidewalk. Draw the counting line perpendicular to the walking path, leaving room on both sides for tracking.
4. For speed, measure a known length along the walking direction close to the line and divide metres by pixels at the original video resolution. For example, 3 m across 200 pixels gives 0.015 m per pixel. Leave this blank when scale or perspective is uncertain.
5. Start with one 60-second window. Check a few detections at their timestamps and watch for missed crossings, particularly in apparently empty footage. Mark a window as checked only after review. Keep simulated fixtures marked as synthetic.

The default HOG detector searches for upright pedestrians. Very small figures, crowds, reflections, umbrellas and heavy occlusion can cause misses or duplicate counts. Try to keep the person about 128 pixels tall or larger after resizing to 1,280 pixels wide. Use the original video when measuring scale. A moving-camera warning is a heuristic and can miss pans or camera cuts.

## Analyze without the interface

This example skips 15 seconds and measures three adjacent minutes. Replace the filename, original time and coordinates with the values for your recording.

```powershell
dist/vie-venv/Scripts/python.exe scripts/footage/analyze.py street.mp4 --at 2026-05-22T08:30:00+02:00 --start 15 --roi 0.1,0.65,0.9,0.95 --line 0.5,0.65,0.5,0.95 --windows 3 --duration 60 --split calibration --output dist/observations.json
```

Use a new JSON path for each export or omit `--output` to write to standard output. The studio imports a single window or an array of windows. The batch review command also accepts the exported observations.

```powershell
node scripts/vie.mjs review dist/observations.json --out dist/first-review
```

| Option | Meaning |
|---|---|
| `--roi` | Left, top, right, bottom as fractions of the original frame. The top left corner is 0,0. |
| `--line` | Two endpoints x1,y1,x2,y2 in the same frame. A downward vertical line counts motion to the right as +1. |
| `--start`, `--duration`, `--windows` | Offset in seconds, 1–180 whole seconds per window, 1–600 adjacent windows. A short final window carries its actual duration. |
| `--split holdout` | Reserve a separate recording for validation. Keep every window of each recording in one split. |
| `--meters-per-pixel` | Optional scale near the line. Without it, speed is unknown. |
| `--sample-fps`, `--max-width` | Default 5 detection samples per second and 1,280 pixels maximum HOG width. Smaller widths can miss distant people. |
| `--source`, `--synthetic` | Optional short label and an explicit flag for test footage. |
| `--cache-dir`, `--no-cache` | Change the detection cache directory or skip reading and writing it. |

## Try a synthetic recording

The test generator makes a six-second clip with one moving silhouette and three quiet seconds. Use a new destination path. The following commands produce two windows that can be imported directly into the studio.

```powershell
dist/vie-venv/Scripts/python.exe scripts/footage/test_footage.py --fixture dist/silhouette.webm
dist/vie-venv/Scripts/python.exe scripts/footage/analyze.py dist/silhouette.webm --synthetic --at 2026-05-22T08:30:00+02:00 --roi 0.1,0.65,0.9,0.95 --line 0.5,0.65,0.5,0.95 --duration 3 --windows 2 --meters-per-pixel 0.015 --output dist/silhouette.json
```

The figure crosses at 1.5 seconds at a designed speed of 1.5 m/s. This checks video decoding, tracking and units. Assess detection accuracy separately on actual street footage.

## What the measurements mean

Each frame contributes anonymous estimated foot positions. Nearby detections with similar apparent heights and consistent motion form short tracks. A track expires after a gap longer than 0.66 seconds. Small movements within the line’s tolerance band are ignored. Only the first confirmed crossing per track counts, in either direction. A lost track may reappear, and two people can exchange tracks in a crowd.

The JSON event time `t` is relative to that window. Add `startS` to seek in the source clip. The speed estimate uses displacement perpendicular to the line over the half second centered on the event. Incomplete samples yield a missing speed. The median uses available speeds only. Empty windows stay in the data. A zero is a detector result and needs the same review as a crowded window.

Analysis runs locally. The studio stages a copy under `odilon-vie` in the operating system’s temporary directory and removes it when the request finishes. The studio and Node batch command store detection data in its `detections` subdirectory. Calling Python directly defaults to `dist/vie-cache`. Cached entries contain frame times, approximate positions, heights, motion flags and processing metadata. Reusing the same video span and detector settings lets you move the line, adjust the sidewalk, split windows differently or correct the scale without rerunning detection.

The recording ID depends on file contents. A re-encoded copy has a different ID, so keep related clips in the same split manually. Exported observations contain the recording label and timestamps. Use `--source` to avoid including an identifying filename. Choose a non-synced working directory if local files should stay off cloud storage.

## Optional detector

With an existing trusted ONNX model, pass `--onnx path/to/model.onnx` or set `ODILON_ONNX` before starting the studio. The adapter expects a 640 × 640 RGB input and one raw COCO YOLO output shaped `[1,84,8400]` with the person score in channel 4, boxes in input pixels and no embedded suppression. Detection filtering and duplicate removal run in OpenCV. Verify any model against hand counts before using its results to tune Paris.
