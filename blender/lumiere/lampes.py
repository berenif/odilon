"""Projeter l'extrait public de la Ville de Paris dans le repère du chantier."""
import json
from pathlib import Path
import sys
import pyproj
from rayons import street
from camera import SURVEY

URL = 'https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/eclairage-public/records?where=search%28%22LAFFITTE%22%29&limit=100'
lon,lat = SURVEY['origin']
local = pyproj.CRS.from_proj4(f'+proj=aeqd +ellps=WGS84 +units=m +lat_0={lat} +lon_0={lon}')
xy = pyproj.Transformer.from_crs(4326, local, always_xy=True).transform
data = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8-sig'))
rows = []
for r in data['results']:
    if r['voie_libelle'] != 'LAFFITTE (RUE)':
        continue
    u, v = street(*xy(float(r['x_wgs84']), float(r['y_wgs84'])))
    height = r['support_hauteur']
    rows.append([r['foyer'], round(u, 3), round(v, 3), float(height) if height != 'None' else None,
                 int(float(r['lampe_temperature_couleur'])), int(float(r['lampe_flux']))])
rows.sort(key=lambda r:r[2])
assert rows and all(r[4]==3000 for r in rows)
output = Path(__file__).with_suffix('.json')
result = {'source': 'Ville de Paris · Éclairage public · ODbL', 'url': URL,
          'date': max(r['date_maj'] for r in data['results']),
          'fields':['foyer','U','V','hauteur','K','lm']}
output.write_text(json.dumps(result,ensure_ascii=False,indent=2)[:-2]+',\n  "positions": [\n    '+
                  ',\n    '.join(json.dumps(r) for r in rows)+'\n  ]\n}\n', encoding='utf-8')
