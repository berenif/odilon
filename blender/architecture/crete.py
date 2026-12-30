"""Travertin, ouvertures et couvertures des repères de la crête."""
from math import cos, pi, sin, tau

import butte
from coeur import arch, cornice, cross, drum, revolution
from elements import Face, balcony, grille, put
from immeuble import Batch


def dome():
    # Géométrie du relevé de cadrage inchangée pour la vasque, la courbe
    # supérieure, le lanternon ajouré et la croix. Refaire les deux galeries.
    old, g = butte.dome(), Batch()
    slots = list(old.slots)
    for face, j, shade in zip(old.faces, old.ids, old.variations):
        points = [old.vertices[k] for k in face]
        if min(p[2] for p in points) > 176.7:
            g.add(points, slots[j], shade)
    revolution(g, 0, 0, [(121, 10.83), (158, 10.83), (159.9, 10.74), (170.8, 10.65)], 64)
    cornice(g, 0, 0, 157.98, 11.03, 1.41, 64)
    for i in range(20):
        a = i*tau/20
        arch(g, 10.816*cos(a), 10.816*sin(a), 160.73, 1.941, 5.615, angle=a, trim=.278)
        b = a + pi/20
        for da in [-.025, .025]:
            revolution(g, 10.72*cos(b+da), 10.72*sin(b+da),
                       [(159.35, .304), (160.67, .326), (160.87, .207), (165.32, .196),
                        (165.45, .289), (165.95, .309)], 10)
        revolution(g, 10.67*cos(b), 10.67*sin(b), [(166.24, .26), (167.02, .38), (168.06, .46)], 9)
    for z, r, h in [(159.931, 10.791, .34), (166.747, 10.742, .217),
                    (167.686, 10.917, .324), (168.911, 10.926, .407),
                    (169.344, 10.941, .51), (169.87, 11.02, 1.774)]:
        cornice(g, 0, 0, z, r, h, 72)
    for i in range(90):
        a = i*tau/90
        revolution(g, 10.824*cos(a), 10.824*sin(a),
                   [(168.002, .167), (168.62, .225), (168.914, .313)], 6)
    revolution(g, 0, 0, [(171.31, 10.18), (176.81, 10.18)], 60)
    for i in range(20):
        a = i*tau/20
        for da in (-.076, 0, .076):
            b = a + da
            arch(g, 10.267*cos(b), 10.267*sin(b), 173.119, .497, 1.754, angle=b, trim=.078)
        b = a + pi/20
        revolution(g, 10.24*cos(b), 10.24*sin(b), [(171.544, .332), (172.091, .329),
                   (172.407, .221), (175.13, .215), (175.826, .317)], 8)
    cornice(g, 0, 0, 175.69, 10.35, 1.21, 64)
    # Joints horizontaux discrets entre les lits déjà présents.
    for z, r, h, r2 in [(176.81, 9.78, 179, 9.56), (179, 9.56, 181, 9.29),
                        (181, 9.29, 183, 8.82), (183, 8.82, 185, 7.99),
                        (185, 7.99, 187, 6.93), (187, 6.93, 189, 5.51)]:
        R, Z = (r+r2)/2, (z+h)/2
        revolution(g, 0, 0, [(Z, R+.039), (Z+.041, R+.016)], 64, 'stone')
    for i in range(12):
        a = i*tau/12
        revolution(g, 1.54*cos(a), 1.54*sin(a),
                   [(195.224, .296), (195.604, .228), (199.454, .224), (199.864, .331)], 10)
    return g


def campanile():
    # Ouvertures à claire-voie des quatre faces. Un rayon peut traverser
    # tout l'étage des cloches. Les baies inférieures sont géminées.
    g = Batch()
    g.rect(-5.43, -5.43, 121, 10.86, 10.86, 54.879, 'dome')
    for j in range(4):
        a = j*pi/2
        f = Face(g, 5.428*sin(a), -5.428*cos(a), a)
        for z, h in [(148.37, 7.12), (157.34, 6.94), (165.418, 7.38)]:
            for x in (-.775, .775):
                u, v, _ = f.p(x, .054, 0)
                arch(g, u, v, z, .991, h, angle=a-pi/2, trim=.221)
            for x in (-1.897, 0, 1.897):
                f.block(x-.176, .219, z-.384, .352, .247, h+.062, 'dome')
            f.block(-2.272, .179, z+.432*h, 4.544, .278, .247, 'dome')
            f.block(-3.438, .143, z+h+.072, 6.876, .27, .317, 'dome')
        for s in (-1, 1):
            f.block(-5.449 if s < 0 else 2.071, 0, 175.871, 3.378, 1.715, 7.824, 'dome')
            f.block(2.282*s-.217, .388, 175.885, .436, 1.897, 3.092, 'dome')
        f.arch(0, 178.981, 2.067, 2.198, .194, -1.779, .376, 'dome')
        f.arch(0, 178.981, 2.43, 2.562, .533, -1.777, .292, 'dome')
        points = [(2.065*cos(pi*i/32), 178.981+2.196*sin(pi*i/32)) for i in range(33)]
        points += [(-2.065, 183.763), (2.065, 183.763)]
        f.prism(points[::-1], .016, -1.708, 'dome')
        for x in (-3.627, 3.627):
            u, v, _ = f.p(x, .217, 0)
            revolution(g, u, v, [(173.732, .372), (175.936, .414), (176.085, .319),
                                   (180.173, .268), (180.315, .477), (180.789, .472)], 12)
        for k in range(18):
            f.block(-5.492+k*.627, .786, 182.979, .284, .792, .574, 'dome')
        for x in (-4.741, 4.741):
            f.block(x-.886, .333, 139.789, 1.772, 1.771, 43.653, 'dome')
            for h in [155.834, 164.776, 174.964, 177.977, 182.348]:
                f.block(x-.913, .494, h, 1.826, .87, .266, 'dome')
    for z, w, h in [(147.54, 11.82, .636), (156.303, 11.73, .47), (164.752, 11.612, .55),
                    (173.12, 11.733, .619), (175.304, 11.615, .572), (183.495, 12.082, .535),
                    (184.03, 12.176, .371), (184.401, 12.269, .629)]:
        g.rect(-w/2, -w/2, z, w, w, h, 'dome')
    revolution(g, 0, 0, [(184.971, 8.624), (185.233, 8.561), (186.782, 6.961)], 4, 'dome', pi/4)
    for x in (-4.352, 4.352):
        for y in (-4.352, 4.352):
            revolution(g, x, y, [(185.41, .498), (186.33, .525), (187.486, .131)], 10)
    # Bourdon dans la chambre, en retrait des archivoltes.
    revolution(g, 0, .473, [(176.184, 1.515), (176.316, 1.56), (176.85, 1.201),
                             (178.691, .817), (179.192, .59), (179.426, .183)], 28, 'soot')
    g.rect(-4.37, .231, 179.388, 8.741, .528, .538, 'iron')
    drum(g, 0, 0, 186.421, 5.45, 3.874, 32, pane=.456)
    revolution(g, 0, 0, [(190.24, 5.55), (193, 4.64), (195, 3.86), (197, 3.06),
                          (199, 2.21), (200.16, 1.77)], 44)
    for h, r in [(193, 4.64), (195, 3.86), (197, 3.06), (199, 2.21)]:
        revolution(g, 0, 0, [(h, r+.04), (h+.048, r+.021)], 44, 'stone')
    drum(g, 0, 0, 200, 1.55, 3.18, 12, pane=.527)
    revolution(g, 0, 0, [(203.1, 1.96), (204.22, 1.76), (206.33, .85), (207.85, .27)], 24)
    cross(g, 0, 0, 209.19, 1.97)
    return g


def voisins(g):
    x, y = -73.53, 1862.42
    revolution(g, x, y, [(130, 4.62), (151, 4.62), (152.56, 6.45), (153.22, 6.55),
                           (154.13, 5.65), (160.33, 5.65), (160.8, 6.64), (161.53, 6.58),
                           (163.17, 5.79), (165.32, 3.85), (166.1, 2.26), (167.78, 2.14),
                           (168.25, 1.19)], 48)
    g.rect(x-.08, y-.08, 168.2, .16, .16, 6.72, 'iron')
    for z, r in [(150.524, 4.622), (153.132, 6.066), (159.9, 5.691),
                 (161.313, 6.342), (163.648, 5.553), (166.135, 2.24)]:
        cornice(g, x, y, z, r, .367, 48)
    for j in range(24):
        a = j*tau/24
        arch(g, x+6.32*cos(a), y+6.32*sin(a), 161.82, .436, 1.062, angle=a, trim=.068)
        arch(g, x+4.723*cos(a), y+4.723*sin(a), 148.22, .516, 1.38, angle=a, trim=.09)
        b = a+tau/48
        g.beam((x+5.734*cos(b), y+5.734*sin(b), 153.687),
               (x+5.734*cos(b), y+5.734*sin(b), 160.212), .197, 'dome')
        if j%2 == 0:
            arch(g, x+2.214*cos(a), y+2.214*sin(a), 166.613, .423, .793, angle=a)
    x, y = -18.5, 1788.74
    g.rect(x-3.1, y-3.1, 135, 6.2, 6.2, 17.43, 'stone')
    g.rect(x-3.33, y-3.33, 151.558, 6.66, 6.66, .861, 'carved')
    for i in range(4):
        a = i*pi/2
        for sign in (-1, 1):
            arch(g, x+3.157*cos(a)-.983*sign*sin(a), y+3.157*sin(a)+.983*sign*cos(a),
                 145.67, .913, 4.435, angle=a, trim=.159)
    revolution(g, x, y, [(152.4, 4.84), (156.93, .12)], 4, 'zinc_dark', pi/4)
    cross(g, x, y, 157.49, .958)
    # Le long faîte sombre de Saint-Pierre reste lisible derrière les arbres.
    f = Face(g, -59.231, 1767.692, .1363)
    f.block(0, .051, 128.88, 42.375, 18.663, 12.923, 'stone')
    for i in range(10):
        u, v, _ = f.p(2.121+4.196*i, .112, 137.314)
        arch(g, u, v, 136.436, 1.172, 4.12, angle=.1363-pi/2, trim=.196)
    for d in (0, -18.664):
        g.add([f.p(0, d, 141.571), f.p(42.374, d, 141.571),
               f.p(42.374, -9.211, 146.816), f.p(0, -9.211, 146.816)], 'zinc_dark')
    f.block(.012, -9.112, 146.757, 42.296, .289, .203, 'zinc')
    for u in [0, 42.375]:
        g.add([f.p(u, 0, 141.76), f.p(u, -18.665, 141.76), f.p(u, -9.211, 146.787)], 'stone')


def aile(g):
    # Aile orientale, emprise 245181603. Le maximum du MNS parqueté pour
    # l'îlot entier (144,2 m) sous-estime le faîte étroit vu sur le nuage.
    f = Face(g, 72.62, 1809.238, .308)
    f.block(0, 0, 121.693, 12.856, 52.821, 16.012, 'dome')
    f.block(-9.831, -4.11, 122, 12.957, 33.864, 15.653, 'dome')
    f.block(11.755, -14.652, 122, 19.816, 24.475, 9.16, 'stone')
    p = [(11.58, -14.405), (31.826, -14.405), (31.826, -38.855), (11.58, -38.855)]
    for i in range(4):
        x, d = p[i-1]
        x2, d2 = p[i]
        g.add([f.p(x, d, 131.084), f.p(x2, d2, 131.084),
               f.p(x2*.582+9.07, d2*.581-10.74, 137.616),
               f.p(x*.582+9.07, d*.581-10.74, 137.616)], 'zinc_dark')
    f.block(15.378, -19.115, 137.415, 12.301, 14.28, .234, 'zinc')
    for j in range(5):
        x = 14.03+j*3.614
        f.block(x-.752, -14.503, 131.27, 1.504, 3.974, 2.519, 'zinc')
        f.block(x-.512, -14.397, 131.27, 1.025, .374, 1.958, 'glass')
        f.block(x-.921, -14.219, 133.599, 1.842, 3.881, .221, 'flashing')
    f.block(-.361, .477, 137.369, 13.606, 53.241, .547, 'stone')
    for s in (-1, 1):
        for i in range(9):
            u, v, _ = f.p(7.5*s+6.402, -3.266-i*5.442, 0)
            arch(g, u, v, 127.35, 1.826, 7.437, angle=.308+(pi if s < 0 else 0), trim=.178)
    for i, x in enumerate([2.624, 4.813, 6.511, 8.231, 10.403]):
        u, v, _ = f.p(x, .12, 0)
        arch(g, u, v, 129.42, 1.30, 6.357-1.11*abs(2-i), angle=.308-pi/2, trim=.133)
    # Toit à croupes couvert d'ardoises.
    roof = [(-.189, .193), (13.084, .193), (13.084, -53.15), (-.189, -53.15)]
    for i in range(4):
        a, b = roof[i-1], roof[i]
        p = [f.p(*a, 137.882), f.p(*b, 137.882)]
        if i != 3:
            p.append(f.p(6.428, -6.163, 147.793))
        if i != 1:
            p.append(f.p(6.441, -46.157, 148.514))
        g.add(p, 'zinc_dark')
    f.block(6.333, -6.117, 147.789, .195, 40.128, .18, 'zinc')
    f.block(5.117, -1.066, 137.913, 2.672, 4.271, 4.076, 'dome')
    x, y, _ = f.p(6.44, -1.011, 0)
    arch(g, x, y, 138.317, 1.03, 2.792, angle=.308-pi/2, trim=.187)
    for s in (-1, 1):
        g.beam(f.p(6.432, -.884, 143.42), f.p(6.432+s*1.578, -.884, 141.592), .314, 'stone')


def ocre(g):
    # La maison brique et pierre à la rupture de pente, parcelle 245180212.
    f = Face(g, 123.927, 1766.113, .546)
    f.block(0, -.367, 107.281, 16.643, 17.557, 24.907, 'plaster')
    f.block(0, .029, 107.281, 16.643, .57, 8.561, 'limestone')
    for j in range(5):
        z = 115.376+j*3.386
        f.block(0, 0, z, 16.686, .34, 3.386, 'brick' if j in (1, 4) else 'plaster_light')
        f.block(0, .126, z, 16.683, .52, .266, 'stone')
        for i in range(7):
            x = 1.292+2.331*i
            f.block(x-1.024, .077, z+.114, 2.042, .184, 3.239, 'plaster_light' if j < 4 else 'brick')
            f.block(x-.751, .143, z+.376, 1.501, .211, 2.688, 'dome')
            f.block(x-.569, .173, z+.542, 1.137, .076, 2.224, 'glass' if i%2 else 'glass_dark')
            f.block(x-.043, .199, z+.519, .085, .062, 2.31, 'wood')
            f.block(x-.673, .203, z+2.142, 1.345, .083, .136, 'wood')
            f.block(x-.899, .247, z+.391, 1.792, .493, .141, 'dome')
        if j in (1, 4):
            balcony(f, -.12, z+.324, 16.936, .713, ornate=False, h=.883)
    f.block(-.098, .35, 132.211, 16.914, 18.16, .346, 'stone')
    roof = [(-.216, .357), (16.855, .357), (16.855, -17.943), (-.216, -17.943)]
    for k in range(4):
        a, b = roof[k-1], roof[k]
        p = [f.p(*a, 132.556), f.p(*b, 132.556)]
        for x, d in (b, a):
            p.append(f.p(x*.817+1.481, d*.81-2.013, 136.187))
        g.add(p, 'zinc_dark')
    f.block(1.381, -1.538, 136.109, 13.913, 15.1, .211, 'zinc')
    for i in range(5):
        x = 1.745+i*3.274
        f.block(x-.746, -.073, 132.966, 1.497, 1.993, 2.035, 'zinc')
        f.block(x-.401, .009, 133.062, .819, .182, 1.656, 'glass')
        f.block(x-.832, .163, 134.881, 1.661, 2.028, .179, 'zinc_light')
    for x in [1.476, 7.639, 12.932]:
        f.block(x, -2.849, 135.931, 1.926, .777, 1.297, 'brick')
        f.block(x-.11, -2.741, 137.119, 2.148, .963, .188, 'zinc')


def jardin(g):
    # Le MNT à 10 m adoucit les bords des paliers du square. Dans le profil
    # LiDAR V − 0,285 U, ils sont à 1 717,6, 1 687,8 et 1 668,7 m.
    f = Face(g, 54.24, 1733.08, .27764)
    levels = [(0, 122.79, 10.1), (28.66, 115.61, 10.745), (47.021, 110.69, 4.712)]
    for i, (d, z, depth) in enumerate(levels):
        left = -32.17
        right = 33.02-i*6.37
        f.block(left, d, z-3.414, right-left, depth, 3.42, 'stone')
        f.block(left, d+.161, z-.194, right-left, .389, .236, 'limestone')
        for u, stop in [(left, -6.755), (6.755, right)]:
            w = stop-u
            f.block(u, d+.208, z+.04, w, .486, .243, 'stone')
            grille(f, u, d+.116, z+.271, w, .971, ornate=False, step=.235)
            n = round(w/4.142)
            for k in range(n+1):
                a = u+k*w/n
                f.block(a-.213, d+.344, z, .426, .644, 1.16, 'carved')
                f.block(a-.27, d+.407, z+1.141, .54, .74, .153, 'limestone')
            # Petites haies au bord des deux promenades, entre les montants.
            if i < 2:
                for k in range(round(2.5*w)):
                    x = u+.4*k
                    f.block(x, d+.744+.047*sin(12*x), z-.556, .428, .723,
                            1.094+.071*sin(14*x)+.028*cos(27*x), 'park', .66+.18*sin(5*x))
    # Les volées occupent les coupures de la balustrade. Les marches montent
    # vers la basilique, parallèlement à l'axe du parvis.
    for i, steps in enumerate([42, 29]):
        d, z, _ = levels[i]
        end, low, landing = levels[i+1]
        run, rise = (end-landing-d)/steps, (z-low)/steps
        for j in range(steps):
            y, top = d+run*(j+1), z-rise*(j+1)
            f.block(-6.753, y, top-.631, 13.506, run+.019, .631, 'stone')
            for x in (-6.77, 6.77):
                f.block(x-.228, y, top-.681, .456, run+.04, .962, 'carved')
        for x in (-6.77, 0, 6.77):
            g.beam(f.p(x, d, z+.998), f.p(x, end-landing, low+.998), .067, 'iron')
            for j in range(0, steps, 4):
                f.block(x-.029, d+run*j, z-rise*j-.229, .058, .059, 1.241, 'iron')


def crete(col, mats):
    for fn, name in [(voisins, 'Saint-Pierre et château d’eau'), (aile, 'Toit oriental'),
                     (ocre, 'Maison brique et pierre'), (jardin, 'Parvis · murs de soutènement')]:
        g = Batch()
        fn(g)
        put(g, name, mats, col)
