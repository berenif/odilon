"""Vérification d'une scène enregistrée, indépendante des passes du rendu.

Lancer dans Blender en ouvrant Architecture.blend, puis ce script.
L'argument facultatif après -- est le fichier JSON à écrire.
"""
from collections import Counter
import json
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent/'cadrage'), str(HERE.parent)]
from angle import pan
from camera import PARAMS, SIZE, axes, curvature
from controle import road_points
from quartier import PARABOLES, SOUCHES


def composition(scene):
    cam = scene.camera
    assert all(cam.lock_location) and all(cam.lock_rotation) and all(cam.lock_scale)
    assert cam.data.sensor_fit == 'VERTICAL' and cam.data.sensor_height == 36
    assert abs(cam.data.lens*SIZE[1]/36-PARAMS[-1]) < .02
    assert cam.data.shift_x == cam.data.shift_y == 0
    assert not scene.render.use_border
    assert scene.render.resolution_x/scene.render.resolution_y == 2.4
    assert scene.render.resolution_percentage == 100
    assert np.max(np.abs(np.asarray(cam.location)-PARAMS[:3])) < .00001
    right, down, front = axes()
    assert np.max(np.abs(np.array(cam.matrix_world.to_3x3()).T-[right, -down, -front])) < .000001
    out = {}
    for ob in bpy.data.collections['08 · Ouvertures du balcon'].objects:
        assert ob.hide_render and ob.parent == cam
        out[ob.name] = [line.points[0].co.x*cam.data.lens/cam.data.sensor_height for line in ob.data.splines]
    assert len(out) == 2
    return out


def lorette(scene):
    """Relire les altitudes sur la couverture et le couronnement du maillage."""
    def summit(ob, usage):
        mesh = ob.data
        indices = [i for i, m in enumerate(mesh.materials) if m.get('usage') == usage]
        pts = {i for face in mesh.polygons if face.material_index in indices for i in face.vertices}
        world = (ob.matrix_world @ mesh.vertices[i].co for i in pts)
        return max(z+curvature(x, y) for x, y, z in world)
    nave = scene.objects['Nef, marches et entrée en retrait']
    tower = scene.objects['Clocher · baie, treillis et boule de cuivre']
    assert nave['IGN'].endswith('245190217')
    roof, top = summit(nave, 'zinc'), summit(tower, 'patina')
    assert abs(roof-nave['Toit principal · m NGF']) < .001
    assert abs(top-tower['Sommet du nuage HD · m NGF']) < .001
    return dict(footprint=nave['IGN'], roof=round(roof, 3), tower=round(top, 3),
                survey=round(tower['Relevé ponctuel MNS · m NGF'], 3))


def road_visibility(scene, graph):
    """Visée exacte de la caméra dans toute la scène, sans arrondi au pixel."""
    origin = scene.camera.location
    front = Vector(axes()[2])
    errors = []
    surfaces = Counter()
    for x, y, z in road_points():
        target = Vector((x, y, z-curvature(x, y)))
        ray = (target-origin).normalized()
        ok, pt, _, index, ob, _ = scene.ray_cast(graph, origin, ray)
        assert ok and ob.name.startswith('Rue Laffitte · Chaussée'), (y, ob)
        surfaces[ob.data.materials[ob.data.polygons[index].material_index].name] += 1
        errors.append(abs(front.dot(target-pt)))
    assert max(errors) < 1, max(errors)
    return dict(count=len(errors), maxError=round(max(errors), 5), surfaces=surfaces)


def office_views(scene, graph):
    """Les deux angles de l'attique sont-ils libres de maçonnerie parasite ?"""
    # Centres des deux vantaux de chaque baie dans le tirage large.
    origin = scene.camera.location
    right, _, front = map(Vector, axes())
    panes = []
    for count, first, step, v, z, offset in [
            (12, 20.103+23.56/24, 23.56/12, 89.8+.227, 68.42, .268),
            (6, 20.756+.649, 1.903, 79.662+2.01+.227, 65.381, .327)]:
        for i in range(count):
            for side in (-1, 1):
                u = first+i*step+offset*side
                target = Vector((u, v, z-curvature(u, v)))
                ray = (target-origin).normalized()
                film = ray.dot(right)/ray.dot(front)*PARAMS[-1]/SIZE[1]
                if abs(film) > 1.2:
                    continue
                ok, pt, _, index, ob, _ = scene.ray_cast(graph, origin, ray)
                assert ok
                mat = ob.data.materials[ob.data.polygons[index].material_index]
                error = (pt-target).length
                assert mat['usage'] == 'glass_office' and error < .001, (i, side, mat.name, error)
                panes.append(error)
    assert len(panes) == 17
    return dict(count=len(panes), maxError=round(max(panes), 6))


def geometry(scene, graph, parts):
    # Les maillages concernés sont exprimés dans le repère du chantier, à
    # l'échelle 1 et sans déplacement après l'application de la courbure.
    return {o.name: BVHTree.FromObject(o, graph) for o in scene.objects
            if o.type == 'MESH' and o.name.startswith(parts)}


def hit(objects, pt, direction, limit):
    x, y, z = pt
    origin = Vector((x, y, z-curvature(x, y)))
    found = 'soleil'
    for name, tree in objects.items():
        _, _, _, distance = tree.ray_cast(origin, direction, limit)
        if distance is not None:
            limit = distance
            found = name
    return found


def supports(scene, graph):
    """Les souches et mâts traversent-ils la couverture qui les porte ?

    Seuls les bâtiments servent de cibles. Le rayon ne peut donc pas
    s'arrêter contre un solin de la souche elle-même.
    """
    trees = {o.name: (o.matrix_world.inverted(), BVHTree.FromObject(o, graph))
             for o in scene.objects if o.type == 'MESH' and o.name.startswith('Est · ')}
    checks = []
    def support(x, y, foot):
        p = Vector((x, y, 80-curvature(x, y)))
        down = Vector((0, 0, -1))
        heights = []
        for name, (transform, bvh) in trees.items():
            _, _, _, distance = bvh.ray_cast(transform @ p, down, 32)
            if distance is not None:
                heights.append((80-distance, name))
        assert heights, ('Hors emprise', x, y)
        high, name = max(heights)
        assert high > foot, ('Pied au-dessus du toit', name, x, y, foot, high)
        checks.append(dict(roof=name, depth=round(high-foot, 3)))
    for x, y, foot, _, width, *_ in SOUCHES:
        for u in (x+.091, x+width/2, x+width-.091):
            support(u, y+.267, foot)
    for x, y, _, _, angle, foot in PARABOLES:
        support(x-.11*np.sin(angle), y+.11*np.cos(angle), foot)
    return dict(stacks=len(SOUCHES), dishes=len(PARABOLES), probes=len(checks),
                minDepth=min(p['depth'] for p in checks))


def shadows(scene, portico, corner, frame):
    scene.frame_set(frame)
    sun = bpy.data.objects['Soleil orientable']
    direction = sun.matrix_world.to_quaternion() @ Vector((0, 0, 1))
    # Les rayons sont limités au bâtiment contrôlé. Les ombres des voisins
    # interviennent, elles, dans les mesures de l'image complète.
    stripe = [hit(portico, (10.64+i*.05, 588.431, 40.31), direction, 10) for i in range(-150, 151)]
    pillars = []
    for name in sorted(set(stripe)):
        if not name.startswith('Portique'):
            continue
        indices = [i for i, t in enumerate(stripe) if t == name]
        assert len(indices) == 1+indices[-1]-indices[0]
        pillars.append(dict(column=int(name[-1]), start=round(indices[0]*.05-7.5, 2),
                            end=round(indices[-1]*.05-7.5, 2)))
    assert len(pillars) == 3
    assert all(a['end'] < b['start'] for a, b in zip(pillars, pillars[1:]))
    f = pan(None)
    # Points juste devant les vitrages, hors des bois et des deux traverses.
    panes = [f.p(.216+x*.024, 2.809, z*.024+61.25)
             for x in range(-26, 27) if abs(x) > 3 for z in range(66) if z not in (48, 49, 50)]
    under = [f.p(.326+x*.042, 3.019, 56.607+z*.008) for x in range(-33, 34) for z in range(70)]
    def share(points):
        count = Counter(hit(corner, pt, direction, 6) for pt in points)
        return dict(rays=len(points), unblocked=count['soleil'], fraction=round(count['soleil']/len(points), 6))
    return dict(vector=list(direction), entrance=pillars, glass=share(panes), belowBalcony=share(under))


def verify(scene):
    report = dict(views=composition(scene), version=bpy.app.version_string)
    assert scene.frame_current == 1 and (scene.frame_start, scene.frame_end) == (1, 3)
    assert scene.view_layers[0].material_override is None
    assert bpy.data.materials.get('Contrôle · plâtre neutre')
    files = [im for im in bpy.data.images if im.source == 'FILE']
    assert len(files) == 3 and all(im.packed_file for im in files)
    report['packed'] = [im.filepath for im in files]
    graph = bpy.context.evaluated_depsgraph_get()
    report['church'] = lorette(scene)
    report['road'] = road_visibility(scene, graph)
    report['attic'] = office_views(scene, graph)
    report['supports'] = supports(scene, graph)
    pillars = geometry(scene, graph, ('Portique', 'Nef, marches', 'Entablement'))
    corner = geometry(scene, graph, 'Haussmann')
    east = report['est'] = shadows(scene, pillars, corner, 2)
    west = report['ouest'] = shadows(scene, pillars, corner, 3)
    assert {t['column'] for t in east['entrance']+west['entrance']} == {1, 2, 3, 4}
    assert west['glass']['fraction']-east['glass']['fraction'] > .55
    assert west['belowBalcony']['fraction']-east['belowBalcony']['fraction'] > .33
    assert report['views'] == composition(scene)
    scene.frame_set(1)
    return report


if __name__ == '__main__':
    data = verify(bpy.context.scene)
    content = json.dumps(data, ensure_ascii=False, indent=2)+'\n'
    if '--' in sys.argv:
        Path(sys.argv[sys.argv.index('--')+1]).write_text(content, encoding='utf-8')
    print(content)
