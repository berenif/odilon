"""Convert a local fixed-camera take into reviewable Odilon observations."""

import argparse
from bisect import bisect_right
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
from statistics import median
import sys
import tempfile

# Only local file reads are needed by the FFmpeg demuxer.
os.environ["OPENCV_FFMPEG_CAPTURE_OPTIONS"] = "protocol_whitelist;file"
try:
    import cv2
except ImportError:
    raise SystemExit("Install scripts/footage/requirements.txt in a Python 3.12 environment first.")

from detection import hog_detector, onnx_detector, read_frames
from tracking import crossing, tracks


def geometry(text):
    values = tuple(map(float, text.split(",")))
    if len(values) != 4 or any(not 0 <= v <= 1 for v in values):
        raise argparse.ArgumentTypeError("Use four comma-separated coordinates from 0 to 1.")
    return values


def timestamp(text):
    date = datetime.fromisoformat(text)
    if date.tzinfo is None or not 946684800 <= date.timestamp() < 4102444800:
        raise argparse.ArgumentTypeError("Supply the recording start in 2000-2099 with a UTC offset.")
    return date.timestamp()


def arguments(argv):
    parser = argparse.ArgumentParser(description=__doc__)
    add = parser.add_argument
    add("clip", type=Path, help="Local video file")
    add("--at", type=timestamp, required=True, help="Time at frame 0, e.g. 2026-05-22T08:30:00+02:00")
    add("--roi", type=geometry, required=True, help="One sidewalk, normalized left,top,right,bottom")
    add("--line", type=geometry, required=True, help="Counting gate, normalized x1,y1,x2,y2")
    add("--meters-per-pixel", type=float, help="Local distance scale near the gate at original resolution")
    add("--start", type=float, default=0, help="Skip this many seconds from the start")
    add("--duration", type=int, default=60, help="Window length in seconds, 1-180")
    add("--windows", type=int, default=1, help="Number of adjacent windows, up to 600")
    add("--source", help="Recording label, defaults to filename without folder")
    add("--split", choices=["calibration", "holdout"], default="calibration")
    add("--synthetic", action="store_true", help="Label simulated/test footage explicitly")
    add("--onnx", type=Path, help="Local COCO YOLO ONNX model, 640px input, raw [1,84,8400] output")
    add("--sample-fps", type=float, default=5, help="Detection samples per second, 2-20")
    add("--max-width", type=int, default=1280, help="Maximum HOG processing width in pixels")
    add("--cache-dir", type=Path, default=Path("dist/vie-cache"))
    add("--no-cache", action="store_true", help="Neither read nor store cached detections")
    add("--output", type=Path, help="New .json file, omit to write to stdout")
    args = parser.parse_args(argv)
    if not args.clip.is_file() or args.clip.suffix.lower() not in {
            ".mp4", ".mov", ".m4v", ".mkv", ".webm", ".avi"}:
        parser.error("Choose an existing local MP4, MOV, M4V, MKV, WebM or AVI.")
    if args.onnx and (not args.onnx.is_file() or args.onnx.suffix.lower() != ".onnx"):
        parser.error("Choose an existing local .onnx model.")
    args.source = (args.source if args.source is not None else args.clip.name).strip()
    if not args.source or len(args.source) > 256 or any(ord(c) < 32 for c in args.source):
        parser.error("Use a short, single-line source name.")
    if args.output and (args.output.suffix.lower() != ".json" or args.output.exists()):
        parser.error("Choose a new .json output path.")
    if not (0 <= args.start <= 1e9 and 1 <= args.duration <= 180 and 1 <= args.windows <= 600):
        parser.error("Set start >= 0, duration 1-180 seconds and windows 1-600.")
    if args.at + args.start + (args.windows - 1) * args.duration >= 4102444800:
        parser.error("The requested windows must start before 2100.")
    if not (2 <= args.sample_fps <= 20 and 64 <= args.max_width <= 8192):
        parser.error("Set sample-fps 2-20 and max-width 64-8192.")
    if args.meters_per_pixel is not None and not 1e-9 <= args.meters_per_pixel <= 1e5:
        parser.error("Supply a finite, positive distance scale.")
    x, y, right, bottom = args.roi
    if x >= right or y >= bottom:
        parser.error("The sidewalk must have positive width and height.")
    a, b, c, d = args.line
    if (a, b) == (c, d):
        parser.error("Choose two distinct gate endpoints.")
    # Intersect the counting segment with the open sidewalk rectangle.
    low, high = 0, 1
    for p, q, lo, hi in [(a, c, x, right), (b, d, y, bottom)]:
        if p == q:
            if not lo < p < hi:
                parser.error("The gate must pass through the sidewalk.")
        else:
            left, end = sorted(((lo - p) / (q - p), (hi - p) / (q - p)))
            low, high = max(low, left), min(high, end)
    if low >= high:
        parser.error("The gate must pass through the sidewalk.")
    return args


def digest(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def detections(args, clip_id, model_id):
    # Geometry and scale are intentionally excluded. Repositioning a gate or
    # correcting calibration should not run the expensive detector again.
    span = args.duration * args.windows
    key = [digest(Path(__file__).with_name("detection.py")), cv2.__version__, clip_id,
           model_id, args.sample_fps, args.max_width, float(args.start), span]
    cache = args.cache_dir / (hashlib.sha256(json.dumps(key).encode()).hexdigest() + ".json")
    if not args.no_cache and cache.is_file():
        try:
            data = json.loads(cache.read_text(encoding="utf-8"))
            if data["key"] == key:
                print("Reusing cached detections.", file=sys.stderr)
                return data["sample"]
        except (ValueError, KeyError, TypeError):
            pass
    detector = onnx_detector(args.onnx) if args.onnx else hog_detector(args.max_width)
    sample = read_frames(args.clip, args.start, span, args.sample_fps, detector)
    if not args.no_cache:
        cache.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=cache.parent,
                                         delete=False) as file:
            json.dump(dict(key=key, sample=sample), file, allow_nan=False, separators=(",", ":"))
        Path(file.name).replace(cache)
    return sample


def observations(args):
    clip_id = digest(args.clip)
    recording = "clip-" + clip_id[:20]
    model_id = digest(args.onnx) if args.onnx else "hog"
    detector = "ONNX " + model_id[:12] if args.onnx else "HOG"
    sample = detections(args, clip_id, model_id)
    frames = sample["frames"]
    factors = [sample["width"], sample["height"]] * 2
    line = [v * f for v, f in zip(args.line, factors)]
    roi = [v * f for v, f in zip(args.roi, factors)]
    events = []
    for track in tracks(frames, roi):
        event = crossing(track, line, args.meters_per_pixel)
        if event:
            events.append(event)
    events.sort(key=lambda e: e["t"])
    times = [e["t"] for e in events]
    rows = []
    frame_index = 0
    for i in range(args.windows):
        start = args.start + i * args.duration
        end = min(start + args.duration, sample["end"])
        if end - start < 0.001:
            break
        j = frame_index
        while frame_index < len(frames) and frames[frame_index][0] < end:
            frame_index += 1
        segment = frames[j:frame_index]
        if not segment:
            raise ValueError(f"No sampled frames at {start:g}s. Check for gaps in the source.")
        warnings = []
        if sum(moving for _, _, moving in segment) > 0.15 * len(segment):
            warnings.append("Possible camera movement. Check that the sidewalk stays fixed.")
        if not any(roi[0] <= x <= roi[2] and roi[1] <= y <= roi[3]
                   for _, people, _ in segment for x, y, _ in people):
            warnings.append("No detections on this sidewalk. Check for missed pedestrians before accepting zero.")
        if sample["fallback"]:
            warnings.append("Missing frame timestamps. Used the nominal frame rate.")
        if len(segment) / (end - start) < 2:
            warnings.append("Sparse frames. Short or fast crossings may be missed.")
        if end - start < args.duration - 0.001:
            warnings.append("The recording ended before the requested window was complete.")
        # Match the simulation's (start, end] convention across adjacent windows.
        selected = events[bisect_right(times, start):bisect_right(times, end)]
        local = [dict(e, t=round(e["t"] - start, 4)) for e in selected]
        for event in local:
            if (event["speedMps"] or 0) > 100:
                event["speedMps"] = None
                warnings.append("Implausible speed omitted. Check pixel scale and tracking.")
        speeds = [e["speedMps"] for e in local if e["speedMps"] is not None]
        if args.meters_per_pixel is None:
            warnings.append("Uncalibrated view. Only crossing counts are available.")
        elif len(speeds) < len(local):
            warnings.append("Some crossings did not have a usable half-second speed estimate.")
        rows.append(dict(
            id=f"{recording}-{round(start * 1000)}", recordingId=recording, source=args.source,
            kind="synthetic" if args.synthetic else "footage", split=args.split, confirmed=False,
            at=args.at + start, startS=start, durationS=round(end - start, 6), roi=args.roi,
            line=args.line, metersPerPixel=args.meters_per_pixel, framesAnalyzed=len(segment),
            crossings=len(local), medianSpeedMps=median(speeds) if speeds else None,
            events=local, warnings=list(dict.fromkeys(warnings)),
            method=f"OpenCV {cv2.__version__} {detector}, up to {args.sample_fps:g} fps, first crossing per track"))
    if not rows:
        raise ValueError("No complete video frames in the selected span.")
    if len(rows) < args.windows:
        rows[-1]["warnings"].append(f"Only {len(rows)} of {args.windows} requested windows available.")
    return rows if args.windows > 1 else rows[0]


def main(argv=None):
    args = arguments(argv)
    try:
        text = json.dumps(observations(args), indent=2, allow_nan=False)
        if args.output:
            args.output.parent.mkdir(exist_ok=True, parents=True)
            with args.output.open("x", encoding="utf-8") as file:
                print(text, file=file)
        else:
            print(text)
    except (OSError, ValueError, cv2.error) as error:
        raise SystemExit(f"Analysis failed: {error}") from None


if __name__ == "__main__":
    main()
