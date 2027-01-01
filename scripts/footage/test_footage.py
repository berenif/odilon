"""Offline tests, including a real FFmpeg decode + HOG + tracking pass."""

import contextlib
from io import StringIO
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

import analyze
import cv2
import numpy as np

from detection import camera_motion, onnx_people
from tracking import Point, crossing, tracks


def fixture(path):
    """The figure travels 100 px/s past x=240 at 1.5 s, then a quiet 3 s."""
    codec = "VP80" if path.suffix == ".webm" else "MJPG"
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*codec), 10, (480, 256))
    if not writer.isOpened():
        raise RuntimeError(f"OpenCV cannot encode {codec}")
    try:
        for frame in range(60):
            image = np.full((256, 480, 3), 235, np.uint8)
            ink = (35, 35, 35)
            if frame < 30:
                x = 90 + frame * 10
                cv2.ellipse(image, (x, 60), (11, 14), 0, 0, 360, ink, -1)
                cv2.line(image, (x, 66), (x, 76), ink, 10)
                cv2.rectangle(image, (x - 20, 75), (x + 20, 132), ink, -1)
                for s in (-1, 1):
                    cv2.line(image, (x + s * 16, 80), (x + s * 26, 131), ink, 11)
                    cv2.line(image, (x + s * 10, 131), (x + s * 16, 206), ink, 15)
                    cv2.line(image, (x + s * 16, 207), (x + s * 22, 210), ink, 11)
            writer.write(image)
    finally:
        writer.release()


class TrackingTests(unittest.TestCase):
    def test_jitter_finite_segment_and_first_crossing(self):
        line = (50, 0, 50, 60)
        def find(xs, y=30):
            return crossing([Point(i / 5, x, y, 100) for i, x in enumerate(xs)], line, None)

        self.assertIsNone(find([49, 51, 49, 50, 51]))
        self.assertIsNone(find([20, 30, 55, 60], y=80))
        self.assertIsNone(find([40, 60]))
        event = find([60, 55, 50, 45, 40, 60])
        self.assertEqual(event, {"t": 0.4, "direction": -1, "speedMps": None})

    def test_opposing_tracks_missed_frame_and_roi(self):
        frames = []
        for i in range(11):
            people = [(100 - i * 10, 50, 80), (100 - i * 10, 100, 100)]
            if i != 5:
                people.append((i * 10, 40, 80))
            frames.append((i / 5, people, False))
        events = [crossing(t, (50, 0, 50, 60), 0.02) for t in tracks(frames, (0, 0, 100, 60))]
        self.assertEqual(sorted(e["direction"] for e in events), [-1, 1])
        self.assertTrue(all(e["speedMps"] == 1 for e in events))

    def test_long_gap_breaks_identity(self):
        frames = [(t, [(x, 50, 80)], False) for t, x in [(0, 30), (0.2, 40), (1, 55), (1.2, 65)]]
        self.assertEqual(len(list(tracks(frames, (0, 0, 100, 60)))), 2)

    def test_onnx_person_class_duplicate_suppression_and_letterboxing(self):
        out = np.zeros((1, 84, 8400), np.float32)
        out[0, :5, 0] = [320, 320, 80, 140, 0.9]
        out[0, :5, 1] = [325, 325, 80, 140, 0.7]
        out[0, :6, 2] = [100, 230, 80, 140, 0.1, 0.9]
        self.assertEqual(onnx_people(out, 0.5, 0, 140), [(640, 500, 280)])
        with self.assertRaises(ValueError):
            onnx_people(out.transpose(0, 2, 1), 0.5, 0, 0)

    def test_camera_shift_flag(self):
        image = np.random.default_rng(42).random((90, 160), dtype=np.float32)
        self.assertFalse(camera_motion(image, image))
        self.assertTrue(camera_motion(image, np.roll(image, 6, axis=1)))


class VideoTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        self.path = self.folder / "figure.avi"
        fixture(self.path)
        self.args = [str(self.path), "--roi", "0.1,0.65,0.9,0.95", "--line", "0.5,0.65,0.5,0.95",
                     "--at", "2026-05-22T08:30:00+02:00", "--cache-dir", str(self.folder / "cache"),
                     "--synthetic"]

    def test_end_to_end_and_reuse(self):
        out = self.folder / "observations.json"
        analyze.main(self.args + ["--meters-per-pixel", "0.015", "--duration", "3", "--windows", "2",
                                  "--split", "holdout", "--output", str(out)])
        first, second = json.loads(out.read_text(encoding="utf-8"))
        self.assertEqual(first["crossings"], 1)
        self.assertEqual(first["kind"], "synthetic")
        self.assertFalse(first["confirmed"])
        self.assertEqual(first["split"], "holdout")
        self.assertEqual(first["source"], self.path.name)
        self.assertEqual(first["events"][0]["direction"], 1)
        self.assertAlmostEqual(first["events"][0]["t"], 1.5, delta=0.1)
        self.assertAlmostEqual(first["medianSpeedMps"], 1.5, delta=0.3)
        self.assertEqual(first["framesAnalyzed"], 15)
        self.assertEqual(second["crossings"], 0)
        self.assertEqual(second["startS"], 3)
        self.assertEqual(second["at"], 1779431403)
        self.assertEqual(second["recordingId"], first["recordingId"])
        self.assertNotEqual(second["id"], first["id"])
        self.assertIn("No detections", " ".join(second["warnings"]))
        with patch("analyze.read_frames", side_effect=AssertionError("cache missed")):
            with contextlib.redirect_stderr(StringIO()), contextlib.redirect_stdout(StringIO()) as stdout:
                analyze.main(self.args + ["--duration", "6", "--line", "0.6,0.5,0.6,1", "--source", "test"])
        rerun = json.loads(stdout.getvalue())
        self.assertEqual(rerun["id"], first["id"])
        self.assertEqual(rerun["source"], "test")
        self.assertAlmostEqual(rerun["events"][0]["t"], 1.98, delta=0.1)
        self.assertIsNone(rerun["medianSpeedMps"])

    def test_short_take_and_offset(self):
        args = analyze.arguments(self.args + ["--start", "4", "--no-cache"])
        result = analyze.observations(args)
        self.assertEqual(result["at"], 1779431404)
        self.assertEqual(result["durationS"], 2)
        self.assertFalse((self.folder / "cache").exists())
        self.assertIn("ended", " ".join(result["warnings"]))

    def test_validation(self):
        for pair in [
                ["--at", "2026-05-22T08:30:00"], ["--line", ".5,.2,.5,.5"],
                ["--meters-per-pixel", "nan"], ["--duration", "181"],
                ["--roi", "0,0.9,0.7,0.8"], ["--line", "0,0,0,0"]]:
            with self.subTest(pair=pair), contextlib.redirect_stderr(StringIO()):
                with self.assertRaises(SystemExit):
                    analyze.arguments(self.args + pair)


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--fixture":
        destination = Path(sys.argv[2])
        if destination.suffix not in {".avi", ".webm"} or destination.exists():
            raise SystemExit("Choose a new .avi or .webm filename.")
        destination.parent.mkdir(exist_ok=True, parents=True)
        fixture(destination)
        print(destination)
    else:
        unittest.main()
