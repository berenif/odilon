"""Appui de fenêtre en calcaire, en mètres dans le repère du plan."""
from random import Random

import bpy
import bmesh


_W, _H = 1672, 941
_F, _HORIZON = 40 * _W / 36, .542 * _H
_REAR = 3.49
_STONE = -(.961 * _H - _HORIZON) * _REAR / _F


def _surface():
    """Texture de la pierre en mètres, sans UV."""
    name = "Appui · Calcaire coquillier"
    if bpy.data.materials.get(name):
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (.43, .39, .31, 1)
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

    broad = noise("Patine", 540, 4.7, 5, .61, .19)
    chips = noise("Éclats", 185, 53, 5, .67, .27)
    fine = noise("Grain", -180, 328, 3, .56, .12)
    grain = mix(chips, fine, .32, -942, 116, "Irrégularités")
    field = mix(grain, broad, .33, -718, 389, "Usure")
    palette = [
            (.307, (.078, .058, .042)), (.363, (.157, .125, .082)),
            (.432, (.31, .264, .204)), (.502, (.445, .404, .325)),
            (.596, (.608, .573, .492)), (.68, (.757, .717, .635)),
        ]
    albedo = ramp("Suintements", palette, field, -460, 416)
    pores = ramp("Inclusions", [(.344, (.124, .085, .047)),
                                   (.402, (.962, .932, .91)), (.64, (1.22,)*3)], fine, -433, -375)
    pitted = node('MixRGB', 'Calcaire érodé', -76, 434)
    pitted.blend_type = 'MULTIPLY'
    pitted.inputs[0].default_value = .88
    links.new(albedo, pitted.inputs[1])
    links.new(pores, pitted.inputs[2])
    albedo = pitted.outputs[0]
    relief = ramp("Pores", [
        (.33, (.14,)*3),
        (.451, (.68,)*3),
    ], field, -480, -123)
    normal = bump("Granulation", grain, .71, .004,
                  -62, -351)
    normal = bump("Écailles", relief, .74, .002,
                  179, -116, normal)
    rough = ramp("Réponse au ciel", [(.29, (.54,)*3),
                                     (.68, (.94,)*3)], grain, -448, 131)
    shader = node("BsdfPrincipled", name, 440, 265)
    shader.inputs["Specular IOR Level"].default_value = .26
    shader.inputs["Metallic"].default_value = 0
    links.new(albedo, shader.inputs['Base Color'])
    links.new(rough, shader.inputs['Roughness'])
    links.new(normal, shader.inputs['Normal'])
    out = node("OutputMaterial", "Surface", 777, 246)
    links.new(shader.outputs[0], out.inputs[0])
    return mat


def sill(parent, collection):
    """Repère du parent : X vers la droite, Y vers le dehors, Z vertical."""
    stone = _surface()
    objects = []
    rng = Random(1977)

    def mesh(name, verts, faces, material=stone, bevel=0, smooth=False):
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

    # Appui continu, grain de pierre sur la face supérieure. Son bord
    # avant reste au-delà du champ. La légère usure du nez est géométrique.
    v, f, rings = [], [], []
    for i in range(337):
        x = (i-168)*.0106
        rear = _REAR+rng.uniform(-.0014, .0014)
        chip = .002+rng.random()**3*.0042
        z = _STONE+rng.uniform(-.00056,.00056)
        ring = [(x, 2.97, _STONE-.127), (x, 2.97, _STONE),
                (x, rear-.054, _STONE), (x, rear-chip, z), (x, rear, z-chip),
                (x, rear, _STONE-.127)]
        rings.append(ring)
    bridge(v, f, rings)
    ledge = mesh("Appui · Calcaire taillé", v, f, stone)
    ledge['dessus_z_m'] = _STONE
    ledge['fond_y_m'] = _REAR
    return objects
