"""Toitures et terrasses à l'ouest de la rue Laffitte."""
from math import cos, pi, sin
from random import Random

from coeur import revolution
from elements import Face, ashlar, ellipsoid, grille, put, slate, tube, window
from immeuble import Batch
from patine import crust, weathered
from plantations import shrubs
from quartier import parabole


def pignon(g):
    # Haut du mur mitoyen et petit retour au droit de la dernière travée.
    f = Face(g, 0, 118.30)
    f.prism([(-10.68, 58.79), (2.667, 58.79), (2.667, 62.498), (1.536, 62.498),
             (-1.285, 65.589), (-1.285, 66.039), (-10.68, 66.039)], 0, -.302,
            'plaster_light', 'stone')
    f.block(-10.68, .067, 66.005, 9.469, .471, .069, 'flashing')
    f.block(-10.68, .072, 65.967, 9.448, .155, .041, 'limestone')
    f.line([(-1.292, 65.572), (1.522, 62.522), (2.712, 62.522)], .026, .062, 'flashing')
    f.block(1.539, .091, 62.429, 1.194, .41, .067, 'limestone')
    f.block(1.521, .133, 62.497, 1.216, .406, .069, 'flashing')
    tube(g, [(1.558, 118.214, 59.73), (1.558, 118.214, 61.878),
             (1.558, 118.236, 61.929), (1.558, 118.317, 61.951)], .041, 'stone')
    for z in [59.872, 60.246, 60.861, 61.426, 61.766]:
        revolution(g, 1.558, 118.214, [(z, .047), (z+.021, .047)], 12, 'cement')
    f.block(-9.885, -.28, 62.24, 10.214, 13.014, 2.828, 'plaster_light')
    f.moulding(-9.881, 10.369, 65.044, [(.087, -.191, 'stone'), (.112, -.075, 'zinc_light', .042)], -13.49)
    for k in range(4):
        g.rect(.319, 119.775+3.031*k, 62.533, .024, 1.788, 2.144, 'glass_silver')
        g.rect(.333, 119.732+3.031*k, 62.433, .106, 1.88, .11, 'stone')
    g.rect(-10.34, 118.588, 58.79, 12.967, 14.916, 3.403, 'stone')
    g.rect(.282, 118.504, 62.189, 2.391, 14.931, .117, 'zinc')
    grille(Face(g, 2.567, 118.615, pi/2), 0, 0, 62.312, 14.717, .702, ornate=False)
    # Pignon recouvert d'ardoises, plus proche. La démarcation est une rive
    # de toiture de plusieurs mètres de profondeur et porte ombre sur l'enduit.
    a = Face(g, 0, 114.101)
    profile = [(-22.8, 57.415), (2.644, 57.415), (2.644, 60.323), (-.329, 60.323),
               (-5.987, 66.125), (-22.8, 66.125)]
    a.prism(profile, -.0005, -4.215, 'zinc_dark', 'zinc')
    a.block(-7.298, .014, 57.424, 9.933, .267, .083, 'flashing')
    rng = Random(114101)
    for y in range(69):
        z = 57.425+y*.126
        limit = 2.626 if z < 60.216 else max(-5.914, -.331-(z+.104-60.323)*.975)
        if limit < -7.06:
            continue
        # Le rang recouvre le précédent. Le joint sépare les ardoises
        # sans creuser une fente de la profondeur du support.
        lip = rng.uniform(.0035, .005)
        x = -7.159-.12*(y%2)
        while x < limit-.014:
            w = min(.24, limit-x)
            edges = x, x+w
            slate(g, [a.p(u, lip, z) for u in edges], [a.p(u, 0, z+.126) for u in edges],
                  [a.p(u, -.0005, z) for u in edges], rng.uniform(.553, .721), rng.uniform(.073, .109))
            g.add([a.p(x, lip+.0002, z), a.p(x+.003, lip+.0002, z),
                   a.p(x+.003, .0002, z+.126), a.p(x, .0002, z+.126)], 'slate', .331)
            x += .24
    a.line([(-6.07, 66.204), (-.367, 60.364), (2.69, 60.364)], .045, .104, 'flashing')
    for u, z in [(-.367, 60.364), (1.946, 60.364), (2.681, 60.364),
                 (-1.595, 61.624), (-3.377, 63.43), (-5.072, 65.174)]:
        g.beam((u, 114.069, z+.033), (u, 118.31, z+.033), .051, 'zinc_light')
    g.rect(-9.75, 114.01, 57.414, 12.51, .12, .09, 'zinc_light')
    g.rect(-2.712, 115.253, 60.38, 2.001, 2.375, 1.224, 'plaster_light')
    g.rect(-2.714, 115.177, 61.601, 2.052, 2.453, .096, 'zinc_light')
    # Arase et groupe extérieur de ventilation sur la terrasse en retrait.
    g.rect(-23.287, 114.131, 65.932, 17.275, 16.142, .198, 'zinc')
    g.rect(-8.998, 118.401, 65.118, 7.462, 10.766, .616, 'zinc')
    a = Face(g, 0, 119.312)
    for i, x in enumerate([-3.751, -2.626]):
        a.block(x-.431, 0, 65.718, .869, 1.411, .962, 'zinc', .71+.146*i)
        a.block(x-.461, .015, 66.672, .928, 1.433, .048, 'flashing')
        a.block(x-.408, .027, 65.836, .771, .036, .798, 'iron')
        for k in range(16):
            y = 65.866+k*.047
            a.block(x-.395, .061, y, .744, .036, .02, 'zinc')
        for r in [.334, .351]:
            a.oval(x-.014, .075, 66.244, r, r, .024, 'zinc_light', n=28)
        a.block(x+.304, .079, 66.481, .082, .087, .108, 'stone')
    # Coude et brides du conduit qui dépasse la ligne du toit dans le cliché.
    x0, x1, v, h, r = -5.984, -2.786, 119.956, 67.666, .336
    p = [(x0, v, 65.673), (x0, v, h-r)]
    for x, q in [(x0+r, pi), (x1-r, pi/2)]:
        for i in range(9):
            t = q-i*pi/16
            p.append((x+r*cos(t), v, h-r+r*sin(t)))
    p.extend([(x1, v, 66.785), (x1+.137, v-.014, 66.689)])
    tube(g, [p[0], *p[2:]], .171, 'zinc', n=24)
    for i in range(3, len(p)-1, 2):
        a1, a2 = p[i], p[i+1]
        tube(g, [a1, tuple(a1[j]+(a2[j]-a1[j])*.124 for j in range(3))], .181, 'flashing')
    for x in [-5.073, -4.281, -3.321]:
        tube(g, [(x, v, h), (x+.023, v, h)], .182, 'flashing')
    for x in (-7.16, -5.91, -3.121, -1.834):
        g.rect(x, 118.596, 65.591, .026, .026, 1.586, 'iron')
    for z in [66.071, 66.46, 66.751]:
        g.rect(-7.17, 118.591, z, 5.341, .031, .022, 'iron')
    for x, h in [(-1.796, 1.307), (-1.268, .576)]:
        grille(Face(g, x, 118.654, pi/2), 0, .005, 65.51, 10.19, h, ornate=False, step=.467)
    grille(Face(g, -22.9, 114.777), .1, 0, 66.127, 16.895, .862, ornate=False,
           mat='zinc_light', step=1.342)


def verrieres(g):
    """Mur-rideau en deux nappes et bandeaux opaques derrière le vitrage."""
    rng = Random(81911)
    for x, v, z, w, h, n, levels in [
        (-25.408, 113.908, 59.315, 18.482, 6.811, 9, [0, 3.245, 6.053, 6.811]),
        (-25.171, 81.891, 52.844, 22.09, 8.688, 14, [0, 2.528, 5.464, 8.688])]:
        f = Face(g, x, v)
        fw = w/n
        g.rect(x, v+.287, z, w-.156, 13.361, h-.04, 'iron')
        for j in range(n):
            for i, (l, top) in enumerate(zip(levels, levels[1:])):
                u, y = j*fw, z+l
                # Les vitrages inclinés de quelques millimètres ne renvoient
                # pas tous la même silhouette du toit du photographe.
                d = rng.uniform(-.0029, .0029)
                tilt = rng.uniform(-.009, -.002)
                g.add([f.p(u, 0, y), f.p(u+fw, d, y), f.p(u+fw, tilt+d, z+top),
                       f.p(u, tilt, z+top)], 'glass_silver', rng.uniform(.843, 1.048))
                f.block(u+.018, -.047, y+.011, fw-.032, .046, .268+.208*(i == 1), 'zinc_dark', .724)
                f.block(u+.006, -.057, z+top-.158, fw-.012, .201, .146, 'shutter')
                # Allèges du bandeau nord. Le verre émaillé gris et ses
                # deux feuillures interrompent le reflet à hauteur du plafond.
                if v > 100 and i == 1:
                    f.block(u+.018, .013, z+top-1.534, fw-.038, .103, 1.492, 'shutter', .627)
                    f.block(u+.017, .047, z+top-1.558, fw-.032, .106, .034, 'iron')
                group = Random(round(v*100)+i*37+j//3)
                if top-l > 1 and (group.random() < .32 or rng.random() < .107):
                    h1 = min(.942, group.uniform(.176, .84)+rng.uniform(-.085, .085))*(top-l)
                    f.block(u+.029, -.117, z+top-h1, fw-.058, .047, h1, 'wood', rng.uniform(.797, .963))
                    f.block(u+.017, -.095, z+top-h1, fw-.033, .101, .025, 'zinc_light')
                    for k in range(1, int(h1/.056)):
                        f.block(u+.034, -.11, z+top-h1+.056*k, fw-.068, .028, .009, 'shutter')
                f.block(u, .113, y-.031, fw, .261, .079, 'zinc_light')
                f.block(u+.013, .086, y+.064, fw-.029, .21, .021, 'iron')
                if i < 2:
                    f.block(u+fw*.483, .032, y+.02, .031, .076, top-l-.027, 'zinc')
                    f.block(u+.008, .041, y+.01, .016, .118, top-l-.02, 'iron')
                    f.block(u+fw-.024, .041, y+.01, .016, .118, top-l-.02, 'iron')
        for j in range(n+1):
            u = j*fw
            f.block(u-.042, .117, z, .084, .338, h, 'zinc_light')
            f.block(u-.014, .135, z, .028, .077, h, 'iron')
            for dx in (-.051, .022):
                f.block(u+dx, .149, z, .029, .104, h, 'flashing')
            f.block(u-.057, .025, z, .114, .078, h, 'iron')
        f.block(-.083, .166, z+h-.102, w+.156, 13.619, .125, 'flashing')
        f.block(-.04, .113, z+h-.171, w+.082, .382, .083, 'zinc_light')
        for j in range(6):
            y = v+.119+j*2.235
            g.rect(x+w-.086, y, z, .079, 2.231, h-.165, 'glass_silver')
            g.rect(x+w-.083, y-.02, z, .173, .063, h-.128, 'zinc_light')
            g.rect(x+w-.077, y-.025, 58.312, .139, 2.254, .083, 'zinc_light')
    # Le second cliché montre les paraboles à gauche du grand mât,
    # un caisson bas et l'échelle qui passe sur le retour droit du bandeau.
    for row in [(-19.42, 121.417, 67.289, .414, .274), (-17.919, 119.381, 67.067, .319, .497),
                (-15.121, 119.592, 67.136, .363, -.151)]:
        parabole(g, *row)
    x, y = -11.286, 119.648
    g.rect(x-.233, y-.264, 66.12, .476, .526, .18, 'cement')
    tube(g, [(x, y, 66.238), (x, y, 69.823)], .027, 'iron')
    tube(g, [(x, y, 69.737), (x, y, 70.934)], .014, 'zinc_light')
    for i, z in enumerate([66.728, 67.842]):
        g.rect(x-.043, y-.036, z, .093, .074, .089, 'flashing')
        g.beam((x, y, z), (x-.843+i*1.613, y+.47, 66.147), .014, 'iron')
    g.rect(-10.233, 117.342, 66.114, 1.107, 1.166, .726, 'zinc')
    g.rect(-10.292, 117.294, 66.819, 1.224, 1.257, .047, 'flashing')
    for i in range(7):
        g.rect(-10.174, 117.312, 66.184+.077*i, .968, .053, .049, 'iron')
    for a in (-7.304, -6.809):
        g.beam((a+.18, 113.142, 64.731), (a, 113.816, 66.576), .041, 'zinc_light')
        g.beam((a, 113.816, 66.576), (a, 114.241, 66.14), .041, 'zinc_light')
        for t in (.076, .529):
            x, y, z = a+.18*(1-t), 113.142+.674*t, 64.731+1.845*t
            g.beam((x, y, z), (x, 113.966, z+.09), .032, 'iron')
            g.rect(x-.059, 113.801, z+.007, .118, .177, .176, 'zinc')
    for i in range(7):
        g.rect(-7.142-.027*i, 113.201+.099*i, 64.882+.273*i, .514, .041, .037, 'flashing')
    grille(Face(g, -23.94, 114.03), 0, .796, 66.103, 16.974, .926, ornate=False, mat='zinc_light', step=2.087)
    g.rect(-23.7, 81.994, 61.533, 20.591, 1.228, .36, 'cement')
    g.rect(-23.7, 81.973, 61.844, 20.62, 1.262, .085, 'iron')


def cuivre(g):
    """Croupe et long-pan au pied de la terrasse.

    Les deux versants partagent l'arêtier. Les joints courent à la pente,
    les agrafes transversales ne traversent jamais les tasseaux.
    """
    rng = Random(87808)
    x, y, z = .698, 68.24, 57.221
    end, back, left, right, low = 66.5, 87.812, -3.55, 2.551, 56.214
    pitch = (z-low)/(right-x)
    hip = (right-x)/(y-end)
    def east(a, b, dz=0):
        return a, b, z-(a-x)*pitch+dz
    def south(a, b, dz=0):
        return a, b, z-(y-b)*hip*pitch+dz
    g.rect(left, end, 53.175, right-left, back-end, low-53.175, 'stone')
    g.rect(left, y, low, x-left, back-y, 56.728-low, 'zinc_dark')
    g.add([south(left, end), south(right, end), south(x, y), south(left, y)], 'cuivre_plat')
    g.add([east(x, y), east(right, end), east(right, back), east(x, back)], 'bronze', .632)
    g.add([(left, y, low), (left, y, z), (x, y, z), (x, y, low)], 'iron')
    g.add([(left, end, low), (left, y, z), (left, y, low)], 'cuivre_plat')
    # Feuilles larges devant, à très faible pente.
    for k in range(8):
        a = x-.308-.556*k
        if a < left:
            break
        def joint(b, dz, offset=0):
            return south(a+.482*(y-b)+offset, b, dz)
        g.beam(joint(y, .021), joint(end, .021), .044, 'patina', rng.uniform(.87, 1.08), .052)
        b = y-rng.uniform(.36, 1.19)
        while b > end+.08:
            g.beam(joint(b, .046), joint(b-.068, .046), .051, 'bronze', .78, .016)
            b -= 2.11
        for b in (y-.214, y-1.339):
            g.beam(joint(b, .004, max(left-a, -.535)), joint(b, .004, -.022), .018, 'bronze', .72)
    # Tasseaux serrés du retour. Les deux replis font une gorge ombrée.
    for k in range(37):
        b = y+(back-y)*(k+.306)/37
        g.beam(east(x, b, .022), east(right, b, .022), .063, 'patina', rng.uniform(.81, 1.07), .041)
        g.beam(east(x, b-.032, .01), east(right, b-.032, .01), .012, 'bronze', .636, .042)
        a = 1.692+rng.uniform(-.041, .041)
        g.beam(east(a, b, .045), east(a+.041, b, .045), .07, 'bronze', .746, .012)
    g.beam(east(x, y, .031), east(right, end, .031), .089, 'patina', .96, .093)
    g.rect(left, y-.037, z-.034, x-left, .081, .088, 'patina')
    # Le bac de la haie et la main courante noire sont en arrière de la
    # croupe. Il s'agit du petit garde-corps du toit voisin.
    g.rect(-3.064, 76.217, 56.712, 2.532, 5.538, .147, 'soil')
    g.rect(-3.129, 76.107, 56.711, 2.669, .122, .192, 'cement')
    g.rect(-.535, 76.134, 56.709, .135, 5.657, .19, 'stone')
    g.rect(-.462, 76.163, 56.883, .087, 5.68, .052, 'flashing')
    for h in (57.072, 57.297, 57.491):
        tube(g, [(-3.198, 74.159, h), (.051, 74.159, h), (.051, 87.81, h)],
             .026 if h < 57.49 else .034, 'iron')
    for a, b in [(-3.141, 74.159), (-1.75, 74.159), (-.693, 74.159),
                 *((.051, 74.159+i*1.684) for i in range(9))]:
        g.rect(a-.024, b-.023, 56.717, .048, .046, .783, 'iron')
        g.rect(a-.083, b-.061, 56.722, .166, .122, .057, 'zinc')
    # Faîtage, relevés, solin contre le mur et chéneau encaissé.
    g.rect(x-.327, y, 56.728, .329, back-y, z-56.728, 'iron')
    g.rect(x-.283, y, z-.016, .281, back-y, .022, 'cuivre_plat', .84)
    for k in range(21):
        b = y+k*.921
        g.rect(x-.289, b, z+.003, .302, .027, .015, 'bronze', .752)
        g.rect(x-.331, b, 56.736, .031, .051, .518, 'iron')
    g.rect(x-.036, y, z-.014, .062, back-y, .069, 'patina')
    g.beam(east(x-.018, back-.055, .061), east(right+.022, back-.055, .061), .141, 'soot', .64, .158)
    g.rect(right-.028, end, low-.138, .253, back-end, .141, 'zinc', .637)
    g.rect(right+.213, end, low-.097, .034, back-end, .183, 'flashing')
    g.rect(right+.192, end, low+.078, .064, back-end, .022, 'zinc_light')
    for i in range(9):
        b = end+2.42*i
        g.rect(right, b, low-.009, .228, .045, .031, 'flashing')
    g.add([(right+.244, end, low+.06), (3.218, end, 55.724),
           (3.218, back, 55.724), (right+.244, back, low+.06)], 'zinc_light')


def terrasse(g):
    g.rect(-23.76, 65.211, 34.124, 28.437, 48.944, 19.156, 'stone')
    g.rect(-18.94, 86.964, 49.72, 22.776, 27.123, 6.181, 'stone')
    g.rect(-24.68, 87.821, 55.827, 26.713, 26.333, 2.227, 'stone')
    f = Face(g, 0, 87.808)
    ashlar(f, -4.507, 2.023, 55.105, 58.055, 'stone', .43, .982)
    ashlar(f, 2.028, 3.03, 55.101, 57.797, 'stone', .43, .984)
    f.block(-4.263, .075, 58.04, 6.291, 26.473, .085, 'iron')
    f.block(2.013, .058, 57.794, 1.058, 26.396, .068, 'flashing')
    f.block(2.111, .032, 55.871, .773, 26.225, 1.917)
    g.rect(1.989, 87.823, 57.861, .997, 25.992, .055, 'soil')
    for j in range(34):
        for i in range(7):
            x, y = -3.434+i*.768, 87.816+j*.77
            g.rect(x, y, 58.109, .757, .759, .069, 'cement', .832+.119*sin(i*3.47+j*6.79))
    # Garde-corps à feuilles de verre, sur socle légèrement en retrait.
    # La dernière lame est recoupée avant l'angle du bac planté.
    for face, posts in [(f, [-3.592, -2.346, -1.094, .159, 1.383, 1.827]),
                        (Face(g, 1.827, 87.808, pi/2), [i*26.246/21 for i in range(22)])]:
        u0, length = posts[0], posts[-1]-posts[0]
        face.block(u0, .043, 58.248, length, .073, .051, 'zinc')
        face.block(u0, .047, 59.104, length, .086, .042, 'zinc_light')
        for k, u in enumerate(posts):
            face.block(u-.016, .029, 58.114, .032, .046, 1.019, 'zinc_light')
            if k+1 < len(posts):
                face.panel(u+.024, .012, 58.303, posts[k+1]-u-.048, .801, 'glass_rail')
            for d in (.085, .775):
                face.block(u-.036, .037, 58.291+d, .075, .073, .047, 'flashing')
    for i in range(7):
        x, y, z = -1.32+.027*i, 88.347+i*3.308, 58.18
        revolution(g, x, y, [(z,.062), (z+.04,.063), (z+.064,.035), (z+.541,.023),
                              (z+.559,.099), (z+.581,.077), (z+.607,.045)], 16, 'iron')
        ellipsoid(g, (x, y, z+.722), (.147, .147, .147), 'globe', 48, .927)
        ellipsoid(g, (x, y-.119, z+.703), (.048, .043, .048), 'globe', 24, 1.042)
    for x, y, w, h in [(.666, 90.997, .553, .396), (.915, 93.214, .573, .39), (.611, 97.31, .75, .473)]:
        revolution(g, x, y, [(58.186,w*.877), (58.201,w), (58.18+h,w*1.013),
                             (58.192+h,w*.929), (58.183+h,w*.926)], 36, 'wood')
        revolution(g, x, y, [(58.18+h,w*.934), (58.192+h,w*.934)], 32, 'soil')
    cuivre(g)
    g.rect(2.943, 80.347, 54.04, .951, 7.593, 1.584, 'glass')
    g.rect(2.89, 80.29, 55.62, 1.063, 7.598, .087, 'iron')
    for x in [2.905, 3.905]:
        g.rect(x, 80.28, 54.03, .043, 7.651, .143, 'flashing')
        g.rect(x, 80.238, 54.03, .056, .087, 1.661, 'zinc')
        g.rect(x, 80.24, 55.68, .067, 7.645, .094, 'zinc_light')
        g.rect(x-.028, 80.32, 55.748, .125, 7.447, .112, 'limestone')
        g.rect(x-.019, 80.32, 55.85, .107, 7.463, .054, 'flashing')
        g.rect(x-.047, 87.201, 55.674, .144, .609, .852, 'iron')
    g.rect(2.87, 87.203, 56.506, 1.229, .131, .13, 'iron')
    g.rect(2.897, 80.22, 55.803, 1.123, .135, .097, 'flashing')
    g.rect(2.941, 80.205, 55.084, .968, .137, .052, 'iron')
    g.rect(2.941, 80.251, 55.083, .968, .109, .626, 'glass_dark')
    for i in range(8):
        g.rect(2.976+.125*i, 80.209, 55.121, .023, .041, .634, 'iron')
    g.rect(3.23, 80.261, 54.538, .686, .053, .049, 'zinc_light')
    g.rect(3.23, 80.261, 55.676, .687, .07, .047, 'zinc_light')
    f = Face(g, 3.889, 87.86, pi/2)
    for j in range(8):
        u = 1.588+j*3.098
        f.block(u-.897, .042, 52.559, 1.764, .207, 3.06, 'glass_dark')
        f.block(u-.968, .147, 52.528, 1.93, .318, .116, 'stone')
        f.block(u-.968, .107, 55.619, 1.93, .261, .191, 'stone')
        f.block(u-.037, .081, 52.61, .069, .124, 3.034, 'shutter')


def balcon_filant(g, x, v, length, z, depth, h, arcades=False):
    # Le retour du garde-corps masque une partie du porche de Lorette.
    f = Face(g, x, v, pi/2)
    f.block(0, .027, z-.188, length, depth+.25, .199, 'stone')
    f.block(-.036, .081, z-.051, length+.059, depth+.35, .065, 'flashing')
    f.block(.012, .012, z-.332, length, depth+.163, .145, 'limestone')
    for face, d, w in [(f, 0, length), (Face(g, x-depth-.108, v), .019, depth+.108)]:
        grille(face, 0, d, z+.047, w, h-.084, ornate=False, step=.119)
        face.block(0, d+.036, z+.166, w, .054, .026, 'iron')
        face.block(0, d+.021, z+h-.249, w, .037, .033, 'iron')
        for k in range(1+int(w/.687)):
            face.block(k*.687-.021, d+.029, z-.019, .042, .061, h, 'iron')
        if arcades:
            n = round(w/.437)
            for i in range(n):
                u = w*(i+.5)/n
                for r in [.169, .224]:
                    face.line([(u+r*cos(pi*j/10), z+h-.053+r*sin(pi*j/10))
                               for j in range(11)], d-.002, .02, 'iron')


def rue(g):
    g.rect(-20, 113.905, 34.153, 24.638, 19.816, 21.459, 'stone')
    g.rect(-20, 114.158, 55.547, 23.622, 19.543, 3.224, 'stone')
    g.rect(-20, 117.1, 58.77, 22.857, 16.548, 1.12, 'stone')
    for x, v, h, d, l in [(4.729, 114.92, 55.747, 1.159, 1.321), (3.795, 116.9, 59.778, .932, 1.022)]:
        balcon_filant(g, x, v, 133.405-v, h, d, l, True)
        f = Face(g, 0, v)
        f.block(x-.372, .233, h-.68, .343, .518, .483, 'stone')
        f.block(x-.439, .275, h-.389, .461, .506, .191, 'limestone')
        f.block(x-d-.1, .317, h-.169, d+.234, .494, .093, 'stone')
        ashlar(f, x-d-.26, x-.101, h-2.956, h-.662, 'stone', .615, .986, -.15)
    for i in range(7):
        a = 114.552+i*2.821
        for z, x in [(49.239, 4.63), (52.573, 4.63), (55.792, 3.611)]:
            g.rect(x, a+.103, z, .045, 1.648, 2.733, 'glass')
            g.rect(x, a+.879, z, .072, .077, 2.73, 'wood')
            g.rect(x-.08, a-.07, z-.101, .292, 1.842, .143, 'stone')
    tube(g, [(4.581, 113.75, 43), (4.581, 113.75, 55.263),
             (4.12, 113.763, 55.594), (4.12, 113.813, 55.727)], .074, 'zinc')
    for i in range(5):
        g.rect(4.458, 113.658, 49.051+i*1.462, .216, .276, .044, 'iron')
    # Au nord du boulevard, étagement du comble à l'arrière du pignon clair.
    g.rect(-26.99, 167.81, 34.62, 31.877, 25.513, 19.21, 'stone')
    g.rect(-26.87, 168.673, 53.73, 31.037, 24.89, 4.478, 'plaster_light')
    g.rect(-26.666, 169.367, 58.026, 29.727, 23.91, 2.499, 'stone')
    g.rect(-26.516, 169.53, 60.419, 29.11, 23.717, 2.873, 'zinc_dark')
    f = Face(g, 0, 169.354)
    for i in range(7):
        x = .629-i*3.48
        window(f, x, 60.702, 1.981, 2.199, pane='glass_dark', recess=.147, lining='zinc')
        f.moulding(x-1.383, 2.766, 63.148, [(.087, .035, 'zinc'), (.054, .109, 'flashing')], -.487)
    profile = [(-26.76, 63.252), (2.096, 63.252), (1.36, 65.39), (1.252, 65.894),
               (1.201, 66.131), (-1.677, 66.398), (-26.76, 66.395)]
    f.prism(profile, -2.617, -14.931, 'zinc_dark', 'zinc_dark')
    f.moulding(-26.296, 27.666, 65.218, [(.074, -2.512, 'flashing'), (.337, -2.531, 'zinc'),
                 (.086, -2.408, 'zinc_dark'), (.143, -2.348, 'zinc', .067),
                 (.099, -2.515, 'zinc_dark'), (.128, -2.401, 'flashing')], -14.937)
    for i in range(38):
        x = 1.115-i*.643
        g.beam((x, 171.66, 66.083), (x, 175.692, 66.421), .038, 'zinc_light')
    g.rect(-23.56, 169.117, 63.187, 26.218, 9.078, .094, 'flashing')
    # Toit à croupes de la lucarne en zinc.
    for i in range(8):
        x = .524-i*3.005
        e = [(x-1.566, 169.069, 63.286), (x+1.566, 169.069, 63.286),
             (x+1.565, 171.714, 63.286), (x-1.565, 171.714, 63.286)]
        for j in range(4):
            t = (x, 170.686, 63.537)
            g.add([e[j-1], e[j], t], 'zinc')
            g.beam(e[j], t, .047, 'zinc_light')
    for h, x, d, l in [(54.018, 5.366, 1.17, 1.143), (58.202, 4.428, 1.197, .994),
                       (60.676, 3.568, 1.012, .951), (63.312, 1.365, 1.381, .934)]:
        balcon_filant(g, x, 169.32 if h > 58 else 170.884, 17.683, h, d, l, h < 56)
    g.rect(3.479, 168.604, 58.157, .447, .806, 2.512, 'limestone')
    g.rect(3.408, 168.496, 60.582, .596, 1.025, .146, 'flashing')


def contrechamp(g):
    """Relief du toit vu à l'envers dans les bureaux. La masse de l'aile
    extérieure et du pavillon (-31, 2.9) vient du même relevé LiDAR."""
    g.rect(-53.83, -18.675, 35.1, 48.077, 35.6, 18.199, 'stone')
    g.rect(-43.106, -11.136, 53.298, 37.054, 25.11, 6.113, 'plaster_light')
    g.rect(-43.22, -11.221, 59.353, 37.289, 25.421, .196, 'stone')
    for i in range(13):
        x = -41.46+i*2.821
        g.rect(x, 13.913, 54.019, 1.53, .151, 2.18, 'glass')
        g.rect(x, 13.913, 56.852, 1.53, .151, 2.18, 'glass')
        g.rect(x-.112, 13.938, 56.698, 1.745, .235, .168, 'stone')
    f = Face(g, 0, 14.163, pi)
    grille(f, 6.308, .041, 59.591, 35.373, 1.046, ornate=False, mat='zinc_light', step=1.613)
    g.rect(-21.412, 6.588, 59.498, 15.126, 6.11, 2.039, 'zinc')
    g.rect(-21.399, 6.565, 61.526, 15.151, 6.15, .16, 'flashing')
    for j in range(11):
        x = -21.01+j*1.336
        g.rect(x, 12.666, 59.911, .877, .046, 1.248, 'glass_dark')
        g.rect(x+.416, 12.693, 59.907, .053, .071, 1.264, 'wood')
    grille(f, 6.286, -1.533, 61.61, 14.8, 1.061, ornate=False, mat='zinc_light', step=1.053)
    for i in range(8):
        x = -21.069+i*.59
        g.rect(x, 7.387, 61.657, .341, .326, .617+.138*sin(i), 'zinc_light')
    g.rect(-37.97, -4.69, 58.762, 14.151, 14.942, 4.898, 'stone')
    g.rect(-38.303, -5.279, 63.645, 14.826, 15.849, .514, 'limestone')
    revolution(g, -31, 2.9, [(64.012, 9.771), (64.443, 9.967), (65.02, 9.842),
                               (66.37, 9.308), (69.51, 8.314), (72.913, 7.477)],
               4, 'zinc_dark', pi/4)
    for sign in (-1, 1):
        g.beam((-31+6.938*sign, 9.894, 64.376), (-31+5.186*sign, 8.216, 73.06), .286, 'zinc')
    for i in range(4):
        x = -35.574+3.12*i
        g.rect(x-1.153, 7.766, 64.466, 2.307, 2.189, 2.615, 'stone')
        g.rect(x-.705, 9.884, 64.61, 1.41, .123, 2.153, 'glass')
        g.rect(x-.04, 9.963, 64.611, .08, .11, 2.16, 'wood')
        g.rect(x-1.318, 7.357, 67.056, 2.636, 2.713, .214, 'zinc_light')
        g.beam((x-.98, 9.903, 67.278), (x, 9.903, 67.622), .155, 'stone')
        g.beam((x+.98, 9.903, 67.278), (x, 9.903, 67.622), .155, 'stone')
    g.rect(-36.307, -2.467, 72.855, 10.688, 10.735, .187, 'flashing')
    g.rect(-26.724, -20.254, 53.172, 20.171, 13.956, 8.7, 'stone')
    g.rect(-26.881, -20.333, 61.838, 20.484, 14.114, .324, 'zinc_light')
    g.rect(-23.813, -16.654, 62.111, 8.767, 9.642, 2.407, 'zinc')
    for k in range(12):
        g.rect(-23.719+.737*k, -16.817, 64.53, .047, 9.786, .077, 'flashing')
    # L'autre coupole et ses jouées ne sont jamais dans le champ direct.
    revolution(g, -12.06, -30.3, [(54.19, 9.855), (64.134, 9.952), (66.591, 8.219),
                                  (68.3, 5.514), (74.821, 4.001), (75.216, 4.246)],
               8, 'zinc_dark', pi/8)


def ouest(col, mats):
    mur = weathered(mats, crust('Retour du chéneau', [
        (55.25, .043), (56.28, .218), (57.25, .08), (57.78, .197), (58.12, .384)], [
        (.477, 57.283, .632, .384, .471), (1.308, 57.019, .493, .362, .415),
        (1.922, 57.483, .254, .713, .337), (2.426, 56.495, .497, .26, .599)]))
    for name, builder in [('Rives et pignons', pignon), ('Bureaux vitrés', verrieres),
                          ('Terrasse aux globes', terrasse), ('Balcons sur rue', rue),
                          ('Toits en contrechamp', contrechamp)]:
        g = Batch()
        builder(g)
        put(g, 'Ouest · '+name, mur if builder is terrasse else mats, col)
    shrubs(col, mats)
