"""Formes en mètres. Le parement se décrit dans le plan de la façade,
de gauche à droite, avec une saillie positive vers la rue."""
from math import ceil, cos, pi, sin, tau

import bpy
import numpy as np
from mathutils import Vector

from camera import curvature
from coeur import revolution


def collection(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(c)
    return c


def letters(g, text, origin, size, stretch=1., *, back=False, depth=0):
    """Inclure les lettres dans le maillage qui sert aussi au calcul annuel."""
    font = bpy.data.curves.new('Lettres de la façade', type='FONT')
    font.body = text
    font.align_x, font.align_y = 'RIGHT' if back else 'LEFT', 'BOTTOM_BASELINE'
    font.size, font.extrude, font.bevel_depth = size, depth, min(.003, depth*.1)
    ob = bpy.data.objects.new('Enseigne', font)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = origin
    ob.rotation_euler = (pi/2, 0, pi if back else 0)
    ob.scale.x = stretch
    lettering = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = lettering.to_mesh()
    vertices = [tuple(lettering.matrix_world @ q.co) for q in mesh.vertices]
    for poly in mesh.polygons:
        g.add([vertices[i] for i in poly.vertices], 'wood' if abs(poly.normal.z) > .936 else 'iron')
    lettering.to_mesh_clear()
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.curves.remove(font)


def put(g, name, mats, col, bevel=0):
    """Calculer la courbure après les opérations en coordonnées métriques."""
    if not g.vertices:
        return None
    ob = g.finish(name, mats, col)
    coords = np.array(g.vertices, dtype=np.float32)
    coords[:, 2] -= curvature(coords[:, 0], coords[:, 1])
    ob.data.vertices.foreach_set('co', coords.ravel())
    ob.data.update()
    if bevel:
        mod = ob.modifiers.new('Arêtes adoucies', 'BEVEL')
        mod.width, mod.segments = bevel, 2
        mod.limit_method, mod.angle_limit = 'ANGLE', .72
        mod.use_clamp_overlap = False
        mod.harden_normals = True
    return ob


def ellipsoid(g, p, r, mat, n=10, shade=.92, angle=0):
    x, y, z = p
    a, b, c = r
    ca, sa = cos(angle), sin(angle)
    prev = None
    for j in range(n//2+1):
        lat = -pi/2 + pi*j/(n//2)
        def ring(t):
            dx, dy = a*cos(t)*cos(lat), b*sin(t)*cos(lat)
            return (x+dx*ca-dy*sa, y+dx*sa+dy*ca, z+c*sin(lat))
        loop = [ring(i*tau/n) for i in range(n)]
        if prev:
            for i in range(n):
                poly = [prev[i-1], prev[i], loop[i], loop[i-1]]
                if j == 1:
                    poly.pop(0)
                if j == n//2:
                    poly.pop()
                g.add(poly, mat, shade)
        prev = loop


def chain(g, points, width, material, shade=.92, depth=None):
    last = None
    for p in points:
        if last is not None:
            g.beam(last, p, width, material, shade, depth)
        last = p


def tube(g, points, radius, mat, n=12, shade=.92):
    """Petits tuyaux, mains courantes et coudes raccordés en continu."""
    path = list(map(Vector, points))
    ring = None
    axis = Vector((0, 1, 0))
    for i, p in enumerate(path):
        tangent = (path[min(len(path)-1, i+1)]-path[max(0, i-1)]).normalized()
        if abs(axis.dot(tangent)) > .998:
            axis = Vector((1, 0, 0)) if abs(tangent.x) < .9 else Vector((0, 0, 1))
        normal = tangent.cross(axis).normalized()
        axis = normal.cross(tangent)
        edge = [tuple(p+radius*(axis*cos(k*tau/n)+normal*sin(k*tau/n))) for k in range(n)]
        if ring:
            for j in range(n):
                g.add([ring[j-1], ring[j], edge[j], edge[j-1]], mat, shade)
        else:
            g.add(edge[::-1], mat, shade)
        ring = edge
    g.add(ring, mat, shade)


class Face:
    def __init__(self, g, x, y, angle=0):
        self.g = g
        self.x, self.y = x, y
        self.c, self.s, self.angle = cos(angle), sin(angle), angle

    def p(self, u, d, z):
        return self.x+self.c*u+self.s*d, self.y+self.s*u-self.c*d, z

    def block(self, u, d, z, w, t, h, mat='stone', shade=.92):
        if min(w, t, h) <= 0:
            return
        c, s = self.c, self.s
        self.g.box(self.p(u, d, z), (c*w, s*w, 0), (-s*t, c*t, 0), (0, 0, h), mat, shade)

    def panel(self, u, d, z, w, h, mat, shade=.92):
        self.g.add([self.p(u, d, z), self.p(u+w, d, z), self.p(u+w, d, z+h),
                    self.p(u, d, z+h)], mat, shade)

    def moulding(self, u, w, z, rows, back=-.1):
        """Chaque rang indique hauteur, saillie, matériau et retour éventuel."""
        for h, d, mat, *r in rows:
            extra = r[0] if r else 0
            self.block(u-extra, d, z, w+2*extra, d-back, h, mat)
            z += h

    def prism(self, profile, d, back, mat, side=None, shade=.92):
        a = [self.p(u, d, z) for u, z in profile]
        b = [self.p(u, back, z) for u, z in profile]
        self.g.add(a, mat, shade)
        self.g.add(b[::-1], side or mat, shade)
        for i in range(len(a)):
            self.g.add([a[i-1], b[i-1], b[i], a[i]], side or mat, shade)

    def line(self, coords, d, width, mat='iron', shade=.92):
        chain(self.g, (self.p(u, d, z) for u, z in coords), width, mat, shade)

    def oval(self, u, d, z, w, h, width, mat='iron', n=12):
        self.line(((u+w*cos(i*tau/n), z+h*sin(i*tau/n)) for i in range(n+1)), d, width, mat)

    def arch(self, u, z, r, rise, d, back, t, mat='stone', n=32, shade=.92):
        """Arc segmentaire extrudé, de la naissance à la clef."""
        def edge(i, plus):
            a = pi*i/n
            return u+(r+plus)*cos(a), z+(rise+plus)*sin(a)
        for j in range(n):
            outer0, outer1 = edge(j, t), edge(j+1, t)
            inner0, inner1 = edge(j, 0), edge(j+1, 0)
            a = [self.p(x, d, h) for x, h in [inner0, outer0, outer1, inner1]]
            b = [self.p(x, back, h) for x, h in [inner0, outer0, outer1, inner1]]
            self.g.add(a, mat, shade)
            self.g.add(b[::-1], mat, shade)
            for k in (0, 2, *([1] if j == 0 else []), *([3] if j == n-1 else [])):
                self.g.add([a[k-1], b[k-1], b[k], a[k]], mat, shade)


def window(f, x, z, w, h, *, recess=.20, frame='wood', pane='glass', tone=.95,
           sill='stone', division=.75, mullions=1, lining='stone', blind=0, guard=False,
           transom=None):
    """Baie à deux tableaux, dormant, ouvrants et vitrage au fond de la feuillure."""
    b, g = f.block, f.g
    t = min(w*.076, .075)
    l, r = x-w*.5, x+w*.5
    for u in [l, r-t*.6]:
        b(u, .018, z, t*.6, recess+.072, h, lining)
    b(l, .015, z+h-.038, w, recess+.08, .045, lining)
    b(l-.074, .126, z-.086, w+.148, recess+.22, .092, sill)
    b(l-.048, .073, z-.139, w+.096, .112, .055, lining)
    if transom and division:
        f.panel(l, -recess, z, w, h*division, pane, tone)
        f.panel(l, -recess-.012, z+h*division, w, h*(1-division), transom, tone)
    else:
        f.panel(l, -recess, z, w, h, pane, tone)
    for u in [l+.018, r-t-.018]:
        b(u, .054-recess, z, t, .068, h, frame)
    for k in range(1, mullions+1):
        b(l+k*w/(mullions+1)-t*.55, .058-recess, z, t*1.1, .075, h, frame)
    for y in (z, z+h-t):
        b(l, .052-recess, y, w, .054, t, frame)
    if division:
        b(l, .055-recess, z+h*division, w, .062, .064, frame)
    if blind:
        f.panel(l+.035, .088-recess, z+h*(1-blind), w-.07, h*blind, 'shutter', .72+tone*.24)
        for i in range(1, ceil(h*blind/.078)):
            b(l+.035, .104-recess, z+h-i*.078, w-.07, .018, .013, 'zinc', .72)
        b(l+.035, .113-recess, z+h*(1-blind), w-.07, .025, .04, 'wood')
    if guard:
        grille(f, l-.022, .103, z+.043, w+.044, .35, ornate=False)


def grille(f, u, d, z, width, h=.96, *, ornate=True, mat='iron', step=.103):
    b = f.block
    for a, r in [(0, .026), (h, .047)]:
        b(u-.016, d+r*.6, z+a, width+.032, r*1.36, r, mat)
    if ornate:
        for zz in (.128, .866):
            b(u, d+.016, z+h*zz, width, .032, .022, mat)
        n = max(1, round(width/.32))
        for i in range(n):
            a, dx = u+(i+.5)*width/n, width/n
            f.oval(a, d, z+.5*h, dx*.39, h*.32, .019, mat)
            for zz in (.07, .935):
                f.oval(a, d, z+h*zz, h*.048, h*.048, .018, mat, 8)
            b(a-.008, d+.017, z+.13*h, .016, .024, h*.73, mat)
    else:
        n = max(1, round(width/step))
    for k in range(n+1):
        t = .042 if k in (0, n) or not k % 7 else .022
        b(u+k*width/n-t/2, d+t/2, z, t, t, h, mat)


def balcony(f, u, z, w, depth=.55, *, stone=False, ornate=True, h=.94, brackets=True):
    b = f.block
    b(u-.045, depth, z-.16, w+.09, depth+.15, .16, 'stone')
    b(u-.069, depth+.031, z-.08, w+.138, depth+.15, .07, 'limestone')
    b(u-.052, depth+.012, z-.01, w+.104, depth+.08, .032, 'flashing')
    if brackets:
        for k in range(max(2, round(w/1.26))):
            a = u+.17+k*(w-.34)/(max(2, round(w/1.26))-1)
            for q in range(4):
                b(a-.135, .12+(depth-.13)*(q/4)**2, z-.54+.096*q, .27, depth+.02, .10, 'stone')
    if stone:
        b(u, depth, z, w, .22, .115)
        b(u-.04, depth+.025, z+h-.145, w+.08, .27, .146)
        n = round(w/.25)
        for k in range(n+1):
            a, y, _ = f.p(u+k*w/n, depth-.105, z)
            revolution(f.g, a, y, [(z+.11, .096), (z+.18, .092), (z+.24, .056),
                                     (z+.47*h, .088), (z+.612*h, .045), (z+h-.25, .043),
                                     (z+h-.21, .078), (z+h-.142, .099)], 12, 'stone')
    else:
        grille(f, u, depth-.03, z+.04, w, h, ornate=ornate)
    for x in (u, u+w):
        if stone:
            b(x-.1, depth, z, .20, depth+.08, h)
        else:
            for dz in (.043, h-.117, h+.036):
                b(x-.018, depth, z+dz, .036, depth+.08, .034, 'iron')
            for k in range(1, max(2, int(depth/.11))):
                b(x-.013, .015+.11*k, z+.032, .024, .023, h, 'iron')


def slate(g, bottom, top, contact, tone, band=.096):
    """Un pureau, son chant et le mince dépôt sous le rang supérieur."""
    def seam(foot, head):
        return tuple(v+band*(u-v) for u, v in zip(foot, head))
    a, b = bottom
    c, d = top
    left, right = seam(a, c), seam(b, d)
    g.add([a, b, right, left], 'slate', tone)
    g.add([left, right, d, c], 'slate', tone*.461)
    g.add([b, a, *contact], 'slate', .63)


def ashlar(f, start, end, z, top, stone='stone', height=.51, w=1.2, d=0):
    """Grand appareil à joints fins. Les lits alternent sans lignes noires imprimées."""
    n = max(1, round((top-z)/height))
    for j in range(n):
        a, b = start, start + w*(1 if j % 2 else .5)
        while a < end:
            f.block(a+.003, d, z+j*(top-z)/n+.004, min(b, end)-a-.006, .28,
                    (top-z)/n-.008, stone, .96+.04*sin(a*4.85+j*2.7))
            a, b = b, b+w
