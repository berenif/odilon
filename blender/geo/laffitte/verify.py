"""Contrôles géométriques du fichier livré. Aucun appel réseau."""

import gzip
import json
import math
from collections import Counter
import pyproj
from shapely.geometry import Polygon
from build import BEARING, O, ROOT, ground, project, inverse

with gzip.open(ROOT / "laffitte.json.gz", "rt", encoding="utf8") as fp:
    data = json.load(fp)
rows = data["buildings"]
tile = data["terrain"]
assert tuple(data["origin"]) == O
assert data["bearing"] == BEARING
assert tile["nx"] * tile["ny"] == len(tile["z"])
assert all(0 < z < 200 for z in tile["z"])
assert abs(ground(tile, 0, 0) - data["ground"]) < 0.005
assert len({r["id"] for r in rows}) == len(rows)
assert all(a["d"] <= b["d"] for a, b in zip(rows, rows[1:]))
assert any(r["d"] > 2240 for r in rows)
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
# Axes des deux tours selon le relevé MNS, distincts des centroïdes cadastraux.
survey = [
    ((2.3430305061498804, 48.886669309743255), (455.6840, 1736.1116)),
    ((2.3429699508026696, 48.88717869584785), (451.2385, 1792.7588)),
]
for lonlat, xy in survey:
    assert math.dist(project(*lonlat), xy) < 0.001
azimuth, _, distance = geod.inv(*O, *survey[0][0])
assert abs(azimuth - BEARING) < 0.001
assert abs(distance - 1794.918) < 0.001
dome = next(r for r in rows if r["id"] == "BATIMENT0000000253248827")
az = math.degrees(math.atan2(dome["x"], dome["y"])) % 360
assert 14 < az < 15 and 1780 < dome["d"] < 1800
print(f"{len(rows)} emprises valides, {sum(len(r['holes']) for r in rows)} cours.")
print(f"{len(tile['z'])} altitudes de terrain. Sol à la fenêtre à {data['ground']:.2f} m NGF.")
print(f"Écart maximal de projection de {max(errors):.8f} m sur {len(errors)} points.")
print(f"Croisée de la basilique à {dome['d']:.2f} m, azimut {az:.3f} degrés.")
print(f"Axe du dôme à {distance:.2f} m, azimut {azimuth:.3f} degrés.")
for lo, hi in [(0, 225), (225, 650), (650, 2550)]:
    group = [r for r in rows if lo <= r["d"] < hi]
    print(f"De {lo} à {hi} m", len(group), Counter(r["flags"] for r in group))
