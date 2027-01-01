"""Local OpenCV detectors. Emit only footpoint and apparent height, in pixels."""

import cv2
import numpy as np


def hog_detector(max_width):
    hog = cv2.HOGDescriptor()
    hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())

    def detect(image):
        scale = min(1.0, max_width / image.shape[1])
        if scale < 1:
            image = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
        if image.shape[1] < 64 or image.shape[0] < 128:
            raise ValueError("HOG requires at least 64 × 128 pixels after resizing.")
        boxes, weights = hog.detectMultiScale(
            image, hitThreshold=0, winStride=(8, 8), padding=(8, 8), scale=1.05, groupThreshold=2)
        result = []
        if len(boxes):
            for i in cv2.dnn.NMSBoxes(boxes, weights, 0, 0.45):
                x, y, w, h = map(float, boxes[i])
                # The HOG detection window includes space around the body.
                result.append(((x + w / 2) / scale, (y + 0.87 * h) / scale, h / scale))
        return result
    return detect


def onnx_people(output, scale, left, top):
    if output.shape != (1, 84, 8400):
        raise ValueError(f"Expected COCO YOLO output [1,84,8400], received {output.shape}.")
    rows = output[0].T
    rows = rows[(rows[:, 4] >= 0.4) & (rows[:, 2] > 0) & (rows[:, 3] > 0)]
    if not len(rows):
        return []
    boxes = rows[:, :4].copy()
    boxes[:, :2] -= boxes[:, 2:4] * 0.5
    result = []
    for i in cv2.dnn.NMSBoxes(boxes.tolist(), rows[:, 4].tolist(), 0.4, 0.45):
        x, y, _, h = map(float, rows[i, :4])
        result.append(((x - left) / scale, (y + h / 2 - top) / scale, h / scale))
    return result


def onnx_detector(model):
    """Local raw COCO YOLO export, 640 × 640 input, class 0 = pedestrian."""
    net = cv2.dnn.readNetFromONNX(str(model))

    def detect(image):
        h, w = image.shape[:2]
        scale = 640 / max(h, w)
        rw, rh = round(scale * w), round(scale * h)
        left, top = (640 - rw) // 2, (640 - rh) // 2
        canvas = np.full((640, 640, 3), 114, dtype=np.uint8)
        canvas[top:top + rh, left:left + rw] = cv2.resize(image, (rw, rh))
        net.setInput(cv2.dnn.blobFromImage(canvas, 1 / 255, swapRB=True))
        return onnx_people(net.forward(), scale, left, top)
    return detect


def camera_motion(previous, gray):
    """Look for coherent translation in most quadrants, not one moving figure."""
    shifts = []
    for y in (0, 45):
        for x in (0, 80):
            part = np.s_[y:y + 45, x:x + 80]
            (dx, dy), strength = cv2.phaseCorrelate(previous[part], gray[part])
            if strength > 0.3 and dx * dx + dy * dy > 4:
                shifts.append((dx, dy))
    return any(sum((x - dx)**2 + (y - dy)**2 < 4 for x, y in shifts) >= 3
               for dx, dy in shifts)


def read_frames(path, start, duration, sample_fps, detector):
    """Sample by presentation time when available, retaining quiet frames."""
    capture = cv2.VideoCapture(str(path), cv2.CAP_FFMPEG)
    try:
        if not capture.isOpened():
            raise ValueError("Cannot open this video with OpenCV’s FFmpeg backend.")
        fps = capture.get(cv2.CAP_PROP_FPS)
        if not 0 < fps <= 1000:
            raise ValueError("The clip has no usable frame rate.")
        if start > 0 and not capture.set(cv2.CAP_PROP_POS_MSEC, start * 1000):
            raise ValueError("Cannot seek this clip to the requested start.")
        next_sample = start
        end = start + duration
        frames = []
        last, previous, size = None, None, None
        fallback = False
        while capture.grab():
            t = capture.get(cv2.CAP_PROP_POS_MSEC) / 1000
            if not np.isfinite(t) or t < 0 or (last is not None and t <= last):
                t = (capture.get(cv2.CAP_PROP_POS_FRAMES) - 1) / fps
                fallback = True
            if last is not None and t <= last:
                raise ValueError("Non-monotonic timestamps. Transcode at a constant frame rate.")
            if t + 1e-6 >= end:
                break
            last = t
            if t + 1e-6 < next_sample:
                continue
            ok, image = capture.retrieve()
            if not ok:
                raise ValueError(f"Could not decode the frame at {t:.2f} seconds.")
            if size and size != image.shape[:2]:
                raise ValueError("Video dimensions change during the sample.")
            size = image.shape[:2]
            people = detector(image)
            # A large coherent translation is a reason for a manual camera check.
            thumb = cv2.resize(image, (160, 90), interpolation=cv2.INTER_AREA)
            gray = cv2.cvtColor(thumb, cv2.COLOR_BGR2GRAY).astype(np.float32)
            motion = previous is not None and camera_motion(previous, gray)
            previous = gray
            frames.append((t, people, motion))
            next_sample += (1 + int(max(0, t - next_sample + 1e-6) * sample_fps)) / sample_fps
        else:
            if last is not None:
                end = min(end, last + 1 / fps)
        if not frames:
            raise ValueError("No readable frames in this interval.")
        if frames[0][0] > start + max(0.5, 2 / fps):
            raise ValueError("First video timestamp is too far from the requested start.")
        height, width = size
        return dict(width=width, height=height, fps=fps, fallback=fallback,
                    frames=frames, end=end)
    finally:
        capture.release()
