"""Ajouter la prise de rue au fichier Architecture.blend dans une copie autonome."""
import argparse
import json
from math import radians
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent/'lumiere'))
from scene import animate, composition, fingerprint, lorette
from camera import PARAMS, SIZE, axes, curvature

NAMES = dict(car='Citadine', compact='Petite voiture', estate='Break', saloon='Berline',
             taxi='Taxi', van='Fourgon', bike='Vélo', scooter='Scooter', kick='Trottinette',
             walk='Passant')
SURFACES = ('Carrosserie', 'Vitres', 'Caoutchouc', 'Acier', 'Feux rouges', 'Plaque',
            'Phares', 'Frein', 'Taxi', 'Clignotant', 'Manteau', 'Pantalon', 'Cheveux',
            'Peau', 'Toile', 'Doublure', 'Sac', 'Clignotant gauche', 'Pelage', 'Écran',
            'Col', 'Cou', 'Sourcils', 'Lèvres', 'Pli', 'Liseré', 'Orbite', 'Barbe',
            'Iris', 'Paupière', 'Mèche', 'Revers', 'Alliage', 'Selle', 'Rayons',
            'Joint', 'Jante', 'Pneu', 'Vitre teintée', 'Panneau', 'Arête', 'Bande',
            'Lentille')
SIGNALS = {'vert': (.025, .95, .53), 'orange': (1., .34, .018), 'rouge': (1., .018, .008)}
MOVING = 'Rue · trajet'


def curve(block, prop, points, index=-1, step=False):
    """Peupler une courbe entière en une passe, y compris les poses à 25 Hz."""
    if len(points) < 2 or all(p[1] == points[0][1] for p in points):
        if index < 0:
            setattr(block, prop, points[0][1])
        else:
            getattr(block, prop)[index] = points[0][1]
        return
    block.keyframe_insert(prop, frame=points[0][0], index=index)
    anim = block.id_data.animation_data
    curves = anim.action.layers[0].strips[0].channelbag(anim.action_slot).fcurves
    path = block.path_from_id(prop)
    fc = next(c for c in curves if c.data_path == path and c.array_index == max(0,index))
    fc.keyframe_points.add(len(points)-1)
    fc.keyframe_points.foreach_set('co', np.asarray(points, dtype='f').ravel())
    for p in fc.keyframe_points:
        p.interpolation = 'CONSTANT' if step else 'LINEAR'
    fc.update()


def material(label, rgb, rough=.71, metal=.0):
    m = bpy.data.materials.new(label)
    m.diffuse_color = (*rgb, 1.)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1.)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m, b


def glow(shader, rgb, points):
    shader.inputs['Emission Color'].default_value = (*rgb, 1.)
    curve(shader.inputs['Emission Strength'], 'default_value', points, step=True)


def lenses(scene, plan):
    """Allumer les six lentilles de la rue, sans modifier les coordonnées."""
    street = next(o for o in scene.objects if o.name.startswith('Rue Laffitte · Chaussée'))
    mesh = street.data
    slots = {i for i, m in enumerate(mesh.materials) if m.get('usage') == 'glass_dark'}
    faces = [(p, street.matrix_world @ p.center) for p in mesh.polygons if p.material_index in slots]
    totals = []
    for s in plan['lenses']:
        u, v = s['u'], s['v']-.225
        for position, (state, rgb) in enumerate(SIGNALS.items()):
            z = s['top']-.45+.241*position-curvature(u,v)
            origin = Vector((u,v,z))
            ids = [p for p, centre in faces if (centre-origin).length < .086]
            assert ids, (state, origin)
            m, b = material('Feu '+state+' · '+str(s['line']), (.007,.011,.014), .24)
            glow(b, rgb, [(f, 4.65 if active == state else .0) for f, active in s['keys']])
            mesh.materials.append(m)
            for face in ids:
                face.material_index = len(mesh.materials)-1
            totals.append(len(ids))
    return totals


def windows(scene, plan, folder):
    """Retrouver les groupes du jeu sur les centres des vrais vitrages."""
    grid = np.fromfile(folder/'circuits.rgb', dtype='u1').reshape(1440,3456,3)
    directions = axes()
    scale = PARAMS[-1]*1440/SIZE[1]
    result = dict(baies=0, animees=0)
    animated = {}
    for obj in scene.objects:
        if obj.type != 'MESH' or not obj.data.attributes.get('logement'):
            continue
        mesh = obj.data
        for key, group in [('logement','homes'),('veille','city')]:
            attr = mesh.attributes[key].data
            colors = np.empty((len(attr),4),dtype='f')
            attr.foreach_get('color', colors.ravel())
            for ix in np.flatnonzero(colors[:,3]):
                p = mesh.polygons[int(ix)]
                if mesh.materials[p.material_index].get('usage') == 'globe':
                    continue
                xyz = obj.matrix_world @ p.center
                x, y, d = directions @ (np.array(xyz)-PARAMS[:3])
                if d <= 0:
                    continue
                i,j = int(1728+scale*x/d), int(720+scale*y/d)
                if not (0 <= i < 3456 and 0 <= j < 1440):
                    continue
                r,g,b = map(int, grid[j,i])
                slot = b if group == 'city' else r+256*g
                if group == 'city' and slot < 6:
                    continue
                levels = [k[group][slot] for k in plan['frames']]
                color = colors[ix,:3].copy()
                if max(levels)-min(levels) > .001:
                    # Animer l'entrée de l'émission dans une copie du verre.
                    # Les maillages de façade restent immobiles et partagés.
                    base = mesh.materials[p.material_index]
                    token = (base.name, group, slot)
                    if token not in animated:
                        copy = base.copy()
                        copy.name = f'Circuit {group} {slot:03} · {base.name}'
                        tree = copy.node_tree
                        tree.animation_data_clear()
                        for n in tree.nodes:
                            if n.label not in ('Pièces du soir', 'Veille'):
                                continue
                            active = 'rooms' if n.label == 'Pièces du soir' else 'lamps'
                            adjust = (key == 'logement') == (active == 'rooms')
                            curve(n.inputs['Scale'], 'default_value', [
                                (row['frame'], row[active]*(v if adjust else 1))
                                for row,v in zip(plan['frames'],levels)])
                        animated[token] = copy
                    copy = animated[token]
                    if copy.name not in mesh.materials:
                        mesh.materials.append(copy)
                    p.material_index = mesh.materials.find(copy.name)
                    result['animees'] += 1
                else:
                    attr[int(ix)].color = (*list(color*levels[0]), 1.)
                result['baies'] += 1
    # Même réduction nocturne sur les sources du bâti.
    for source in bpy.data.collections['10 · Éclairage du soir'].objects:
        for name, idx in [('Terrasse',1),('Lorette',2),('Sacré-Cœur',3),('Haussmann',4)]:
            if source.name.startswith(name):
                for p, state in zip(source.data.animation_data.action.fcurves[0].keyframe_points, plan['frames']):
                    p.co.y *= state['city'][idx]
                break
    return result


def show(obj, keys, last):
    a, b = keys[0][0], keys[-1][0]
    points = []
    if a > 1:
        points.extend([(a-1, True), (a, False)])
    if b < last:
        points.extend([(b, False), (b+1, True)])
    if points:
        for prop in ['hide_render', 'hide_viewport']:
            curve(obj, prop, points, step=True)


def palette(data, part, scene_lights, cache):
    color = data['colours'][part]
    moving = not data['fixed']
    animated = moving and part in (4,7,9)
    token = part, tuple(color), moving
    if not animated and token in cache:
        return cache[token]
    metal = part in (3,32,34,36)
    shiny = metal or part in (0,1,38,42)
    m, b = material('Rue · '+SURFACES[part], color, .245 if shiny else .64,
                    .69 if metal else .22 if part == 0 else .0)
    if moving:
        keys = data['keys']
        if part == 4:
            glow(b, SIGNALS['rouge'], [(p[0],.1+.78*scene_lights+2.55*p[6]) for p in keys])
        if part == 7:
            glow(b, SIGNALS['rouge'], [(p[0],1.63*p[6]) for p in keys])
        if part == 9:
            glow(b, SIGNALS['orange'], [(p[0],2.1*p[7]) for p in keys])
        if part == 6:
            glow(b, (1.,.94,.78), [(1,.12+2.7*scene_lights)])
        if part == 8:
            glow(b, (.67,1.,.69), [(1,.16+.61*scene_lights)])
    if not animated:
        cache[token] = m
    return m


def headlights(collection, parent, data, plan):
    width, front, height = data['lamp']
    if width:
        positions = [-width, width]
        power = 38
    else:
        positions = [0]
        power = 3.8 if data['type'] in ('bike','kick') else 24.
    for x in positions:
        bulb = bpy.data.lights.new('Feu de croisement', 'SPOT')
        bulb.color, bulb.energy = (1.,.91,.73), power*plan['frames'][0]['power']
        bulb.shadow_soft_size = .086
        bulb.spot_size, bulb.spot_blend = radians(46),.92
        light = bpy.data.objects.new('Faisceau · '+parent.name, bulb)
        collection.objects.link(light)
        light.parent = parent
        light.location = (x,front+.075,height)
        light.rotation_euler = Vector((0,10,-.94)).to_track_quat('-Z','Y').to_euler()
        show(light, data['keys'], plan['last'])


def wheels(collection, parent, source, keys):
    """Un axe par essieu. Les crochets suivent les poses sans entraîner le cadre."""
    axles = {}
    for wheel in source.get('rotations', []):
        y, radius = wheel['y'], wheel['r']
        ids = axles.setdefault((y, radius), [])
        ids.extend(range(wheel['start']//3, wheel['end']//3))
    for (y, radius), ids in axles.items():
        pivot = bpy.data.objects.new('Essieu · '+parent.name, None)
        pivot.empty_display_size = .056
        collection.objects.link(pivot)
        pivot.parent = parent
        pivot.location = (0, y, radius)
        curve(pivot, 'rotation_euler', [(p[0], -p[9]/radius) for p in keys], 0)
        hook = parent.modifiers.new('Roulement', 'HOOK')
        hook.object = pivot
        hook.matrix_inverse = Matrix.Translation((0, -y, -radius))
        hook.vertex_indices_set(ids)


def traveller(collection, data, plan, cache):
    label = NAMES[data['type']]+' · '+str(data['id'])
    mesh = bpy.data.meshes.new(label)
    source = plan['meshes'][data['shape']]
    faces = np.array(source['faces'],dtype='i').reshape(-1,4)
    mesh.from_pydata(np.array(source['poses'][0]).reshape(-1,3).tolist(),[],faces[:,:3].tolist())
    if source.get('smooth'):
        mesh.polygons.foreach_set('use_smooth', np.asarray(source['smooth'], dtype=bool))
    parts, indices = np.unique(faces[:,3],return_inverse=True)
    for part in parts:
        mesh.materials.append(palette(data,int(part),plan['frames'][0]['power'],cache))
    mesh.polygons.foreach_set('material_index', indices.astype('i'))
    mesh.update()
    obj = bpy.data.objects.new(label, mesh)
    collection.objects.link(obj)
    obj[MOVING] = data['id']
    obj.scale = (data['scale'],)*3
    keys = data['keys']
    for i in range(3):
        curve(obj, 'location', [(p[0],p[i+1]-(curvature(p[1],p[2]) if i==2 else 0)) for p in keys], i)
    curve(obj, 'rotation_euler', [(p[0],-p[4]) for p in keys], 2)
    if data['fixed']:
        return
    show(obj, keys, plan['last'])
    if len(source['poses'])>1:
        obj.shape_key_add(name='Pas 00')
        poses = mesh.shape_keys
        poses.use_relative = False
        for n, vertices in enumerate(source['poses'][1:],1):
            block = obj.shape_key_add(name=f'Pas {n:02}', from_mix=False)
            block.data.foreach_set('co',np.array(vertices,dtype='f'))
        for block in poses.key_blocks:
            block.interpolation = 'KEY_LINEAR'
        curve(poses,'eval_time',[(k[0],poses.key_blocks[k[5]].frame) for k in keys],step=True)
    if data['type']!='walk':
        wheels(collection, obj, source, keys)
        headlights(collection, obj, data, plan)
    return obj


NOTES = """Rue Laffitte · 19 octobre 2026 à 19 h 18, heure de Paris

Les 1 800 images couvrent une période de 72 s à 25 images par seconde.
La pluie, les horaires des foyers et le trafic sont des hypothèses.
La prise est fixe. F12 rend tout le capteur. Les courbes de la collection
08 montrent les deux ouvertures finales. La lecture se fait hors ligne.

10 · Sources du soir, dont les lampes de la Ville de Paris
11 · Véhicules garés, dont deux scooters sans conducteur
12 · File, vélos et voies transversales avec leurs faisceaux de croisement
13 · Trottoirs et passages piétons. Les clés de forme décrivent la foulée.

Les feux changent sur les six lentilles de la chaussée existante. Les baies
sont affectées par leur centre au circuit de la fenêtre. Les horaires, les
empreintes de rue, les poses, les couleurs des vêtements et la lumière
viennent des calculs de la version Web. Les matériaux et les puissances
utilisés ici sont adaptés au rendu Cycles et au traitement AgX.

Dans le navigateur, Odilon, la fenêtre et les gouttes s'ajoutent à cette
vue. Le rendu Web traite aussi les retours de lumière et la brume pixel
par pixel. Ce fichier permet de modifier le décor et les trajectoires.

Caméra, sources, limites et licences dans les autres textes du fichier
et dans blender/rue/README.md. Voir notamment les données © IGN sous
Licence Ouverte 2.0 et © Ville de Paris sous ODbL.
"""


def build(scene, folder, path):
    if path == Path(bpy.data.filepath).resolve():
        raise ValueError('Conserver la scène architecturale de départ')
    plan = json.loads((folder/'rue.json').read_text(encoding='utf8'))
    scene.frame_set(1)
    before, crops, church = fingerprint(scene), composition(scene), lorette(scene)
    stats = animate(scene, plan, folder)
    stats.update(windows(scene, plan, folder))
    stats['lentilles'] = lenses(scene, plan)
    bpy.context.view_layer.update()
    assert fingerprint(scene) == before
    assert composition(scene) == crops and lorette(scene) == church
    scene.name = 'Rue Laffitte · 19 h 18 sous la pluie'
    scene.render.filepath = '//Rue-'
    groups = []
    for name in ['11 · Stationnement', '12 · Circulation', '13 · Passants']:
        group = bpy.data.collections.new(name)
        scene.collection.children.link(group)
        groups.append(group)
    cache = {}
    for actor in plan['actors']:
        group = groups[0 if actor['fixed'] else 2 if actor['type']=='walk' else 1]
        traveller(group, actor, plan, cache)
    scene.frame_set(1)
    bpy.context.view_layer.update()
    assert composition(scene) == crops and lorette(scene) == church
    assert all(im.packed_file for im in bpy.data.images if im.source == 'FILE')
    notes = bpy.data.texts.new('03 · Rue et éclairage')
    notes.write(NOTES)
    notes.current_line_index = 0
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'TEXT_EDITOR':
                area.spaces.active.text = notes
                area.spaces.active.top = 0
    path.parent.mkdir(exist_ok=True, parents=True)
    stats.update(geometrie=before, cadrage=crops, lorette=church,
                 objets=[len(g.objects) for g in groups], images=plan['last'])
    (folder/'scene-rue.json').write_text(json.dumps(stats,indent=2,ensure_ascii=False)+'\n', encoding='utf8')
    print(stats, flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True, relative_remap=False)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('dossier', type=Path)
    cli.add_argument('copie', type=Path)
    args = cli.parse_args(sys.argv[sys.argv.index('--')+1:])
    build(bpy.context.scene, args.dossier.resolve(), args.copie.resolve())
