"""Pavillons et attiques de l'îlot situé au sud du boulevard Haussmann."""
from math import atan2, cos, dist, pi, sin
from random import Random

from elements import Face, ashlar, chain, grille, letters, put, window
from immeuble import Batch
from patine import crust, weathered
from quartier import id_ign


def bureau(f, index, z):
    """Plusieurs baies d'un bureau partagent le même rideau et son orientation."""
    room = Random(round(f.x*199+f.y*451+z*541)+index//2)
    bay = Random(round(f.x*307+f.y*797+z*919)+index)
    fabric = room.choice(('wood', 'wood', 'shutter'))
    angle = room.uniform(.016, .047)
    # Une pièce ouverte se lit aussi dans les reflets. Laisser une baie
    # dégagée ou relever entièrement le store côté passage d'une pièce.
    level = room.uniform(-.247, .972)
    if bay.random() < .28:
        level = 0 if level > .17 else bay.uniform(.453, .937)
    drop = min(.972, max(0., level+bay.uniform(-.065, .065)))
    external = bay.uniform(.162, .797) if room.random() < .137 and bay.random() < .79 else 0
    return fabric, angle, drop, external


def drum(f, x, z, h, width, deep, mat, shade):
    # Section de pilastre à arêtes coupées.
    c, t = width/2, width*.157
    profile = [(-c, -.21), (c, -.21), (c, deep-t), (c-t, deep),
               (-c+t, deep), (-c, deep-t)]
    low, high = [[f.p(x+dx, d, k) for dx, d in profile] for k in (z, z+h)]
    f.g.add(low, mat, shade)
    f.g.add(high[::-1], mat, shade)
    for i in range(len(profile)):
        f.g.add([low[i], low[i-1], high[i-1], high[i]], mat, shade)


def pilaster(f, x, motif=True):
    # Lits de pierre, bagues et abaque en léger porte-à-faux.
    z0 = 40.2
    for i in range(13):
        h = (57.197-z0)/13
        drum(f, x, z0+i*h, h-.005, .914, .491, 'limestone', .923+.046*sin(i+6*x))
    drum(f, x, 57.19, .035, .939, .507, 'stone', .81)
    drum(f, x, 57.225, .128, .963, .519, 'limestone', .96)
    drum(f, x, 57.353, 1.493, .923, .488, 'limestone', 1)
    drum(f, x, 58.846, .068, .981, .523, 'carved', 1)
    drum(f, x, 58.914, .119, 1.073, .566, 'stone', 1)
    drum(f, x, 59.033, .144, 1.246, .657, 'limestone', 1)
    drum(f, x, 59.177, .082, 1.309, .745, 'stone', 1)
    for i in range(7):
        a = x+(i-3)*.131
        f.line([(a-.068, 59.094), (a, 59.006), (a+.068, 59.094)], .657, .038, 'stone')
    if motif:
        for i in range(5):
            for k in [-1, 1]:
                a = x+.046*k
                z = 57.405+.246*i
                f.line([(a, z), (a+.052*k, z+.128), (a+.192*k, z+.239)], .49, .063, 'stone')
                f.line([(a+.18*k, z+.133), (a+.259*k, z+.273)], .51, .042, 'stone')


def colonnade(f, length, n):
    span = length/n
    # Arrêter les doublages avant le retour d'équerre de la façade. Sinon
    # ils traversent les vitres des premières travées de la face adjacente.
    f.block(.77, -.62, 34.42, length-1.54, 1.454, 25.136)
    f.block(0, 0, 34.42, length, .76, 4.1)
    for i in range(n):
        x = (i+.5)*span
        for j in range(5):
            z, h = 38.5+4*j, 3.281
            width = span-1.11 if j else span-.77
            f.block(x-span/2, 0, z, (span-width)/2, .703 if i else .32, h)
            f.block(x+width/2, 0, z, (span-width)/2, .703 if i<n-1 else .32, h)
            shade = bureau(f, i, z)
            window(f, x, z+.056, width, h-.052, recess=.31,
                   frame='shutter', pane='glass_office', division=.76, blind=shade[3])
            glazing(f, x, z+.056, width, h-.052, shade, recess=.31)
            ashlar(f, x-span*.5, x+span*.5, z+h, z+4, 'stone', .738, span*.5)
            if j:
                f.block(x-span*.5, .156, z-.165, span, .483, .132, 'limestone')
                f.block(x-span*.5, .215, z-.056, span, .381, .101, 'stone')
                f.block(x-span*.5, .232, z+.023, span, .375, .027, 'flashing')
    for i in range(n+1):
        pilaster(f, i*span, f.s < -.5 and i < n)
    f.block(0, -.003, 58.481, length, .608, 1.005)


def glazing(f, x, z, w, h, shade, *, tall=False, recess=.227):
    """Joints, doubles ouvrants, poignées et stores derrière la baie de l’attique."""
    l, r = x-w*.5, x+w*.5
    depth = recess
    # Fond en retrait. On perçoit les lames des stores à travers le premier verre.
    cloth, slope, drop, exterior = shade
    f.panel(l, -depth-.211, z, w, h, 'grille')
    f.block(l, -depth-.011, z+h-.093, w, .196, .093, 'zinc_dark')
    f.block(l, -depth-.012, z, w, .201, .09, 'wood', .711)
    for edge in (l, r-.034):
        f.block(edge, -depth-.019, z, .034, .191, h, 'stone')
    for a in (l+.072, x+.043):
        width = w/2-.115
        f.block(a, .073-depth, z+.076, .012, .023, h-.152, 'iron')
        f.block(a+width-.012, .073-depth, z+.076, .012, .023, h-.152, 'iron')
        for b in (z+.073, z+h-.086):
            f.block(a, .076-depth, b, width, .027, .014, 'iron')
    if not tall:
        f.block(x+.047, -depth-.019, z+.87, .026, .035, .126, 'iron')
        f.block(x+.048, -depth-.044, z+.958, .087, .032, .02, 'zinc', .67)
    length = h*drop
    if (exterior and not tall) or length <= .025:
        return
    d = -depth-.085
    f.block(l+.028, d, z+h-length, w-.056, .087, .035, 'shutter')
    for j in range(int(length/.054)):
        y = z+h-length+.035+.054*j
        f.g.add([f.p(l+.035, d-.005, y), f.p(r-.035, d-.005, y),
                 f.p(r-.035, d-.059, y+slope), f.p(l+.035, d-.059, y+slope)], cloth, .917)
    for u in (l+.163, r-.163):
        f.block(u, d-.002, z+h-length, .009, .008, length, 'iron')


def office(f, length, n, z, h, width, cols=1, tall=False):
    """Retours et tableaux des bureaux derrière la corniche."""
    delta = length/n
    b = f.block
    for i in range(n):
        x, l = (i+.5)*delta, i*delta
        shade = 1+.067*sin(36.8+x)
        b(l, 0, z, delta, .68, .393, 'stone', shade)
        b(l, 0, z+.393, (delta-width)/2, .66 if i else .339, h-.986, 'limestone', shade)
        b(x+width*.5, 0, z+.393, (delta-width)/2, .66 if i<n-1 else .339, h-.986, 'limestone', shade)
        b(l, 0, z+h-.593, delta, .66, .593, 'stone')
        shade = bureau(f, i, z)
        window(f, x, z+.396, width, h-.986, frame='iron' if tall else 'shutter',
               recess=.227, division=.804 if not tall else .657, mullions=cols,
               pane='glass_office', blind=0 if tall else shade[3])
        glazing(f, x, z+.396, width, h-.986, shade, tall=tall)
        if tall:
            b(x-.059, .037, z+.396, .118, .268, h-.913, 'stone')
        b(x-width*.5-.085, .072, z+h-.596, width+.17, .238, .157, 'limestone')
        b(x-width*.5-.108, .134, z+h-.439, width+.216, .262, .032, 'flashing')
    f.moulding(-.052, length+.104, z+h-.438, [(.087, .154, 'limestone'),
               (.282, .248, 'stone', .072), (.085, .291, 'flashing', .113)])
    b(.769, -.466, z, length-1.538, 2.77, h-.097)


def parapet(g, u, v, w, d):
    """Larmier saillant, modillons et couvertine en pierre."""
    g.rect(u+1.084, v+1.081, 58.459, w-2.108, d-2.08, .902, 'stone')
    g.rect(u+.298, v+.313, 59.248, w-.58, d-.599, .078, 'carved')
    g.rect(u+.193, v+.201, 59.326, w-.39, d-.401, .125, 'stone')
    g.rect(u+.149, v+.159, 59.451, w-.309, d-.318, .152, 'carved')
    g.rect(u+.014, v+.014, 59.604, w-.028, d-.028, .296, 'cement')
    g.rect(u+.289, v+.285, 59.884, w-.613, d-.579, .107, 'soot')
    g.rect(u+.465, v+.465, 59.96, w-.923, d-.903, .043, 'zinc')
    for f, end in [(Face(g, u, v), w), (Face(g, u, v+d, -pi/2), d)]:
        n = round(end/.706)
        for k in range(n):
            x = end*(k+.5)/n
            f.block(x-.117, -.151, 59.529, .234, .221, .095, 'limestone')
            for i in [-1, 0, 1]:
                f.block(x+i*.069-.024, -.115, 59.501, .048, .182, .09, 'stone')
        n = round(end/1.53)
        for k in range(n):
            a = k*end/n
            f.block(a+.004, 0, 59.607, end/n-.008, .425, .317, 'stone', .934+.094*sin(k))
            f.block(a, .008, 59.915, end/n-.006, .456, .028, 'limestone')
            f.block(a, -.304, 59.927, end/n-.01, .157, .125, 'soot')
        for k in range(12):
            f.block(.817+1.605*k, -.734, 60.003, .095, 4.795, .036, 'flashing')


def pavilion(g, v, end):
    d = end-v
    # Le dernier ressaut est aligné sur l'arête gauche relevée en 2010.
    g.rect(15.215, v+1.749, 34.5, 26.95, d-3.42, 25.131, 'stone')
    colonnade(Face(g, 14.487, end-1.042, -pi/2), d-2.215, 4)
    colonnade(Face(g, 14.32, v+1.082), 28.39, 9)
    parapet(g, 13.114, v, 30.05, d)
    office(Face(g, 16.719, end-.938, -pi/2), d-1.76, 4, 60.003, 3.663, 1.829)
    office(Face(g, 16.705, v+.812), 24.62, 8, 60.003, 3.663, 1.804)
    g.rect(17.321, v+1.482, 59.98, 25.11, d-2.61, 3.693, 'stone')
    g.rect(16.751, v+.79, 63.624, 24.74, d-1.748, .096, 'zinc')
    g.rect(19.951, v+2.534, 63.676, 23.597, d-5.744, 3.094, 'stone')
    g.rect(19.823, v+1.839, 66.763, 24.181, d-4.749, .177, 'zinc_light')
    # Attique à six travées. La maçonnerie s'interrompt au droit des baies.
    f = Face(g, 19.951, v+2.01)
    f.block(0, 0, 63.676, 23.597, .558, .451)
    f.block(0, 0, 66.363, 23.597, .558, .409)
    f.block(0, 0, 64.124, .805, .558, 2.242)
    for i in range(6):
        x = .805+i*1.903
        f.block(x+1.298, 0, 64.124, .605 if i<5 else 23.597-x-1.298, .558, 2.242)
        window(f, x+.649, 64.124, 1.298, 2.242, recess=.227, frame='shutter',
               pane='glass_office', division=.81)
        glazing(f, x+.649, 64.124, 1.298, 2.242, bureau(f, i, 64.124))
        f.block(x-.08, .145, 66.309, 1.459, .241, .103)
        for u in [x, x+1.221]:
            f.block(u, .202, 64.124, .077, .212, 2.242)
        f.block(x-.112, .238, 64.074, 1.534, .396, .12)
        f.block(x-.116, .246, 64.191, 1.542, .426, .01, 'flashing')
    for i in range(2):
        x = 18.032+.65*i
        g.rect(x, v+.942, 63.692, .554, .491, .798+i*.151, 'zinc')
        g.rect(x-.032, v+.911, 64.482+i*.151, .615, .548, .055, 'flashing')


def centre(g):
    g.rect(14.135, 92.368, 34.425, 28.431, 27.267, 15.305, 'stone')
    for i, (x, z, next_x, h) in enumerate([(14.128, 49.741, 15.293, 3.559),
                                            (15.293, 53.303, 18.356, 3.671),
                                            (18.356, 56.974, 21.541, 3.362),
                                            (21.541, 60.336, 24.929, 3.281)]):
        f = Face(g, x, 119.903, -pi/2)
        g.rect(x+.6, 92.57, z, 42-x, 27.2, h-.101, 'stone')
        office(f, 27.47, 10, z, h, 1.627)
        g.rect(x-.039, 92.51, z+h-.093, next_x-x+.192, 27.301, .106, 'zinc')
        for k in range(32):
            g.rect(x-.064, 92.83+.835*k, z+h+.01, next_x-x+.142, .032, .027, 'flashing')
        if i:
            grille(f, .437, -.048, z+h+.047, 26.473, .651, ornate=False, mat='zinc_light', step=.55)
    g.rect(24.93, 94.23, 63.53, 18.5, 23.216, 6.471, 'stone')
    for v0, v1 in [(89.8, 98.67), (114.85, 122.61)]:
        g.rect(20.661, v0+.712, 63.681, 23.214, v1-v0-.785, 6.274, 'plaster_light')
        office(Face(g, 20.106, v1, -pi/2), v1-v0, 4, 63.692, 6.293, 1.135, tall=True)
        office(Face(g, 20.103, v0), 23.56, 12, 63.692, 6.293, 1.089, tall=True)
        g.rect(19.804, v0-.256, 69.978, 24, v1-v0+.508, .105, 'zinc')
        g.rect(19.842, v0-.161, 69.837, 24, v1-v0+.446, .221, 'flashing')
        for v in [v0+.264, v1-.25]:
            g.rect(20.484, v, 70.043, .193, .142, .262, 'iron')
        chain(g, [(20.482, v0+.254, 70.206), (20.482, v1-.14, 70.206)], .026, 'zinc_light')
    g.rect(22.84, 121, 66.78, 18, 7.03, 3.27, 'plaster_light')
    g.rect(25.22, 107, 69.94, 5.3, 6.84, 1.32, 'zinc_light')


def sign(col, mats):
    # Revers de l'enseigne sur la photo de 2010. Lettres individuelles
    # en métal extrudé, orientées vers le boulevard, portique triangulé.
    g = Batch()
    x0, y, z = 13.527, 131.69, 60.369
    length = 4.508
    for v in [y+.09, y-.621]:
        g.rect(x0, v, z-.036, length, .044, .059, 'zinc_light')
        g.rect(x0, v, z-.297, length, .042, .042, 'zinc_light')
        for i in range(15):
            x = x0+length*i/14
            g.rect(x-.012, v, z-.311, .024, .031, .313, 'zinc_light')
            if i < 14:
                g.beam((x, v, z-.032), (x+length/14, v, z-.254), .026, 'zinc_light')
    for i in range(6):
        x = x0+.102+i*.857
        g.rect(x, y-.672, 59.997, .076, .806, .083, 'iron')
        g.beam((x, y-.652, 60.05), (x, y+.127, z), .035, 'zinc_light')
        g.rect(x, y-.621, z-.033, .035, .761, .027, 'zinc_light')
    chain(g, [(x0+.337+i*.135, y-.15+.372*sin(i*1.09),
               z-.052+.091*cos(i*1.06)) for i in range(30)], .012, 'iron')
    g.rect(x0-.037, y-.12, 59.961, .198, .236, .371, 'stone')
    letters(g, 'BNP PARIBAS', (x0, y+.062, z+.012), .649, 1.137, back=True, depth=.061)
    put(g, 'Pavillon · bâti de l’enseigne', mats, col)


def contrechamp_est(col, mats, lots):
    """Les deux fronts obliques du boulevard dans le reflet des attiques.

    On s'arrête hors du bord droit du film. Les fenêtres et le brisis sont
    reconstruits sur les alignements cadastraux et aux altitudes du relevé.
    """
    g = Batch()
    for ident, count in [(245183240, 6), (245183574, 5)]:
        data, poly = lots[id_ign(ident)]
        p, q = (poly[0], poly[1]) if ident == 245183240 else (poly[-1], poly[0])
        length = dist(p, q)-(3.016 if ident == 245183240 else 0)
        f = Face(g, *p, atan2(q[1]-p[1], q[0]-p[0]))
        z, top = data['eave'], data['top']
        f.block(0, -.361, 35, length, 8.112, z-35, 'plaster')
        dx = length/count
        for i in range(count):
            x = (i+.5)*dx
            for floor in range(5):
                sill = z-3.537*(floor+1)
                w = 1.318 if ident == 245183240 else 1.511
                window(f, x, sill+.123, w, 2.441, pane='glass_dark', recess=.241)
                for k in (-1, 1):
                    f.block(x+.5*k*w-(dx-w)*.5*(k < 0), 0, sill, (dx-w)*.5, .452, 3.537)
                f.block(x-w*.5, 0, sill+2.56, w, .46, .998)
            if i in (0, 3, 5):
                f.block(x-.467, -1.353, top-.888, 1.391, .582, 1.641, 'cement')
                f.block(x-.511, -1.309, top+.702, 1.479, .687, .119, 'zinc_dark')
            f.block(x-.736, -.093, z+.28, 1.472, 1.527, 1.802, 'zinc')
            window(f, x, z+.327, 1.147, 1.696, recess=.079, pane='glass')
            f.block(x-.854, .162, z+2.09, 1.708, 2.013, .108, 'flashing')
        for h in (z-3.631, z-.207, z-10.766):
            f.moulding(0, length, h, [(.143, .226, 'stone'), (.058, .29, 'flashing')])
        grille(f, 0, .261, z-3.427, length, .813, ornate=False, step=.157)
        for a, b, d, e, mat in [(0, -1.288, z, top-.986, 'slate'),
                                (-1.288, -6.31, top-.986, top, 'zinc')]:
            g.add([f.p(0, a, d), f.p(length, a, d), f.p(length, b, e), f.p(0, b, e)], mat)
    put(g, 'Pavillon · contrechamp du boulevard des Italiens', mats, col)


def est(col, mats, lots):
    mur = weathered(mats, crust('Entablements du pavillon', [
        (50, .026), (56.127, .029), (57.216, .118), (57.591, .026),
        (58.81, .137), (59.566, .251), (59.92, .055), (60.368, .218),
        (60.511, .079), (62.813, .025), (63.532, .196), (64.086, .064),
        (65.711, .043), (66.49, .177), (67.145, .036), (69.351, .042),
        (69.909, .224), (70.146, .08)]))
    for name, a, b in [('boulevard Haussmann', 119.373, 132.69),
                        ('aile méridionale', 79.662, 92.996)]:
        g = Batch()
        pavilion(g, a, b)
        put(g, 'Pavillon · '+name, mur, col)
    g = Batch()
    centre(g)
    put(g, 'Pavillon · terrasses et attique', mur, col)
    sign(col, mats)
    contrechamp_est(col, mats, lots)
