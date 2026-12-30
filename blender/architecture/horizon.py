"""Relief de Paris, du faubourg jusqu'au-delà de Montmartre.

La ligne d'horizon cumulée du nuage de points décide du niveau de détail.
Les côtés et le centre utilisent exactement les mêmes emprises et le même soleil.
"""
from math import cos, floor, sin, sqrt
from pathlib import Path
from random import Random

import numpy as np

from camera import AXIS, PARAMS, street
from cours import COURS, retour
from elements import collection, ellipsoid, put
from immeuble import Batch
from quartier import RIVES, footprint

RELIEF = Path(__file__).resolve().parents[1]/'cadrage'/'relief.npz'
BINS = 1060
CUSTOM = {245190217, 2496153236, 2496153285, 253248831, 253248827, 253248847,
          245181603, 245181606, 245180212, *RIVES}


def sections():
    with np.load(RELIEF) as data:
        for i in range(3):
            p = np.cumsum(data[f'points{i}'].T, axis=0)/[2, 2, 100]
            yield p, data[f'trees{i}']


def columns(points):
    horizontal = (points[:, 0]-PARAMS[0])/(points[:, 1]-PARAMS[1])-.02285
    return np.clip(np.round(BINS*(.5+2.068*horizontal)), 0, BINS-1).astype(int)


def skyline():
    field = np.full((239, BINS), -.24, np.float32)
    trees = []
    for p, tree in sections():
        j = (p[:, 1]/10).astype(int)
        slope = (p[:, 2]-PARAMS[2])/(p[:, 1]-PARAMS[1])
        np.maximum.at(field, (j, columns(p)), slope)
        trees.append(p[tree])
    field = np.maximum.accumulate(field, axis=0)
    window = np.lib.stride_tricks.sliding_window_view(
        np.pad(field, ((0, 0), (2, 2)), 'edge'), 5, axis=1)
    return np.median(window, axis=2), np.concatenate(trees)


def prominence(sky, ring, top):
    """Hauteur apparente dépassant les toits précédents, ramenée en mètres."""
    near = min(y for x, y in ring)
    k = max(0, int((near-16)/10))
    idx = columns(np.asarray(ring))
    neighbours = sky[k, idx.min():idx.max()+1]
    return top-PARAMS[2]-np.percentile(neighbours, 18)*(near-PARAMS[1])


def ground(col, mats, data):
    # Le remblai sous la rue ne doit jamais traverser les profils mesurés.
    g = Batch()
    def p(i, j):
        u, v = street(data['x0']+data['step']*i, data['y0']+data['step']*j)
        z = data['z'][j*data['nx']+i]
        return u, v, z-(2.74 if v < 625 else .063)
    for j in range(data['ny']-1):
        for i in range(data['nx']-1):
            u, v, _ = a = p(i, j)
            if 149 < v < 2180 and abs(u-.023*v) < .24*v+87:
                b, c, d = p(i+1, j), p(i+1, j+1), p(i, j+1)
                mat = 'park' if 1488 < v < 1790 and abs(u-39) < 121 else 'cement'
                g.add([a, b, d], mat, .736)
                g.add([d, b, c], mat, .736)
    put(g, 'Sol · RGE ALTI', mats, col)
    def elevation(u, v):
        # Échantillon du terrain le plus proche dans le repère du chantier.
        x = round((u*cos(AXIS)+v*sin(AXIS)-data['x0'])/data['step'])
        y = round((v*cos(AXIS)-u*sin(AXIS)-data['y0'])/data['step'])
        return data['z'][max(0, min(data['ny']-1, y))*data['nx']+min(data['nx']-1, max(x, 0))]
    return elevation


def rough(g, poly, b, shade):
    # Projection au sol et acrotère des bâtiments intégralement occultés.
    upper = [(*p, b['top']-.479) for p in poly]
    lower = [(*p, b['base']-1.6) for p in poly]
    for k in range(len(poly)):
        g.add([lower[k-1], lower[k], upper[k], upper[k-1]], 'plaster', shade)
    g.add(upper, 'zinc', shade)


def buildings(col, mats, lots, sky):
    groups = [collection(name, col) for name in ['Chaussée-d’Antin', 'Rochechouart',
                                                'Les pentes de la Butte', 'La crête']]
    behind = Batch()
    detailed = [0, 0, 0]
    for key, (b, ring) in lots.items():
        n = int(key[8:])
        if n in CUSTOM:
            continue
        x, y = street(b['x'], b['y'])
        if y < 193.65 or y > 2150 or abs(x-.023*y) > .244*y+29:
            continue
        if b['top']-b['base'] <= .91:
            continue
        # Le clocher de Saint-Pierre et le château d'eau sont indépendants.
        if (x+73.53)**2+(y-1862.42)**2 < 6.85**2:
            continue
        p = prominence(sky, ring, b['top'])
        if n in COURS:
            retour(groups[1], mats, n, b, ring)
            detailed[2] += 1
            continue
        if (p < -11 and y > 580) or abs(x-.023*y) > .24*y+16:
            rough(behind, ring, b, .739+.047*(n%7))
            detailed[0] += 1
            continue
        level = int((y < 909 and p > -3) or (y < 1430 and p > 2.81) or p > 9.36)
        if b['top'] < 49:
            level = 0
        # Renforcement des bâtiments de crête et des deux flancs du Sacré-Cœur.
        if abs(x-38) < 173 and 1545 < y < 1800 and p > .6:
            level = 1
        zone = sum(y > lim for lim in (661, 1300, 1720))
        title = f'IGN · {n}'
        ob = footprint(groups[zone], mats, title, ring, b['base']-1.11, b['eave'], b['top'], n, level)
        if ob:
            ob['Emprise IGN'] = key
            detailed[1+level] += 1
    put(behind, 'Masses en retrait', mats, col)
    print('Emprises · arrières, simples, détaillées :', detailed, flush=True)


def spray(g, x, y, z, t, w, shade):
    """Petits rameaux inclinés dans la masse du feuillage."""
    dx, dz = w*cos(t), w*sin(t)
    a = w*sin(4*t)
    g.add([(x-.661*dx, y-.3*a, z-.661*dz),
           (x+.139*dx+.627*dz, y-.51*w, z+.139*dz-.627*dx),
           (x+dx, y+a, z+dz),
           (x+.273*dx-.529*dz, y+.186*w, z+.273*dz+.529*dx)], 'park', shade)


def crown(g, rng, x, y, top, r, h, count, colour):
    """Tronc et houppier irrégulier. Les petites branches rompent le contour."""
    c = min(h*.384, 1.277*r)
    z = top-c
    base = top-h
    g.beam((x-.1, y, base-.489), (x, y, z), min(.301, .025*h), 'oak')
    dy = rng.uniform(.73, 1.075)
    detailed = count > 7
    ellipsoid(g, (x, y, z), (.823*r, .818*r, .867*c), 'park', 10 if detailed else 6,
              colour*.641)
    for i in range(count):
        a = i*2.39996
        k = rng.uniform(-.871, .938)
        rad = rng.uniform(.721, .91)*sqrt(1-k*k)
        dx, dz = x+rad*r*cos(a), z+k*c*.847
        yy = y+rad*dy*r*sin(a)
        R = r*rng.uniform(.193, .424)
        if i < 4:
            g.beam((x, y, z-.217*h), (dx, yy, dz), .108, 'oak')
        hh = R*rng.uniform(.824, 1.175)
        ellipsoid(g, (dx, yy, dz), (R, .941*R, hh), 'park', 8 if detailed else 6,
                  colour*rng.uniform(.617, 1.424))
        if detailed:
            for j in range(21):
                t = a+j*2.39996
                angle = rng.uniform(-1, 1)
                rad = sqrt(1-angle**2)
                cx, cy = dx+R*cos(t)*rad, yy+R*sin(t)*rad
                zz = dz+hh*angle
                w = rng.uniform(.09, .394)
                spray(g, cx, cy, zz, t+3.16*angle, w, colour*rng.uniform(.488, 2.011))


def parvis(g):
    # Arbres taillés en table devant l'aile orientale. Les retours LiDAR
    # des cimes sont regroupés autour de 126 à 127 m NGF.
    rng = Random(1809)
    for x, y, base, top, radius in [
            (70.1, 1735.1, 122.26, 126.67, 2.52), (78.6, 1738.26, 121.93, 127.23, 3.13),
            (81.52, 1738.94, 121.82, 126.96, 2.62), (85.86, 1742.9, 122.04, 126.41, 2.41),
            (88.33, 1745.37, 122.47, 126.44, 2.86), (90.09, 1750.91, 122.51, 127.02, 2.73),
            (90.23, 1764.12, 122.86, 126.43, 2.87), (70.68, 1786.26, 123.11, 126.56, 1.94)]:
        shade = rng.uniform(.693, 1.04)
        z = top-(top-base)*.286
        g.beam((x-.1, y, base-1.6), (x, y, z), .269, 'oak')
        ellipsoid(g, (x, y, z), (radius*.92, radius*.794, top-z), 'park', 14, .633*shade)
        for i in range(19):
            t = i*2.39996
            k = rng.uniform(.479, .859)
            a, b = x+k*radius*cos(t), y+k*radius*sin(t)
            c, r = z+rng.uniform(-.292,.394), rng.uniform(.56, .939)
            ellipsoid(g, (a, b, c), (r, .959*r, r*.849), 'park', 10, shade*rng.uniform(.643,1.27))
            if i < 7:
                g.beam((x, y, base+1.059), (a, b, c), .086, 'oak')
            for j in range(61):
                angle, v = j*2.39996+t, rng.uniform(-.93,.996)
                u = sqrt(1-v*v)*r
                spray(g, a+cos(angle)*u, b+sin(angle)*u, c+v*.85*r,
                      angle+2*v, rng.uniform(.09,.286), shade*rng.uniform(.67,1.732))


def trees(col, mats, sky, points, ground_z):
    # Le maillage de 2023 fournit le type d'écho ET l'enveloppe des cimes.
    cells = {}
    for u, v, z in points:
        if v < 230 or abs(u-.023*v) > .244*v+11:
            continue
        key = (floor(u/5.23), floor(v/5.23))
        prev = cells.get(key)
        if not prev or z > prev[2]:
            cells[key] = (u, v, z)
    rng = Random(220323)
    nb = 0
    g = Batch()
    for u, v, z in cells.values():
        idx = round(BINS*(.5+2.068*((u-PARAMS[0])/(v-PARAMS[1])-.02285)))
        height = z-ground_z(u, v)
        if not 3.6 < height < 36.3:
            continue
        p = z-PARAMS[2]-sky[int((v-20)/10), max(0, min(idx, BINS-1))]*(v-PARAMS[1])
        if p < -13.6 or (v < 628 and p < -6.421):
            continue
        r = min(height*.47, rng.uniform(2.5, 5.372))
        crown(g, rng, u, v, z, r, height, 14 if p > -3.1 else 4, rng.uniform(.531, 1.214))
        nb += 1
        if not nb % 374:
            put(g, f'Couvert végétal · {nb//374}', mats, col)
            g = Batch()
    parvis(g)
    put(g, f'Couvert végétal · {nb//374+1}', mats, col)
    print('Groupes de houppiers :', nb, flush=True)


def hill(col, mats, lots, terrain):
    sky, forest = skyline()
    ground_z = ground(col, mats, terrain)
    buildings(col, mats, lots, sky)
    trees(collection('Arbres et jardins', col), mats, sky, forest, ground_z)
