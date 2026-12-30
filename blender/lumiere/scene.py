"""Une copie autonome de l'architecture, pour examiner la lumière sous Cycles.

Les clés sont calculées par scripts/chronologie.mjs. Aucun pilote, script
embarqué ou accès au réseau n'est nécessaire pour lire le fichier résultant.
"""
import argparse
from hashlib import sha256
import json
from math import e, log, radians
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from soir import circuit, rooms, rain, composition, lorette
from rayons import neighbours


def fingerprint(scene):
    """Empreinte des positions, faces et transformations de chaque bâtiment."""
    h = sha256()
    for obj in sorted(scene.objects, key=lambda ob: ob.name):
        if obj.type != 'MESH' or not obj.visible_camera or obj.hide_render:
            continue
        mesh = obj.data
        h.update(obj.name.encode('utf-8'))
        h.update(np.asarray(obj.matrix_world, '<f4').tobytes())
        for data, field, dtype, n in [(mesh.vertices, 'co', '<f4', 3),
                                      (mesh.loops, 'vertex_index', '<i4', 1),
                                      (mesh.polygons, 'loop_start', '<i4', 1)]:
            buffer = np.empty(len(data)*n, dtype=dtype)
            data.foreach_get(field, buffer)
            h.update(buffer.tobytes())
    return h.hexdigest()


def shade(scene):
    """Seuls les rayons d'ombre rencontrent ce maillage hors champ."""
    triangles = neighbours()
    mesh = bpy.data.meshes.new('Silhouettes hors champ')
    mesh.from_pydata(triangles.reshape(-1, 3).tolist(), [],
                     np.arange(len(triangles)*3).reshape(-1, 3).tolist())
    mesh.update()
    group = bpy.data.collections.new('12 · Hors champ')
    scene.collection.children.link(group)
    obj = bpy.data.objects.new('Toits voisins · ombres seules', mesh)
    group.objects.link(obj)
    obj.visible_camera = obj.visible_diffuse = obj.visible_glossy = False
    obj.visible_transmission = obj.visible_volume_scatter = False
    obj.visible_shadow = True
    obj.display_type = 'BOUNDS'
    obj.hide_select = True
    obj['Référence'] = 'IGN · BD TOPO et LiDAR HD · Licence Ouverte 2.0'
    return len(triangles)


def glass(scene, folder):
    atlas = bpy.data.images.load(str(folder/'interieurs.exr'))
    atlas.pack()
    atlas.filepath = '//interieurs.exr'
    atlas.name = 'Huit intérieurs · rue Laffitte'
    gains = []
    for attr in rooms(scene, atlas):
        nodes, links = attr.id_data.nodes, attr.id_data.links
        dest = attr.outputs['Color'].links[0].to_socket
        pair = nodes.new('ShaderNodeVectorMath')
        pair.operation = 'ADD'
        pair.location = (766, -1459)
        for i, key in enumerate(('veille', 'logement')):
            port = attr if i == 0 else nodes.new('ShaderNodeAttribute')
            port.attribute_name = key
            port.location = (184, -972-i*326)
            value = nodes.new('ShaderNodeVectorMath')
            value.operation = 'SCALE'
            value.label = 'Veille' if not i else 'Pièces du soir'
            value.location = (453, -972-i*326)
            links.new(port.outputs['Color'], value.inputs[0])
            links.new(value.outputs[0], pair.inputs[i])
            gains.append((value.inputs['Scale'], 'rooms' if i else 'lamps'))
        links.new(pair.outputs[0], dest)
    return gains


def atmosphere(scene):
    """Relire le graphe déjà créé dans Architecture.blend, y compris dans la pile 5.3."""
    if hasattr(scene, 'compositor_effects'):
        return scene.compositor_effects['Atmosphère de Paris'].node_group
    if hasattr(scene, 'compositing_node_group'):
        return scene.compositing_node_group
    return scene.node_tree


def air(scene):
    # La sortie Mist a été divisée par la couverture dans la scène d'origine.
    # Les rayons qui visent le ciel restent donc séparés de la pierre.
    mist = scene.world.mist_settings
    mist.start, mist.depth, mist.falloff = 0, 2510, 'LINEAR'
    tree = atmosphere(scene)
    density = tree.nodes['Densité de brume']
    haze = density.outputs[0].links[0].to_node
    tint = haze.inputs[2].links[0].from_node.inputs[2]
    trans = tree.nodes.new(density.bl_idname)
    trans.operation = 'POWER'
    trans.label = 'Transmission'
    trans.location = (265, -251)
    trans.inputs[0].default_value = e
    tree.links.new(density.outputs[0], trans.inputs[1])
    veil = tree.nodes.new(density.bl_idname)
    veil.operation = 'SUBTRACT'
    veil.inputs[0].default_value = 1
    veil.label = 'Lumière diffusée'
    veil.location = (480, -230)
    tree.links.new(trans.outputs[0], veil.inputs[1])
    tree.links.new(veil.outputs[0], haze.inputs[0])
    n = haze
    while True:
        n.location.x += 460
        if not n.outputs or not n.outputs[0].links:
            break
        n = n.outputs[0].links[0].to_node
    return density.inputs[1], tint


def sky_veil(world):
    # La teinte diffusée dans l'air doit rejoindre celle du ciel sans laisser
    # de silhouette artificielle derrière une couche de brouillard opaque.
    tree = world.node_tree
    bg = next(node for node in tree.nodes if node.type == 'BACKGROUND')
    link = bg.inputs['Color'].links[0].from_node
    color = link.inputs[2]
    node = tree.nodes.new('ShaderNodeMixRGB')
    node.label = 'Nuages bas et brouillard'
    node.location = (520, 800)
    tree.links.new(color.links[0].from_socket, node.inputs[1])
    tree.links.new(node.outputs[0], color)
    return node.inputs[0], node.inputs[2]


def smooth(lo, hi, value):
    t = min(1., max(0., (value-lo)/(hi-lo)))
    return t*t*(3-2*t)


def coatings():
    rain()
    ports = []
    for mat in bpy.data.materials:
        if mat.get('usage') not in ('road', 'mark'):
            continue
        nodes = mat.node_tree.nodes
        shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
        ports.append(shader.inputs['Coat Weight'])
        rough = shader.inputs['Coat Roughness'].links[0].from_node
        bump = shader.inputs['Coat Normal'].links[0].from_node
        noise = rough.inputs[0].links[0].from_node
        coord = noise.inputs['Vector'].links[0].from_node
        for n, pos in [(coord, (-415,-2356)), (noise,(-169,-2356)),
                       (rough,(145,-2260)), (bump,(186,-2559))]:
            n.location = pos
    return ports


def put(port, val, frame):
    port.default_value = val
    port.keyframe_insert('default_value', frame=frame)

def animate(scene, plan, folder):
    sun = scene.objects['Soleil orientable']
    sun.name = 'Soleil · 19 boulevard des Italiens'
    for block in (sun, sun.data, scene.world.node_tree, atmosphere(scene)):
        block.animation_data_clear()
    scene.name = 'Rue Laffitte · Lumière et météo'
    scene.timeline_markers.clear()
    scene.render.fps = plan['fps']
    scene.render.fps_base = 1
    scene.render.filepath = '//Lumière-'
    scene.frame_start, scene.frame_end = 1, plan['frames'][-1]['frame']
    scene.use_preview_range = True
    scene.frame_preview_start, scene.frame_preview_end = 1, plan['last']
    scene.world.name = 'Ciel de Paris'
    sky = {node.label: node for node in scene.world.node_tree.nodes}
    reflected = sky['Éclairement des ombres'].outputs[0]
    apparent = sky['Couleur du ciel apparent'].outputs[0]
    density, horizon = air(scene)
    overcast, vapour = sky_veil(scene.world)
    lights = circuit(scene)
    lights.name = '10 · Éclairage du soir'
    luminaires = [(obj.data, obj.data.energy) for obj in lights.objects]
    windows = glass(scene, folder)
    pavement = coatings()
    faces = shade(scene)

    def store(name, value, frame):
        scene[name] = float(value)
        scene.keyframe_insert(data_path='["'+name+'"]', frame=frame, group='Paris')

    rotation = None
    for p in plan['frames']:
        i = p['frame']
        if 'name' in p:
            scene.timeline_markers.new(p['time']+' · '+p['name'], frame=i)
        direction = Vector(p['sun']).normalized()
        q = (-direction).to_track_quat('-Z', 'Y')
        rotation = q.to_euler('XYZ', rotation) if rotation else q.to_euler('XYZ')
        sun.rotation_euler = rotation
        sun.keyframe_insert('rotation_euler', frame=i)
        sun.data.energy = p['beam'][0]*2.59
        sun.data.color = tuple(x/p['beam'][0] for x in p['beam']) if p['beam'][0] else (1.,.61,.34)
        sun.data.angle = radians(p['penumbra'])
        for key in ['energy', 'color', 'angle']:
            sun.data.keyframe_insert(key, frame=i)
        for key, name in [('altitude','Hauteur solaire (°)'),('azimuth','Azimut (°)'),
                          ('visibility','Visibilité (m)'),('rain','Averse'),
                          ('road','Chaussée mouillée'),('zinc','Zinc humide'),('wet','Pierre humide')]:
            store(name, p[key], i)
        for lamp, power in luminaires:
            lamp.energy = power*p['lamps']
            lamp.keyframe_insert('energy', frame=i)
        for port, key in windows:
            put(port, p[key], i)
        for port in pavement:
            put(port, .886*p['road'], i)
        # Interprétation en radiance pour le rendu AgX de l'atelier 02.
        k = (.474-.079*p['night']+.017*p['blue'])*(1-.13*p['rain'])
        r, g, b = [v*k for v in p['sky']]
        warm = p['soleil']*(1-p['clouds'])
        put(reflected, (r*.717, g*.828, b, 1.), i)
        put(apparent, (r*(1.59+warm*1.52), g*1.49, b*(1.37-.49*warm), 1.), i)
        mist = (r*(.94+.34*warm), g, b*1.067, 1.)
        put(horizon, mist, i)
        put(vapour, mist, i)
        ceiling = .944*smooth(.41, 1, p['clouds'])
        put(overcast, 1-smooth(740, 7800, p['visibility'])*(1-ceiling), i)
        put(density, log(.05)*scene.world.mist_settings.depth/p['visibility'], i)

    for action in bpy.data.actions:
        curves = action.fcurves if hasattr(action, 'fcurves') else (
            curve for layer in action.layers for strip in layer.strips
            for bag in strip.channelbags for curve in bag.fcurves)
        for curve in curves:
            for point in curve.keyframe_points:
                point.interpolation = 'LINEAR'
    # Les cinq témoins restent accessibles en sortant de la plage de prévisualisation.
    scene.frame_set(1)
    return dict(occultants=faces, sources=len(luminaires), fenetres=len(windows)//2)


NOTES = """Rue Laffitte · Soleil de Paris

Les images 1 à 2 200 suivent l'étude « Après l'averse » du 14 septembre 2026,
de 16 h à 21 h 24, à 25 images par seconde. La chronologie ralentit au début
de l'averse et au retour de la météo. Les marqueurs portent l'heure de Paris.
Ce parcours est une reconstitution. Odilon.html reçoit les bulletins en direct.

Choisir une image puis appuyer sur F12 pour examiner les rayons de Cycles.
Le fichier conserve l'objectif, les matériaux et les recadrages du balcon.
Le maillage de la collection 12 ne rencontre que les rayons d'ombre.
La collection 10 éclaire les rues et les monuments. Les vitres contiennent
les émissions et les réflexions. On peut les examiner dans le graphe matériau.

Hors de la plage de prévisualisation, on trouve cinq contrôles indépendants.
2201  21 juin à midi solaire
2202  21 décembre à midi solaire
2203  Visibilité de 45 km
2204  Visibilité de 3 km
2205  Visibilité de 600 m

Dans les propriétés de scène, la hauteur du soleil et l'azimut sont en degrés,
la visibilité en mètres et les trois réserves d'eau entre 0 et 1.
Le rendu de travail garde le ciel procédural, le traitement AgX et le champ
complet du capteur. Pour la fenêtre finale, les gouttes, le vent, les nuages
en mouvement et la lumière sur le plumage, ouvrir Lumiere.html.

Le fichier se lit hors ligne. Les images sont intégrées. Les calculs du site
et la méthode de reconstruction sont décrits dans blender/lumiere/README.md.
Sources de la géométrie et des matières dans les deux textes précédents.
Bâtiments hors champ © IGN, Licence Ouverte 2.0. Éclairage public © Ville de
Paris, ODbL. La hauteur de 6,4 m des consoles est estimée.
"""


def build(scene, folder, path):
    if path == Path(bpy.data.filepath).resolve():
        raise ValueError('Prévoir un fichier distinct pour l’étude de lumière')
    plan = json.loads((folder/'chronologie.json').read_text(encoding='utf8'))
    scene.frame_set(1)
    crops, church = composition(scene), lorette(scene)
    before = fingerprint(scene)
    stats = animate(scene, plan, folder)
    bpy.context.view_layer.update()
    assert before == fingerprint(scene)
    assert crops == composition(scene) and church == lorette(scene)
    for pic in bpy.data.images:
        if pic.source == 'FILE':
            assert pic.packed_file, pic.name
    notes = bpy.data.texts.new('03 · Lumière et météo')
    notes.write(NOTES)
    notes.current_line_index = 0
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'TEXT_EDITOR':
                area.spaces.active.text = notes
                area.spaces.active.top = 0
    path.parent.mkdir(exist_ok=True, parents=True)
    stats.update(geometrie=before, cadrage=crops, lorette=church)
    (folder/'scene-lumiere.json').write_text(json.dumps(stats, indent=2, ensure_ascii=False)+'\n', encoding='utf8')
    print(stats, flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True, relative_remap=False)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('dossier', type=Path)
    cli.add_argument('copie', type=Path)
    args = cli.parse_args(sys.argv[sys.argv.index('--')+1:])
    build(bpy.context.scene, args.dossier.resolve(), args.copie.resolve())
