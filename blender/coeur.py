"""Silhouette du Sacré-Cœur depuis le boulevard des Italiens, en mètres NGF.

Les trois objets reprennent les emprises IGN et les profils du MNS.
Les arcades, lanternons et moulures sont des évocations architecturales.
"""

from math import cos, sin, tau, pi
from immeuble import Batch

# Axes de la nef et du transept, relevés dans le plan des emprises.
ORIGIN = (455.6840, 1736.1116)
AZ = 0.0783176632
IDS = ("BATIMENT0000000253248831", "BATIMENT0000000253248827", "BATIMENT0000000253248847")
SOUTH = -pi / 2


def revolution(g, x, y, profile, n=24, surface="dome", phase=0):
    """Profil (altitude, rayon) depuis le pied jusqu'à la calotte."""
    circles = [
        [(x + r * cos(phase + tau * k / n), y + r * sin(phase + tau * k / n), z) for k in range(n)]
        for z, r in profile
    ]
    g.add(circles[0][::-1], surface, 1.0)
    for lower, upper in zip(circles, circles[1:]):
        for i in range(n):
            g.add([lower[i - 1], lower[i], upper[i], upper[i - 1]], surface, 1.0)
    g.add(circles[-1], surface, 1.0)


def arch(g, x, y, z, width, height, surface="glass_dark", angle=SOUTH, trim=0, split=False):
    """Baie cintrée, éventuellement ceinturée d'une voussure en relief."""

    def point(dx, dz, d=0):
        return (x - sin(angle) * dx + cos(angle) * d, y + cos(angle) * dx + sin(angle) * d, z + dz)

    r = width * 0.5
    spring = height - r

    def rim(rad, d):
        return (
            [point(rad, 0, d)]
            + [point(rad * cos(pi * j / 10), spring + rad * sin(pi * j / 10), d) for j in range(11)]
            + [point(-rad, 0, d)]
        )

    if surface:
        g.add(rim(r, 0), surface, 1.0)
    if split:
        g.beam(point(0, 0, 0.06), point(0, height, 0.06), 0.15, "stone", 1.0)
        g.beam(point(-r, spring * 0.73, 0.06), point(r, spring * 0.73, 0.06), 0.115, "stone", 1.0)
    if trim:
        inner = rim(r, trim * 0.87)
        outer = rim(r + trim, trim * 0.87)
        for i in range(1, len(inner)):
            g.add([inner[i - 1], outer[i - 1], outer[i], inner[i]], "dome", 1.0)
        for rad, edge, direction in ((r, inner, 1), (r + trim, outer, -1)):
            rear = rim(rad, -0.18)
            for i in range(1, len(edge)):
                g.add([rear[i - 1], edge[i - 1], edge[i], rear[i]][::direction], "dome", 1.0)


def cornice(g, x, y, z, r, h, n=32):
    revolution(
        g,
        x,
        y,
        [
            (z, r * 0.984),
            (z + h * 0.21, r * 1.028),
            (z + h * 0.65, r * 1.033),
            (z + h * 0.82, r * 1.065),
            (z + h, r * 1.065),
        ],
        n,
    )


def drum(g, x, y, z, r, h, count, light=False, pane=0.54):
    revolution(g, x, y, [(z, r), (z + h, r)], count * 2)
    for j in range(count):
        a = tau * j / count
        arch(
            g,
            x + (r + 0.045) * cos(a),
            y + (r + 0.045) * sin(a),
            z + h * 0.125,
            pane * tau * r / count,
            h * 0.75,
            "glass_warm" if light else "glass_dark",
            a,
        )
        t = a + pi / count
        u = x + r * cos(t)
        v = y + r * sin(t)
        g.beam((u, v, z), (u, v, z + h), min(0.68, r * 0.085), "dome", 1.0)
    cornice(g, x, y, z + h * 0.90, r, h * 0.13, count * 2)


def cross(g, x, y, apex, h):
    w = h * 0.105
    g.rect(x - w / 2, y - w / 2, apex - h, w, w, h, "stone", 1.0)
    g.rect(x - 0.35 * h, y - w / 2, apex - h * 0.34, 0.70 * h, w, w, "stone", 1.0)


def secondary(g, x, y):
    # Le tambour octogonal porte huit paires de baies.
    revolution(
        g,
        x,
        y,
        [
            (137, 5.45),
            (146.6, 5.65),
            (147.2, 6.25),
            (147.9, 6.13),
            (154.3, 6.13),
            (154.9, 6.35),
            (155.4, 6.3),
        ],
        8,
        phase=pi / 8,
    )
    for i in range(8):
        a = tau * i / 8
        u = x + 5.73 * cos(a)
        v = y + 5.73 * sin(a)
        for j in (-1, 1):
            arch(g, u - j * 0.81 * sin(a), v + j * 0.81 * cos(a), 148.43, 1.12, 4.35, angle=a)
        for j in (-1, 0, 1):
            g.beam(
                (u - j * 1.78 * sin(a), v + j * 1.78 * cos(a), 147.84),
                (u - j * 1.78 * sin(a), v + j * 1.78 * cos(a), 154.46),
                0.28,
                "dome",
                1.0,
            )
        revolution(
            g,
            u + 2.18 * sin(a),
            v - 2.18 * cos(a),
            [(154.9, 0.26), (155.75, 0.28), (156.48, 0.06)],
            8,
        )
    revolution(
        g,
        x,
        y,
        [
            (155.22, 5.69),
            (157.78, 5.54),
            (160.15, 4.96),
            (162.08, 4.14),
            (163.82, 2.77),
            (165.27, 1.63),
            (166.04, 1.28),
            (166.23, 1.32),
        ],
        28,
    )
    drum(g, x, y, 166.1, 1.18, 4.2, 10, pane=0.48)
    revolution(g, x, y, [(170.3, 1.26), (171.18, 1.22), (172.14, 0.91), (173.28, 0.22)], 16)
    cross(g, x, y, 175.0, 2.15)


def rose(g, x):
    # Rose des chapelles du parvis à douze lobes et meneaux rayonnants.
    y = -25.17

    def circle(r, i, d=0):
        a = tau * i / 24
        return (x + r * cos(a), y - d, 139.82 + r * sin(a))

    arch(g, x, y, 136.82, 7.23, 7.05, None, trim=0.34)
    g.add([circle(2.39 if j % 2 == 0 else 1.94, j, 0.05) for j in range(24)], "glass_dark", 1.0)
    for i in range(0, 24, 2):
        g.beam(circle(0.35, i, 0.14), circle(2.31, i, 0.14), 0.115, "stone", 1.0)
    g.add([circle(0.57, j, 0.25) for j in range(24)], "stone", 1.0)


def rider(g, x, y, sign):
    """Deux groupes équestres sur le couronnement du porche."""
    g.rect(x - 1.11, y - 1.47, 136.84, 2.22, 2.94, 1.16, "dome", 1.0)

    def bronze(xa, ya, za, xb, yb, zb, t):
        g.beam((x + sign * xa, y + ya, za), (x + sign * xb, y + yb, zb), t, "bronze", 1.0)

    bronze(-0.28, 0.93, 139.57, 0.29, -0.72, 139.88, 0.94)
    bronze(0.22, -0.61, 139.69, 0.55, -0.89, 140.92, 0.62)
    bronze(0.55, -0.74, 141, 0.73, -1.62, 140.6, 0.47)
    for side in (-1, 1):
        bronze(-0.26 + side * 0.27, 0.66, 139.59, -0.34 + side * 0.27, 0.88, 137.98, 0.25)
        bronze(0.28 + side * 0.26, -0.67, 139.62, 0.45 + side * 0.26, -0.52, 137.99, 0.23)
    bronze(0, 0.27, 139.89, 0.02, -0.11, 141.65, 0.73)
    bronze(0.02, -0.09, 141.45, 0.02, -0.21, 142.39, 0.47)
    bronze(0.24, -0.05, 141.36, 0.66, -0.3, 141.94, 0.26)
    bronze(0.66, -0.3, 141.76, 0.49, -0.13, 143.28, 0.13)


def facade(g):
    # Toit à deux versants. La façade, en retrait du porche, regarde le sud.
    g.rect(-10.68, -31.74, 120, 21.36, 62.2, 29.0, "dome", 1.0)
    g.add([(-10.7, -31.75, 149), (10.7, -31.75, 149), (0, -31.75, 157.15)], "dome", 1.0)
    for sign in (-1, 1):
        g.add(
            [
                (0, -31.77, 157.1),
                (10.7 * sign, -31.77, 149),
                (10.7 * sign, 30, 149),
                (0, 30, 157.1),
            ][::sign],
            "dome",
            1.0,
        )
        g.beam((0, -31.96, 157.2), (10.6 * sign, -31.96, 149), 0.6, "dome", 1.0)
        for k in range(5):
            xp = sign * (3.46 + k * 1.33)
            arch(g, xp, -31.81, 149.56, 0.68, 4.44 - k * 0.86, "stone")
    g.rect(-10.92, -32.35, 148.38, 21.84, 0.76, 0.69, "dome", 1.0)
    for i in range(-14, 15):
        g.rect(i * 0.72 - 0.13, -32.14, 147.81, 0.26, 0.42, 0.66, "dome", 1.0)
    # Trois hautes baies avec colonnes et remplages.
    for i in (-1, 0, 1):
        x = i * 5.45
        arch(g, x, -31.87, 136.94, 3.98, 10.43 if i == 0 else 9.55, "stone", trim=0.4)
        arch(
            g,
            x,
            -32.1,
            137.42,
            2.69 if i == 0 else 1.47,
            8.36 if i == 0 else 6.61,
            "glass_dark",
            trim=0.22,
            split=True,
        )
        for side in (-1, 1):
            u = x + side * 2.35
            revolution(
                g,
                u,
                -32.35,
                [
                    (136.93, 0.51),
                    (137.66, 0.47),
                    (137.9, 0.32),
                    (144.4, 0.32),
                    (144.62, 0.5),
                    (145.03, 0.47),
                ],
                9,
            )
    # Pignon médian, niche et statue.
    g.rect(-2.87, -32.35, 148.89, 5.74, 2.55, 9.12, "dome", 1.0)
    g.add([(-2.88, -32.36, 157.97), (2.88, -32.36, 157.97), (0, -32.36, 160.2)], "dome", 1.0)
    arch(g, 0, -32.47, 150.14, 3.28, 7.33, "soot", trim=0.4)
    for sign in (-1, 1):
        g.beam((0, -32.62, 160), (3.1 * sign, -32.62, 157.78), 0.54, "dome", 1.0)
    revolution(
        g,
        0,
        -32.75,
        [
            (150.04, 0.89),
            (151.15, 0.88),
            (154.15, 0.57),
            (154.94, 0.66),
            (155.27, 0.33),
            (155.8, 0.46),
            (156.11, 0.29),
        ],
        10,
    )
    g.beam((-1.42, -32.86, 154.84), (1.42, -32.86, 154.84), 0.41, "dome", 1.0)
    # Tourelles d'escalier.
    for sign in (-1, 1):
        x = sign * 9.15
        revolution(
            g,
            x,
            -31.13,
            [
                (121, 1.84),
                (144.86, 1.82),
                (145.3, 1.98),
                (146.33, 1.75),
                (150.88, 1.54),
                (151.32, 1.72),
                (152.5, 1.51),
                (154.21, 0.87),
                (155.4, 0.14),
            ],
            16,
        )
        for j in range(8):
            a = tau * j / 8
            for z, h, r in ((141.8, 2.28, 1.85), (147.18, 2.85, 1.78)):
                arch(g, x + r * cos(a), -31.13 + r * sin(a), z, 0.55, h, angle=a)
    # Portique à trois arcs. Les parements ajourés laissent la lumière sous les voûtes.
    g.rect(-10.4, -38.57, 134.56, 20.8, 7.54, 2.04, "dome", 1.0)
    g.rect(-10.74, -38.95, 135.52, 21.48, 7.76, 0.59, "dome", 1.0)
    g.rect(-10.55, -38.75, 136.86, 21.1, 7.51, 0.45, "dome", 1.0)
    g.rect(-10.54, -38.77, 122, 21.08, 7.72, 4.41, "dome", 1.0)
    for j in range(-16, 17):
        g.rect(j * 0.63 - 0.12, -38.83, 134.91, 0.24, 0.31, 0.59, "dome", 1.0)
        g.rect(j * 0.63 - 0.09, -38.7, 136.53, 0.18, 0.22, 0.46, "dome", 1.0)
    # Le parvis se raccorde au terrain à 123 m et masque le soubassement.
    g.rect(-24.4, -45.0, 116, 48.8, 43.2, 8.35, "stone", 1.0)
    for j in range(11):
        g.rect(-10.63, -39.16 - j * 0.53, 123, 21.26, 1.04, 3.36 - j * 0.18, "dome", 1.0)
    for j in (-1, 0, 1):
        x = 5.81 * j
        arch(g, x, -32.16, 126.36, 4.39, 7.27, "soot" if j == 0 else "iron", trim=0.32)
        arch(g, x, -38.72, 126.38, 5.22, 8.34, None, trim=0.42)
        arch(g, x, -38.59, 126.38, 4.76, 8.09, None, trim=0.25)
    for x in (-8.72, -2.91, 2.91, 8.72):
        w = 0.73 if abs(x) < 8 else 2.92
        g.rect(x - w * 0.5, -38.44, 126.3, w, 6.83, 8.54, "dome", 1.0)
        revolution(
            g,
            x,
            -38.6,
            [
                (126.3, 0.52),
                (127.09, 0.51),
                (127.35, 0.35),
                (131.45, 0.35),
                (131.7, 0.53),
                (132.03, 0.49),
            ],
            10,
        )
    for sign in (-1, 1):
        rider(g, sign * 9.28, -36.86, sign)


def nave():
    g = Batch()
    g.rect(-24.98, -20.28, 115, 49.96, 41, 5.51, "stone", 1.0)
    g.rect(-24.99, -20.3, 120, 49.98, 41, 20.97, "dome", 1.0)
    g.rect(-25.05, -10.65, 120, 50.1, 21.3, 29, "dome", 1.0)
    g.rect(-20.2, -25.13, 120, 40.4, 52.26, 17.1, "dome", 1.0)
    revolution(g, 0, 29, [(120, 21), (142, 21), (143, 21.3), (144, 20.5), (149, 13), (151, 6)], 32)
    for j in range(7):
        a = pi * (j + 0.5) / 7
        cx = 18.6 * cos(a)
        cy = 29 + 18.6 * sin(a)
        revolution(g, cx, cy, [(120, 4.7), (138, 4.7), (138.4, 5), (141.3, 1.2)], 12)
    for sign in (-1, 1):
        x = sign * 25.05
        g.add([(x, -10.66, 149), (x, 10.66, 149), (x, 0, 157.2)][::sign], "dome", 1.0)
        for side in (-1, 1):
            g.add(
                [
                    (0, 0, 157.11),
                    (25.1 * sign, 0, 157.11),
                    (25.1 * sign, 10.72 * side, 149),
                    (0, 10.72 * side, 149),
                ][:: sign * side],
                "dome",
                1.0,
            )
            revolution(
                g,
                23.8 * sign,
                9.28 * side,
                [(120, 1.46), (147, 1.46), (148, 1.76), (152, 1.22), (154.4, 0.16)],
                10,
            )
        for j in range(-2, 3):
            arch(
                g,
                x + 0.06 * sign,
                j * 3.86,
                129,
                2.52,
                11.37,
                angle=0 if sign == 1 else pi,
                trim=0.32,
            )
        rose_x = sign * 15.3
        g.rect(rose_x - 4.9, -25.14, 136.94, 9.8, 8, 7.18, "dome", 1.0)
        g.rect(rose_x - 4.93, -25.37, 136.29, 9.86, 1.8, 0.66, "dome", 1.0)
        rose(g, rose_x)
        for j in range(-1, 2):
            arch(g, rose_x + j * 2.52, -25.22, 126.27, 1.46, 8.36, trim=0.27)
        for j in (-1, 1):
            secondary(g, 14.41 * sign, 14.38 * j + 0.25)
        for j in (20.88, 24.02):
            revolution(
                g, j * sign, -19.54, [(120, 1.1), (143, 1.08), (145, 1.29), (148.31, 0.24)], 9
            )
        arch(g, 22.64 * sign, -20.43, 129.56, 1.46, 8.24, trim=0.31)
    facade(g)
    return g


def crossing():
    g = Batch()
    revolution(g, 0, 0, [(121, 11.39), (153, 11.39), (153.32, 11.73), (165.85, 11.61)], 48)
    # Grandes baies vitrées et colonnettes du tambour.
    for j in range(24):
        a = tau * j / 24
        arch(g, 11.79 * cos(a), 11.79 * sin(a), 154.13, 1.76, 10.42, angle=a, trim=0.2, split=True)
        p = a + pi / 24
        u = 11.76 * cos(p)
        v = 11.76 * sin(p)
        revolution(
            g,
            u,
            v,
            [
                (153, 0.57),
                (154.2, 0.51),
                (154.68, 0.37),
                (164.38, 0.37),
                (164.7, 0.59),
                (165.36, 0.64),
            ],
            8,
        )
    for j in range(84):
        a = tau * j / 84
        u = 11.86 * cos(a)
        v = 11.86 * sin(a)
        g.beam((u, v, 165.32), (u, v, 166.11), 0.38, "dome", 1.0)
    cornice(g, 0, 0, 165.84, 11.86, 1.17, 64)
    # Galerie sommitale en triplets.
    revolution(
        g,
        0,
        0,
        [
            (166.91, 11.43),
            (168.06, 11.4),
            (168.55, 11.57),
            (169.1, 11.18),
            (174.91, 11.18),
            (175.38, 11.36),
        ],
        48,
    )
    for j in range(20):
        a = tau * j / 20
        for offset in (-1, 0, 1):
            b = a + 0.079 * offset
            arch(g, 11.24 * cos(b), 11.24 * sin(b), 170.1, 0.63, 2.94, angle=b)
        b = a + pi / 20
        u = 11.21 * cos(b)
        v = 11.21 * sin(b)
        g.beam((u, v, 168.61), (u, v, 175.42), 0.46, "dome", 1.0)
    cornice(g, 0, 0, 174.78, 11.24, 1.43, 64)
    # Calotte, cordons de pierre et lanternon effilé, puis croix.
    profile = [
        (176.03, 10.52),
        (178.48, 10.21),
        (180.45, 9.78),
        (182.77, 8.98),
        (185.42, 7.48),
        (187.58, 5.62),
        (189.72, 3.34),
        (191.67, 2.31),
        (192.24, 2.13),
    ]
    revolution(g, 0, 0, profile, 56)
    for (z, r), (z1, r1) in zip(profile, profile[1:]):
        revolution(g, 0, 0, [(z, r + 0.048), (z + 0.091, r + 0.052)], 56, "stone")
    cornice(g, 0, 0, 192.05, 2.14, 0.44, 32)
    drum(g, 0, 0, 192.41, 2.01, 6.23, 16, pane=0.55)
    revolution(
        g, 0, 0, [(198.63, 2.12), (200.47, 1.96), (202.18, 1.34), (203.53, 0.49), (204.1, 0.38)], 24
    )
    cross(g, 0, 0, 206.16, 3.05)
    return g


def tower():
    g = Batch()
    # Campanile carré, étages de baies jumelées et quatre pinacles.
    g.rect(-6.7, -5.7, 121, 13.4, 11.4, 66.2, "dome", 1.0)
    for z in (148, 161, 172, 184.8):
        g.rect(-7.12, -6.12, z, 14.24, 12.24, 0.85, "dome", 1.0)
    for j in range(4):
        a = j * pi / 2
        radius = 6.76 if j % 2 == 0 else 5.76
        for k in (-1, 1):
            for z, h in ((150, 8.2), (162, 8.4), (173.5, 9.9)):
                arch(
                    g,
                    radius * cos(a) - k * 2.15 * sin(a),
                    radius * sin(a) + k * 2.15 * cos(a),
                    z,
                    3.1,
                    h,
                    angle=a,
                    trim=0.28,
                )
    for x in (-5.85, 5.85):
        for y in (-4.9, 4.9):
            g.rect(x - 1.11, y - 1.11, 140, 2.22, 2.22, 48.5, "dome", 1.0)
            revolution(g, x, y, [(188.4, 1.51), (191, 1.5), (194, 0.15)], 10)
    drum(g, 0, -0.8, 186.8, 5.87, 7.55, 12)
    revolution(
        g, 0, -0.8, [(194.51, 6.17), (198, 5.12), (201.1, 3.46), (203.8, 1.01), (204.91, 0.54)], 20
    )
    cross(g, 0, -0.8, 209.02, 4.48)
    return g


def basilica(collection, mat):
    from matieres import stone

    materials = dict(mat)
    materials["bronze"] = stone("Bronze patiné", (0.035, 0.152, 0.117))
    result = []
    for batch, title, xy, ref in zip(
        (nave(), crossing(), tower()),
        ("Nef et quatre dômes", "Dôme central", "Campanile"),
        (ORIGIN, ORIGIN, (451.2385, 1792.7588)),
        IDS,
    ):
        obj = batch.finish("Sacré-Cœur · " + title, materials, collection)
        obj.location = (*xy, 0.0)
        obj.rotation_euler.z = AZ
        obj["IGN"] = ref
        result.append(obj)
    return tuple(result)
