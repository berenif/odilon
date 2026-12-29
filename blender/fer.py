"""Garde-corps en fer forgé et appui en pierre, en mètres dans le repère du plan."""
from math import cos, sin, sqrt, tau
from random import Random

import bpy
import bmesh
from mathutils import Vector


_W, _H = 1672, 941
_F, _HORIZON = 40 * _W / 36, .542 * _H
_DEPTH = 2.88
_REAR = 2.94
_PX = _DEPTH / _F
_STONE = -(.961 * _H - _HORIZON) * _REAR / _F


def _surface(stone=False):
    """Les deux matières partagent leurs coordonnées en mètres, sans UV."""
    name = "Appui · Calcaire coquillier" if stone else "Garde-corps · Peinture et oxydation"
    if bpy.data.materials.get(name):
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (.43, .39, .31, 1) if stone else (.012, .012, .015, 1)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()

    def node(kind, label, x, y):
        n = nodes.new("ShaderNode"+kind)
        n.label = label
        n.location = (x, y)
        return n

    coord = node("TexCoord", "Repère en mètres", -1490, 100)
    def noise(label, row, scale, detail, roughness, distortion):
        n = node("TexNoise", label, -1230, row)
        links.new(coord.outputs['Object'], n.inputs['Vector'])
        for key, value in (("Scale", scale), ("Detail", detail), ("Roughness", roughness),
                           ("Distortion", distortion)):
            n.inputs[key].default_value = value
        return n.outputs["Fac"]

    def mix(a, b, weight, x, y, label):
        n = node("MixRGB", label, x, y)
        n.inputs[0].default_value = weight
        links.new(a, n.inputs[1])
        links.new(b, n.inputs[2])
        return n.outputs[0]

    def ramp(label, data, source, x, y):
        n = node("ValToRGB", label, x, y)
        r = n.color_ramp
        r.elements.remove(r.elements[-1])
        for i, (position, rgb) in enumerate(data):
            e = r.elements.new(position) if i else r.elements[0]
            e.position = position
            e.color = (*rgb, 1)
        links.new(source, n.inputs[0])
        return n.outputs[0]

    def bump(label, source, strength, distance, x, y, normal=None):
        n = node("Bump", label, x, y)
        n.inputs["Strength"].default_value = strength
        n.inputs["Distance"].default_value = distance
        links.new(source, n.inputs["Height"])
        if normal is not None:
            links.new(normal, n.inputs["Normal"])
        return n.outputs["Normal"]

    broad = noise("Patine", 540, 4.7 if stone else 6.3, 5, .61, .19)
    chips = noise("Éclats", 185, 53 if stone else 45, 5, .67, .27)
    fine = noise("Grain", -180, 328 if stone else 257, 3, .56, .12)
    grain = mix(chips, fine, .32 if stone else .23, -942, 116, "Irrégularités")
    field = mix(grain, broad, .33 if stone else .108, -718, 389, "Usure")
    if stone:
        palette = [
            (.307, (.078, .058, .042)), (.363, (.157, .125, .082)),
            (.432, (.31, .264, .204)), (.502, (.445, .404, .325)),
            (.596, (.608, .573, .492)), (.68, (.757, .717, .635)),
        ]
    else:
        palette = [
            (.29, (.003, .0031, .0038)), (.49, (.011, .011, .014)),
            (.562, (.017, .017, .022)), (.583, (.02, .014, .012)),
            (.587, (.43, .334, .227)), (.594, (.061, .031, .016)),
            (.623, (.203, .088, .023)), (.696, (.283, .162, .064)),
        ]
    albedo = ramp("Suintements" if stone else "Laque noire et rouille", palette, field, -460, 416)
    if stone:
        pores = ramp("Inclusions", [(.344, (.124, .085, .047)),
                                   (.402, (.962, .932, .91)), (.64, (1.22,)*3)], fine, -433, -375)
        pitted = node('MixRGB', 'Calcaire érodé', -76, 434)
        pitted.blend_type = 'MULTIPLY'
        pitted.inputs[0].default_value = .88
        links.new(albedo, pitted.inputs[1])
        links.new(pores, pitted.inputs[2])
        albedo = pitted.outputs[0]
    relief = ramp("Pores" if stone else "Lacunes", [
        (.33 if stone else .579, (.14,)*3 if stone else (.75,)*3),
        (.451 if stone else .596, (.68,)*3 if stone else (.12,)*3),
    ], field, -480, -123)
    normal = bump("Granulation", grain, .71 if stone else .54, .004 if stone else .0027,
                  -62, -351)
    normal = bump("Écailles", relief, .74 if stone else .54, .002 if stone else .00059,
                  179, -116, normal)
    rough = ramp("Réponse au ciel", [(.29, (.54,)*3 if stone else (.146,)*3),
                                     (.68, (.94,)*3 if stone else (.53,)*3)], grain, -448, 131)
    shader = node("BsdfPrincipled", name, 440, 265)
    shader.inputs["Specular IOR Level"].default_value = .26 if stone else .47
    shader.inputs["Metallic"].default_value = 0 if stone else .13
    links.new(albedo, shader.inputs['Base Color'])
    links.new(rough, shader.inputs['Roughness'])
    links.new(normal, shader.inputs['Normal'])
    out = node("OutputMaterial", "Surface", 777, 246)
    links.new(shader.outputs[0], out.inputs[0])
    return mat


def railing(parent, collection):
    """Repère du parent : X vers la droite, Y vers le dehors, Z vertical."""
    iron, stone = _surface(), _surface(True)
    objects = []
    rng = Random(1977)

    def mesh(name, verts, faces, material=iron, bevel=0, smooth=False):
        data = bpy.data.meshes.new(name)
        data.from_pydata(verts, [], faces)
        data.materials.append(material)
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(data)
        bm.free()
        if smooth:
            data.polygons.foreach_set('use_smooth', [True]*len(data.polygons))
        data.update()
        obj = bpy.data.objects.new(name, data)
        collection.objects.link(obj)
        obj.parent = parent
        if bevel:
            mod = obj.modifiers.new("Arêtes émoussées", 'BEVEL')
            mod.width = bevel
            mod.segments = 3
            mod.limit_method = 'ANGLE'
            mod.angle_limit = .51
            mod.harden_normals = True
        objects.append(obj)
        return obj

    def bridge(v, f, rings):
        count = len(rings[0])
        at = len(v)
        f.append(tuple(range(at, at+count)))
        for i, ring in enumerate(rings):
            if i:
                for j in range(count):
                    m, n = at+j, at+(j+1) % count
                    f.append((m-count, n-count, n, m))
            v.extend(ring)
            at += count
        f.append(tuple(reversed(range(at-count, at))))

    def block(v, f, x, y, z, w, depth, h):
        bridge(v, f, [[(x+a*w*.5, y+b*depth*.5, z+q*h*.5)
                       for a, b in ((-1,-1), (1,-1), (1,1), (-1,1))] for q in (-1, 1)])

    def X(u):
        return (u-_W*.5)*_PX

    def Z(v):
        return (_HORIZON-v)*_PX

    # Les deux génératrices tangentes, et non les pôles de la section,
    # fixent dans l'image la largeur exacte de la main courante.
    def section(x):
        top = .731*_H + .004*_H*x/(_W*_PX)
        a = (top-_HORIZON)/_F
        b = a+.031*_H/_F
        r = _DEPTH*(b-a)/(sqrt(1+a*a)+sqrt(1+b*b))
        return -_DEPTH*a-r*sqrt(1+a*a), r

    v, f, rings = [], [], []
    for i in range(331):
        x = (i-165)*.009
        center, r = section(x)
        ring = []
        for j in range(64):
            radius = r+rng.uniform(-.00018, .00018)
            a = tau*j/64
            ring.append((x, _DEPTH+radius*cos(a), center+radius*sin(a)))
        rings.append(ring)
    bridge(v, f, rings)
    top = mesh("Main courante · Ø 45 mm", v, f, smooth=True)
    top['axe_y_m'] = _DEPTH
    top['pente'] = -.004*_H/_W

    v, f = [], []
    block(v, f, 0, _DEPTH, Z(884.5), 2.97, .021, .0165)
    for u in (261, 512, 885, 1290, 1572):
        x = X(u)
        z, r = section(x)
        h = z-_STONE
        block(v, f, x, _DEPTH, _STONE+h/2, .0245, .0245, h)
        block(v, f, x, _DEPTH, z-r-.001, .034, .032, .009)
        block(v, f, x, _DEPTH, Z(884.5), .031, .031, .021)
        block(v, f, x, _DEPTH, _STONE+.004, .048, .052, .009)
        block(v, f, x, _DEPTH, _STONE+.012, .033, .035, .011)
    mesh("Montants, sabots et traverse basse", v, f, bevel=.00136)

    def scroll(u, sign, lower, width):
        # Le ruban forgé se resserre dans l'oeil de la volute.
        center = 801.4+.0014*(u-836)
        curves = ([
            ((12,0),(12,49),(28,76),(58,76)),
            ((58,76),(83,76),(95,52),(78,36)),
            ((78,36),(67,26),(51,39),(62,47)),
            ((62,47),(66,50),(70,47),(69,44)),
        ] if lower else [
            ((12,0),(12,-56),(35,-72),(61,-72)),
            ((61,-72),(89,-72),(98,-45),(86,-32)),
            ((86,-32),(77,-21),(58,-28),(66,-39)),
            ((66,-39),(69,-44),(76,-43),(75,-38)),
        ])
        path = []
        for j, points in enumerate(curves):
            a,b,c,d = [Vector(p) for p in points]
            steps = (22, 18, 14, 8)[j]
            for k in range(int(j!=0), steps+1):
                t = k/steps
                p = (1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d
                path.append(Vector((X(u+sign*(12+(p.x-12)*width)), Z(center+p.y))))
        rings = []
        for i, p in enumerate(path):
            t = i/(len(path)-1)
            dx, dz = (path[min(len(path)-1, i+1)]-path[max(0, i-1)]).normalized()
            thick = (.0071-.0024*t**3)*rng.uniform(.976, 1.024)
            rings.append([(p.x-dz*thick*s, _DEPTH+b*.0097, p.y+dx*thick*s)
                          for s, b in ((-1,-1),(1,-1),(1,1),(-1,1))])
        return rings

    for u, scale in ((512,.965), (885,1.), (1290,1.103)):
        v, f = [], []
        for side in (-1, 1):
            for bottom in (False, True):
                bridge(v, f, scroll(u, side, bottom, scale*rng.uniform(.98, 1.025)))
        z = Z(801.4+.0014*(u-836))
        block(v, f, X(u), _DEPTH, z, .055, .031, .011)
        for k in (-1, 1):
            block(v, f, X(u), _DEPTH, z+k*.0052, .057, .033, .003)
        mesh("Volutes jumelées · "+str(u), v, f, bevel=.00085)

    # Appui continu, grain de pierre sur la face supérieure. Son bord
    # avant reste au-delà du champ. La légère usure du nez est géométrique.
    v, f, rings = [], [], []
    for i in range(337):
        x = (i-168)*.009
        rear = _REAR+rng.uniform(-.0014, .0014)
        chip = .002+rng.random()**3*.0042
        z = _STONE+rng.uniform(-.00056,.00056)
        ring = [(x, 2.37, _STONE-.127), (x, 2.37, _STONE),
                (x, rear-.054, _STONE), (x, rear-chip, z), (x, rear, z-chip),
                (x, rear, _STONE-.127)]
        rings.append(ring)
    bridge(v, f, rings)
    ledge = mesh("Appui · Calcaire taillé", v, f, stone)
    ledge['dessus_z_m'] = _STONE
    ledge['fond_y_m'] = _REAR
    return objects
