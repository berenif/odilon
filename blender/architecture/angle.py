"""Pan coupé, couronnement en ardoise et lucarne du boulevard Haussmann.
Le centre de la coiffe est décalé par rapport au milieu du pan coupé.
"""
from math import cos, pi, sin, tau
from random import Random

from coeur import revolution
from elements import Face, ashlar, balcony, ellipsoid, grille, put, window
from immeuble import Batch
from patine import crust, weathered

AXE = 17.68, 170.52
BIAS = -pi/4
SOL = 34.52
TABLE = [(57.35, 59.90), (54.24, 56.57), (50.97, 53.26), (47.74, 50.03),
         (44.40, 46.96), (40.88, 43.55), (35.12, 39.96)]


def pan(g, d=0):
    root = Face(g, *AXE, BIAS)
    return Face(g, *root.p(0, d, 0)[:2], BIAS)


def slate_cap(g):
    f = pan(g)
    rng = Random(496153285)
    # Pureau décalé d'une demi-ardoise à chaque rang. La courbure se lit
    # aussi dans la diminution du nombre d'ardoises en allant vers l'épi.
    def radius(z):
        t = min(1., max(0., (z-61.405)/4.783))
        return 3.057 - .135*t - .525*t**2 - .981*t**3

    def spot(a, z, offset=0):
        r = radius(z)+offset
        return f.p(r*sin(a), r*cos(a), z)

    h = (66.188-61.405)/46
    for j in range(46):
        z = 61.405+h*j
        n = 2*round(pi*radius(z)/.188)
        delta = tau/n
        for k in range(n):
            angle = delta*(k+.5*(j % 2))
            if (cos(angle) > 0 and abs(radius(z)*sin(angle)-.21) < 1.055
                    and 61.0 < z < 63.18):
                continue
            a, b = angle-delta*.50, angle+delta*.50
            step = rng.uniform(.009, .014)
            j1, j2 = spot(a, z, step), spot(b, z, step)
            p, q = spot(a, z+h), spot(b, z+h)
            g.add([j1, j2, q, p], 'slate', rng.uniform(.794, 1.101))
            g.add([j2, j1, spot(a, z, -.004), spot(b, z, -.004)], 'slate', .83)
            # Petit joint de tête.
            g.add([j1, p, spot(a+.003, z+h, .001), spot(a+.003, z, step+.001)], 'slate', .56)
    # Interruption de la corniche sous la fenêtre, à la différence de l'épi.
    for mat, section in [
        ('stone', [(60.74, 3.06), (61.19, 3.06), (61.215, 3.19), (61.279, 3.2),
                   (61.301, 3.051), (61.42, 3.074)]),
        ('flashing', [(61.323, 3.06), (61.336, 3.146), (61.377, 3.154),
                      (61.394, 3.173), (61.433, 3.172), (61.448, 3.069)])
    ]:
        for i in range(7, 92):
            a, b = i*tau/96, (i+1)*tau/96
            for (z, r), (h1, r1) in zip(section, section[1:]):
                g.add([f.p(r*sin(a), r*cos(a), z), f.p(r*sin(b), r*cos(b), z),
                       f.p(r1*sin(b), r1*cos(b), h1), f.p(r1*sin(a), r1*cos(a), h1)], mat)
    revolution(g, *AXE, [(66.158, 1.457), (66.195, 1.462), (66.215, 1.355),
                           (66.354, 1.291), (66.366, 1.435), (66.535, 1.401),
                           (66.566, 1.237), (66.575, 1.163), (66.644, 1.163),
                           (66.675, 1.214), (66.718, 1.21), (66.75, 1.087),
                           (66.797, 1.018), (66.904, .99), (67.056, .967),
                           (67.086, 1.066), (67.247, 1.02), (67.261, .986),
                           (67.32, .94), (67.345, .991), (67.375, .982),
                           (67.48, .793), (67.592, .596), (67.703, .305),
                           (67.736, .114), (67.738, .036)], 96, 'zinc_light')
    revolution(g, *AXE, [(67.731, .047), (67.76, .058), (67.799, .031)], 16, 'iron')


def shell(f, u, d, z, size):
    """Coquille en éventail avec côtes bombées et lobes, non plaquée sur la baie."""
    for k in range(-5, 6):
        a = k*.243
        prev = None
        for i in range(10):
            ring = []
            t = i/9
            r = (.068 + (.817-.016*abs(k))*t)*size
            h = (.133-.068*t+.061*sin(t*2.983))*size
            for j in range(7):
                b = a+.268*(j/6-.5)
                r1 = r + .067*t**5*size*sin(pi*j/6)
                height = h+(.043+.046*t)*size*sin(pi*j/6)
                ring.append(f.p(u+1.074*r1*sin(b), d+height, z+r1*cos(b)))
            if prev:
                for j in range(6):
                    f.g.add([prev[j], prev[j+1], ring[j+1], ring[j]], 'stone', .99)
            prev = ring
        f.oval(u+.841*size*sin(a), d+.103*size, z+.796*size*cos(a),
               .098*size, .116*size, .043*size, 'carved', 12)
    for k in [-1, 1]:
        f.line([(u+k*size*(.32+.215*t*cos(t)), z+size*(.101+.14*t*sin(t)))
                for t in (i*.082 for i in range(36))], d+.153*size, .063*size, 'carved')
    ellipsoid(f.g, f.p(u, d+.17*size, z+.03*size), (.139*size, .12*size, .224*size),
              'carved', 12, 1.045, f.angle)


def leaf(f, u, d, h, size=.26):
    for k in [-1, 0, 1]:
        a = u+.339*k*size
        f.line([(a, h), (a-.174*k*size, h+.16*size), (a+.28*k*size, h+.61*size)],
               d+.026, .112*size, 'stone')
        ellipsoid(f.g, f.p(a+.108*k*size, d, h+.64*size),
                  (.19*size, .26*size, .42*size), 'carved', 8, 1.025, f.angle)
    ellipsoid(f.g, f.p(u, d+.08*size, h), (.153*size, .181*size, .2*size),
              'stone', 8, 1.01, f.angle)


def lucarne(g):
    f = pan(g)
    c, d, spring = .216, 3.125, 63.586
    w = 1.474
    window(pan(g, d), c, 61.144, w, 1.811, recess=.322, pane='glass_green',
           tone=1.193, division=0, mullions=0)
    # La traverse de l'imposte est plus mince que la rencontre des deux
    # ouvrants. La vitre passe derrière ces bois et le linteau de pierre.
    f.block(c-w/2, d-.269, 62.418, w, .054, .028, 'wood')
    f.block(c-.068, d-.255, 61.147, .136, .074, 1.801, 'wood')
    f.block(c-.016, d-.237, 61.156, .032, .027, 1.771, 'wood', .81)
    f.block(c-w/2, d, 60.8, w, .532, .252)
    for k in (-1, 1):
        a = c + k*w*.5
        u = a + min(0, k*.577)
        f.block(u, d, 60.771, .577, 1.476, 2.837)
        # Épaulements convexes au raccord avec l'entablement.
        rib = [(1.267, 60.81), (2.016, 60.81), (2.016, 61.479)]
        rib += [(1.969-.656*cos(t), 62.052-.573*sin(t))
                for t in (pi/2-j*pi/24 for j in range(13))]
        rib += [(1.267, 62.052)]
        f.prism([(c+k*x, z) for x, z in rib][::k], d-.016, 1.87, 'stone')
        f.line([(c+k*x, z+.015) for x, z in rib[2:-1]], d, .038, 'flashing')
        f.moulding(c+k*1.93-.21, .42, 60.79,
                   [(.615, 3.161, 'carved'), (.076, 3.258, 'stone', .046),
                    (.074, 3.181, 'stone'), (.054, 3.128, 'carved', -.051),
                    (.041, 3.161, 'flashing', -.046)], back=2.683)
        x = c+k*1.126
        f.block(x-.176, d+.029, 62.826, .352, .19, .611)
        for t in [-.114, 0, .114]:
            f.block(x+t-.023, d+.065, 62.863, .046, .072, .488, 'limestone')
        f.moulding(x-.194, .388, 63.362,
                   [(.072, d+.076, 'carved', .03), (.088, d+.116, 'stone', .083),
                    (.066, d+.168, 'stone', .119)], back=2.69)
        for i, size in enumerate([.183, .28, .292]):
            leaf(f, x, d+.079, 62.199+.215*i, size)
    f.block(c-.786, d+.006, 62.952, 1.572, 1.217, .64)
    # La masse du tympan et la peau de zinc passent réellement au-dessus du verre.
    profile = [(c+1.391*cos(pi*j/48), spring+.818*sin(pi*j/48)) for j in range(49)]
    f.prism(profile, d-.02, 1.676, 'carved')
    for radius, rise, t, depth, mat in [
        (1.355, .737, .078, 3.239, 'stone'), (1.419, .801, .036, 3.208, 'carved'),
        (1.454, .836, .155, 3.302, 'stone'), (1.605, .987, .024, 3.347, 'flashing')
    ]:
        f.arch(c, spring, radius, rise, depth, 1.927, t, mat, n=48)
    for ang in (.276, .838, 1.523, 2.25, 2.868):
        x, h = c+1.639*cos(ang), spring+1.02*sin(ang)
        g.beam(f.p(x, 2.301, h), f.p(x, 3.306, h), .026, 'flashing')
    shell(f, c, d+.023, 63.117, 1.094)
    for k in (-1, 1):
        x = c+k*.768
        f.line([(x+k*.216*cos(i*pi/16), 63.428+.166*sin(i*pi/16))
                for i in range(32)], d+.193, .065, 'stone')
        f.line([(c+k*(.08+.042*i), 62.943+.19*(i/15)**3)
                for i in range(17)], d+.14, .067, 'carved')
        for a in range(4):
            u, z = c+k*(.342+.166*a), 63.798-.082*a
            leaf(f, u, d+.114, z, .218)
        for j in range(3):
            leaf(f, c+k*(.451+.167*j), d+.064, 63.062+.068*j, .256)
    # Lisse fine et anneaux du garde-corps.
    for t in (.0, .185):
        f.block(c-.846, d+.119, 61.125+t, 1.692, .042, .027, 'iron')
    for i in [-2, -1, 1, 2]:
        f.oval(c+.386*i, d+.093, 61.227, .066, .078, .019, 'iron')
    for k in (-1, 1):
        f.block(c+k*.833-.013, d+.123, 61.122, .026, .135, .215, 'iron')


def pillar(f, x, z, top):
    u, v, _ = f.p(x, .157, z)
    pts = [(z, .282), (z+.12, .295), (z+.168, .254), (z+.213, .278), (z+.263, .276),
           (z+.299, .221), (z+.357, .213), (top-.561, .191), (top-.521, .216),
           (top-.488, .216), (top-.46, .191), (top-.162, .271)]
    revolution(f.g, u, v, pts, 20, 'column')
    for k in range(9):
        a = tau*k/9
        ff = Face(f.g, u, v, a)
        leaf(ff, 0, .214, top-.447, .24)
    f.moulding(x-.283, .566, top-.16, [(.073, .477, 'stone'),
                                         (.092, .498, 'limestone', .036)], -.158)


def front(g):
    f = pan(g, 2.994)
    x0, width = -1.623, 5.216
    for j, (base, top) in enumerate(TABLE):
        till = TABLE[j-1][0] if j else 60.855
        wall = 'stone' if j <= 3 else 'limestone'
        ashlar(f, x0, x0+width, top, till, wall, .54, 1.22)
        edge = x0
        center = .326
        for off, w in [(-1.078, .506), (0, 1.362), (1.078, .506)]:
            x = center+off
            ashlar(f, edge, x-w/2, base, top, wall)
            window(f, x, base+.042, w, top-base-.036, recess=.233, pane='glass_green',
                   division=.807, mullions=0 if off else 1, tone=1.09-.065*j)
            f.block(x-w*.5-.029, .061, top-.007, w+.058, .29, .062, 'stone')
            edge = x+w/2
        ashlar(f, edge, x0+width, base, top, wall)
        if j != 6:
            balcony(f, center-1.566, base, 3.132, .605 if j in (1, 4) else .261,
                    stone=j == 1, h=.809 if j == 1 else .955 if not j else .586,
                    brackets=j in (1, 3, 4))
        if j in (0, 2, 3):
            f.moulding(x0, width, top+.082, [(.068, .088, 'stone'), (.039, .124, 'limestone'),
                                               (.101, .081, 'stone'), (.048, .156, 'carved')])
            for s in (-1, 1):
                leaf(f, center+s*1.25, .156, top+.362, .377)
            if j:
                shell(f, center, .091, top+.271, .481)
    for x in (-1.409, 2.036):
        pillar(f, x, 55.013, 60.456)
        for h in (47.84, 51.08):
            pillar(f, x, h, h+2.886)
        f.moulding(x-.251, .502, 54.111, [(.147, .619, 'stone', .072), (.593, .482, 'stone'),
                                             (.121, .548, 'stone', .03), (.041, .576, 'flashing', .043)])
    f.moulding(x0, width, 60.417, [(.108, .246, 'stone', .027), (.052, .286, 'carved', .092),
                                     (.146, .389, 'limestone', .119), (.053, .421, 'flashing', .138)])
    f.block(x0, 0, SOL, width, 1.04, .60)
    # Fond d'étage à distance des tableaux.
    f.block(x0, -.68, SOL, width, 2.2, 60.83-SOL)


def ailes(g):
    """Deux façades sur rue, dont le retour est vu en forte perspective."""
    for cote, f, length, nb in [
        (0, Face(g, 14.41, 193.67, -pi/2), 24.12, 8),
        (1, Face(g, 17.985, 165.834), 29.44, 9)
    ]:
        dx = length/nb
        f.block(0, -.49, SOL, length, 8, 60.79-SOL)
        f.block(0, 0, SOL, length, .66, .605)
        for j, (base, top) in enumerate(TABLE):
            tack = TABLE[j-1][0] if j else 60.78
            f.block(0, 0, top, length, .56, tack-top)
            for i in range(nb):
                x = (i+.5)*dx
                w = 1.722 if i%4 in [1, 2] else 1.498
                f.block(x-dx/2, 0, base, (dx-w)/2, .61, top-base)
                f.block(x+w/2, 0, base, (dx-w)/2, .61, top-base)
                window(f, x, base+.041, w, top-base-.04, recess=.18,
                       pane='glass_green' if (i+j)%3 else 'glass', tone=.783+.082*((i+j)%5),
                       division=.82, blind=.48 if i == 2 and j == 1 else 0)
                if j in (0, 2, 3) and i not in (0, nb-1):
                    balcony(f, x-w*.61, base, w*1.22, .29, h=.64,
                            ornate=cote == 0 and i > 5, brackets=False)
                if j == 0 and (i < 3 or i >= nb-3):
                    pillar(f, x+dx*.389, 55.037, 60.442)
            f.moulding(-.07, length+.14, top+.017,
                       [(.149, .105, 'stone'), (.06, .201, 'limestone')])
            if j in (1, 4):
                balcony(f, -.04, base, length+.08, .58, stone=j == 1,
                        ornate=False, h=.751)
                f.block(-.036, .416, base-.412, length+.072, .6, .264, 'stone')
        f.moulding(-.16, length+.32, 60.401,
                   [(.225, .24, 'stone'), (.074, .338, 'limestone'),
                    (.113, .415, 'stone'), (.042, .452, 'flashing')])
        f.block(0, 0, 60.843, length, 7.8, .574)
        f.block(0, .098, 61.31, length, .423, .108, 'flashing')
        a, b = (0, length-3.1) if cote == 0 else (1.765, length)
        # Brisis en ardoise, terrasson et ligne d'égout.
        p = [(0, 61.415), (-1.185, 65.666), (-1.196, 65.821),
             (-1.352, 66.088), (-5.85, 66.365), (-10.07, 65.624), (-11.6, 60.832)]
        if not cote:
            p = [(0, 60.91), (-1.16, 61.026), (-3.504, 64.333), (-6.22, 65.123), (-9.45, 61.3)]
        for k, ((x, z), (x1, z1)) in enumerate(zip(p, p[1:])):
            g.add([f.p(a, x, z), f.p(b, x, z), f.p(b, x1, z1), f.p(a, x1, z1)],
                  'zinc_dark' if k == 0 and cote else 'zinc')
            if k in (0, 2) and cote:
                for i in range(1, int((b-a)/.646)):
                    u = a+i*.646
                    g.beam(f.p(u, x+.024, z), f.p(u, x1+.024, z1), .044, 'flashing')
        for u in (a, b):
            g.add([f.p(u, x, z) for x, z in p], 'zinc')
        if cote:
            for i in range(1, nb):
                x = i*dx
                f.block(x-.889, -.095, 61.41, 1.778, 1.705, 2.27, 'zinc_dark')
                window(f, x, 61.582, 1.366, 1.906, recess=.078, frame='iron',
                       pane='glass', sill='zinc', lining='zinc')
                f.moulding(x-.978, 1.956, 63.626, [(.16, .164, 'zinc'),
                           (.076, .267, 'flashing', .101)], -1.537)
            f.moulding(a, b-a, 65.623, [(.159, -1.08, 'zinc'), (.095, -1.006, 'flashing')], -1.74)
            grille(f, a, -1.294, 65.933, b-a, .879, ornate=False, mat='zinc_light', step=.465)
        else:
            for j in range(2, 5):
                x = b-j*1.307
                f.prism([(x-.32, 60.885), (x, 61.872), (x+.32, 60.885)][::-1],
                        .328, -1.686, 'carved', 'zinc')
    g.rect(18.47, 171.23, SOL, 26.199, 22.39, 61-SOL, 'plaster')


def angle(col, mats):
    # Dépôts au pied des jouées et sur la pierre sculptée. La géométrie
    # donne seule les ombres du cintre et du larmier sur la fenêtre.
    luc = weathered(mats, crust('Lucarne', [
        (60.60, .12), (60.83, .31), (60.94, .17), (61.19, .035),
        (62.28, 0), (62.86, .16), (63.41, .299), (63.66, .176),
        (64.19, .397), (64.41, .09), (64.65, .063)], [
        (-1.68, 60.874, .589, .953, 1.24), (1.683, 60.901, .637, .542, 1.16),
        (-1.095, 62.398, .217, .421, .514), (1.115, 62.46, .259, .406, .533),
        (-1.971, 61.435, .478, .359, .772), (1.933, 61.447, .416, .251, .736),
        (.511, 64.056, .78, .44, .481)], AXE, BIAS, .216))
    stone = weathered(mats, crust('Angle du boulevard', [
        (45., 0), (50.74, .19), (51.16, .08), (53.48, .17), (53.86, .38), (54.11, .13),
        (54.67, .421), (55.083, .46), (55.38, .08), (56.71, .032), (57.17, .216),
        (57.53, .05), (59.48, .034), (60.344, .52), (60.761, .117), (61., .11)]))
    for build, name in [(slate_cap, 'Ardoises et épi en zinc'), (lucarne, 'Lucarne à coquille'),
                        (front, 'Pan coupé et balcons'), (ailes, 'Ailes sur rue')]:
        g = Batch()
        build(g)
        put(g, 'Haussmann · '+name, luc if build is lucarne else stone, col)
