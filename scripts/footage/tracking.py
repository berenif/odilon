"""Short-lived, anonymous pedestrian tracks in original video pixels."""

from math import hypot, log
from typing import NamedTuple


class Point(NamedTuple):
    t: float
    x: float
    y: float
    height: float


def tracks(frames, roi):
    """Match footpoints by predicted position and apparent person size."""
    x0, y0, x1, y1 = roi
    active = []
    for t, detections, _ in frames:
        remaining = []
        for track in active:
            if t - track[-1].t <= 0.66:
                remaining.append(track)
            else:
                yield track
        active = remaining
        people = [Point(t, x, y, h) for x, y, h in detections
                  if x0 <= x <= x1 and y0 <= y <= y1]
        pairs = []
        for i, track in enumerate(active):
            last = track[-1]
            dt = t - last.t
            x, y = last.x, last.y
            if len(track) > 1:
                prev = track[-3] if len(track) >= 3 else track[-2]
                k = min(dt, 0.4) / (last.t - prev.t)
                x += (last.x - prev.x) * k
                y += (last.y - prev.y) * k
            for j, p in enumerate(people):
                ratio = p.height / last.height
                if 0.6 < ratio < 1.65:
                    d = hypot(x - p.x, y - p.y) / last.height
                    if d < 0.15 + dt * 1.35:
                        pairs.append((d + 0.4 * abs(log(ratio)) + dt * 0.12, i, j))

        used, matched = set(), set()
        for _, i, j in sorted(pairs):
            if i not in used and j not in matched:
                active[i].append(people[j])
                used.add(i)
                matched.add(j)
        active.extend([p] for j, p in enumerate(people) if j not in matched)
    yield from active


def position(samples, t):
    """Interpolate signed distance. Never extrapolate or span a long gap."""
    for (a, da), (b, db) in zip(samples, samples[1:]):
        if a.t <= t <= b.t and b.t - a.t <= 0.5:
            return da + (db - da) * (t - a.t) / (b.t - a.t)
    return None


def crossing(track, line, meters_per_pixel):
    """First confirmed intersection with a finite line, positive to its right."""
    if len(track) < 3:
        return None
    x, y, x1, y1 = line
    dx, dy = x1 - x, y1 - y
    length = hypot(dx, dy)
    samples = [(p, ((p.x - x) * dy - (p.y - y) * dx) / length) for p in track]
    prior = None
    for i, (p, distance) in enumerate(samples):
        # A near-stationary track jittering around the gate is not a crossing.
        if abs(distance) < max(2, 0.025 * p.height):
            continue
        if prior is not None and distance * samples[prior][1] < 0:
            # Recover the intersection from neighboring samples inside the band.
            j = i - 1
            while j > prior and samples[j][1] * distance > 0:
                j -= 1
            (a, da), (b, db) = samples[j:j + 2]
            k = da / (da - db)
            u = a.x - x + (b.x - a.x) * k
            v = a.y - y + (b.y - a.y) * k
            if 0 <= u * dx + v * dy <= length * length:
                t = a.t + (b.t - a.t) * k
                speed = None
                if meters_per_pixel is not None:
                    start, end = position(samples, t - 0.25), position(samples, t + 0.25)
                    if start is not None and end is not None:
                        speed = round(abs(end - start) * meters_per_pixel / 0.5, 3)
                return {"t": t, "direction": 1 if distance > 0 else -1, "speedMps": speed}
        prior = i
    return None
