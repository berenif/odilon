"""Les deux rives de la rue et la chaussée. Chaque façade reste éditable."""
from bisect import bisect
from math import cos, pi, sin

from camera import curvature
from coeur import revolution
from elements import Face, chain, ellipsoid, grille, put, tube
from immeuble import Batch, building
from rue import SECTIONS, voie

# Certaines emprises regroupent des cages dont le nombre d'étages diffère.
# Coupes à la jonction d'une aile, égout et faîte du côté rue en mètres NGF.
RIVES = {
    # Ouest
    245183621: [(193.1, 204.9, 54.41, 63.18), (204.9, 209.56, 58.2, 63.32)],
    245183862: [(209.56, 221.61, 58.27, 62.27)],
    245183890: [(309.8, 328.716, 53.73, 60.82), (328.716, 349.14, 55.22, 60.72)],
    245190056: [(385.61, 410.19, 53.96, 63.29), (410.19, 421.92, 49.78, 58.46),
                (421.92, 434.11, 58.76, 61.46), (434.11, 457.26, 49.77, 58.53)],
    245190211: [(466.8, 493.32, 51.01, 56.75)],
    253247990: [(507.3, 532.67, 52.15, 59.14), (532.67, 551.67, 56.57, 64.23)],
    # Est
    245183553: [(193.7, 204.26, 53.1, 59.927)],
    245183575: [(204.26, 218.02, 54.74, 57.51)],
    245183828: [(218.02, 226.21, 53.33, 55.486)],
    245183865: [(226.21, 238.14, 55.44, 59.634)],
    245183864: [(238.14, 265.06, 54.01, 57.853)],
    2496153245: [(277.986, 297.41, 50.13, 55.795), (297.41, 312.11, 53.06, 54.83)],
    245183819: [(312.11, 329.644, 51.8, 58.563)],
    245183833: [(329.644, 337.613, 55.251, 58.54)],
    245183821: [(337.613, 357.12, 56.37, 58.998)],
    245183837: [(363.04, 382.19, 53.02, 59.061)],
    245190055: [(398.5, 419.417, 53.512, 58.016)],
    245190078: [(419.417, 439.51, 52.738, 56.998)],
    245190179: [(439.51, 466.2, 50.62, 56.197)],
    245190160: [(471.67, 489.11, 49.798, 51.61), (489.11, 510.827, 49.976, 56.55)],
    245190257: [(510.827, 540.116, 54.722, 58.173)],
    245190163: [(540.116, 556.51, 53.641, 57.716)]
}


def id_ign(n):
    return f'BATIMENT{n:016d}'


def crop(poly, axis, x, sign=1):
    """Découpe par un plan vertical, en conservant les angles d'alignement."""
    result = []
    for i, b in enumerate(poly):
        a = poly[i-1]
        l, r = (a[axis]-x)*sign, (b[axis]-x)*sign
        if l*r < 0:
            t = l/(l-r)
            result.append(tuple(a[j]+t*(b[j]-a[j]) for j in (0, 1)))
        if r >= 0:
            result.append(b)
    return result


def footprint(col, mats, name, ring, base, eave, top, seed, detail):
    if not ring:
        return
    ob = building(name, ring, base, top-base, detail, seed, mats, col, eave=eave)
    if ob:
        x = sum(p[0] for p in ring)/len(ring)
        y = sum(p[1] for p in ring)/len(ring)
        ob.location.z -= curvature(x, y)
        ob['Égout · m NGF'] = eave
        ob['Faîte · m NGF'] = top
    return ob


def buildings(col, mats, lots):
    for key, bands in RIVES.items():
        b, poly = lots[id_ign(key)]
        east = sum(p[0] for p in poly) > 8*len(poly)
        side = 'Est' if east else 'Ouest'
        for i, (start, end, eave, top) in enumerate(bands):
            ring = crop(crop(poly, 1, start), 1, end, -1)
            if east:
                ring = crop(ring, 0, 28.5 if key != 245183837 else 27.1, -1)
            else:
                ring = crop(ring, 0, -11.71)
            if east:
                ob = footprint(col, mats, f'{side} · {key} · {i+1}', ring, b['base'], eave, top,
                               key*10+i, 2)
            else:
                ob = ouest(col, mats, key, i, start, end, b['base'], eave, top, ring)
            if ob:
                ob['Emprise IGN'] = b['id']
    # Le relevé par points complète deux interruptions des parcelles de l'ouest.
    for i, (u, a, b, e, z) in enumerate([(4.995, 234.151, 246.643, 58.28, 63.81),
                                          (3.194, 493.493, 507.328, 51.913, 57.24)]):
        ring = [(u-16, a), (u, a), (u, b), (u-16, b)]
        ouest(col, mats, 126+i, 0, a, b, 32, e, z, ring)


def ouest(col, mats, key, i, a, b, base, eave, top, ring):
    """Les retraits de l'îlot de 193 à 205 m dégagent le clocher.
    Une toiture standard sur toute la largeur de la parcelle le masquerait."""
    g = Batch()
    front = max(p[0] for p in ring)
    if key == 245183621 and i == 0:
        profile = [(4.919, 54.34), (2.18, 54.34), (2.18, 56.893), (-.93, 56.893),
                   (-.93, 59.72), (-2.907, 61.06), (-3.453, top)]
    else:
        front = min(front, 4.696 if a < 260 else 4.821)
        r = 2.273 if a < 270 else 1.874
        profile = [(front, eave), (front-.567, eave+.264),
                   (front-r, eave+(top-eave)*.63), (front-5.62, top)]
    f = Face(g, 0, a)
    edge = [(profile[0][0], base), *profile, (-12, top-.64), (-12, base)]
    f.prism(edge, 0, a-b, 'plaster_light', 'stone')
    for (x, z), (x2, z2) in zip(profile, profile[1:]):
        mat = 'zinc_light' if a < 240 else 'zinc'
        if x != x2:
            g.add([(x+.014, a-.012, z+.03), (x+.014, b+.012, z+.03),
                   (x2+.014, b+.012, z2+.03), (x2+.014, a-.012, z2+.03)], mat)
            for k in range(int((b-a)/.673)):
                y = a+.673*k
                g.beam((x+.036, y, z+.059), (x2+.036, y, z2+.059), .043, 'flashing')
        g.rect(x-.184, a-.055, z-.094, .253, b-a+.11, .143, 'stone')
        g.rect(x-.21, a-.09, z+.038, .304, b-a+.18, .046, 'flashing')
    x = profile[0][0]
    h = eave-.113
    for j in range(3):
        y = h-j*3.476
        g.rect(x-.416, a-.034, y-.296, .533, b-a+.071, .161, 'stone')
        g.rect(x-.47, a-.083, y-.172, .664, b-a+.163, .097, 'limestone')
    if 205 < a < 231:
        grille(Face(g, front-.149, a, pi/2), 0, 0, eave, b-a, .947, ornate=False)
    g.rect(x-.408, a-.143, base, .074, .161, eave-base-.38, 'zinc')
    return put(g, f'Ouest · {key} · {i+1}', mats, col)


def roofs(g):
    # Quelques murs de refend et souches très visibles dans l'enfilade.
    for x, v, z, h, w, n in [(14.913, 219.861, 54.15, 5.579, 2.71, 6),
                            (15.084, 318.381, 52.12, 6.473, 4.913, 6),
                            (14.947, 341.271, 57.14, 2.497, 1.75, 4),
                            (15.17, 369.44, 55.8, 3.717, 2.35, 3),
                            (14.808, 416.51, 54.23, 3.094, 1.718, 2)]:
        g.rect(x, v, z, w, .781, h, 'plaster')
        g.rect(x-.08, v-.051, z+h-.042, w+.16, .876, .113, 'flashing')
        g.rect(x-.035, v-.044, z+h-.131, w+.07, .839, .113, 'limestone')
        for k in range(n):
            a, H = x+.185+(w-.37)*k/(n-1), z+h+.055
            height = .157+.183*abs(sin(v+3.962*k))
            revolution(g, a, v+.364, [(H, .141), (H+.069, .131), (H+height-.034, .094),
                         (H+height, .116), (H+height+.042, .109)], 10, 'terracotta' if k%4 else 'soot')
    # Petites antennes collectives.
    for x, y, z, r in [(14.93, 355.143, 58.892, .422), (17.926, 346.322, 59.184, .367),
                        (15.901, 345.78, 58.654, .281), (17.924, 338.188, 58.94, .391)]:
        g.rect(x-.037, y-.053, z-1.621, .077, .083, 1.677, 'iron')
        ellipsoid(g, (x, y, z), (.894*r, .179*r, r), 'wood', 16, .91, -.743)
        g.beam((x, y, z-r), (x-.119, y-.23, z-.034), .031, 'iron')
    # Toit d'angle sur la rue à la hauteur du décrochement au nord.
    f = Face(g, 14.121, 285.966, -pi/2)
    f.block(0, -.456, 35, 9.672, 8.53, 17.972, 'stone')
    f.moulding(3.043, 6.3, 52.815, [(.129, .151, 'stone'), (.087, .233, 'flashing')], -.817)
    grille(f, 3.064, .074, 53.016, 6.211, .893, mat='zinc_light', ornate=False, step=1.179)
    g.rect(14.599, 277.458, 52.987, 6.412, 6.464, 2.645, 'plaster_light')
    revolution(g, 17.853, 280.726, [(55.596, 4.811), (55.716, 4.803), (57.964, 1.326)],
               4, 'zinc', pi/4)
    for k in range(8):
        s = 2*k/7-1
        g.beam((17.86+s*3.383, 277.353, 55.714), (17.86+s*.948, 279.768, 57.978), .052, 'flashing')
    for i in range(3):
        v = 278.185+i*1.911
        g.rect(14.542, v, 53.14, .094, 1.246, 2.251, 'glass')
        g.rect(14.485, v+.589, 53.141, .097, .082, 2.275, 'wood')


def fittings(g):
    # Consolidation du pignon et potence en fer forgé à l'extrémité des combles.
    f = Face(g, 14.537, 215.335, -pi/2)
    for u in (1.343, 4.69):
        for s in (-1, 1):
            t = u+s*.173
            g.beam(f.p(t, .046, 52.51), f.p(t, .964, 53.163), .039, 'iron')
            g.beam(f.p(t, .973, 53.16), f.p(t, .947, 54.34), .038, 'iron')
            p = [f.p(t, .648+.28*cos(i*pi/20), 52.923+.286*sin(i*pi/20)) for i in range(31)]
            chain(g, p, .031, 'iron')
        f.block(u-.234, .986, 53.029, .461, .664, .114, 'zinc')
    # Potences de réverbères vues de profil, détachées du mur.
    for x, v, h in [(14.58, 242.035, 42.714), (14.645, 259.31, 42.338),
                    (14.096, 282.379, 41.45), (15.023, 308.477, 42.189),
                    (15.312, 332.39, 42.72), (15.31, 346.713, 42.83),
                    (14.278, 411.453, 41.173), (14.669, 431.371, 41.169)]:
        def curve(i):
            t = pi*i/12
            return x-.562+.616*cos(t), v, h+.279*sin(t)
        tube(g, (curve(i) for i in range(13)), .036, 'iron')
        g.rect(x-.098, v-.083, h-.312, .189, .168, .682, 'iron')
        g.beam((x-.068, v, h-.302), (x-.691, v, h+.217), .037, 'iron')
        revolution(g, x-1.177, v, [(h-.186,.243), (h-.16, .238), (h-.043,.161), (h, .091)], 16, 'iron')
        ellipsoid(g, (x-1.177, v, h-.216), (.156, .156, .096), 'globe', 10)
    # Panneaux transversaux et devantures sans texte.
    for x, v, z, w, h in [(14.543, 212.378, 49.587, .756, .992),
                           (15.267, 327.863, 40.531, .935, .683),
                           (14.373, 398.81, 39.928, .651, .647)]:
        for i in [0, h]:
            g.rect(x-w-.214, v-.044, z+i, w+.214, .09, .052, 'iron')
        g.rect(x-w-.186, v-.022, z+.052, w, .054, h-.052, 'stone')
        g.rect(x-w-.161, v-.036, z+h*.674, w-.042, .027, h*.285, 'brick')
        g.rect(x-w-.161, v-.036, z+.088, w-.042, .027, h*.231, 'zinc_dark')
    for v in [302, 328.2, 346.6, 365.3, 415.7, 425.5, 433.61, 460, 488.9, 510.572, 539.5]:
        i = bisect([q[0] for q in SECTIONS], v)
        x = (14.761 if v < 310 else 15.394 if v < 355 else 14.621 if v < 463 else 16.912)
        z = SECTIONS[i-1][1]
        g.rect(x, v-1.883, z-.12, .195, 3.789, 3.396, 'glass_dark')
        for s in [-1, 1]:
            g.rect(x-.029, v+s*1.878, z, .232, .081, 3.348, 'iron')
        g.rect(x-.231, v-1.988, z+3.19, .432, 3.975, .561, 'zinc_dark')


def street(g):
    voie(g)
    def section(v):
        i = min(len(SECTIONS)-1, bisect([q[0] for q in SECTIONS], v))
        a, b = SECTIONS[i-1], SECTIONS[i]
        t = (v-a[0])/(b[0]-a[0])
        return tuple(start+(finish-start)*t for start, finish in zip(a[1:], b[1:]))
    def road(v, k, shift, h=.014):
        z, e, w = section(v)
        return e+(w-e)*k+shift, v, z+h
    def strip(v, length, k, shift, width, mat='mark', h=.014):
        g.add([road(v, k, shift, h), road(v, k, shift+width, h),
               road(v+length, k, shift+width, h), road(v+length, k, shift, h)], mat)
    for v in [273.7, 350.09, 384.26, 451.62, 466.9, 546.8, 567.51]:
        for i in range(7):
            strip(v, 2.98, .5, -2.956+i*.911, .462, h=.031)
        strip(v-.454, .176, .5, -2.744, 5.483, h=.035)
    for v0, end in [(288, 345), (392, 446), (473, 542)]:
        for v in range(v0, end, 3):
            strip(v, .816, 1, -2.226, .094)
            strip(v, .623, 0, 1.723, .085)
        for v in range(v0, end, 17):
            x, y, z = road(v, 1, -.547)
            revolution(g, x, y, [(z-.064, .255), (z+.021, .255)], 16, 'iron')
            revolution(g, x, y, [(z+.021, .199), (z+.027, .208)], 16, 'cement')
            for k in range(6):
                g.rect(x-.154, y+.061*k-.152, z+.019, .345, .032, .029, 'iron')
    for (a, _, _, _), (b, _, _, _) in zip(SECTIONS, SECTIONS[1:]):
        if 355 <= a < 385 or a == 455 or 551 <= a < 566:
            continue
        for sign in (-1, 1):
            k = (1+sign)/2
            strip(a, b-a, k, -sign*.143-.051, .114, 'soot')
            for i in range(1, int((b-a)/1.467)):
                v = a+i*1.467
                strip(v, .026, k, -.041, sign*1.047, 'cement', .147)
            for i in range(1, int((b-a)/4.737)):
                x, y, z = road(a+i*4.737, k, sign*.317, .133)
                revolution(g, x, y, [(z, .067), (z+.775, .047), (z+.841, .068),
                                      (z+.866, .057), (z+.891, .023)], 8, 'iron')
    # Boîtiers, casquettes et lentilles des deux signaux relevés, sans émission.
    for x, v, top in [(15.06, 552.11, 35.95), (13.7, 348.6, 37.4)]:
        for j in range(3):
            z = top-.45+.241*j
            tube(g, [(x, v-.109, z), (x, v-.218, z)], .099, 'iron')
            ellipsoid(g, (x, v-.225, z), (.077, .021, .077), 'glass_dark', 12)
            g.rect(x-.095, v-.297, z+.089, .191, .188, .019, 'iron')


def rue(col, mats, lots):
    buildings(col, mats, lots)
    for make, name in [(roofs, 'Combles, souches et antennes'), (fittings, 'Potences et devantures'),
                       (street, 'Chaussée, bordures et signalisation')]:
        g = Batch()
        make(g)
        put(g, 'Rue Laffitte · '+name, mats, col)
