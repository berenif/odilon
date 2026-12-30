"""Notre-Dame-de-Lorette. Emprise 245190217, toiture 54,22 m, clocher levé séparément."""
from math import cos, pi, sin, tau

from coeur import revolution
from elements import Face, ashlar, ellipsoid, put
from immeuble import Batch
from patine import crust, weathered
from rue import combles
from sculptures import inscription, ornaments, sculptures

AXE = 10.64
FRONT = 584.00


def nef(g, ring):
    # L'emprise porte aussi le chevet semi-circulaire. En déduire le soubassement
    # de la nef et laisser le porche ouvert jusqu'au nu de la façade.
    base = [(u, v) for u, v in ring if v > 588.7]
    for i, (x, y) in enumerate(base):
        a, b = base[i-1]
        g.add([(a, b, 33), (x, y, 33), (x, y, 45.5), (a, b, 45.5)], 'stone')
    g.add([(x, y, 45.5) for x, y in base], 'zinc')
    x = AXE
    g.rect(x-12.31, 589.26, 45.42, 24.62, 48, 2.24, 'limestone')
    g.rect(x-7.82, 588.9, 45.46, 15.64, 51.8, 4.99, 'limestone')
    combles(g, [(x-8.33, 50.33), (x-8.33, 50.75), (x, 54.22),
                (x+8.33, 50.75), (x+8.33, 50.33)], 587.88, 644.05, 'stone', 'zinc')
    for s in (-1, 1):
        for j in range(77):
            y = 587.9+j*.73
            g.beam((x, y, 54.239), (x+s*8.34, y, 50.77), .036, 'flashing')
        g.rect(x+s*8.28-.11, 587.88, 50.43, .22, 56.15, .31, 'flashing')
        for u, top in [(8.8, 49.05), (12.7, 46.18)]:
            g.rect(x+s*u-.095, 589.12 if u < 10 else 591.94, 44.65,
                   .19, 46.5, top-44.65, 'stone')
    # Les marches et le mur réel se prolongent derrière les colonnes.
    for j in range(8):
        g.rect(x-7.77, 579.38+j*.43, 33.44, 15.54, 10.2-j*.43, .27+.21*j, 'stone')
    back = Face(g, x, 588.97)
    ashlar(back, -7.5, 7.5, 35.18, 48.16, 'limestone', .64, 1.67)
    for u in (-8.58, -4.17, 0, 4.17, 8.58):
        width = 3.04 if u == 0 else 2.32
        h = 7.95 if u == 0 else 6.63
        l = u-width/2
        back.block(l, .084, 35.16, width, .17, h, 'oak')
        for s in (-1, 1):
            back.block(u+s*(width*.5+.2)-.21, .3, 35.18, .42, .62, h, 'stone')
            for j in range(5):
                back.block(u+s*width*.247-width*.199, .139, 35.46+h*j/5,
                           width*.398, .067, h/5-.36, 'oak', .67+.044*j)
        back.block(l-.49, .49, 35.15+h, width+.98, .72, .29, 'stone')
        back.block(l-.33, .23, 35.42+h, width+.66, .52, .47, 'limestone')
    for k in (-1, 1):
        back.block(k*6.06-.73, .43, 35.2, 1.46, .71, 12.94, 'stone')
    for i in range(-4, 5):
        back.block(i*1.633-.063, 5.76, 47.96, .126, 5.85, .23, 'stone')
    for j in range(6):
        back.block(-6.54, j*1.13+.09, 47.94, 13.08, .15, .24, 'stone')


def colonne(g, x, y):
    # Tambours, galbe, corbeille du chapiteau et tailloir. La largeur de la
    # base ressort devant le fût au niveau du repère de la photographie.
    g.rect(x-.952, y-.952, 35.18, 1.904, 1.904, .22, 'stone')
    revolution(g, x, y, [(35.34, .954), (35.4, .976), (35.48, .941), (35.52, .831),
                          (35.58, .814), (35.64, .925), (35.73, .906), (35.82, .751),
                          (35.95, .733), (36.06, .676)], 48, 'limestone')
    shaft = [(36.05, .668), (36.55, .673), (38.47, .664), (40.42, .645),
             (42.54, .619), (44.62, .593), (46.36, .572)]
    for j, ((a, ra), (b, rb)) in enumerate(zip(shaft, shaft[1:])):
        revolution(g, x, y, [(a-.001, ra-.017), (a+.015, ra), (b-.015, rb), (b, rb-.014)],
                   56, 'column')
    revolution(g, x, y, [(46.33, .58), (46.4, .657), (46.5, .664), (46.53, .58),
                          (47.16, .645), (47.54, .81), (47.69, .885), (47.78, .91)], 36, 'carved')
    for k in range(2):
        for j in range(12):
            a = tau*(j+.5*k)/12
            rings = []
            for z, w, radius in [(0, .04, .6), (.22, .185, .67), (.44, .127, .71),
                                 (.61, .093, .80), (.52, .02, .87)]:
                r = radius+.09*k
                p = (x+r*cos(a), y+r*sin(a), 46.51+.355*k+z)
                rings.append([(p[0]-sin(a)*s*w+(1-abs(s))*.045*cos(a),
                               p[1]+cos(a)*s*w+(1-abs(s))*.045*sin(a), p[2]) for s in (-1, 0, 1)])
            for q, t in zip(rings, rings[1:]):
                for i in (0, 1):
                    g.add([q[i], q[i+1], t[i+1], t[i]], 'carved')
    for i in range(4):
        a = i*pi/2
        f = Face(g, x, y, a)
        for hand in (-1, 1):
            f.line(((hand*(.73+.24*(1-t/33)*cos(.335*t)), 47.53+.24*(1-t/33)*sin(.335*t))
                    for t in range(32)), .819, .092, 'carved')
            f.line([(hand*.34, 46.83), (hand*.48, 47.2), (hand*.76, 47.49)], .71, .163, 'carved')
    for z, w, h in [(47.73, 1.87, .125), (47.85, 2.037, .103), (47.95, 2.124, .165)]:
        g.rect(x-w/2, y-w/2, z, w, w, h, 'limestone')


def relief(g):
    sculptures(g, AXE)

def fronton(g):
    f = Face(g, AXE, 582.84)
    inscription(f)
    ornaments(f)
    f.moulding(-7.117, 14.234, 48.07, [
        (.155, .073, 'limestone'), (.182, .095, 'stone'), (.213, .121, 'stone'),
        (.285, .178, 'limestone'), (.115, .234, 'stone'), (1.096, .151, 'carved'),
        (.136, .22, 'limestone'), (.252, .32, 'stone', .16), (.076, .471, 'limestone', .32),
        (.184, .492, 'limestone', .414), (.115, .57, 'stone', .48),
        (.123, .66, 'flashing', .56)], back=-6.66)
    for n in range(33):
        f.block(-7.315+n*.452, .416, 50.484, .179, .294, .172, 'carved')
    f.prism([(-7.695, 50.89), (7.695, 50.89), (0, 54.47)], -.062, -6.75, 'tympanum', 'zinc')
    for k in (-1, 1):
        for z, d, w, m in [(53.613, .242, .171, 'stone'), (53.79, .273, .128, 'limestone'),
                            (53.973, .429, .262, 'stone'), (54.206, .533, .204, 'limestone'),
                            (54.406, .62, .152, 'stone'), (54.568, .723, .086, 'flashing')]:
            span = (z-51.093)*2.21
            f.line([(0, z), (k*span, 51.093)], d, w, m)
            a, b = f.p(0, d, z), f.p(k*span, d, 51.093)
            g.add([a, b, f.p(k*span, -.107, 51.093), f.p(0, -.107, z)], m)


def clocher(g):
    x, y = AXE, 641.45
    f = Face(g, x, 637.54)
    # L'arc de baie est percé dans le nu du clocher et fermé par un treillis.
    g.rect(x-3.52, 637.992, 49.24, 7.04, 7.066, 17.34, 'stone')
    f.block(-3.64, 0, 50.27, 7.28, .81, 7.838, 'stone')
    f.moulding(-3.85, 7.7, 54.59, [(.35, .29, 'stone'), (.135, .37, 'limestone'),
                                   (.25, .458, 'stone'), (.084, .502, 'flashing')], -.73)
    bottom, z, r = 58.1, 63.335, 1.635
    for s in (-1, 1):
        a = -3.2 if s == -1 else r
        ashlar(f, a, a+3.2-r, bottom, 66.32, 'stone', .55, 1.333)
        f.block(s*2.636-.416, .123, 56.78, .832, .66, 8.587, 'limestone')
        f.block(s*2.636-.47, .184, 57.76, .94, .74, .22, 'carved')
        f.block(s*2.636-.48, .205, 65.12, .96, .739, .186, 'stone')
    for j in range(32):
        def arc(i):
            return r*cos(i*pi/32), z+r*sin(i*pi/32)
        a, b = arc(j), arc(j+1)
        f.prism([b, a, (a[0], 66.4), (b[0], 66.4)], -.009, -.59, 'stone')
    from coeur import arch
    arch(g, x, 637.88, bottom, r*2, z+r-bottom, surface='grille')
    f.arch(0, z, r, r, .17, -.35, .207)
    f.arch(0, z, r+.218, r+.218, .24, -.04, .095, 'limestone')
    for s in (-1, 1):
        f.block(s*(r+.099)-.109, .171, bottom, .217, .58, z-bottom, 'stone')
        f.block(s*(r+.12)-.183, .265, z-.164, .366, .663, .17, 'limestone')
    # Trois panneaux en largeur avec croix de Saint-André et anneaux.
    for j in range(7):
        for i in (-1, 0, 1):
            a, b = i*1.065, 58.607+j*1.007
            if a*a+max(0, b-z)**2 < (r-.351)**2:
                f.oval(a, -.254, b, .421, .406, .073, 'bronze', 20)
                f.block(a-.541, -.23, b-.506, .041, .118, 1.014, 'bronze')
                f.block(a-.535, -.23, b-.511, 1.07, .117, .04, 'bronze')
                for k in (-1, 1):
                    f.line([(a-.53, b-.5*k), (a+.53, b+.5*k)], -.218, .044, 'bronze')
    for j in range(13):
        a = j*pi/12
        f.line([(0, z+.751), (r*cos(a), z+r*sin(a))], -.237, .049, 'bronze')
    f.oval(0, -.18, z+.752, .347, .338, .092, 'bronze', 20)
    for z, w, h in [(65.38, 6.53, .11), (65.52, 6.663, .468),
                     (66, 6.86, .393), (66.404, 7.07, .24), (66.644, 7.426, .212),
                     (66.854, 7.748, .14), (67, 7.888, .145)]:
        g.rect(x-w/2, y-w/2, z, w, w, h, 'limestone')
    for j in range(11):
        f.block(-3.24+j*.624, .21, 66.283, .162, 1.2, .245, 'stone')
    revolution(g, x, y, [(67.13, 5.555), (67.393, 5.545), (68.768, .627)], 4, 'zinc', pi/4)
    for k in range(-5, 6):
        g.beam((x+k*.705, y-3.86, 67.42), (x+k*.071, y-.414, 68.78), .044, 'flashing')
    revolution(g, x, y, [(68.758, .58), (68.91, .563), (69.01, .31), (69.48, .248)], 18, 'patina')
    ellipsoid(g, (x, y, 69.802), (.472, .472, .478), 'patina', 22)


def church(col, mats, church_data, ring):
    assert church_data['id'].endswith('245190217') and church_data['top'] == 54.22
    mats = weathered(mats, crust('Lorette', [
        (34., .14), (35.32, .42), (35.99, .195), (37., .032), (43., .012),
        (46.04, .142), (46.418, .426), (47.63, .666), (47.92, .48),
        (48.52, .452), (49.78, .64), (50.38, .47), (50.968, .368),
        (51.23, .438), (53.35, .29), (54.44, .177), (55.19, .36), (55.68, .11),
        (57.89, .246), (58.391, .116), (62.64, .037), (65.18, .133),
        (66.49, .396), (66.941, .265), (67.122, .16)]))
    g = Batch()
    nef(g, ring)
    body = put(g, 'Nef, marches et entrée en retrait', mats, col)
    body['IGN'] = church_data['id']
    body['Toit principal · m NGF'] = 54.22
    for j, offset in enumerate((-6.14, -2.05, 2.05, 6.14)):
        g = Batch()
        colonne(g, AXE+offset, FRONT)
        put(g, f'Portique · colonne corinthienne {j+1}', mats, col)
    for build, name in [(fronton, 'Entablement et fronton'), (relief, 'Tympan et trois vertus'),
                        (clocher, 'Clocher · baie, treillis et boule de cuivre')]:
        g = Batch()
        build(g)
        ob = put(g, name, mats, col)
    ob['Relevé ponctuel MNS · m NGF'] = 70.18
    ob['Sommet du nuage HD · m NGF'] = 70.28
