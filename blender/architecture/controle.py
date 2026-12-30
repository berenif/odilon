"""Contrôles des passes linéaires, dans Blender ou avec Python + NumPy + OpenEXR.
Les mesures ne prennent pas la couleur du rendu compressé comme réflectance.
"""
import argparse
import json
from pathlib import Path
import sys

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent/'cadrage'))
from camera import PARAMS, SIZE, SURVEY, axes, curvature, project


def exr(folder, name, frame):
    path = str(folder/f'{name}-{frame:04d}.exr')
    try:
        import bpy
    except ImportError:
        import OpenEXR
        return OpenEXR.File(path).channels()['RGB'].pixels
    im = bpy.data.images.load(path, check_existing=False)
    im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    result = np.empty((h, w, im.channels), np.float32)
    im.pixels.foreach_get(result.ravel())
    bpy.data.images.remove(im)
    return np.ascontiguousarray(result[::-1, :, :3])


def road_points():
    sections = np.asarray(SURVEY['sections'])
    for v in range(310, 553):
        z, l, r = (np.interp(v, sections[:, 0], sections[:, k]) for k in (1, 2, 3))
        yield l+.9*(r-l), v, z


def check_geometry(depth):
    h, w = depth.shape
    scale = h/SIZE[1]
    def locate(point):
        x, y = project(point)
        u, v, z = point
        expected = np.dot(axes()[2], np.array([u, v, z-curvature(u, v)])-PARAMS[:3])
        return w/2+(x-SIZE[0]/2)*scale, y*scale, expected
    checks = []
    radius = max(1, round(h/600))
    for label, u, v, z, *_ in SURVEY['landmarks']:
        x, y, d = locate((u, v, z))
        x, y = int(x), int(y)
        err = np.abs(depth[y-radius:y+radius+1, x-radius:x+radius+1]-d)
        checks.append(dict(label=label, depth=round(float(d), 4), error=round(float(err.min()), 5)))
    road, nearest = [], []
    tolerance = max(1.25, 3000/h)
    for pt in road_points():
        x, y, d = locate(pt)
        # La passe Z sonde le centre du pixel. Au ras d'une bordure, vérifier
        # séparément les quatre centres qui encadrent la projection, sans
        # mélanger leurs distances. verifier.py teste le rayon exact en 3D.
        nearest.append((pt[1], abs(float(depth[int(y), int(x)])-d)))
        a, b = int(x-.5), int(y-.5)
        road.append(float(np.abs(depth[b:b+2, a:a+2]-d).min()))
    return dict(visible=checks, road=dict(count=len(road), maxError=round(max(road), 5),
                nearestMaxError=round(max(e for v, e in nearest), 5),
                nearestExceptions=[v for v, e in nearest if e > tolerance],
                tolerance=round(tolerance, 5), last=nearest[-1][0], first=nearest[0][0]))


def outlines(folder, depth, ob, ids):
    h, w = depth.shape
    edges = np.zeros_like(depth)
    # Saut de profondeur relatif, les marches de la rue conservent leurs bords.
    for direction in (0, 1):
        right = np.roll(depth, -1, axis=direction)
        step = np.abs(right-depth)/np.maximum(1, np.minimum(depth, right))
        np.maximum(edges, step, out=edges)
    edges[:, -1] = edges[-1, :] = 0
    trace = np.empty((h, w, 4), np.uint8)
    trace[:, :, :3] = [9, 120, 144]
    for part in ('Sacré-Cœur', 'Nef, marches', 'Portique', 'Entablement', 'Clocher', 'Tympan', 'Haussmann'):
        trace[np.isin(ob, ids(part)), :3] = [224, 89, 15]
    trace[:, :, 3] = 217*np.clip((edges-.012)/.053, 0, 1)
    if h >= 1400:
        alpha = trace[:, :, 3]
        for direction in (0, 1):
            prev = np.roll(trace, 1, axis=direction)
            bigger = prev[:, :, 3] > alpha
            trace[bigger] = prev[bigger]
    trace.tofile(folder/'contours.rgba')


def positions(h, w, ob, ma, ids, materials):
    # Relevés sur la photographie, en pixels natifs. Mesurer l'écart au
    # bord de l'objet rendu le plus proche, y compris les petites saillies.
    samples = [
        ('Croix du dôme', 1532, 577, 'Sacré-Cœur · Dôme', ''),
        ('Croix du campanile', 1314, 620, 'Sacré-Cœur · Campanile', ''),
        ('Flèche de Lorette', 1410, 2152, 'Clocher', ''),
        ('Corniche du clocher', 1411, 2261, 'Clocher', 'limestone'),
        ('Statue centrale', 1441, 2589, 'Tympan', ''),
        ('Statue de droite', 1682, 2690, 'Tympan', ''),
        ('Fronton', 1443, 2719, 'Entablement', ''),
        ('Épi de zinc', 2965, 1813, 'Haussmann · Ardoises', ''),
        ('Sommet du cintre', 2731, 2212, 'Haussmann · Lucarne', ''),
        ('Vitre en retrait', 2724, 2426, 'Haussmann · Lucarne', 'glass_green'),
        ('Balcon de fonte', 2622, 2998, 'Haussmann · Pan', 'iron'),
        ('Angle de la terrasse', 2748, 2895, 'Pavillon · boulevard', ''),
        ('Pignon ouest', 434, 1929, 'Ouest · Rives', ''),
        ('Décrochement ouest', 1122, 2529, 'Ouest · Rives', '')]
    checks = []
    s = h/SIZE[1]
    for name, u, v, part, surface in samples:
        x, y, r = w/2+(u-SIZE[0]/2)*s, v*s, round(165*s)
        a, b = int(x)-r, int(y)-r
        crop = np.s_[b:b+2*r, a:a+2*r]
        mask = np.isin(ob[crop], ids(part))
        if surface:
            mask &= np.isin(ma[crop], materials(surface))
        boundary = np.zeros_like(mask)
        for k in (0, 1):
            boundary |= mask & (~np.roll(mask, 1, axis=k) | ~np.roll(mask, -1, axis=k))
        boundary[:, [0, -1]] = boundary[[0, -1], :] = False
        j, i = np.nonzero(boundary)
        assert len(i), name
        d = np.hypot(i+.5+a-x, j+.5+b-y)
        checks.append(dict(label=name, photo=[u, v], error=round(d.min()/s, 3)))
    return checks


def measure(folder):
    scene = json.loads((folder/'scene.json').read_text(encoding='utf-8'))
    assert np.array_equal(scene['camera'], PARAMS)
    def ids(name):
        return [int(i) for i, t in scene['objects'].items() if t.startswith(name)]
    def materials(*names):
        return [int(i) for i, t in scene['materials'].items() if t in names]
    surfaces = exr(folder, 'surfaces', 1)
    h, w = surfaces.shape[:2]
    assert w == round(2.4*h)
    for i in [2, 3]:
        assert np.array_equal(surfaces, exr(folder, 'surfaces', i)), 'Géométrie ou caméra modifiée'
    depth, ob, ma = np.moveaxis(surfaces, -1, 0)
    checks = check_geometry(depth)
    checks['bounds'] = positions(h, w, ob, ma, ids, materials)
    outlines(folder, depth, ob, ids)
    def mask(name, *surfaces):
        a = np.isin(ob, ids(name))
        if surfaces:
            a &= np.isin(ma, materials(*surfaces))
        return a
    def box(x0, y0, x1, y1):
        a = h/SIZE[1]
        yy, xx = np.ogrid[:h, :w]
        return ((xx >= w/2+(x0-SIZE[0]/2)*a) & (xx < w/2+(x1-SIZE[0]/2)*a)
                & (yy >= y0*a) & (yy < y1*a))
    regions = dict(
        entree=box(1264, 2900, 1674, 3462) & mask('Nef, marches'),
        colonnes=box(1248, 2892, 1684, 3466) & mask('Portique'),
        lucarne=mask('Haussmann · Lucarne', 'glass_green'),
        pierre=mask('Haussmann · Lucarne', 'stone', 'limestone', 'carved'),
        fonte=mask('Haussmann · Pan', 'iron'),
        vitrage=mask('Haussmann · Pan', 'glass_green'),
        sousBalcon=box(2600, 3125, 2828, 3226) & mask('Haussmann · Pan', 'stone'),
        ardoise=mask('Haussmann · Ardoises', 'slate'),
        zinc=mask('Haussmann · Ardoises', 'zinc_light'),
        bureaux=mask('Ouest · Bureaux', 'glass_silver'),
        attique=mask('Pavillon ·', 'glass_office'))
    a = exr(folder, 'diffus', 2)
    b = exr(folder, 'diffus', 3)
    delta = np.max(np.abs(b-a), axis=2)
    assert np.isfinite(delta).all() and delta.max() < .00001
    def display(a):
        return np.uint8(255*np.clip(a, 0, 1)**(1/2.2)+.5)
    display(a).tofile(folder/'diffus.rgb')
    results = {name:dict(count=int(area.sum()), reflectanceMaxError=float(delta[area].max()),
                         reflectanceStd=round(float(a[:, :, 0][area].std()), 6))
               for name, area in regions.items()}
    checks.update(camera=scene['camera'], lights=scene['layers'], resolution=[w, h],
                  identicalGeometry=True, maxDiffuseError=float(delta.max()), regions=results)
    del a, b, delta
    for signal in ('direct', 'reflets'):
        def strength(i):
            rgb = exr(folder, signal, i)
            return rgb @ np.array([.2126, .7152, .0722], dtype=np.float32)
        a, b = strength(2), strength(3)
        if signal == 'direct':
            # Même réponse pour les deux cartes d'éclairement. Le blanc est à 1,3.
            display(a/1.3).tofile(folder/'direct-est.gray')
            display(b/1.3).tofile(folder/'direct-ouest.gray')
        for region, area in regions.items():
            first, last = a[area], b[area]
            diff = last-first
            results[region][signal] = dict(
                east=float(first.mean()), west=float(last.mean()),
                change=float(np.abs(diff).mean()), brighter=float((diff > .25).mean()),
                darker=float((diff < -.25).mean()))
        del a, b
    assert all(v['error'] < 2.5 for v in checks['visible'])
    assert checks['road']['maxError'] < checks['road']['tolerance'], checks['road']
    assert all(block['count'] > 120 for block in results.values())
    assert all(results[k]['direct']['change'] > .15 for k in ('entree', 'colonnes', 'lucarne', 'sousBalcon'))
    assert all(results['entree']['direct'][k] > .01 for k in ['darker', 'brighter'])
    assert results['pierre']['reflectanceStd'] > .01
    assert abs(results['fonte']['reflets']['west']-results['vitrage']['reflets']['west']) > .02
    (folder/'mesures.json').write_text(json.dumps(checks, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(f'{w} × {h}, profondeur identique, écart diffus maximal {checks["maxDiffuseError"]:.2g}')
    print('Chaussée', checks['road'])
    for item in checks['bounds']:
        print(item['label'], item['error'], 'px photo')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('dossier', type=Path)
    args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
    measure(cli.parse_args(args).dossier.resolve())
