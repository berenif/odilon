"""Plantations des toits. Les silhouettes portent aussi dans les reflets."""
from math import cos, pi, sin, sqrt, tau
from random import Random

from elements import chain, ellipsoid, put
from immeuble import Batch


def leaf(g, rng, x, y, z, s, mat, shade):
    a = rng.uniform(-pi, pi)
    dx, dy = s*cos(a), s*sin(a)
    dz = s*rng.uniform(-1.32, 1.21)
    f = rng.uniform(.301, .778)
    b = rng.uniform(-.476, .562)*s
    # Deux limbes légèrement pliés de chaque côté de la nervure. Les pointes
    # sont plus effilées que la naissance, au bout du pétiole.
    p = (x-dx, y-dy, z-dz)
    q = (x+dx, y+dy, z+dz)
    for k in (-1, 1):
        l = (x-.399*dx+k*dy*f, y-.399*dy-k*dx*f, z-.399*dz+k*b+.21*s)
        r = (x+.153*dx+k*dy*f*.941, y+.153*dy-k*dx*f*.941, z+.153*dz+k*b*.941+.27*s)
        g.add([p, l, r, q][::k], mat, shade*(1+.042*k))


def bush(g, rng, center, radii, count, mat='leaf', size=.041, shade=1.):
    x, y, z = center
    a, b, c = radii
    ellipsoid(g, center, (.838*a, .827*b, .815*c), mat, 14, shade*.443)
    for j in range(count):
        u, t = rng.uniform(-1, 1), rng.uniform(0, tau)
        r = rng.uniform(.776, 1.036)*(1+.036*sin(9*t+2*u)+.043*sin(11*u))
        h = sqrt(1-u*u)
        p = x+a*r*cos(t)*h, y+b*r*sin(t)*h, z+c*r*u
        if j < count//63:
            branch = (x+(p[0]-x)*.906, y+(p[1]-y)*.906, z+(p[2]-z)*.88)
            ellipsoid(g, branch, (.089*a, .083*b, .068*c), mat, 8, shade*.589)
        v = shade*rng.uniform(.518, 1.543)*(.904+.2*u)
        leaf(g, rng, *p, size*rng.uniform(.517, 1.164), mat, v)


def trees(g, rng):
    # Arbuste de la terrasse derrière les bacs. Branches largement dégarnies.
    root = .512, 97.473, 58.637
    fork = .642, 97.54, 59.463
    g.beam(root, fork, .097, 'oak')
    def shoot(a, bearing, s, k):
        b = a[0]+s*cos(bearing), a[1]+s*sin(bearing), a[2]+s*rng.uniform(.538, 1.674)
        g.beam(a, b, .0087*k, 'oak' if k > 1 else 'carved', .746)
        if k == 1:
            if rng.random() < .76:
                for i in range(7):
                    leaf(g, rng, b[0]+rng.uniform(-.071, .071), b[1]+rng.uniform(-.069, .069),
                         b[2]+rng.uniform(-.067, .091), rng.uniform(.019, .042),
                         'linden' if i%4 else 'oak', rng.uniform(.534, 1.673))
        else:
            for j in range(3):
                shoot(b, bearing+rng.uniform(-1.134, 1.134), s*rng.uniform(.459, .722), k-1)
    for i in range(12):
        x, y = fork[0]+rng.uniform(-.205, .205), fork[1]+rng.uniform(-.134, .134)
        p = x, y, fork[2]+rng.uniform(-.214, .189)
        g.beam(root, p, .031, 'oak')
        shoot(p, i*tau/12, rng.uniform(.396, .718), 4)


def pots(g, rng):
    bush(g, rng, (.912, 93.18, 59.10), (.608, .513, .864), 5811, 'oak', .024, .97)
    bush(g, rng, (.68, 96.41, 58.994), (.666, .631, .726), 1824, 'leaf', .029, .774)
    for k in range(16):
        x, y = .312+.055*k, 90.678+.095*cos(k)
        bush(g, rng, (x, y, 58.651), (.148, .191, .162), 97, 'ivy', .028, 1.443)
        if k%4 == 2:
            z = rng.uniform(58.826, 59.034)
            g.beam((x, y, 58.611), (x-.028, y, z), .009, 'leaf')
            bush(g, rng, (x-.028, y, z), (.044, .079, .055), 37, 'flower', .015)
    for j in range(5):
        a = .62+.071*j
        p = [(a+.046*sin(i*.736+j), 90.414-.049*cos(i*.815), 58.693-.036*i) for i in range(15)]
        chain(g, p, .01, 'ivy')
        for x, y, z in p:
            for _ in range(5):
                leaf(g, rng, x+rng.uniform(-.041, .041), y-.021, z, .035, 'ivy', rng.uniform(.93, 1.53))


def shrubs(col, mats):
    rng = Random(25112010)
    g = Batch()
    for i in range(25):
        x = -22.932+i*.796
        bush(g, rng, (x, 82.548, 62.053), (.948, .736, .779+rng.uniform(-.061, .041)),
             4203 if x > -14 else 1738, 'ivy', .039, 1.214)
    for i in range(5):
        bush(g, rng, (-3.81, 83.44+i*.819, 62.044), (.647, .897, .738), 1934, 'ivy', .05, 1.16)
    put(g, 'Jardins · haie du mur-rideau', mats, col)
    g = Batch()
    for i in range(17):
        bush(g, rng, (2.474+.061*sin(i), 88.51+i*.996, 58.86), (.535, .891, 1.101),
             8156 if i < 4 else 2167, 'leaf', .029, 1.203)
    for i in range(6):
        bush(g, rng, (-1.945-.061*i, 81.132-i*.773, 57.749), (.923, 1.028, 1.041),
             7701 if i < 2 else 4653, 'ivy', .027, 1.777)
    pots(g, rng)
    trees(g, rng)
    put(g, 'Jardins · haie basse, arbuste et jardinières', mats, col)
