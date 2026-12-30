"""Coupes transversales des grandes emprises derrière Lorette.

Le relevé IGN réunit parfois le bâtiment sur rue, le retour sur cour et le
pavillon de fond. Les couvrir d'un seul comble effacerait les décrochements
visibles depuis le balcon. Les cotes sont en mètres dans le repère de la rue.
"""
from math import atan2

from mathutils import Vector
from mathutils.geometry import tessellate_polygon

from elements import Face, put
from immeuble import Batch, area, cut
from quartier import crop, souche


# Limites des ailes selon U, altitude aux deux bouts, parement du pignon
# et couverture. Les changements de pente sont distincts des murs de refend.
COURS = {
    245191129: [
        (17, 20.7, 68.7, 75.54, 'plaster', 'slate'),
        (20.7, 30.75, 75.54, 75.86, 'cement', 'zinc'),
        (30.75, 34.52, 75.86, 71.47, 'plaster', 'zinc_light'),
        (34.52, 40.9, 71.47, 71.21, 'plaster_light', 'zinc'),
        (40.9, 46.3, 73.06, 73.94, 'plaster_light', 'zinc_light'),
        (46.3, 58, 73.16, 72.71, 'cement', 'zinc')],
    245191122: [
        (14, 18.94, 62.86, 68.82, 'stone', 'slate'),
        (18.94, 26.38, 68.82, 69.64, 'plaster', 'zinc'),
        (26.38, 34.69, 69.91, 69.69, 'cement', 'zinc_light'),
        (34.69, 43.74, 69.08, 69.25, 'plaster_light', 'zinc'),
        (43.74, 46.27, 69.25, 68.66, 'zinc', 'zinc'),
        (46.27, 57.32, 69.93, 69.78, 'plaster_light', 'zinc_light'),
        (57.32, 61.14, 69.78, 64.38, 'plaster', 'slate'),
        (61.14, 85, 66.31, 69.8, 'stone', 'zinc')],
    245191111: [
        (15, 20.31, 60.71, 68.87, 'stone', 'zinc_dark'),
        (20.31, 28.09, 68.87, 68.55, 'cement', 'zinc'),
        (28.09, 31.03, 68.55, 63.18, 'plaster', 'zinc'),
        (31.03, 37.44, 66.09, 67.54, 'stone', 'zinc_light'),
        (37.44, 43.56, 63.12, 63.72, 'plaster_light', 'zinc'),
        (43.56, 49, 63.72, 58.6, 'plaster', 'slate')],
    245190777: [
        (18, 22.35, 58.62, 62.58, 'plaster', 'slate'),
        (22.35, 30.75, 62.58, 62.25, 'plaster_light', 'zinc_light'),
        (30.75, 36.32, 63.82, 64.21, 'stone', 'zinc'),
        (36.32, 44, 64.21, 64.01, 'plaster', 'zinc_light')],
    245190778: [
        (20, 25.89, 58.41, 63.71, 'plaster', 'slate'),
        (25.89, 34.27, 63.71, 63.41, 'stone', 'zinc_light'),
        (34.27, 41.06, 63.41, 61.52, 'plaster_light', 'zinc'),
        (41.06, 51.32, 62.33, 63.91, 'plaster', 'zinc_light'),
        (51.32, 57.31, 63.52, 63.62, 'cement', 'zinc'),
        (57.31, 75, 63.01, 61.97, 'stone', 'zinc')],
    245190639: [
        (22, 24.79, 58.58, 61.36, 'cement', 'zinc'),
        (24.79, 31.59, 62.1, 62.71, 'plaster', 'zinc_light'),
        (31.59, 35.04, 61.39, 61.8, 'plaster_light', 'zinc'),
        (35.04, 41.57, 61.94, 60.31, 'cement', 'zinc_light'),
        (41.57, 49.27, 62.12, 62.31, 'plaster_light', 'zinc'),
        (49.27, 65, 61.38, 62.03, 'stone', 'zinc_light')],
    245190635: [
        (23, 26.48, 52.52, 58.79, 'plaster', 'slate'),
        (26.48, 29.61, 58.79, 59.33, 'cement', 'zinc'),
        (29.61, 33.81, 57.76, 58.19, 'plaster_light', 'zinc_light'),
        (33.81, 37.86, 60.23, 59.38, 'cement', 'zinc'),
        (37.86, 42.64, 57.71, 58.34, 'plaster', 'zinc_light'),
        (42.64, 46.49, 58.97, 58.85, 'plaster_light', 'zinc'),
        (46.49, 51.16, 57.29, 59.28, 'stone', 'slate'),
        (51.16, 58.17, 59.28, 59.46, 'cement', 'zinc'),
        (58.17, 66, 59.46, 54.77, 'plaster', 'zinc')]
}


def section(g, poly, triangles, base, span, prev):
    a, b, za, zb, wall, roof = span
    def level(x):
        return za+(zb-za)*(x-a)/(b-a)
    if prev is not None and abs(prev-za) > .001:
        for u, v in cut(poly, a):
            g.add([(a, u, prev), (a, v, prev), (a, v, za), (a, u, za)], wall, .754)
            g.beam((a, u, max(prev, za)), (a, v, max(prev, za)), .124, 'flashing')
    # Découper chaque triangle pour que les cours intérieures restent vides.
    for tri in triangles:
        p = crop(crop(tri, 0, a), 0, b, -1)
        if len(p) > 2 and abs(area(p)) > .0001:
            g.add([(x, y, level(x)) for x, y in p], roof)
    for i, q in enumerate(poly):
        p = poly[i-1]
        lo, hi = sorted((p[0], q[0]))
        if hi < a or lo >= b or (hi == a and lo < a):
            continue
        def edge(r):
            if a <= r[0] <= b:
                return r
            x = max(a, min(b, r[0]))
            return x, p[1]+(x-p[0])*(q[1]-p[1])/(q[0]-p[0])
        l, r = edge(p), edge(q)
        h1, h2 = level(l[0]), level(r[0])
        g.add([(*l, base), (*r, base), (*r, h2), (*l, h1)], wall)
        g.beam((*l, h1-.086), (*r, h2-.086), .143, wall, .722, .173)
        g.beam((*l, h1), (*r, h2), .219, 'flashing', .975, .084)


def attic(g, poly, x, z, width, height, pane='glass_dark'):
    """Petits jours sur cour, orientés selon la rive cadastrale."""
    for i, (u, v) in enumerate(poly):
        a, b = poly[i-1]
        if min(a, u) <= x-width/2 and max(a, u) >= x+width/2:
            y = b+(x-a)*(v-b)/(u-a)
            if y > cut(poly, x)[0][0]+.01:
                continue
            f = Face(g, x, y, atan2((v-b)/(u-a), 1))
            f.panel(-width/2, .018, z, width, height, pane)
            for dx in (-width/2, width/2, 0):
                f.block(dx-.034, .077, z, .068, .092, height, 'wood')
            f.block(-width/2-.117, .147, z-.093, width+.234, .164, .107, 'limestone')
            f.block(-width/2-.071, .095, z+height, width+.142, .135, .083, 'stone')
            if height > 1.21:
                f.block(-width/2, .075, z+height*.724, width, .094, .061, 'wood')
            break


def retour(col, mats, n, data, poly):
    g = Batch()
    if area(poly) < 0:
        poly = poly[::-1]
    base = data['base']-1.11
    triangles = []
    for tri in tessellate_polygon([[Vector((x, y, 0)) for x, y in poly]]):
        points = [poly[i] for i in tri]
        if area(points) < 0:
            points.reverse()
        triangles.append(points)
        g.add([(*p, base) for p in reversed(points)], 'cement')
    prev = None
    for row in COURS[n]:
        section(g, poly, triangles, base, row, prev)
        prev = row[3]
    if n == 245191129:
        for x in (24.6, 27.1, 37.46, 39.38, 42.07, 44.27):
            attic(g, poly, x, 68.69, .967, 1.58, 'glass')
        attic(g, poly, 21.75, 73.31, .521, .872)
        for x, top, w, pots in [(35.71, 72.19, 1.02, [.391, .285, -.312]),
                                (38.97, 72.04, .81, [.341, .38]),
                                (40.32, 73.49, 1.54, [0, -.26, .328, .19])]:
            souche(g, x, 965.07, 70.877, top, w, pots, 'cement')
    if n == 245191122:
        attic(g, poly, 45.1, 66.05, .601, 1.41)
        for x, w, z, pots in [(23.28, 1.56, 69.54, [.31, -.38, .29, .45]),
                              (34.63, 1.21, 70.34, [.42, .39, .316]),
                              (40.86, 2.45, 70.14, [.31, .39, 0, -.26, .26, .305]),
                              (48.33, 1.63, 70.41, [.34, 0, .51, .42])]:
            souche(g, x, 919.196, 67.52, z, w, pots, 'plaster')
        for x in (29.13, 30.33, 32.41, 36.44, 37.89):
            attic(g, poly, x, 65.52, .791, 1.19, 'glass')
    if n == 245191111:
        # Bandeau en terre cuite derrière la cour basse, interrompu par deux souches.
        f = Face(g, 31.14, 890.06, .0747)
        f.block(0, .055, 64.39, 10.02, .317, 1.284, 'terracotta', .741)
        f.block(-.058, .143, 65.671, 10.132, .445, .111, 'limestone')
        for x in (32.91, 39.27):
            souche(g, x, 890.06+.075*(x-31.14), 63.638, 66.24, .661, [.261, -.39], 'plaster')
        souche(g, 23.714, 877.84, 67.917, 69.22, 3.19, [.36, 0, .31, .48, .33, .29, -.36, .409], 'stone')
    if n == 245190777:
        for x in (23.31, 25.37, 28.21, 35.48, 37.11, 42.18):
            attic(g, poly, x, 60.17, .948, 1.52, 'glass')
        souche(g, 35.09, 830.315, 62.61, 64.83, 2.08, [.26, .41, 0, -.47, .28], 'plaster_light')
        souche(g, 40.27, 829.07, 62.91, 65.36, .913, [.53, -.43], 'brick')
    if n == 245190778:
        for x in (31.35, 36.29, 38.62, 48.51):
            attic(g, poly, x, 60.06, .869, 1.371)
        souche(g, 29.78, 800.91, 61.687, 64.416, 1.474, [.33, .491, 0, .37], 'cement')
        souche(g, 42.85, 809.724, 61.57, 63.64, 1.56, [.26, -.28, .325], 'plaster')
    if n == 245190639:
        for x in (25.85, 27.28, 32.69, 42.66, 44.21, 52.43, 53.55):
            attic(g, poly, x, 59.13, .835, 1.36, 'glass')
        for x, z, w, pots in [(25.76, 62.88, 2.334, [.32, .41, .23, .241, 0, -.458]),
                              (33.79, 63.24, .803, [.48, .29]),
                              (38.47, 62.19, 1.42, [.3, .39, -.36, .33]),
                              (46.35, 63.03, 1.779, [.21, .22, -.39, 0, .27])]:
            souche(g, x, 762.566, 60.14, z, w, pots, 'cement')
    if n == 245190635:
        # Le grand mur oblique à droite de Lorette coupe le comble des
        # bâtiments de fond. Les pots sont groupés de part et d'autre.
        attic(g, poly, 31.32, 55.47, 1.07, 1.466, 'glass')
        for x in (38.65, 40.11, 44.65, 45.71):
            attic(g, poly, x, 55.864, .781, 1.137)
        for x, y, z, w, pots, mat in [
                (26.792, 733.13, 59.484, 2.71, [.24, .33, .243, -.26, 0, .38, .32], 'stone'),
                (29.751, 731.62, 59.247, 1.178, [-.23, .334, .381], 'plaster'),
                (32.132, 726.56, 59.49, .584, [.334, .438], 'cement'),
                (37.316, 731.14, 59.639, .843, [.312, 0], 'plaster'),
                (41.831, 728.11, 59.426, 1.326, [.319, -.217, .34, .411], 'brick'),
                (44.641, 732.88, 59.278, 2.746, [0, .23, .419, -.26, .311, 0, .27], 'cement')]:
            souche(g, x, y, 57.11, z, w, pots, mat)
    ob = put(g, f'IGN · {n} · cours et refends', mats, col)
    ob['Emprise IGN'] = data['id']
    return ob
