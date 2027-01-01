# Odilon · Paris street studies

The first experiment measures pedestrians crossing a line on the shop side of Rue Laffitte. It uses Odilon’s real scheduler, memory, sidewalk and traffic simulation. The lab runs separately from the balcony. No visitor history is read or changed.

From the project root, run `npm ci` once for a fresh checkout. For video input, also install the [Python environment](../../scripts/footage/README.md). Node 22.8 or newer is required.

| Task | Command |
| --- | --- |
| Start the local studio | `npm run paris` |
| Use another port | `npm run paris -- --port 4184` |
| Build a self-contained lab with simulated examples | `npm run paris:offline` |
| Reproduce the bakery experiment | `npm run paris:bakery -- --runs 100 --delay 300` |
| Generate a demonstration report | `npm run paris:review -- --demo` |
| Check the offline study and video workflow in Chromium | `npm run test:paris` |

Open the printed address, normally `http://127.0.0.1:4183/`. Stop the local studio with Ctrl+C in its terminal. The self-contained `dist/Paris.html` opens directly in a browser. It supports offline measurement imports, editing, simulations and replays. Decoding a new recording requires the local studio or Python command.

## Run a first study

1. In **Simulation lab**, compare *Bakery morning* and *Lunch rush*. Both counts are invented. The second deliberately exceeds the simulation range. Switch between a typical run and the largest difference. The plan follows actual actors at half-second intervals with a schematic street width. The moving dot at the line highlights a crossing.
2. In **Neighborhood**, use **Try five minutes later**. The two bars compare the same 100 schedules after eight weeks. Change traffic, preferred walking speed or the counting line and choose **Apply to lab**. The line position is a distance along the model, initially between the bakery and porch. The editor keeps the Paris street layout and calendar. Profile changes affect the study only. Export a profile to reuse it.
3. Use **Add footage** with a fixed shot of the same sidewalk. Enter the timestamp at frame zero with its UTC offset. Mark the area containing pedestrians’ feet, then draw a line across the path. Set a local distance scale only when it is known. See the [camera guide](../../scripts/footage/README.md). The studio accepts up to 512 MiB per recording. Larger files can go through the batch command.
4. Choose several adjacent windows, including quiet intervals. The studio measures and reviews them automatically. **Observations** shows the source, timing, detection warnings and clickable crossing times. **Flagged only** prioritizes differences and uncertain detections. Check a sample of the other windows too. Missing people have no detected timestamp. Reopen local videos with **Link local video** after a reload.
5. Correct the measurements, confirm the windows you checked and save. Use an independent recording for **Holdout check**. Use **Fit and apply traffic settings** to try bounded changes to traffic and pace from checked calibration data. The comparison still covers every window. The [measurement notes](../../references/vie-mesures.md) describe the acceptance rule, sample sizes and uncertainty. A match with a short clip alone says little about a neighborhood.
6. **Export study** saves a JSON snapshot of the profile, observations and latest review. **Import JSON** opens a study, a profile or observation files. It recomputes comparisons on the next review. Standalone reports preserve their original results when reopened. Export edits before leaving them. Browser storage is local to the address and may be limited on file URLs.

One observation covers at most 180 seconds. Counts include both directions. The review compares crossings per minute and, when available, the median speed at the line. It uses the actual Paris time but simulated weather. The simulation range trims an integer tenth from each end. Three to nine valid runs show the full range. Fewer than three valid runs cannot establish a range. Simulated schedules are fictional and never serve as footage evidence.

## Run unattended batches

Save a manifest like this beside your video files, with the coordinates and time of your own shot. Use one profile and matching real and simulated counting positions per study. All windows of one recording must stay in the same split.

```json
{
  "clips": [
    {
      "file": "morning.mp4",
      "at": "2026-05-22T08:30:00+02:00",
      "roi": [0.1, 0.65, 0.9, 0.95],
      "line": [0.5, 0.65, 0.5, 0.95],
      "duration": 60,
      "windows": 3,
      "split": "calibration"
    },
    {
      "file": "next-friday.mp4",
      "at": "2026-05-29T08:30:00+02:00",
      "roi": [0.1, 0.65, 0.9, 0.95],
      "line": [0.5, 0.65, 0.5, 0.95],
      "duration": 60,
      "windows": 2,
      "split": "holdout"
    }
  ]
}
```

```sh
npm run paris:review -- recordings.json --seed 71129 --runs 5 --out dist/first-pass
npm run paris:review -- checked-study.json --fit --runs 12 --out dist/second-pass
```

Video paths are relative to the manifest. Optional per-clip settings include `start` in seconds, `metersPerPixel` and `synthetic`. Pass `--profile profile.json` to override the active profile. The second command assumes a checked study exported from the first report. Fit ignores unchecked detections, holdouts and synthetic data. Original files stay unchanged. Choose separate output directories to retain older reports.

Each run writes `Paris.html`, `study.json`, `profile.json` and `review.json`. The latter includes `report.queue` with flagged IDs, and `report.results` with reasons, comparison ranges and reproducible seeds. A second run in the same browser session can reuse simulated counts when only the reference measurement changed. The [detector cache](../../scripts/footage/README.md) lets the next batch reuse detections for the same recording span.
