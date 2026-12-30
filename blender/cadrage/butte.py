"""Silhouettes utiles au calage. Profils relevés par tranches dans le nuage IGN."""
from math import cos, pi, sin, tau

from coeur import arch, cornice, cross, drum, revolution
from immeuble import Batch


def dome():
    g = Batch()
    revolution(g, 0, 0, [(121, 10.83), (158, 10.83), (159.9, 10.74), (170.8, 10.65)], 56)
    cornice(g, 0, 0, 157.98, 11.03, 1.41, 56)
    for i in range(24):
        a = i*tau/24
        arch(g, 10.71*cos(a), 10.71*sin(a), 159.96, 1.94, 9.02, angle=a, trim=.18)
        b = a + pi/24
        revolution(g, 10.73*cos(b), 10.73*sin(b), [(159.35, .50), (160.42, .37),
                   (168.74, .36), (169.08, .5), (170.23, .55)], 8)
    cornice(g, 0, 0, 169.86, 11.04, 1.85, 56)
    revolution(g, 0, 0, [(171.31, 10.18), (176.7, 10.18)], 60)
    for i in range(20):
        a = i*tau/20
        for da in (-.078, 0, .078):
            b = a + da
            arch(g, 10.22*cos(b), 10.22*sin(b), 172.42, .61, 2.71, angle=b)
        b = a + pi/20
        g.beam((10.28*cos(b), 10.28*sin(b), 171.42),
               (10.28*cos(b), 10.28*sin(b), 176.15), .42, 'dome')
    cornice(g, 0, 0, 175.69, 10.35, 1.21, 64)
    shell = [(176.81, 9.78), (179, 9.56), (181, 9.29), (183, 8.82), (185, 7.99),
             (187, 6.93), (189, 5.51), (191, 3.78), (193, 2.46), (194.39, 2.02)]
    revolution(g, 0, 0, shell, 64)
    for h, r in shell[1:-1]:
        revolution(g, 0, 0, [(h, r+.056), (h+.105, r+.041)], 64, 'stone')
    # La vue depuis le campanile montre du ciel entre les piles du lanternon.
    cornice(g, 0, 0, 194.26, 2.02, .72)
    for i in range(12):
        a = i*tau/12
        revolution(g, 1.54*cos(a), 1.54*sin(a),
                   [(194.83, .24), (195.56, .19), (199.57, .19), (200.19, .32)], 8)
    cornice(g, 0, 0, 199.86, 1.94, .72)
    revolution(g, 0, 0, [(200.5, 1.96), (202.64, 1.55), (204.98, .93), (206.18, .27)], 28)
    cross(g, 0, 0, 208.25, 2.76)
    return g


def campanile():
    g = Batch()
    g.rect(-5.43, -5.43, 121, 10.86, 10.86, 64.4, 'dome')
    for z in (148, 161, 172, 184.8):
        g.rect(-5.88, -5.88, z, 11.76, 11.76, .85, 'dome')
    for i in range(4):
        a = i*pi/2
        for offset in (-1.79, 1.79):
            for z, h in ((150, 8.2), (162, 8.4), (173.5, 9.9)):
                arch(g, 5.51*cos(a) - offset*sin(a), 5.51*sin(a) + offset*cos(a),
                     z, 2.82, h, angle=a, trim=.21)
    for x in (-4.65, 4.65):
        for y in (-4.65, 4.65):
            g.rect(x-1.08, y-1.08, 140, 2.16, 2.16, 46, 'dome')
            revolution(g, x, y, [(185.84, 1.08), (187.39, 1.04), (189.42, .12)], 10)
    drum(g, 0, 0, 185.51, 5.45, 4.84, 20, pane=.45)
    revolution(g, 0, 0, [(190.24, 5.55), (193, 4.64), (195, 3.86), (197, 3.06),
               (199, 2.21), (200.16, 1.77)], 28)
    drum(g, 0, 0, 200, 1.55, 3.18, 10, pane=.66)
    revolution(g, 0, 0, [(203.1, 1.96), (204.22, 1.76), (206.33, .85), (207.85, .27)], 24)
    cross(g, 0, 0, 209.19, 1.97)
    return g


def voisins(g):
    x, y = -73.53, 1862.42
    revolution(g, x, y, [(130, 4.62), (151, 4.62), (152.56, 6.45), (153.22, 6.55),
               (154.13, 5.65), (160.33, 5.65), (160.8, 6.64), (161.53, 6.58),
               (163.17, 5.79), (165.32, 3.85), (166.1, 2.26), (167.78, 2.14), (168.25, 1.19)], 32)
    g.rect(x-.08, y-.08, 168.2, .16, .16, 6.72, 'iron')
    for j in range(16):
        a = j*tau/16
        arch(g, x + 5.81*cos(a), y + 5.81*sin(a), 161.94, .74, 1.23, angle=a)
    x, y = -18.5, 1788.74
    g.rect(x-3.1, y-3.1, 135, 6.2, 6.2, 17.43, 'stone')
    arch(g, x, y-3.15, 145.67, 2.38, 5.28, trim=.26)
    revolution(g, x, y, [(152.4, 4.84), (156.93, .12)], 4, 'zinc', pi/4)
