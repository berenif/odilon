"""Arbres d'alignement. Géométrie locale en mètres, sans ressources externes."""
from math import cos, sin, sqrt, tau
from random import Random

import bpy
from mathutils import Vector


_UP = Vector((0, 0, 1))

# Réflectances linéaires. Les rameaux extérieurs pâlissent avant le coeur.
_PALETTE = (
    ("Lierre", (.044, .058, .022)),
    ("Mousse", (.062, .079, .032)),
    ("Laurier", (.076, .097, .039)),
    ("Olivier", (.096, .112, .041)),
    ("Tilleul", (.126, .135, .046)),
    ("Lichen", (.157, .150, .051)),
    ("Foin", (.191, .167, .055)),
    ("Tabac", (.174, .116, .036)),
    ("Ocre", (.254, .170, .045)),
)


def _material(label, color, bark=False):
    name = "Boulevard · " + label
    existing = bpy.data.materials.get(name)
    if existing is not None:
        return existing
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (520, 0)
    surface = nodes.new("ShaderNodeBsdfPrincipled")
    surface.location = (-60, 110)
    surface.inputs["Base Color"].default_value = (*color, 1)
    surface.inputs["Roughness"].default_value = .83 if bark else .59
    surface.inputs["Specular IOR Level"].default_value = .17 if bark else .23
    if bark:
        coords = nodes.new("ShaderNodeTexCoord")
        coords.location = (-1100, 100)
        scale = nodes.new("ShaderNodeVectorMath")
        scale.location = (-900, 100)
        scale.operation = 'MULTIPLY'
        scale.inputs[1].default_value = (2.1, 2.1, .6)
        noise = nodes.new("ShaderNodeTexNoise")
        noise.location = (-690, 100)
        noise.inputs["Scale"].default_value = 6.
        noise.inputs["Detail"].default_value = 3.
        ramp = nodes.new("ShaderNodeValToRGB")
        ramp.location = (-430, 200)
        for i, (p, col) in enumerate(((.3, (.027, .020, .014)), (.67, (.151, .126, .088)))):
            ramp.color_ramp.elements[i].position = p
            ramp.color_ramp.elements[i].color = (*col, 1)
        bump = nodes.new("ShaderNodeBump")
        bump.location = (-390, -80)
        bump.inputs["Strength"].default_value = .36
        bump.inputs["Distance"].default_value = .011
        for a, slot, b, target in (
            (coords, "Object", scale, 0), (scale, 0, noise, "Vector"),
            (noise, "Fac", ramp, 0), (noise, "Fac", bump, "Height"),
            (ramp, 0, surface, "Base Color"), (bump, 0, surface, "Normal"),
            (surface, 0, out, "Surface"),
        ):
            links.new(a.outputs[slot], b.inputs[target])
    else:
        tissue = nodes.new("ShaderNodeBsdfTranslucent")
        tissue.location = (-65, -245)
        tissue.inputs["Color"].default_value = (*(c * 1.36 for c in color), 1)
        blend = nodes.new("ShaderNodeMixShader")
        blend.location = (300, 10)
        blend.inputs[0].default_value = .185
        links.new(surface.outputs[0], blend.inputs[1])
        links.new(tissue.outputs[0], blend.inputs[2])
        links.new(blend.outputs[0], out.inputs[0])
    return mat


def tree(name, x, y, base, height, radius, seed, detail, collection):
    """Crée un groupe déplaçable avec deux maillages éditables, bois et feuilles.

    Le détail 2 garde les pousses et les feuilles individuelles, le détail 1
    réunit les extrémités, le détail 0 suggère des bouquets à l'échelle de la rue.
    """
    d = max(0, min(2, int(detail)))
    if min(height, radius) <= 0:
        raise ValueError("Hauteur et rayon doivent être positifs.")
    rand = Random(seed)
    U = rand.uniform
    trunk_v, trunk_f = [], []
    leaf_v, leaf_f, pigments = [], [], []

    def wood(path, radii, sides):
        # Transporter la même base de proche en proche pour éviter les torsions.
        start = len(trunk_v)
        axis = Vector((1, 0, 0))
        for i, (p, r) in enumerate(zip(path, radii)):
            v = (path[min(len(path)-1, i+1)] - path[max(0, i-1)]).normalized()
            if abs(v.dot(axis)) > .99:
                axis = Vector((0, 1, 0))
            right = v.cross(axis).normalized()
            axis = right.cross(v).normalized()
            for j in range(sides):
                a = tau*j/sides
                trunk_v.append(p + (axis*cos(a)+right*sin(a))*r)
                if i:
                    old = start + sides*(i-1)
                    m, n = old+j, old+(j+1) % sides
                    trunk_f.append((m, n, n+sides, m+sides))

    def vec(a, r, h):
        return Vector((r*cos(a), r*sin(a), h))

    def leaf(p, a, slope, length, tint):
        # Limbe asymétrique. La côte centrale se relève à la pointe.
        direction = vec(a, cos(slope), sin(slope))
        tangent = vec(a+tau/4, 1, 0)
        normal = direction.cross(tangent)
        roll = U(-.91, .91)
        side = (tangent*cos(roll)+normal*sin(roll))*length*U(.33, .54)
        tip = direction*length
        skew = normal*length*U(-.089, .08)
        ix = len(leaf_v)
        if d == 2:
            pts = (p, p+tip*.23-side*.86, p+tip*.48-side+skew,
                   p+tip*.68-side*.54, p+tip+skew, p+tip*.62+side*.73,
                   p+tip*.36+side+skew, p+tip*.14+side*.47)
        elif d == 1:
            pts = (p, p+tip*.27-side, p+tip*.63-side*.74,
                   p+tip+skew, p+tip*.57+side*.85, p+tip*.24+side*.84)
        else:
            pts = (p, p+tip*.18-side*.93, p+tip*.37-side*.62,
                   p+tip*.72-side, p+tip*.78-side*.25, p+tip+skew,
                   p+tip*.68+side*.58, p+tip*.72+side, p+tip*.25+side*.72)
        leaf_v.extend(pts)
        leaf_f.append(tuple(range(ix, ix+len(pts))))
        pigments.append(max(0, min(len(_PALETTE)-1, round(tint))))

    # La fourche reste assez haute pour dégager le trottoir. Un axe plus
    # court et un déport du tronc évitent une symétrie autour de la rue.
    half = min(.38*height, radius*U(.89, 1.19))
    center = height-half
    origin = vec(U(0, tau), radius*U(.035, .12), center)
    girth = min(radius*.073, height*.021)
    trunk = [Vector((0., 0., 0.)), origin*.17 + _UP*(center*.15),
             origin*.56 + _UP*(center*.44-half*.8),
             origin+vec(U(0, tau), radius*.06, -.37*half),
             origin+vec(U(0, tau), radius*.09, .24*half)]
    wood(trunk, [girth*f for f in (1.29, .94, .81, .61, .28)], (4, 6, 9)[d])
    primary, secondary, twigs, sprays, count = ((7, 3, 1, 1, 12), (9, 4, 3, 3, 10),
                                                (13, 6, 7, 6, 12))[d]
    autumn = U(2.4, 4.1)
    phase = U(0, tau)
    for i in range(primary):
        q = i/(primary-1)
        bearing = phase+i*2.39996+U(-.23, .23)
        node = 2 if q < .55 else 3
        start = trunk[node].lerp(trunk[node+1], (.03+.91*q)*2 % 1)
        level = -.32+.99*q+U(-.08, .08)
        extent = radius*U(.79, .95)*sqrt(1-level*level)
        reach = origin+vec(bearing, extent*.74, level*half)
        mid = start.lerp(reach, .54)+vec(bearing+1.45, U(-.13, .13)*radius, .065*half)
        thick = girth*(.51-.21*q)
        wood([start, mid, reach], [thick, thick*.72, thick*.28], (3, 4, 6)[d])
        season = autumn+U(-1.35, 1.35)
        for j in range(secondary):
            az = bearing+U(-.19, .19)+.97*(j/(secondary-1)-.5)
            fork = mid.lerp(reach, U(.04, .98))
            z = min(.889, level+U(-.16, .29))
            reach2 = origin+vec(az, radius*U(.61, .94)*sqrt(1-z*z), z*half)
            elbow = fork.lerp(reach2, .54)+vec(az+.79, U(-.09, .09)*radius, -.062*half)
            if d:
                wood([fork, elbow, reach2], [thick*.48, thick*.27, thick*.14], 4 if d==2 else 3)
            group = season+U(-1, 1)
            for k in range(twigs):
                twig = elbow.lerp(reach2, U(.16, 1.))
                angle = az+U(-1.96, 1.96)
                end = twig+vec(angle, U(.054, .235)*radius, U(-.14, .21)*half)
                if d == 2:
                    bend = twig.lerp(end, .42)+vec(angle+1.27, .036*radius, -.042*half)
                    wood([twig, bend, end], [thick*.187, thick*.139, thick*.066], 3)
                elif d:
                    wood([twig, end], [thick*.23, thick*.09], 3)
                for l in range(sprays):
                    begin = (bend if d == 2 else twig).lerp(end, U(.05, 1))
                    a = angle+l*2.4+U(-1, 1)
                    shoot = begin+vec(a, radius*U(.08, .165), U(-.14, .16)*half)
                    if d == 2:
                        wood([begin, shoot], [thick*.076, thick*.019], 3)
                    hue = group+U(-1.02, 1.02)+.82*(shoot.z-center)/half
                    for m in range(count):
                        t = (m+U(.1, .94))/count
                        ang = a+m*2.4+U(-.34, .34)
                        length = radius*(.37, .115, .034)[d]*U(.67, 1.23)
                        p = begin.lerp(shoot, t)
                        leaf(p, ang, U(-.91, .51)+t*.22, length, hue+rand.gauss(0, .99))

    root = bpy.data.objects.new(name, None)
    collection.objects.link(root)
    root.location = (x, y, base)
    root.empty_display_size = .35
    root["graine"], root["detail"] = int(seed), d
    root["hauteur_m"], root["rayon_m"] = height, radius
    for part, vertices, faces, materials in (
        ("Écorce", trunk_v, trunk_f, [_material("Écorce", (.09, .073, .045), True)]),
        ("Feuillage", leaf_v, leaf_f, [_material(label, c) for label, c in _PALETTE]),
    ):
        mesh = bpy.data.meshes.new(name+" · "+part)
        mesh.from_pydata(vertices, [], faces)
        for mat in materials:
            mesh.materials.append(mat)
        if vertices is leaf_v:
            mesh.polygons.foreach_set("material_index", pigments)
        else:
            mesh.polygons.foreach_set("use_smooth", [True]*len(faces))
        mesh.update()
        obj = bpy.data.objects.new(mesh.name, mesh)
        collection.objects.link(obj)
        obj.parent = root
    return root
