"""Contrôles géométriques du fichier livré. Aucun appel réseau."""

import gzip
import json
import math
from collections import Counter
import pyproj
from shapely.geometry import Polygon
from build import O, ROOT, ground, project, inverse

with gzip.open(ROOT / "anvers.json.gz", "rt", encoding="utf8") as fp:
    data = json.load(fp)
rows = data["buildings"]
tile = data["terrain"]
assert tuple(data["origin"]) == O
assert tile["nx"] * tile["ny"] == len(tile["z"])
assert all(0 < z < 200 for z in tile["z"])
assert abs(ground(tile, 0, 0) - data["ground"]) < 0.005
assert len({r["id"] for r in rows}) == len(rows)
assert all(a["d"] <= b["d"] for a, b in zip(rows, rows[1:]))
assert any(r["d"] > 1400 for r in rows)
for row in rows:
    footprint = Polygon(row["ring"], row["holes"])
    assert footprint.is_valid and footprint.area > 0, row["id"]
    assert footprint.exterior.is_ccw
    assert all(not hole.is_ccw for hole in footprint.interiors)
    assert row["ring"][0] != row["ring"][-1]
    assert 0 < row["base"] < row["eave"] <= row["top"] < 260
    assert abs(math.hypot(row["x"], row["y"]) - row["d"]) < 0.013

# La géodésique WGS84 donne une distance et un azimut indépendants
# de la conversion plane de PROJ. Vérifier également l'axe des longitudes.
geod = pyproj.Geod(ellps="WGS84")
assert project(O[0] + 0.001, O[1])[0] > 73
assert project(O[0], O[1] + 0.001)[1] > 111
errors = []
for r in rows[::29]:
    x, y = r["ring"][0]
    lon, lat = inverse(x, y)
    az, _, d = geod.inv(*O, lon, lat)
    az = math.radians(az)
    errors.append(math.hypot(x - d * math.sin(az), y - d * math.cos(az)))
assert max(errors) < 0.001
dome = next(r for r in rows if r["id"] == "BATIMENT0000000253248827")
az = math.degrees(math.atan2(dome["x"], dome["y"])) % 360
assert 346 < az < 348 and 790 < dome["d"] < 805
print(f"{len(rows)} emprises valides, {sum(len(r['holes']) for r in rows)} cours.")
print(f"{len(tile['z'])} altitudes de terrain. Sol à la fenêtre à {data['ground']:.2f} m NGF.")
print(f"Écart maximal de projection de {max(errors):.8f} m sur {len(errors)} points.")
print(f"Croisée de la basilique à {dome['d']:.2f} m, azimut {az:.3f} degrés.")
for lo, hi in [(0, 225), (225, 650), (650, 1700)]:
    group = [r for r in rows if lo <= r["d"] < hi]
    print(f"De {lo} à {hi} m", len(group), Counter(r["flags"] for r in group))
