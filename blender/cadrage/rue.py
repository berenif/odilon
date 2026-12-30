"""Volumes de contrôle. U vers le côté pair, V vers la butte, Z en NGF."""
from math import ceil, pi

from camera import SURVEY
from coeur import arch, revolution
from immeuble import Batch


def combles(g, profile, v0, v1, wall='plaster', roof='zinc'):
    """Coupe d'un comble ou d'un pignon, de gauche à droite."""
    front = [(x, v0, z) for x, z in profile]
    back = [(x, v1, z) for x, z in profile]
    g.add(front[::-1], wall)
    g.add(back, wall)
    for i, a in enumerate(front):
        j = i-1
        g.add([front[j], a, back[i], back[j]], roof if i and i < len(front)-1 else wall)


def lorette(g):
    x = 10.64
    g.rect(-5.47, 592.05, 32, 32.4, 45.48, 13.5, 'stone')
    g.rect(-1.6, 589.12, 32, 24.56, 49.4, 13.6, 'plaster_light')
    g.rect(2.94, 588.94, 32, 15.4, 51, 18.4, 'stone')
    combles(g, [(2.6, 50.35), (2.6, 50.68), (x, 54.22), (18.68, 50.68), (18.68, 50.35)],
            586.8, 644.1)
    g.rect(x-3.79, 637.54, 45, 7.58, 7.73, 21.67, 'stone')
    arch(g, x, 637.50, 56.53, 3.62, 8.19, trim=.23)
    for k in (-1, 1):
        g.rect(x + k*3.13 - .47, 637.32, 54, .94, .36, 11.55, 'plaster_light')
    for z, w, h in [(54.51, 8.19, .40), (65.41, 7.83, .23), (66.63, 8.45, .54)]:
        g.rect(x-w/2, 641.45-w/2, z, w, w, h, 'plaster_light')
    revolution(g, x, 641.45, [(67.17, 5.57), (69.12, .39)], 4, 'zinc', pi/4)
    revolution(g, x, 641.45, [(69.12, .45), (69.56, .48), (70.28, .09)], 10, 'bronze')
    # Le portique laisse voir la porte en retrait.
    for j in range(7):
        g.rect(x-7.64, 579.41+j*.51, 33.78, 15.28, 10.1-j*.51, .20*(j+1), 'stone')
    g.rect(x-2.49, 588.75, 35.18, 4.98, .30, 11.8, 'glass_dark')
    for offset in (-6.14, -2.05, 2.05, 6.14):
        revolution(g, x+offset, 584, [(35.18, 1.03), (35.7, 1.03), (35.9, .87), (36.2, .78),
                                      (46.7, .65), (47.52, .97), (48.31, .99)], 18, 'plaster_light')
        g.rect(x+offset-1.08, 582.94, 47.96, 2.16, 2.16, .43, 'stone')
    for z, w, depth, h in [(48.32, 14.56, 6.62, 2.5), (49.74, 14.83, 6.81, .21),
                            (50.79, 15.35, 7.26, .64), (51.43, 15.74, 7.4, .21)]:
        g.rect(x-w/2, 590-depth, z, w, depth, h, 'stone')
    combles(g, [(x-7.75, 51.5), (x, 54.64), (x+7.75, 51.5)], 582.7, 589.6, 'stone')
    for sign in (-1, 1):
        g.beam((x, 582.62, 54.57), (x+sign*7.8, 582.62, 51.49), .46, 'plaster_light')
        g.beam((x, 582.58, 54.03), (x+sign*6.66, 582.58, 51.39), .17, 'stone')
    # Socles et enveloppes des trois groupes sculptés.
    for cx, z, top in [(4.16, 51.78, 55.41), (10.55, 54.33, 58.03), (17.02, 51.78, 55.41)]:
        g.rect(cx-.66, 583.31, z, 1.32, 1.32, .48, 'stone')
        revolution(g, cx, 583.95, [(z+.45, .56), (top-1.3, .39), (top-.76, .52),
                                     (top-.56, .20), (top-.28, .29), (top, .14)], 9, 'plaster_light')


# Coupes de la rue. Ordonnée, altitude de la chaussée, bords ouest et est.
SECTIONS = SURVEY['sections']


def voie(g):
    for (a, h, l, r), (b, z, s, t) in zip(SECTIONS, SECTIONS[1:]):
        g.add([(l, a, h), (r, a, h), (t, b, z), (s, b, z)], 'road')
        for side, u, v, outer in [(-1, l, s, -6), (1, r, t, 26)]:
            cross = (355 <= a < 385) or a == 455 or 551 <= a < 566
            curb = 0 if cross else .14
            g.add([(u, a, h+curb), (outer, a, h+curb), (outer, b, z+curb), (v, b, z+curb)][::side],
                  'road' if cross else 'stone')
            if curb:
                g.beam((u, a, h+.085), (v, b, z+.085), .17, 'plaster_light')
    for u, v, z, h in [(15.06, 552.11, 33.08, 2.87), (13.7, 348.6, 34.58, 2.82)]:
        g.rect(u-.06, v-.06, z, .12, .12, h, 'iron')
        g.rect(u-.17, v-.12, z+h-.59, .34, .25, .80, 'iron')


def rue_facade(g, x, sign, a, b, eave, top, style):
    # L'alignement des façades et les retraits priment sur les détails des travées.
    left = x if sign > 0 else x-12
    wall = ('plaster', 'plaster_light', 'stone')[style % 3]
    g.rect(left, a, 31.7, 12, b-a, eave-31.7, wall)
    profile = [(0, eave-.02), (1.45, eave+.76*(top-eave)), (5.54, top),
               (9.74, eave+.76*(top-eave)), (12, eave-.02)]
    combles(g, [(x+sign*u, z) for u, z in profile][::sign], a, b, wall,
            'zinc_dark' if style % 4 == 0 else 'zinc')
    floors = max(3, round((eave-35)/3.48))
    bays = max(2, round((b-a)/3.35))
    step = (b-a)/bays
    for level in range(floors):
        z = eave-(level+1)*3.48
        if level in (0, 3):
            g.rect(x-.35, a, z-.12, .7, b-a, .19, 'stone')
        for k in range(bays):
            y = a + step*(k+.5)
            g.rect(x-.035, y-.60, z+.32, .07, 1.2, 2.24, 'glass' if k % 3 else 'glass_dark')
            g.rect(x-.10, y-.73, z+.21, .2, 1.46, .14, 'plaster_light')
    g.rect(x-.31, a-.06, eave-.22, .62, b-a+.12, .27, 'plaster_light')


def maisons(g):
    # U du nu de façade, V début et fin, corniche et faîtage. Les discontinuités
    # laissent passer les rues transversales et les cours.
    west = [
        (5.12, 193, 205, 54.2, 63.1), (4.95, 205, 218, 58.2, 63.1),
        (4.93, 234, 246, 58.2, 63.7), (5.33, 309, 328, 53.7, 60.8),
        (5.3, 328, 349, 55.2, 60.7), (4.65, 387, 410, 54, 63.5),
        (3.77, 410, 422, 49.7, 58.5), (5.9, 422, 434, 59.7, 61.3),
        (4.17, 434, 457, 49.8, 58.5), (3.93, 468, 492, 51, 56.8),
        (3.04, 492, 508, 51.9, 57.2), (3.01, 508, 533, 52.1, 59.2),
        (3.18, 533, 552, 56.6, 64.2),
    ]
    east = [
        (13.98, 193, 204, 53.1, 59.9), (14.03, 204, 218, 55, 57.2),
        (14, 218, 226, 53.4, 55.4), (14.03, 226, 239, 55.7, 59.6),
        (13.93, 239, 265, 55, 57.8), (14.10, 277, 297, 50, 55.8),
        (14, 297, 312, 53, 54.8), (14.05, 312, 337, 51.8, 58.5),
        (13.38, 337, 355, 56.4, 58), (14.5, 363, 378, 53, 59),
        (14.28, 398, 419, 53.5, 58), (14.35, 419, 440, 52.7, 56.9),
        (14.4, 440, 465, 50.6, 56.2), (16.2, 469, 489, 49.8, 51.6),
        (16.4, 489, 513, 50, 56.5), (16.4, 513, 540, 54.7, 58.1),
        (16.5, 540, 556, 53.6, 57.7),
    ]
    for side, ranges in [(-1, west), (1, east)]:
        for i, row in enumerate(ranges):
            rue_facade(g, row[0], side, *row[1:], i)

def ferronnerie(g, u, v0, v1, z, height=1.05):
    for h in (.09, height-.16, height):
        g.rect(u-.022, v0, z+h, .045, v1-v0, .04, 'iron')
    count = ceil((v1-v0)/.18)
    for i in range(count+1):
        g.rect(u-.015, v0 + (v1-v0)*i/count, z, .03, .03, height, 'iron')
    for i in range(7):
        g.rect(u-1.10+i*.18, v0, z, .033, .045, height, 'iron')
    for dz in (.14, height-.14, height):
        g.rect(u-1.12, v0, z+dz, 1.15, .047, .043, 'iron')


def ouest(g):
    # Le dernier étage se retire bien avant la limite de la parcelle.
    g.rect(-20, 66, 34, 24.7, 48, 19.28, 'stone')
    g.rect(-20, 87, 42, 23.88, 27.1, 13.95, 'plaster_light')
    g.rect(-19, 113.95, 34, 23.97, 19.8, 21.7, 'plaster')
    g.rect(-19, 117.1, 55.65, 23.16, 16.54, 3.21, 'stone')
    g.rect(-21, 118.36, 58.76, 23.88, 15.16, 3.47, 'stone')
    # Pignon clair et retour du brisis en ardoise.
    profile = [(-12.2, 59.58), (-12.2, 66.10), (-1.07, 66.10), (-1.07, 65.79),
               (1.91, 62.55), (3.17, 62.55), (3.17, 59.58)]
    combles(g, profile, 118.30, 133.70, 'plaster_light', 'zinc')
    g.rect(-13, 118.21, 66.03, 11.97, .23, .12, 'zinc_light')
    g.beam((-1.07, 118.21, 65.80), (1.91, 118.21, 62.55), .086, 'zinc_light')
    g.rect(1.86, 118.17, 62.52, 1.36, .34, .095, 'zinc_light')
    combles(g, [(-23, 58.21), (-23, 66.16), (-5.43, 66.16), (.47, 60.03),
                (2.92, 60.03), (2.92, 58.21)], 114.1, 118.29, 'zinc_dark', 'zinc')
    g.beam((-5.43, 114.07, 66.16), (.47, 114.07, 60.03), .11, 'zinc_light')
    # Mur-rideau et terrasse haute. Calage transversal depuis la seconde vue.
    g.rect(-24.26, 113.96, 59.21, 17.30, .11, 6.96, 'glass')
    for j in range(9):
        g.rect(-24.22+j*2.15, 113.86, 59.27, .066, .18, 6.88, 'zinc_light')
    for z in [59.24, 62.48, 65.46, 66.10]:
        g.rect(-24.26, 113.83, z, 17.32, .12, .095, 'zinc_light')
    for z in (59.45, 62.53, 65.53):
        g.rect(-24.26, 113.91, z, 17.28, .06, .48, 'zinc_dark')
    # Gaine en toiture et garde-corps. La limite de la photo les coupe à gauche.
    for x in (-5.85, -3.69):
        g.rect(x, 116.9, 66, .32, .42, 1.10, 'zinc')
    g.rect(-5.85, 116.9, 67, 2.48, .42, .32, 'zinc')
    for i in range(10):
        g.rect(-19.33+1.48*i, 115.08, 66, .035, .035, .99, 'zinc_light')
    for z in [66.51, 66.96]:
        g.rect(-19.33, 115.08, z, 13.34, .035, .035, 'zinc_light')
    g.rect(-24.30, 113.93, 66.06, 19.65, .28, .12, 'zinc_light')
    # Les deux terrasses ne sont pas au même niveau. La haie haute s'arrête
    # à l'ouest du champ de la première photo, en avant de la façade vitrée.
    g.rect(-25, 82.02, 52.86, 21.93, 15.06, 8.67, 'glass')
    g.rect(-25, 81.93, 61.35, 21.98, 15.23, .18, 'zinc_light')
    for i in range(14):
        g.rect(-23.56+i*1.57, 81.88, 52.86, .083, .31, 8.65, 'stone')
    g.rect(-23.56, 81.83, 58.26, 20.48, .26, .12, 'stone')
    for i in range(15):
        u = -14.21+i*.747
        h = 61.5+.04*(i%3)
        revolution(g, u, 82.63, [(h, .43), (h+.58, .63), (h+1.07, .56), (h+1.29, .28)], 10, 'park')
    g.rect(-15.31, 82.13, 61.49, 12.12, .96, .44, 'park')
    for j in range(7):
        g.rect(-3.13, 82.22+j*2.26, 52.85, .10, .086, 8.63, 'stone')
    # Couverture basse en cuivre, devant le pignon.
    g.rect(-16.5, 87.83, 55.8, 19.53, 26.26, 2.42, 'stone')
    g.rect(-16.5, 87.74, 58.14, 19.68, 26.35, .13, 'zinc_light')
    g.rect(-16, 81, 52.5, 19.10, 6.82, 4.12, 'stone')
    combles(g, [(-3.14, 53.26), (-3.14, 56.74), (.18, 56.74), (.36, 57.34),
                (.87, 57.34), (3.17, 55.91), (3.17, 53.26)], 66.5, 87.92, 'stone', 'bronze')
    for j in range(18):
        v = 76.18 + .67*j
        g.beam((.85, v, 57.40), (3.17, v, 55.96), .06, 'zinc_light')
    for j in range(6):
        g.rect(-2.87+j*.64, 81.11, 56.74, .044, 6.82, .045, 'zinc_light')
    for j in range(10):
        u = 2.16-1.42*j
        g.rect(u, 87.84, 58.23, .045, .045, 1.09, 'zinc_light')
        v = 90 + j*1.53
        g.rect(-.77, v, 58.25, .054, .054, .49, 'iron')
        revolution(g, -.74, v+.02, [(58.70, .063), (58.82, .14), (58.94, .063)], 8, 'dome')
    for u, v, r in [(.57, 96.5, .82), (1.43, 95.95, .76), (2.38, 92.4, .67)]:
        g.rect(u-.4, v-.4, 58.26, .8, .8, .49, 'stone')
        revolution(g, u, v, [(58.62, r*.4), (59.34, r), (59.97, r*.83), (60.24, r*.38)], 12, 'park')
    g.rect(-10.68, 87.81, 59.30, 12.93, .05, .06, 'zinc_light')
    for x, h, v in [(4.85, 55.74, 115), (4.11, 58.96, 116.9)]:
        g.rect(x-1.16, v, h-.12, 1.25, 16, .19, 'plaster_light')
        ferronnerie(g, x, v, 133.4, h)
    for v in (92.2, 95.35, 98.5, 101.65, 104.8, 107.95):
        g.rect(3.76, v, 51.88, .18, 1.66, 3.34, 'glass')
    # Deuxième îlot de l'autre côté du boulevard.
    g.rect(-23, 167.7, 34, 28.19, 25.5, 20, 'stone')
    g.rect(-23, 168.5, 53.96, 27.38, 24.7, 4.08, 'plaster_light')
    g.rect(-23, 169.2, 58.01, 26.95, 23.8, 3.24, 'stone')
    combles(g, [(-23, 61.2), (-23, 66.4), (-.36, 66.4), (.49, 63.42), (2.74, 63.42),
                (2.74, 61.2)], 169.44, 192, 'zinc_dark', 'zinc')
    g.rect(-20, 169.31, 66.34, 19.79, .37, .22, 'zinc_light')
    for h, u in [(54, 5.48), (58, 4.63), (61.2, 4.14)]:
        g.rect(u-.86, 171.5, h-.19, .93, 19.94, .22, 'plaster_light')
        ferronnerie(g, u, 171.5, 191.5, h)


def est(g):
    # Pan coupé et coiffe d'ardoise à l'angle du boulevard Haussmann.
    rue_facade(g, 14.41, 1, 169.43, 193.67, 58.4, 64.23, 1)
    g.rect(18.06, 165.9, 34.7, 24, 18, 23.9, 'plaster')
    g.box((14.41, 169.44, 34.7), (3.66, -3.54, 0), (3.1, 3.21, 0), (0, 0, 23.9), 'stone')
    for z in (44.1, 47.6, 51.1, 54.6, 58.42):
        g.box((14.17, 169.24, z), (3.66, -3.54, 0), (.58, .6, 0), (0, 0, .27), 'plaster_light')
        if z < 58:
            for u, v in [(15.23, 168.53), (16.88, 166.92)]:
                g.box((u-.38, v+.34, z+.3), (.89, -.86, 0), (.18, .19, 0), (0, 0, 2.5), 'glass')
    revolution(g, 17.62, 170.52, [(58.49, 3.84), (60.13, 3.84), (62.61, 3.5),
               (64.24, 2.66), (66.19, 1.31)], 24, 'zinc_dark')
    revolution(g, 17.62, 170.52, [(66.18, 1.37), (66.47, 1.58), (66.64, 1.31),
               (67.14, 1.27), (67.44, 1.01), (67.76, .27)], 24, 'zinc_light')
    g.rect(17.65, 166.42, 58.55, 20, 9.02, 5.96, 'zinc_dark')
    for x in [15.51, 19.6, 23, 26.42, 29.83]:
        v = 166.6 if x < 16 else 166.24
        g.rect(x-1, v, 58.57, 2, 2.51, 3.16, 'plaster_light')
        arch(g, x, v-.035, 59, 1.31, 3.23, trim=.38, split=True)
        arch(g, x, v-.046, 59, 2.12, 3.60, surface=None, trim=.115)
    # Les deux pavillons encadrent une aile en gradins, en retrait de la rue.
    g.rect(14.14, 79.64, 34.5, 28.5, 53.42, 18.80, 'stone')
    g.rect(15.27, 93, 53.28, 27, 26.1, 3.69, 'plaster')
    g.rect(18.31, 93, 56.95, 24, 26.1, 3.39, 'stone')
    g.rect(21.54, 93, 60.3, 21, 26.1, 3.31, 'plaster')
    g.rect(24.93, 95, 63.57, 19, 20.60, 6.42, 'plaster')
    for u, z in [(14.14, 53.3), (15.27, 56.97), (18.31, 60.34), (21.54, 63.61)]:
        g.rect(u-.13, 93, z-.08, 3.65, 26.6, .16, 'zinc_light')
        for k in range(10):
            g.rect(u-.04, 94.2+2.55*k, z-2.95, .09, 1.53, 2.26, 'glass')
    for v0, v1 in [(79.62, 93), (119.45, 133.4)]:
        d = v1-v0
        g.rect(13.71, v0, 34.5, 29, d, 24.97, 'stone')
        g.rect(13.13, v0-.14, 59.4, 25, d+.14, .48, 'plaster_light')
        g.rect(12.88, v0-.21, 59.86, 25, d+.21, .23, 'zinc_light')
        g.rect(16.36, v0+.28, 59.93, 19, d-1.42, 3.75, 'stone')
        g.rect(16.23, v0+.09, 63.6, 21, d-1.14, .43, 'plaster_light')
        g.rect(19.94, v0+1.87, 63.63, 24, d-5.67, 3.19, 'stone')
        g.rect(19.84, v0+1.77, 66.75, 24, d-5.44, .16, 'zinc_light')
        for k in range(5):
            v = v0+.33+k*(d-1.65)/4
            if k < 4:
                g.rect(16.29, v+.5, 60.45, .08, 1.51, 2.52, 'glass')
                g.rect(16.20, v+.4, 60.37, .21, 1.73, .13, 'plaster_light')
            g.rect(13.12, v, 42, .62, .76, 16.91, 'plaster_light')
            g.rect(12.98, v-.16, 58.48, 1.46, 1.1, .96, 'stone')
            for z in [46.7, 50.7, 54.7]:
                g.rect(13.62, v+.96, z, .12, 1.92, 3.43, 'glass')
        for z in (50.32, 54.32, 58.32):
            g.rect(13.4, v0, z, 1.21, d, .34, 'stone')
            g.rect(13.4, v0-.31, z, 12.21, .61, .34, 'stone')
        for k in range(6):
            u = 14.19 + k*3.11
            g.rect(u-.32, v0-.23, 42, .64, .29, 16.91, 'plaster_light')
            g.rect(u-.51, v0-.37, 58.48, 1.02, .38, .96, 'stone')
            for z in (46.7, 50.7, 54.7):
                g.rect(u+.61, v0-.04, z, 1.81, .12, 3.43, 'glass')
                g.rect(u+1.46, v0-.07, z, .096, .12, 3.43, 'stone')
    # Attique sommital au droit de la terrasse haute, bande de baies verticales.
    for a, b in [(89.8, 98.67), (114.85, 122.61)]:
        g.rect(20.03, a, 60.28, 24, b-a, 9.10, 'plaster')
        g.rect(19.91, a-.12, 69.34, 24, b-a+.25, .49, 'stone')
        g.rect(19.83, a-.21, 69.79, 24, b-a+.4, .23, 'zinc_light')
        for i in range(4):
            g.rect(19.96, a+.56+i*1.78, 64.16, .08, 1.14, 4.77, 'glass')
        for i in range(9):
            u = 20.82+1.79*i
            g.rect(u, a-.07, 64.15, 1.11, .13, 4.78, 'glass')
            g.rect(u+.51, a-.13, 64.15, .076, .16, 4.78, 'stone')
            g.rect(u-.11, a-.21, 64.05, 1.29, .22, .16, 'plaster_light')
    g.rect(22.84, 121, 66.78, 18, 7.03, 3.27, 'plaster_light')
    g.rect(25.22, 107, 69.94, 5.3, 6.84, 1.32, 'zinc_light')


def premiers_plans(col, mats):
    for side, name in [(ouest, 'Ouest · terrasse et pignon'), (est, 'Est · pan coupé et attique')]:
        g = Batch()
        side(g)
        g.finish(name, mats, col)
