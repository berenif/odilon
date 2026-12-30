"""Les deux rives de la rue et la chaussée. Chaque façade reste éditable."""
from bisect import bisect
from math import cos, pi, sin, tau
from random import Random

from camera import curvature
from coeur import revolution
from elements import Face, balcony, chain, ellipsoid, grille, letters, put, tube, window
from immeuble import Batch, building
from plantations import bush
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
    245183865: [(226.21, 238.14, 53.42, 58.57)],
    245183864: [(238.14, 265.06, 52.862, 55.674)],
    2496153245: [(277.986, 297.41, 53.63, 58.18), (297.41, 312.11, 53.06, 54.83)],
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

# Rue Laffitte, en remontant du pan coupé. Les garde-corps isolés sous
# les croisées et les balcons filants ne se prolongent pas d'une maison
# à l'autre. Les indices négatifs comptent à partir du dernier étage.
ELEVATIONS = {
    245183553: dict(wall='limestone', balconies=(), pitch=2.67, shutters=False),
    245183575: dict(wall='plaster_light', balconies=(), pitch=2.751, width=1.147,
                    shutters='ivory', ornament=False, dormers=False),
    245183828: dict(wall='plaster_light', balconies=(), pitch=2.74, width=1.205,
                    shutters=False, ornament=False, corbels=True, dormers=False),
    245183865: dict(wall='plaster_light', balconies=(), pitch=2.983, width=1.22,
                    shutters=False, ornament=True, corbels=True, dormers=False),
    245183864: dict(wall='limestone', balconies=(), pitch=3.046, width=1.186,
                    shutters='ivory', dormers=False),
    2496153245: dict(wall='plaster_light', balconies=(), ornament=False, shutters=False),
    245183819: dict(wall='limestone', balconies=(2,), pitch=2.759, shutters=False),
    245183833: dict(wall='plaster', balconies=(), shutters='ivory'),
    245183821: dict(wall='plaster_light', balconies=(-1,), shutters=False),
    245183837: dict(wall='limestone', balconies=(2,), shutters=False, corbels=True)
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


def footprint(col, mats, name, ring, base, eave, top, seed, detail, **options):
    if not ring:
        return
    ob = building(name, ring, base, top-base, detail, seed, mats, col, eave=eave, **options)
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
            if key == 2496153245 and i == 0:
                ob = pillet(col, mats, b['base'], eave, top)
            elif east:
                # Ces souches sont relevées individuellement dans roofs().
                aligned = key in {245183553, 245183575, 245183828, 245183865, 245183864}
                measured = aligned or key in {245183819, 245183833,
                                   245183821, 245183837, 245190055, 245190078}
                ob = footprint(col, mats, f'{side} · {key} · {i+1}', ring, b['base'], eave, top,
                               key*10+i, 2, stacks=not measured,
                               covering='zinc_light' if key in {245183833, 245183821} else None,
                               ridge_angle=-pi/2 if aligned else None,
                               elevation=dict(pipe='limestone', **ELEVATIONS[key])
                               if key in ELEVATIONS else None)
            else:
                ob = ouest(col, mats, key, i, start, end, b['base'], eave, top, ring)
            if ob:
                ob['Emprise IGN'] = b['id']
    # Le relevé par points complète deux interruptions des parcelles de l'ouest.
    for i, (u, a, b, e, z) in enumerate([(4.995, 234.151, 246.643, 58.28, 63.81),
                                          (3.194, 493.493, 507.328, 51.913, 57.24)]):
        ring = [(u-16, a), (u, a), (u, b), (u-16, b)]
        ouest(col, mats, 126+i, 0, a, b, 32, e, z, ring)


def pillet(col, mats, base, eave, top):
    """Angle de la rue Pillet-Will. La terrasse claire passe devant le
    volume vitré en retrait. La rive en zinc est plus basse côté rue."""
    g = Batch()
    front, side = 277.972, 13.563
    f = Face(g, side, front)
    # Le rez-de-chaussée se retourne sous un cadre clair à pan coupé.
    # Les jouées montent jusqu'à la dalle plutôt qu'au pied du comble.
    g.rect(side+.44, front+.49, base, 14.461, 19.052, eave-base-.167, 'plaster_light')
    for wall, length, count in [(f, 14.889, 6), (Face(g, side, 291.269, -pi/2), 13.297, 5)]:
        pitch = length/count
        for j in range(5):
            step = (eave-base)/5
            z = base+j*step
            wall.block(0, .014, z, length, .679, .428, 'plaster_light')
            wall.block(0, .045, z+step-.502, length, .702, .506, 'limestone')
            for i in range(count):
                a = i*pitch
                # La travée vitrée de l'angle s'arrête sous le large
                # trumeau de l'attique. Au-dessus, seul le retour est percé.
                if i == 0 and j >= 2 and wall is f:
                    if j == 3:
                        wall.block(a, .019, z+.423, .766, .648, step-.92, 'plaster_light')
                        wall.block(a+1.328, .019, z+.423, pitch-1.328, .648, step-.92, 'plaster_light')
                        wall.block(a+.766, .019, z+.423, .562, .648, 47.912-z-.423, 'plaster_light')
                        window(wall, a+1.047, 47.912, .562, z+step-.497-47.912,
                               recess=.193, pane='glass', frame='shutter', division=0, mullions=1)
                    else:
                        wall.block(a, .019, z+.423, pitch, .648, step-.92, 'plaster_light')
                    continue
                gap = .873 if i == 0 and wall is f else .471 if i == 0 else .293
                wall.block(a, .019, z+.423, gap, .648, step-.92, 'plaster_light')
                wall.block(a+pitch-.296, .019, z+.423, .296, .648, step-.92, 'plaster_light')
                window(wall, a+(gap+pitch-.296)*.5, z+.447, pitch-gap-.296, step-.974,
                       recess=.187, frame='iron', pane='glass', division=.776, mullions=0,
                       blind=.39 if (i, j) in [(2, 3), (3, 3), (1, 1)] else 0)
        wall.block(0, .134, eave-.201, length+.059, .741, .229, 'limestone')
        wall.block(0, .158, eave+.016, length+.087, .322, .047, 'flashing')
        # Cinq lisses fines thermolaquées et potelets discrets, sans barreaux.
        n = round(length/1.53)
        for i in range(n+1):
            wall.block(i*length/n-.019, .042, eave+.055, .038, .064, .917, 'wood')
        for i in range(5):
            wall.block(0, .079, eave+.186+i*.194, length, .086, .039 if i < 4 else .06, 'wood')
    # L'encadrement étroit et sa tablette restent visibles entre les
    # balcons de la maison voisine et le retour de l'attique.
    f.moulding(.014, 2.094, 49.919, [(.261, .103, 'stone'), (.131, .184, 'limestone'),
               (.091, .299, 'stone'), (.047, .332, 'flashing')])
    f.block(.106, .089, 44.358, .321, .397, 5.593, 'limestone')
    f.block(.166, .138, 46.587, .194, .115, 3.327, 'stone')
    f.block(.068, .132, 46.421, 1.418, .389, .169, 'limestone')
    g.rect(side-.016, front-.025, eave-.107, 14.972, 19.46, .156, 'zinc')
    g.rect(14.295, 278.636, eave+.044, 13.383, 17.594, 55.788-eave, 'plaster_light')
    for i in range(3):
        y = 279.24+2.056*i
        g.rect(14.266, y, eave+.118, .068, 1.278, 1.913, 'glass')
        g.rect(14.236, y+.593, eave+.12, .081, .085, 1.916, 'wood')
    # La croupe en zinc est visible au-dessus de la terrasse depuis le balcon.
    x, y = 14.133, 278.392
    g.rect(x, y, 55.713, 13.677, 18.076, .136, 'flashing')
    g.rect(x-.019, y-.022, 55.784, 13.72, 18.127, .054, 'zinc')
    a, b, c, d = (x, y, 55.85), (27.851, y, 55.85), (27.851, 296.46, 55.85), (x, 296.46, 55.85)
    l, r = (16.728, 281.201, top), (24.676, 281.201, top)
    shapes = [(a, b, r, l), (d, a, l), (c, d, l, r), (b, c, r)]
    for i, face in enumerate(shapes):
        g.add(face, 'zinc_blanc' if i == 0 else 'zinc')
        g.beam(face[1], face[2], .092, 'flashing')
    g.beam(l, r, .131, 'flashing')
    for i in range(22):
        a = x+.39+i*.609
        g.beam((a, y, 55.854), (max(l[0], min(r[0], a)), l[1], top+.017), .036, 'flashing')
    ob = put(g, 'Est · 2496153245 · 1', mats, col)
    ob['Égout · m NGF'], ob['Faîte · m NGF'] = eave, top
    return ob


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


def souche(g, x, y, foot, top, w, pots, wall='plaster', close=False):
    """Conduits groupés. Un conduit bouché laisse une dalle au lieu d'un mitron."""
    rng = Random(round(x*312+y*401))
    t = rng.uniform(.476, .738)
    tint = rng.uniform(.72, .971)
    g.rect(x, y, foot, w, t, top-foot-.093, wall, tint)
    # Couronne, larmier, solin relevé et contre-solin.
    g.rect(x-.023, y-.032, top-.22, w+.046, t+.064, .127, wall, .613)
    g.rect(x-.067, y-.067, top-.102, w+.134, t+.134, .105, 'zinc_dark')
    # Les coulures s'élargissent directement sous la couronne et se
    # resserrent au droit d'un angle. Elles suivent le parement du conduit.
    drip = Random(round(y*731+x*151))
    corner = drip.choice([0, 1])
    length = min(top-foot-.346, drip.uniform(.493, 1.383))
    for face, size in [(Face(g, x, y), w), (Face(g, x, y+t, -pi/2), t)]:
        edge = []
        for i in range(19):
            u = i/18
            width = size*abs(u-corner)
            fall = (.041+length/(1+(width/.186)**2))*drip.uniform(.629, 1.174)
            edge.append((size*u, fall))
        prev = None
        for j in range(6):
            v = j/5
            band = [face.p(a, .003, top-.219-v*h) for a, h in edge]
            if prev:
                for k in range(18):
                    face.g.add([band[k], band[k+1], prev[k+1], prev[k]], wall,
                               tint*(1-.59*(1-v)**1.318)*drip.uniform(.946, 1.012))
            prev = band
    if close:
        g.rect(x-.071, y-.071, top-.025, w+.142, t+.142, .032, 'flashing')
        g.rect(x-.04, y-.044, foot, w+.08, t+.088, .579, 'zinc')
        g.rect(x-.046, y-.054, foot+.551, w+.092, t+.108, .047, 'flashing')
        a = x+.066 if rng.random() < .5 else x+w-.095
        g.rect(a, y-.019, foot+.569, .027, .027, top-foot-.727, 'iron')
        g.rect(a-.031, y-.034, top-.31, .092, .035, .126, 'iron')
    for k, h in enumerate(pots):
        u = x+w*(k+.5)/len(pots)+rng.uniform(-.041, .041)
        v = y+t*.5+rng.uniform(-.061, .061)
        if h == 0:
            g.rect(u-.125, v-.125, top, .25, .25, .043, 'cement')
            continue
        mat = 'soot' if h < 0 else rng.choice(['terracotta', 'terracotta', 'brick'])
        h = abs(h)
        r = rng.uniform(.099, .134)
        n = 16 if close else 8
        revolution(g, u, v, [(top, r*1.14), (top+.043, r*1.11), (top+h-.062, r*.82),
                             (top+h-.056, r), (top+h, r), (top+h, r*.74)], n, mat)
        revolution(g, u, v, [(top+h, r*.74), (top+h-.108, r*.67), (top+h-.108, .001)], n, 'soot')
        if close and h > .421:
            for dx in (-.092, .092):
                g.rect(u+dx-.012, v-.02, top+h-.014, .024, .04, .109, 'iron')
            revolution(g, u, v, [(top+h+.089, .162), (top+h+.105, .162),
                                 (top+h+.153, .003)], 16, 'zinc_dark')


def parabole(g, x, y, z, r, angle, foot=None):
    # Réflecteur embouti, bord ourlé et tête de réception au foyer.
    f = Face(g, x, y, angle)
    def point(a, b, d):
        return f.p(a, d*.861-b*.509, z+b*.861+d*.509)
    prev = None
    for radius, d in ((.002, 0), (.29, .017), (.61, .065), (.87, .126), (1, .162), (1, .117)):
        loop = [point(r*radius*cos(j*tau/32), r*radius*sin(j*tau/32), r*d) for j in range(32)]
        if prev:
            for i in range(32):
                g.add([prev[i-1], loop[i-1], loop[i], prev[i]], 'wood' if d != .117 else 'zinc_light')
        prev = loop
    low = z-1.71 if foot is None else foot
    f.block(-.036, -.073, low, .072, .073, z-low+.078, 'zinc')
    f.block(-.064, .017, z-.041, .128, .163, .082, 'iron')
    head = point(0, -.414*r, 1.063*r)
    g.beam(point(0, -.956*r, .116*r), head, .024, 'zinc')
    g.beam(head, point(0, -.306*r, .85*r), .066, 'iron')


# Les pieds passent sous le versant le plus bas traversé par la souche.
SOUCHES = [
        (14.548, 210.337, 54.53, 60.149, 1.016, [.29, .207, 0], 'cement'),
        (14.913, 219.861, 53.01, 59.348, 2.71, [.218, .369, 0, -.26, .328, .29], 'plaster'),
        (15.164, 318.381, 52.12, 58.57, 4.833, [0, -.22, .39, .291, 0, .35, -.189, .427, .284, .32], 'stone'),
        (15.319, 341.271, 56.03, 59.481, 1.443, [.241, -.331, -.342, 0], 'plaster'),
        (15.17, 369.44, 55.8, 59.517, 2.35, [.223, .233, 0, .418, -.209, 0], 'cement'),
        (14.808, 416.51, 54.23, 57.324, 1.718, [-.189, .316, 0, .235], 'plaster_light'),
        (18.489, 372.28, 54.207, 59.943, 1.82, [0, .491, -.28, .218], 'brick'),
        (18.125, 431.73, 55.513, 58.621, 2.946, [.294, .391, -.301, 0, .27, 0, .414], 'plaster')]
PARABOLES = [(17.084, 353.553, 59.438, .411, .257, 56.071),
             (17.926, 346.322, 59.184, .347, -.69, 56.364),
             (18.394, 345.78, 59.129, .266, -.482, 56.912)]


def roofs(g):
    for row in SOUCHES:
        souche(g, *row, close=True)
    for row in PARABOLES:
        parabole(g, *row)
    # Solin rabattu autour du premier conduit et retrait végétalisé de la rive.
    g.beam((14.51, 210.303, 56.581), (15.64, 210.303, 57.289), .082, 'flashing')
    g.rect(14.481, 207.36, 54.415, .399, 3.285, .31, 'carved')
    rng = Random(21365)
    for y, h, r in [(207.742, .369, .346), (208.567, .251, .337), (209.17, .421, .448)]:
        bush(g, rng, (14.521, y, 54.739+h*.6), (r, .673, h), 733, 'ivy', .032, 1.321)
    # Court brisis en retrait du pignon clair. Les lucarnes présentent
    # leur joue noire et la saillie claire du larmier, vues en enfilade.
    f = Face(g, 14.471, 238.14, -pi/2)
    for x, w, top in [(1.48, 1.519, 55.879), (4.363, 1.439, 55.842),
                      (7.402, 1.487, 55.868), (10.383, 1.514, 55.921)]:
        f.block(x-w*.5-.103, -.103, 53.699, w+.206, 1.551, top-53.699, 'zinc_dark')
        window(f, x, 53.833, w, top-53.906, pane='glass_dark', recess=.081,
               lining='zinc_light', division=.747)
        f.block(x-w*.5-.158, .157, top-.013, w+.316, 1.874, .117, 'zinc')
        f.block(x-w*.5-.169, .182, top+.057, w+.338, 1.912, .034, 'flashing')
    f.block(0, .146, 53.661, 11.904, .397, .068, 'zinc')
    f.block(0, .146, 53.606, 11.904, .542, .074, 'limestone')
    # Entre le balcon et la rue Pillet-Will le brisis est plus court.
    # Une balustrade de pierre s'arrête à la jouée de la première lucarne.
    f = Face(g, 14.569, 262.621, -pi/2)
    for i, (x, w, upper) in enumerate([(1.51, 1.428, 54.638), (5.97, 1.273, 54.682),
                                       (11.94, 1.317, 54.772), (19.87, 1.496, 54.864)]):
        lining = 'zinc' if i == 3 else 'zinc_dark'
        f.block(x-w*.5-.141, -.099, 52.854, w+.282, 1.654, upper-52.854, lining)
        window(f, x, 52.99, w, upper-53.028, pane='glass_dark', recess=.083,
               lining=lining, division=.78, blind=.59 if i == 0 else 0)
        f.block(x-w*.5-.31, .128, upper-.033, w+.62, 1.91, .095, 'zinc')
        f.block(x-w*.5-.326, .145, upper+.059, w+.652, 1.938, .029, 'flashing')
    balcony(f, .189, 51.851, 23.592, .674, stone=True, h=1.023, brackets=False)
    f.moulding(.102, 23.758, 51.426, [(.145, .317, 'stone'), (.138, .524, 'limestone')])
    balcony(f, 1.921, 47.886, 21.807, .492, ornate=False, h=1.012)


def fittings(g):
    # La travée au-dessus des persiennes reçoit seule une dalle saillante.
    balcony(Face(g, 14.537, 218.014, -pi/2), 4.836, 45.137, 4.176, .527,
            ornate=True, h=.84)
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
    # Le panneau de location du cliché de 2010 est perpendiculaire au mur.
    for x, v, z, w, h in [(14.543, 212.378, 49.502, .741, 1.341),
                           (15.267, 327.863, 40.531, .935, .683),
                           (14.373, 398.81, 39.928, .651, .647)]:
        for i in [0, h]:
            g.rect(x-w-.214, v-.044, z+i, w+.214, .09, .052, 'iron')
        g.rect(x-w-.186, v-.022, z+.052, w, .054, h-.052, 'stone')
        if v < 220:
            g.rect(x-w-.161, v-.036, z+h*.507, w-.042, .027, h*.47, 'flower', 1.39)
            g.rect(x-w-.161, v-.036, z+.072, w-.042, .027, h*.455, 'zinc_dark')
            g.rect(x-w-.067, v-.042, z+.321, w-.239, .018, .379, 'wood')
            letters(g, 'A LOUER', (x-w-.126, v-.042, z+h*.794), .243, .648)
            letters(g, 'BUREAUX', (x-w-.051, v-.042, z+h*.626), .154, .753)
        else:
            g.rect(x-w-.161, v-.036, z+h*.617, w-.042, .027, h*.344, 'terracotta')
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
