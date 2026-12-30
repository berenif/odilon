"""Motifs du portique de Lorette, simplifiés pour une distance de 596 m."""
from math import cos, sin, tau

from mathutils import Vector

from elements import ellipsoid, tube

# Capitales en métal. Trait en coordonnées locales, du bas à gauche au haut à droite.
LETTERS = {
    'B': '00 09 59 78 77 65 05;55 74 71 60 00',
    'E': '70 00 09 79;05 55',
    'A': '00 49 80;13 63',
    'T': '09 89;49 40',
    'M': '00 09 53 99 90',
    'R': '00 09 59 78 76 65 05;45 80',
    'I': '10 19',
    'V': '09 40 89',
    'G': '88 69 29 07 02 20 60 81 84 54',
    'N': '00 09 80 89',
    'L': '09 00 70',
}


def inscription(f):
    letters = 'BEATAE·MARIAE·VIRGINI·LAVRETANAE'
    widths = {k: 2+max(int(n[0]) for n in v.replace(';', ' ').split()) for k, v in LETTERS.items()}
    widths['·'] = 3.75
    step = 13.41/sum(widths[k] for k in letters)
    u, z = -6.705, 49.289
    for letter in letters:
        if letter == '·':
            ellipsoid(f.g, f.p(u+step, .181, z+.249), (.066, .038, .066), 'bronze', 8)
        else:
            for path in LETTERS[letter].split(';'):
                pts = [(u+int(t[0])*step, z+int(t[1])*.056) for t in path.split()]
                f.line(pts, .184, .045, 'bronze')
                a, b = pts[0], pts[-1]
                for (x, y), (t, h) in [(a, pts[1]), (b, pts[-2])]:
                    if y != h and abs(x-t) < .24 and (y == z or y > z+.49):
                        f.line([(x-.059, y), (x+.059, y)], .186, .025, 'bronze')
        u += widths[letter]*step


def ornaments(f):
    # Filets, oves, petits canaux et palmettes du bord de toiture.
    for j in range(58):
        u = (j-28.5)*.255
        f.oval(u, .391, 50.393, .097, .127, .043, 'carved', 10)
        f.block(u-.023, .402, 50.135, .046, .146, .091, 'stone')
    for j in range(87):
        u = (j-43)*.178
        f.line([(u-.063, 50.832), (u-.063, 50.961), (u, 50.991),
                (u+.063, 50.961), (u+.063, 50.832)], .648, .029, 'stone')
    for s in (-1, 1):
        for j in range(43):
            u = (j+.5)*.181
            z = 54.123-.4518*u
            f.line([(s*(u-.074), z-.007), (s*(u-.067), z+.113),
                    (s*u, z+.129), (s*(u+.074), z+.076), (s*(u+.074), z-.058)], .612, .034, 'limestone')
        for j in range(21):
            u = (j+.5)*.364
            h = 54.569-u*.4524
            for k in (-1, 0, 1):
                f.line([(s*u, h), (s*(u+.11*k), h+.178-.071*abs(k)-k*.045)], .691, .063, 'bronze')


class Figure:
    """Silhouette en calcaire. Les cotes sont relatives à la hauteur du groupe."""
    def __init__(self, g, x, y, z, size, hand=1):
        self.g, self.o, self.size, self.sign = g, (x, y, z), size, hand

    def p(self, x, y, z):
        return tuple(a+self.size*b for a, b in zip(self.o, (x*self.sign, y, z)))

    def oval(self, pt, dims, mat='carved', n=12, light=.974):
        ellipsoid(self.g, self.p(*pt), tuple(d*self.size for d in dims), mat, n, light)

    def fold(self, path, r, mat='carved'):
        tube(self.g, (self.p(*p) for p in path), r*self.size, mat, n=8)

    def link(self, p, q, r, r1=None, mat='carved', n=10):
        a, b = Vector(self.p(*p)), Vector(self.p(*q))
        axis = (b-a).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        outer = [(u*cos(tau*j/n)+v*sin(tau*j/n))*self.size for j in range(n)]
        prev = None
        for t, w in [(-.015, r*.82), (.213, r), (.814, r1 or r), (1.025, (r1 or r)*.757)]:
            edge = [tuple(a.lerp(b, t)+d*w) for d in outer]
            if prev:
                for i in range(n):
                    self.g.add([prev[i-1], prev[i], edge[i], edge[i-1]], mat)
            else:
                self.g.add(edge[::-1], mat)
            prev = edge
        self.g.add(prev, mat)

    def drape(self, rings, pleats=8):
        prev = None
        n = pleats*4
        for x, y, z, width, depth in rings:
            def at(j):
                a = tau*j/n*self.sign
                r = 1+.079*cos(pleats*a-3.6*z)+.039*sin(3*a+9*z)
                return self.p(x+width*r*cos(a), y+depth*r*sin(a), z)
            edge = [at(i) for i in range(n)]
            if prev:
                for i in range(n):
                    self.g.add([prev[i-1], prev[i], edge[i], edge[i-1]], 'carved', .991)
            else:
                self.g.add(edge[::-1], 'carved')
            prev = edge
        self.g.add(prev, 'carved')

    def head(self, x, y, z, r=.062, tilt=0):
        self.oval((x, y, z), (r, 1.029*r, 1.254*r), n=16, light=1.16)
        self.oval((x-.26*r*tilt, y-.879*r, z-.105*r), (.176*r, .292*r, .297*r), n=8)
        self.oval((x, y+.184*r, z+.44*r), (1.14*r, 1.08*r, .972*r), n=16)
        for j in range(13):
            a = tau*j/13
            self.oval((x+.911*r*cos(a), y+.887*r*sin(a), z+r*(.29-.594*sin(a))),
                      (.245*r, .248*r, .296*r), n=8)

    def arm(self, shoulder, elbow, palm, radius=.042):
        self.link(shoulder, elbow, radius*1.41, radius*1.07)
        self.oval(elbow, (radius,)*3)
        self.link(elbow, palm, radius, radius*.693)
        self.oval(palm, (radius*.948, radius*.694, radius*1.19))

    def standing(self, role):
        self.drape([(-.012, 0, 0, .151, .134), (-.005, -.008, .076, .156, .131),
                    (-.027, .015, .212, .147, .127), (.006, .012, .444, .141, .122),
                    (.022, .004, .568, .129, .111), (.016, -.008, .663, .105, .086),
                    (0, -.01, .768, .139, .102), (0, .007, .813, .136, .078),
                    (-.005, .006, .846, .046, .053), (-.01, .001, .903, .038, .046)])
        for k in (-1, 1):
            self.oval((k*.083, -.074, .019), (.052, .088, .023))
        self.head(-.014, -.001, .916, .059, 1)
        for i in range(3):
            h = i*.046
            self.fold([(-.132, .01, .803-h), (-.103, -.108, .755-h),
                       (.035, -.112, .745-h), (.126, -.074, .785-h)], .009)
            self.fold([(-.089, -.087, .659), (-.062+h, -.128, .41-h),
                       (.105, -.091, .314-h*1.19), (.147, .056, .376-h)], .018)
        if role == 0:
            self.arm((-.11, -.028, .808), (-.217, -.026, .651), (-.136, -.147, .667))
            self.arm((.113, -.007, .778), (.166, -.056, .692), (.175, -.114, .53))
            for x, z, h in [(-.185, .627, .293), (.214, .196, .441)]:
                self.drape([(x, -.092, z+t*h, .058+r, .057+r)
                            for t, r in [(0, .021), (.43, .004), (.763, .013), (.886, -.017)]], 5)
                self.head(x+.013, -.104, z+h*.939, .044)
                self.arm((x-.04, -.11, z+.74*h), (x-.087, -.123, z+h*.8),
                         (x-.116, -.127, z+h*.941), .024)
            self.oval((.192, -.04, .093), (.1, .104, .119))
            self.fold([(-.218, -.074, .727), (-.226, -.092, .601), (-.123, -.122, .573),
                       (-.088, -.112, .382)], .053)
        else:
            self.arm((-.107, -.02, .794), (-.193, -.031, .618), (-.029, -.149, .784))
            self.arm((.109, -.01, .812), (.177, -.022, .623), (.197, -.099, .474))
            if role < 0:
                self.link((.206, -.093, .131), (.197, -.093, .501), .016, mat='bronze')
                self.fold([(.069, -.091, .219), (.205, -.091, .129), (.297, -.091, .224)], .021)
            else:
                self.link((.182, -.116, .38), (.254, -.118, .604), .093, n=4)

    def kneel(self, n):
        # Inclinaison progressive du buste et de la pointe des ailes sous
        # les rampants. Le dernier ange se penche au-dessus d'une corbeille.
        lean = [.16, .264, .572][n]
        self.drape([(.094, -.009, .004, .37, .168), (.124, 0, .117, .347, .186),
                    (.057, 0, .26, .253, .147), (.005, 0, .436, .166, .126),
                    (-.25*lean, 0, .522, .16, .107), (-.736*lean, -.031, .676, .183, .133),
                    (-.805*lean, -.038, .761, .177, .108), (-lean, -.046, .816, .076, .067)])
        self.oval((-.212, -.07, .247), (.166, .127, .217))
        self.oval((.41, -.004, .063), (.163, .075, .062))
        self.head(-lean-.022, -.078, .857 if n<2 else .663, .093, 1)
        if n == 0:
            self.arm((.05, -.062, .765), (.074, -.169, .478), (-.284, -.218, .692), .052)
            self.arm((-.263, -.039, .716), (-.367, -.127, .511), (-.092, -.248, .723), .052)
        if n == 1:
            self.arm((-.065, -.061, .731), (-.091, -.193, .456), (-.41, -.239, .362), .053)
            self.arm((-.349, -.067, .706), (-.456, -.151, .427), (-.596, -.213, .208), .049)
        if n == 2:
            for i in (-1, 1):
                self.arm((-.395, .081*i, .666), (-.514, .136*i, .371), (-.907, .137*i, .207), .067)
            self.oval((-.983, -.048, .132), (.252, .204, .122))
            for j in range(7):
                self.oval((-1.12+.053*j, -.143, .223+.036*cos(j)), (.065, .061, .066), n=8)
        shoulder = -.69*lean
        self.fold([(shoulder, -.131, .717), (shoulder+.126, -.152, .62), (0, -.141, .482)], .026)
        wing = .331 if n != 2 else .517
        self.oval((shoulder+.28, .09, .732), (.247, .103, .188))
        for i in range(8):
            t = i/7
            self.link((shoulder+.136, .108, .829-.342*t),
                      (shoulder+.793+.116*n-.171*t, .063, wing-.187*t), .061, .021, n=8)

    def enthroned(self):
        self.drape([(0, -.009, .003, .233, .181), (0, -.014, .12, .227, .163),
                    (0, -.091, .355, .228, .171), (0, -.063, .481, .224, .157),
                    (0, .016, .551, .131, .106), (0, .006, .707, .16, .127),
                    (0, 0, .748, .173, .104), (0, -.031, .817, .061, .063)])
        self.head(0, -.031, .89, .076)
        for k in (-1, 1):
            self.oval((k*.169, -.15, .388), (.088, .105, .093))
            self.fold([(0, .0, .969), (k*.085, -.021, .958), (k*.119, -.013, .804),
                       (k*.153, -.027, .741)], .02, 'stone')
            self.arm((k*.134, -.017, .715), (k*.199, -.055, .546), (k*.007+.067, -.202, .56))
        for i in range(3):
            self.fold([(-.164, -.219, .49-.052*i), (-.036, -.245, .401-.067*i),
                       (.13, -.223, .453-.055*i)], .016)
        self.oval((.171, -.171, .604), (.072, .077, .127))
        self.head(.175, -.178, .737, .055)
        self.arm((.113, -.19, .681), (.067, -.224, .615), (.041, -.243, .705), .021)


def sculptures(g, axis):
    for hand, x, foot, apex in [(-1, 4.16, 51.63, 55.41), (0, axis-.09, 54.39, 58.03),
                                (1, 17.02, 51.63, 55.41)]:
        g.rect(x-.68, 583.27, foot, 1.36, 1.4, .39, 'stone')
        g.rect(x-.72, 583.23, foot+.35, 1.44, 1.49, .12, 'limestone')
        Figure(g, x, 583.95, foot+.46, apex-foot-.46, -hand or 1).standing(hand)
    g.rect(axis-.847, 582.018, 51.019, 1.694, .932, .139, 'limestone')
    Figure(g, axis, 582.657, 51.14, 2.163).enthroned()
    for hand in (-1, 1):
        for i, (offset, h) in enumerate([(1.151, 1.853), (2.12, 1.582), (3.861, 1.17)]):
            Figure(g, axis+hand*offset, 582.641-i*.073, 51.053, h, hand).kneel(i)
