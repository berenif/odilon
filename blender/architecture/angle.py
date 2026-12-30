"""Pan coupé, couronnement en ardoise et lucarne du boulevard Haussmann.
Le centre de la coiffe est décalé par rapport au milieu du pan coupé.
"""
from math import cos, pi, sin, tau
from random import Random

from coeur import revolution
from elements import Face, ashlar, balcony, ellipsoid, grille, put, slate, tube, window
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


def radius(z):
    t = min(1., max(0., (z-61.405)/4.783))
    return 3.057 - .135*t - .525*t**2 - .981*t**3


def slate_cap(g):
    f = pan(g)
    rng = Random(496153285)
    # Pureau décalé d'une demi-ardoise à chaque rang. La courbure se lit
    # aussi dans la diminution du nombre d'ardoises en allant vers l'épi.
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
            # Une épaisseur d'ardoise à la rive du recouvrement. Le chanfrein
            # reste dans la face et ne projette pas un deuxième ressaut.
            step = rng.uniform(.0035, .005)
            j1, j2 = spot(a, z, step), spot(b, z, step)
            p, q = spot(a, z+h), spot(b, z+h)
            tone = rng.uniform(.776, 1.108)
            # Un dépôt étroit sous l'ardoise supérieure reste lisible
            # même quand son ombre portée est plus fine qu'un pixel.
            band = .097+.025*sin(17.37*k+3.221*j)
            slate(g, (j1, j2), (p, q), (spot(a, z, -.001), spot(b, z, -.001)), tone, band)
            # Petit joint de tête.
            gap = .004/radius(z)
            g.add([j1, p, spot(a+gap, z+h, .0003), spot(a+gap, z, step+.0003)], 'slate', .51)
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
                           (67.736, .114), (67.738, .036)], 96, 'epi')
    revolution(g, *AXE, [(67.731, .047), (67.76, .058), (67.799, .031)], 16, 'iron')


def shell(f, u, d, z):
    """Conque sculptée dans le tympan, avec godrons et bordure de feuillage."""
    # L'écoinçon vient au contact de l'archivolte. Les enroulements
    # latéraux naissent du même lit de pierre que la coquille centrale.
    field = [(u+1.052*cos(a), z+.49+.509*sin(a))
             for a in (tau*i/64 for i in range(64))]
    f.prism(field, d+.028, d-.157, 'carved', 'stone')
    prev = None
    for i in range(19):
        t = i/18
        edge = []
        for j in range(109):
            a = (j/108-.5)*2.841
            flute = (.5+.5*cos(9*tau*(j/108-.5)))**.68
            r = (.017+.967*t)*(.912+.083*t**4*flute)
            relief = .136+.068*flute*t+.023*t**7-.087*sin(t*pi)
            edge.append(f.p(u+.892*r*sin(a), d+relief, z+r*cos(a)))
        if prev:
            for j in range(108):
                f.g.add([prev[j], edge[j], edge[j+1], prev[j+1]], 'stone', .83+.11*cos((j+.5)*pi/6))
        prev = edge
    for j in range(108):
        x, y = prev[j:j+2]
        f.g.add([x, y, (y[0]-.23*f.s, y[1]+.23*f.c, y[2]),
                 (x[0]-.23*f.s, x[1]+.23*f.c, x[2])], 'carved')
    for k in (-1, 1):
        for a, b, scale in ((.481, .088, .158), (.847, .376, .198)):
            tube(f.g, [f.p(u+k*(a+scale*t*cos(6.7*t)), d+.119+.041*t, z+b+scale*t*sin(6.7*t))
                       for t in (i/28 for i in range(29))], .032, 'carved')
        for i in range(6):
            leaf(f, u+k*(.159+.137*i), d+.111, z-.134+.014*i*i, .192+.016*i)
        for i in range(8):
            a = .127+.174*i
            leaf(f, u+k*.907*cos(a), d+.117, z+.442+.467*sin(a), .208+.042*cos(i))
        f.line([(u+k*(.079+.039*i), z-.066+.159*(i/15)**3) for i in range(17)],
               d+.157, .043, 'stone')
    ellipsoid(f.g, f.p(u, d+.094, z-.052), (.176, .081, .134), 'stone', 24, .93, f.angle)
    leaf(f, u, d+.107, z-.242, .263)


def leaf(f, u, d, h, size=.26):
    """Trois lobes à nervure bombée qui se recourbent sur le tailloir."""
    for k in (-1, 0, 1):
        prev = None
        for i in range(11):
            t = i/10
            a = u+k*size*(.063+.351*t**1.49)
            b = h+size*((1.062-.198*abs(k))*t-.216*t**7)
            depth = d+size*(.237*t*t+.168*t**6)
            w = size*(.038+.209*sin(pi*t)**.62)
            row = [f.p(a+j*w/3, depth+size*(.067*(1-abs(j)/3)-.021*abs(j)),
                       b-j*k*w*.087) for j in range(-3, 4)]
            if prev:
                for j in range(6):
                    f.g.add([prev[j], prev[j+1], row[j+1], row[j]], 'stone' if not k else 'carved')
            prev = row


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
    shell(f, c, d+.016, 63.237)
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
    revolution(f.g, u, v, pts, 36, 'column')
    for k in range(9):
        a = tau*k/9
        ff = Face(f.g, u, v, a)
        leaf(ff, 0, .214, top-.447, .24)
    f.moulding(x-.283, .566, top-.16, [(.073, .477, 'stone'),
                                         (.092, .498, 'limestone', .036)], -.158)


def balcon_angle(f, c, z, floor):
    """Les dalles et les lisses suivent le même arc en plan."""
    stone = floor == 1
    wide = floor in (1, 4)
    a = 1.967 if wide else 1.532
    projection = .589 if wide else .197
    sag = .217 if wide else .112
    def depth(u):
        return projection+sag*(1-(u/a)**2)
    def at(u, level, offset=0):
        return f.p(c+u, depth(u)+offset, z+level)
    def course(low, high, lip, back, mat, over=0):
        last = None
        for i in range(33):
            u = (a+over)*(i/16-1)
            d = depth(u)+lip
            edge = d-back if back else -.102
            row = [f.p(c+u, v, z+h) for v, h in
                   [(edge, low), (d, low), (d, high), (edge, high)]]
            if last:
                for j in range(4):
                    f.g.add([last[j-1], row[j-1], row[j], last[j]], mat)
            else:
                f.g.add(row[::-1], mat)
            last = row
        f.g.add(last, mat)
    course(-.179, -.049, .022, 0, 'stone', .057)
    course(-.079, -.018, .059, 0, 'limestone', .076)
    course(-.018, .008, .041, 0, 'flashing', .064)
    if wide:
        course(-.327, -.169, -.038, 0, 'stone', .021)
        course(-.372, -.324, -.089, 0, 'carved')
        for k in (-1, 1):
            u = c+k*1.713
            f.moulding(u-.152, .304, z-.829,
                       [(.09, .118, 'carved'), (.147, .207, 'stone', .014),
                        (.152, .314, 'stone', .054), (.134, .474, 'limestone', .09)])
            leaf(f, u, .209, z-.837, .321)
    if stone:
        course(.004, .128, .002, .227, 'stone')
        course(.638, .759, .031, .262, 'stone', .053)
        course(.752, .793, .043, .295, 'limestone', .058)
        # Vase renflé au-dessous de la gorge. La tablette couvre les collets.
        for j in range(-7, 8):
            x, y, _ = at(j*.236, 0, -.107)
            revolution(f.g, x, y, [(z+h, r) for h, r in (
                (.117, .096), (.184, .098), (.213, .072), (.227, .066),
                (.249, .077), (.318, .094), (.372, .089), (.474, .056),
                (.513, .052), (.543, .066), (.561, .062), (.591, .084),
                (.609, .094), (.651, .096))], 24, 'stone')
        for k in (-1, 1):
            f.block(c+k*(a-.087)-.104, projection, z, .208, projection+.054, .788, 'stone')
        return
    high = floor in (0, 4)
    h = .938 if high else .538
    def bar(x, y, t):
        f.g.beam(at(x, .033), at(y, h), t, 'iron')
    def ring(x, y, rx, ry, t):
        strip = [at(x+rx*cos(tau*i/24), y+ry*sin(tau*i/24), .009) for i in range(25)]
        tube(f.g, strip, t, 'iron', n=6)
    for level, t in ((.046, .032), (.126, .017), (h-.074, .018), (h, .044)):
        course(level, level+t, .009, .049 if t < .04 else .062, 'iron')
    for k in (-1, 1):
        for level in (.046, h-.074, h):
            f.block(c+k*a-.017, projection, z+level, .034, projection+.023, .036, 'iron')
        for i in range(1, round(projection/.113)):
            f.block(c+k*a-.013, .113*i, z+.042, .026, .026, h, 'iron')
    n = 12 if floor == 0 else 14 if high else 8
    for i in range(n+1):
        x = a*(2*i/n-1)
        bar(x, x, .041 if i in (0, n, n//2) else .024)
        if i == n:
            break
        mid, r = x+a/n, a/n
        if high:
            bar(mid, mid, .014)
            for level in (.192, h-.143):
                ring(mid, level, .059, .053, .009)
            for k in (-1, 1):
                tube(f.g, [at(mid+k*r*(.739-.491*sin(pi*j/10)), .228+j*(h-.416)/10)
                           for j in range(11)], .009, 'iron', n=6)
        else:
            ring(mid, .288, r*.854, .162, .012)
            ring(mid, .288, r*.615, .123, .009)
            for k in (-1, 1):
                ring(mid+k*.118, .096, .033, .033, .008)
                ring(mid+k*.118, h-.035, .031, .029, .008)
    if high:
        ring(0, .471, .211, .256, .019)
        ring(0, .471, .155, .205, .012)
        for k in (-1, 1):
            for top in (-1, 1):
                tube(f.g, [at(k*(.226+.031*t*cos(t)), .475+top*(.167+.039*t*sin(t)), .035)
                           for t in (j*.167 for j in range(31))], .013, 'iron', n=7)
        ellipsoid(f.g, at(0, .474, .025), (.089, .044, .124), 'iron', 16, .846, f.angle)


def cartouche(f, c, z, oval=False):
    """Rosace et guirlandes, ou écusson ovale sous le grand balcon."""
    if oval:
        ellipsoid(f.g, f.p(c, .127, z), (.469, .088, .183), 'limestone', 36, .917, f.angle)
        f.oval(c, .173, z, .489, .194, .065, 'stone', 36)
    else:
        for i in range(9):
            a = i*tau/9
            ellipsoid(f.g, f.p(c+.141*cos(a), .133, z+.107*sin(a)),
                      (.082, .062, .074), 'carved', 16, .948, f.angle)
        ellipsoid(f.g, f.p(c, .184, z), (.105, .081, .104), 'stone', 20, .98, f.angle)
    for k in (-1, 1):
        start = .47 if oval else .183
        for i in range(12):
            t = i/11
            x = c+k*(start+(.997-start)*t)
            y = z-.089*sin(pi*t)+.06*t
            leaf(f, x, .106, y-.059, .123+.044*sin(pi*t))
        leaf(f, c+k*1.052, .085, z-.155, .261)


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
                   division=.807, mullions=0 if off else 1, tone=1.09-.065*j, transom='glass_dark')
            f.block(x-w*.5-.029, .061, top-.007, w+.058, .29, .062, 'stone')
            edge = x+w/2
        ashlar(f, edge, x0+width, base, top, wall)
        if j < 5:
            balcon_angle(f, center, base, j)
        if j in (0, 2):
            f.moulding(x0, width, top+.082, [(.068, .088, 'stone'), (.039, .124, 'limestone'),
                                               (.101, .081, 'stone'), (.048, .156, 'carved')])
            for s in (-1, 1):
                leaf(f, center+s*1.25, .156, top+.362, .377)
        if j in (3, 5):
            cartouche(f, center, top+.271, oval=j == 5)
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


def capucine(f, x):
    """Petite baie cintrée, deux ouvrants blancs sous un chapeau de zinc."""
    z, spring, r = 62.863, 64.076, .594
    width = 2*r
    # Le brisis s'écarte suffisamment pour que la face des vitrages
    # reste devant la couverture, même en bas du tableau.
    f.block(x-r-.154, -.249, z-.088, width+.308, 1.117, spring-z+.097, 'zinc_dark')
    shape = [(x+r*cos(a), spring+r*sin(a)) for a in (pi*i/28 for i in range(29))]
    f.prism(shape, -.188, -1.383, 'glass_dark', 'zinc')
    f.arch(x, spring, r-.033, r-.033, -.136, -.206, .069, 'wood', 28)
    f.arch(x, spring, r+.036, r+.036, -.082, -1.406, .141, 'zinc', 28)
    f.arch(x, spring, r+.155, r+.155, -.029, -.181, .048, 'flashing', 28)
    f.panel(x-r, -.188, z, width, spring-z, 'glass_dark')
    for k in (-1, 1):
        f.block(x+k*r-.036, -.137, z, .072, .077, spring-z, 'wood')
        f.block(x+k*(r+.099)-.067, -.083, z, .134, .487, spring-z, 'zinc')
    f.block(x-.042, -.115, z, .084, .081, spring+r-z, 'wood')
    f.block(x-r-.194, -.053, z-.09, width+.388, .783, .102, 'flashing')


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
        a, b = (0, length-3.1) if cote == 0 else (3.238, length)
        # Brisis en ardoise, terrasson et ligne d'égout.
        p = [(0, 61.415), (-1.185, 65.666), (-1.196, 65.821),
             (-1.352, 66.088), (-5.85, 66.365), (-10.07, 65.624), (-11.6, 60.832)]
        if not cote:
            p = [(0, 60.91), (-1.16, 61.026), (-3.504, 64.333), (-6.22, 65.123), (-9.45, 61.3)]
        for k, ((x, z), (x1, z1)) in enumerate(zip(p, p[1:])):
            g.add([f.p(a, x, z), f.p(b, x, z), f.p(b, x1, z1), f.p(a, x1, z1)],
                  'zinc_dark' if k == 0 and cote else 'zinc')
            if k == 2 and cote:
                for i in range(1, int((b-a)/.646)):
                    u = a+i*.646
                    g.beam(f.p(u, x+.024, z), f.p(u, x1+.024, z1), .044, 'flashing')
        for u in ((b,) if cote else (a, b)):
            g.add([f.p(u, x, z) for x, z in p], 'zinc')
        if cote:
            # La noue suit le galbe de la rotonde, jusqu'au terrasson
            # en retrait. La rive du boulevard reste derrière les ardoises.
            def hip(d, z):
                return AXE[0]+radius(z)*.915, AXE[1]-1.221-d, z
            for i, ((d, z), (s, h)) in enumerate(zip(p, p[1:])):
                cuts = 39 if i == 0 else 1
                prev = hip(d, z), f.p(a, d, z)
                for j in range(1, cuts+1):
                    u, v = d+(s-d)*j/cuts, z+(h-z)*j/cuts
                    end = hip(u, v), f.p(a, u, v)
                    g.add([*prev, *end[::-1]], 'zinc_dark' if i == 0 else 'zinc')
                    if j < cuts:
                        g.beam(*end, .009, 'slate', .612)
                        g.beam(end[1], f.p(b, u, v), .008, 'slate', .612)
                    prev = end
            g.add([hip(d, z) for d, z in p[1:]], 'zinc')
            for i in range(1, nb):
                capucine(f, dx*i)
            f.block(0, .104, 61.289, length, .138, .111, 'zinc_dark')
            f.block(0, .134, 61.391, length, .171, .039, 'flashing')
            g.beam(hip(*p[0]), f.p(a, 0, 61.415), .072, 'flashing')
            f.moulding(a, b-a, 65.903, [(.337, -1.13, 'zinc'), (.181, -1.087, 'zinc_light'),
                       (.051, -1.043, 'flashing')], -1.864)
            grille(f, a, -1.248, 66.452, b-a, .971, ornate=False, mat='zinc_light', step=.382)
            gable = Face(g, *f.p(1.612, -4.497, 0)[:2], -1.107)
            gable.moulding(0, 3.634, 65.64, [(.556, .039, 'zinc'), (.218, .103, 'zinc_light'),
                           (.056, .147, 'flashing')], -.421)
            grille(gable, 0, .022, 66.453, 3.634, .971, ornate=False, mat='zinc_light', step=.39)
            for v in (.318, .627):
                gable.block(0, .023, 66.451+v, 3.634, .04, .028, 'zinc')
        else:
            # Deux petits capots de zinc en berceau vus presque de profil.
            for x in (4.528, 9.619):
                curve = [(x+.762*cos(pi*j/32), 60.897+.811*sin(pi*j/32)) for j in range(33)]
                f.prism(curve, .388, -.827, 'carved', 'zinc_light')
                f.line(curve, .393, .037, 'iron')
                for j in (6, 12, 19, 26):
                    u, h = curve[j]
                    g.beam(f.p(u, .391, h+.008), f.p(u, -.817, h+.008), .017, 'zinc')
    g.rect(18.47, 171.23, SOL, 26.199, 22.39, 61-SOL, 'plaster')


def angle(col, mats):
    # Dépôts au pied des jouées et sur la pierre sculptée. La géométrie
    # donne seule les ombres du cintre et du larmier sur la fenêtre.
    luc = weathered(mats, crust('Lucarne', [
        (60.60, .12), (60.83, .31), (60.94, .17), (61.19, .035),
        (62.28, 0), (62.86, .16), (63.41, .299), (63.66, .176),
        (64.19, .397), (64.41, .09), (64.65, .063)], [
        (-1.681, 60.953, .491, .741, 1.032), (1.589, 60.942, .617, .394, .921),
        (-1.095, 62.398, .217, .421, .495), (1.115, 62.241, .191, .612, .343),
        (-1.971, 61.435, .478, .359, .574), (1.902, 61.318, .307, .361, .421),
        (.511, 64.056, .78, .44, .481)], AXE, BIAS, .216))
    stone = weathered(mats, crust('Angle du boulevard', [
        (45., 0), (50.74, .19), (51.16, .08), (53.48, .17), (53.86, .38), (54.11, .13),
        (54.67, .421), (55.083, .551), (55.38, .111), (56.71, .032), (57.17, .216),
        (57.53, .05), (59.48, .034), (60.344, .52), (60.761, .117), (61., .11)]))
    for build, name in [(slate_cap, 'Ardoises et épi en zinc'), (lucarne, 'Lucarne à coquille'),
                        (front, 'Pan coupé et balcons'), (ailes, 'Ailes sur rue')]:
        g = Batch()
        build(g)
        put(g, 'Haussmann · '+name, luc if build is lucarne else stone, col)
