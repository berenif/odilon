"""Archives de rendu de la rue Laffitte, extraites de la Géoplateforme de l'IGN."""

import argparse
import concurrent.futures as cf
import csv
import gzip
import hashlib
import json
import math
import time
from datetime import datetime, timezone
from pathlib import Path

import requests
import pyproj
from shapely.geometry import Polygon, Point, shape, box
from shapely.geometry.polygon import orient
from shapely import force_2d, make_valid, transform

ROOT = Path(__file__).resolve().parent.parent
WFS = "https://data.geopf.fr/wfs/ows"
ALT = "https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json"
O = (2.336817, 48.871058)
BEARING = 14.707
WGS = pyproj.CRS.from_epsg(4326)
LOCAL = pyproj.CRS.from_proj4(f"+proj=aeqd +ellps=WGS84 +units=m +lat_0={O[1]} +lon_0={O[0]}")
project = pyproj.Transformer.from_crs(WGS, LOCAL, always_xy=True).transform
inverse = pyproj.Transformer.from_crs(LOCAL, WGS, always_xy=True).transform
scope = Polygon(
    [(0, 0)]
    + [
        (2250 * math.sin(math.radians(a)), 2250 * math.cos(math.radians(a)))
        for a in range(-25, 56)
    ]
).buffer(120)
properties = (
    "geometrie,cleabs,nature,usage_1,construction_legere,etat_de_l_objet,"
    "nombre_d_etages,materiaux_de_la_toiture,hauteur,altitude_minimale_sol,"
    "altitude_maximale_sol,altitude_minimale_toit,altitude_maximale_toit"
)


def fetch(name, url, params, post=False):
    key = hashlib.sha256(json.dumps(params, sort_keys=True).encode()).hexdigest()[:16]
    path = args.cache / f"{name}-{key}.json.gz"
    if path.is_file():
        with gzip.open(path, "rt", encoding="utf8") as f:
            return json.load(f)
    for retry in range(5):
        try:
            if post:
                response = requests.post(url, json=params, timeout=90)
            else:
                response = requests.get(url, params=params, timeout=90)
            response.raise_for_status()
            obj = json.loads(response.content)
            if "features" not in obj and "elevations" not in obj:
                raise ValueError(str(obj)[:100])
            path.write_bytes(gzip.compress(response.content, compresslevel=2, mtime=0))
            time.sleep(0.5)
            return obj
        except (ValueError, requests.RequestException) as exc:
            print(name, "retry", retry, str(exc)[:160], flush=True)
            if retry == 4:
                raise
            time.sleep(2**retry)


def getbuildings(rect):
    x, y, x2, y2 = rect
    corners = [inverse(a, b) for a in [x, x2] for b in [y, y2]]
    lon, lat = zip(*corners)
    bounds = ",".join(
        f"{v:.8f}"
        for v in (min(lon) - 0.00001, min(lat) - 0.00001, max(lon) + 0.00001, max(lat) + 0.00001)
    )
    result = []
    while True:
        params = dict(
            service="WFS",
            version="2.0.0",
            request="GetFeature",
            typeNames="BDTOPO_V3:batiment",
            outputFormat="application/json",
            srsName="EPSG:4326",
            bbox=bounds + ",EPSG:4326",
            count=4500,
            startIndex=len(result),
            sortBy="cleabs",
            propertyName=properties,
        )
        data = fetch("bati", WFS, params)
        part = data["features"]
        result.extend(part)
        if len(result) >= int(data["numberMatched"]):
            break
        assert part, "Incomplete WFS page"
    print("Cell", rect, len(result), flush=True)
    return result


def cells():
    xs = [-1140, -420, 400, 1210, 2000]
    ys = [-160, 680, 1520, 2400]
    return sorted(
        (
            (x0, y0, x1, y1)
            for x0, x1 in zip(xs, xs[1:])
            for y0, y1 in zip(ys, ys[1:])
            if scope.intersects(box(x0, y0, x1, y1))
        ),
        key=lambda b: box(*b).distance(Point(0, 0)),
    )


def getaltitudes(items, lidar=False):
    lons, lats = zip(*(inverse(x, y) for x, y in items))
    params = dict(
        lon="|".join(f"{v:.8f}" for v in lons),
        lat="|".join(f"{v:.8f}" for v in lats),
        resource="ign_lidar_hd_mnx_mono_wld" if lidar else "ign_rge_alti_wld",
        zonly="false" if lidar else "true",
        measures="true" if lidar else "false",
    )
    res = fetch("lidar" if lidar else "mnt", ALT, params, True)["elevations"]
    assert len(res) == len(items)
    if not lidar:
        return res
    return [
        next((m["z"] for m in r.get("measures", []) if " - MNS - " in m["title"]), None)
        for r in res
    ]


def batches(items, lidar=False):
    n = 1350 if lidar else 2400
    chunks = [items[i : i + n] for i in range(0, len(items), n)]
    out = []
    with cf.ThreadPoolExecutor(2) as pool:
        for i, z in enumerate(pool.map(lambda chunk: getaltitudes(chunk, lidar), chunks)):
            print("MNS" if lidar else "MNT", i + 1, "/", len(chunks), flush=True)
            out.extend(z)
    return out


def terrain():
    x0, y0, step, nx, ny = -1140, -160, 10, 315, 257
    z = batches([(x0 + i * step, y0 + j * step) for j in range(ny) for i in range(nx)])
    assert all(0 < a < 200 for a in z)
    return dict(x0=x0, y0=y0, step=step, nx=nx, ny=ny, z=z)


def area():
    cells_to_get = cells()
    with cf.ThreadPoolExecutor(3) as pool:
        records = {}
        for group in pool.map(getbuildings, cells_to_get):
            for row in group:
                records[row["properties"]["cleabs"]] = row
    return records


def options():
    p = argparse.ArgumentParser()
    p.add_argument("--cache", type=Path, default=Path(".ign-cache"))
    p.add_argument("--survey", type=Path, help="Écrire le relevé MNS du Sacré-Cœur en CSV")
    a = p.parse_args()
    a.cache.mkdir(parents=True, exist_ok=True)
    return a


def ground(t, x, y):
    i = (x - t["x0"]) / t["step"]
    j = (y - t["y0"]) / t["step"]
    x0 = max(0, min(t["nx"] - 2, math.floor(i)))
    y0 = max(0, min(t["ny"] - 2, math.floor(j)))
    u = max(0, min(1, i - x0))
    v = max(0, min(1, j - y0))
    k = y0 * t["nx"] + x0
    z = t["z"]
    n = t["nx"]
    return (1 - v) * ((1 - u) * z[k] + u * z[k + 1]) + v * ((1 - u) * z[k + n] + u * z[k + n + 1])


def parts(poly):
    if poly.geom_type == "Polygon":
        yield poly
    elif hasattr(poly, "geoms"):
        for g in poly.geoms:
            yield from parts(g)


def ring(coords):
    return [[round(x, 2), round(y, 2)] for x, y in list(coords)[:-1]]


def records(t):

    result = []
    for cid, row in area().items():
        a = row["properties"]
        if a["etat_de_l_objet"] != "En service":
            continue
        g = transform(force_2d(shape(row["geometry"])), project, interleaved=False)
        if not g.intersects(scope):
            continue
        for seq, p in enumerate(parts(g if g.is_valid else make_valid(g))):
            x, y = p.centroid.coords[0]
            d = math.hypot(x, y)
            if p.area < (5 if d < 650 else 20):
                continue
            tol = 0.10 if d < 650 else 0.52
            p = orient(p.simplify(tol, preserve_topology=True), sign=1)
            base = a["altitude_minimale_sol"]
            src = ""
            if not base or base < 10:
                base = round(ground(t, x, y), 2)
                src = "g"
            eave = a["altitude_minimale_toit"]
            height = a["hauteur"] or 0
            floors = a["nombre_d_etages"] or 0
            if not eave or eave < base + 1:
                if height > 1:
                    eave = round(base + height, 2)
                else:
                    eave = round(base + max(1, floors) * 3.25, 2)
                    src += "h"
            roof = a["materiaux_de_la_toiture"] or ""
            top = a["altitude_maximale_toit"]
            if not top or top < eave:
                top = round(eave + (0 if eave - base < 5 or roof.startswith("4") else 2.45), 2)
                src += "r"
            result.append(
                dict(
                    id=cid + (f"_{seq}" if seq else ""),
                    ring=ring(p.exterior.coords),
                    holes=[ring(h.coords) for h in p.interiors if Polygon(h).area > tol**2],
                    x=round(x, 2),
                    y=round(y, 2),
                    d=round(d, 2),
                    base=base,
                    eave=eave,
                    top=top,
                    floors=floors,
                    roof=roof,
                    use=a["usage_1"] or "",
                    kind=a["nature"] or "",
                    flags=src,
                )
            )
    return sorted(result, key=lambda r: r["d"])


def save(t, rows):
    data = dict(
        origin=O,
        ground=ground(t, 0, 0),
        bearing=BEARING,
        buildings=rows,
        terrain=t,
        source="IGN BD TOPO, RGE ALTI et LiDAR HD / Licence Ouverte 2.0",
        date=datetime.now(timezone.utc).date().isoformat(),
    )
    content = gzip.compress(
        json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode(),
        mtime=0,
    )
    path = ROOT / "laffitte.json.gz"
    path.with_suffix(".tmp").write_bytes(content)
    path.with_suffix(".tmp").replace(path)
    print(
        "Saved",
        len(rows),
        "buildings,",
        len(content),
        "bytes,",
        data["ground"],
        "m NGF",
        flush=True,
    )


def halton(i, base):
    f = 1
    v = 0
    while i:
        f /= base
        v += f * (i % base)
        i //= base
    return v


def roofpoints(r):
    dome = math.hypot(r["x"] - 456, r["y"] - 1736) < 80 and r["kind"] == "Eglise"
    n = 48 if dome else 21 if r["d"] < 225 else 11 if r["d"] < 650 else 3
    p = Polygon(r["ring"], r["holes"])
    inset = p.buffer(-0.85)
    if inset.is_empty:
        inset = p
    start = p.centroid if inset.contains(p.centroid) else inset.representative_point()
    pts = [start.coords[0]]
    x, y, xm, ym = inset.bounds
    for i in range(1, n * 25):
        a, b = x + halton(i, 2) * (xm - x), y + halton(i, 3) * (ym - y)
        if inset.contains(Point(a, b)):
            pts.append((a, b))
            if len(pts) >= n:
                break
    return pts


def enrich(rows):
    points = []
    spans = []
    for r in rows:
        k = len(points)
        points.extend(roofpoints(r))
        if k < len(points):
            spans.append((r, k, len(points)))
    print("LiDAR surface samples", len(points), flush=True)
    heights = batches(points, lidar=True)
    for r, start, end in spans:
        observed = sorted(z for z in heights[start:end] if z and r["base"] + 1.5 < z < 250)
        if len(observed) < 2:
            continue
        crest = observed[round(0.85 * (len(observed) - 1))]
        church = math.hypot(r["x"] - 456, r["y"] - 1736) < 80 and r["kind"] == "Eglise"
        if church:
            print("Monument", r["id"], r["x"], r["y"], min(observed), max(observed))
            if r["eave"] > 170:
                crest = max(observed)
        if "h" in r["flags"]:
            r["eave"] = round(
                min(crest, max(r["base"] + 1.5, observed[round(0.25 * (len(observed) - 1))])), 2
            )
            r["flags"] = r["flags"].replace("h", "l")
            r["top"] = round(
                r["eave"] + (0 if r["eave"] - r["base"] < 5 or r["roof"].startswith("4") else 2.45),
                2,
            )
        if r["eave"] - 2.5 <= crest <= r["eave"] + (42 if church else 10):
            r["top"] = max(r["eave"], crest)
            r["flags"] = r["flags"].replace("r", "s")
    return rows


def survey(path):
    """Rejouer les profils selon les axes du transept (u) et de la nef (v)."""
    c = math.cos(0.0783176632)
    s = math.sin(0.0783176632)
    uv = [(u, v) for v in range(-48, 65) for u in range(-33, 34)]
    xy = [(455.6840 + c * u - s * v, 1736.1116 + s * u + c * v) for u, v in uv]
    z = batches(xy, lidar=True)
    with path.open("w", encoding="utf-8", newline="") as fd:
        writer = csv.writer(fd)
        writer.writerow(["u", "v", "x", "y", "NGF"])
        for (u, v), (x, y), h in zip(uv, xy, z):
            writer.writerow([u, v, round(x, 3), round(y, 3), h])


if __name__ == "__main__":
    args = options()
    if args.survey:
        survey(args.survey)
    else:
        t = terrain()
        save(t, enrich(records(t)))
