"""Vue de contrôle de la rue Laffitte, en mètres, sans déplacement de caméra."""
import argparse
from math import radians
from pathlib import Path
import sys

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent)]
from camera import AXIS, PARAMS, SIZE, SURVEY, axes, curvature, observations, project
from coeur import AZ, nave
from butte import campanile, dome, voisins
from immeuble import Batch
from rue import lorette, maisons, premiers_plans, voie

ROOT = HERE.parents[1]


def group(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def material(key, rgb):
    m = bpy.data.materials.new(key)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Roughness'].default_value = .78
    return m


def palette():
    colors = dict(
        plaster=(.64, .535, .412), plaster_light=(.74, .66, .545), stone=(.55, .50, .438),
        dome=(.84, .80, .72), zinc=(.201, .228, .255), zinc_light=(.335, .394, .407),
        zinc_dark=(.094, .115, .153), glass=(.088, .121, .141), glass_dark=(.035, .043, .051),
        glass_warm=(.179, .153, .131), bronze=(.079, .163, .145), iron=(.055, .061, .07),
        road=(.149, .15, .16), park=(.135, .166, .123), brick=(.382, .213, .141),
    )
    return {k: material(k, rgb) for k, rgb in colors.items()}


def terrain(col, mats):
    # La grille est en coordonnées physiques. Le niveau de détail diminue sur la butte.
    with np.load(HERE / 'relief.npz') as data:
        for i, name in enumerate(('Chaussée-d’Antin', 'Rochechouart', 'Butte Montmartre')):
            xyz = np.cumsum(data[f'points{i}'].T, axis=0) / [2, 2, 100]
            faces = np.ascontiguousarray(data[f'faces{i}'].T, dtype='i4')
            faces[:, 0] = np.cumsum(faces[:, 0])
            faces[:, 1:] += faces[:, :1]
            trees = data[f'trees{i}']
            xyz[:, 2] -= curvature(xyz[:, 0], xyz[:, 1])
            mesh = bpy.data.meshes.new(name)
            mesh.vertices.add(len(xyz))
            mesh.vertices.foreach_set('co', np.ascontiguousarray(xyz, dtype='f').ravel())
            mesh.loops.add(faces.size)
            mesh.loops.foreach_set('vertex_index', faces.ravel())
            mesh.polygons.add(len(faces))
            mesh.polygons.foreach_set('loop_start', np.arange(0, faces.size, 3, dtype='i4'))
            mesh.update(calc_edges=True)
            for k in ('plaster_light', 'zinc_light', 'park'):
                mesh.materials.append(mats[k])
            normal = np.empty((len(faces), 3), 'f')
            mesh.polygons.foreach_get('normal', normal.ravel())
            idx = np.where(trees[faces].sum(axis=1) >= 2, 2, normal[:, 2] > .58)
            mesh.polygons.foreach_set('material_index', idx.astype('i4'))
            col.objects.link(bpy.data.objects.new(name, mesh))


def landmarks(col, mats):
    # Les axes du fichier coeur.py sont orientés dans le plan est-nord.
    # Le repère de la maquette pivote avec la rue.
    for model, name, u, v in [
        (nave(), 'Nef et coupoles', 36.26, 1794.95),
        (dome(), 'Dôme central', 36.26, 1794.95),
        (campanile(), 'Campanile', 19.29, 1846.65),
    ]:
        ob = model.finish('Sacré-Cœur · ' + name, mats, col)
        ob.location = (u, v, -curvature(u, v))
        ob.rotation_euler.z = AZ + AXIS
    for func, name in [(voisins, 'Saint-Pierre et château d’eau'),
                       (lorette, 'Notre-Dame-de-Lorette'), (voie, 'Chaussée et trottoirs'),
                       (maisons, 'Rue Laffitte')]:
        batch = Batch()
        func(batch)
        batch.vertices = [(x, y, z - curvature(x, y)) for x, y, z in batch.vertices]
        batch.finish(name, mats, col)


def viewpoint(scene, col, width, height):
    data = bpy.data.cameras.new('Objectif · plein cadre vertical')
    cam = bpy.data.objects.new('19 boulevard des Italiens', data)
    col.objects.link(cam)
    data.sensor_fit = 'VERTICAL'
    data.sensor_height = 36
    data.lens = PARAMS[6] / SIZE[1] * data.sensor_height
    data.clip_start, data.clip_end = .25, 3000
    data.passepartout_alpha = .95
    # La photo native est empaquetée en fond de caméra, hors du rendu Cycles.
    # FIT conserve ses 4 416 lignes sur le capteur vertical.
    ref = bpy.data.images.load(str(ROOT / 'references' / 'rue-laffitte.jpg'))
    assert tuple(ref.size) == tuple(SIZE)
    ref.pack()
    overlay = data.background_images.new()
    overlay.image = ref
    overlay.display_depth = 'FRONT'
    overlay.frame_method = 'FIT'
    overlay.alpha = .56
    data.show_background_images = False
    right, down, front = axes()
    cam.matrix_world = Matrix([right, -down, -front]).transposed().to_4x4()
    cam.location = PARAMS[:3]
    cam.lock_location = cam.lock_rotation = (True, True, True)
    cam.lock_scale = (True, True, True)
    scene.camera = cam
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    bpy.context.view_layer.update()
    # Contrôle indépendant de la conversion de focale, du roulis et du cadrage.
    for group_name in ('landmarks', 'street', 'holdouts'):
        pts = observations(group_name)[:, :3]
        for (u, v, z), xy in zip(pts, project(pts)):
            world = Vector((u, v, z - curvature(u, v)))
            x, y, d = world_to_camera_view(scene, cam, world)
            rendered = SIZE/2 + np.array([(x-.5)*width/height, .5-y]) * SIZE[1]
            assert d > 0 and np.linalg.norm(rendered - xy) < .05, (rendered, xy)
    print('Projection Blender vérifiée sur les 22 repères', flush=True)
    return cam


def guides(col):
    for group_name in ('landmarks', 'street', 'holdouts'):
        for label, u, v, z, x, y, *_ in SURVEY[group_name]:
            pt = bpy.data.objects.new(label, None)
            pt.location = u, v, z-curvature(u, v)
            pt.empty_display_type = 'CIRCLE' if group_name == 'holdouts' else 'PLAIN_AXES'
            pt.empty_display_size = .0013 * (v-PARAMS[1])
            pt.rotation_euler.x = radians(90)
            pt.show_in_front = True
            pt['Contrôle indépendant'] = group_name == 'holdouts'
            pt['Pixel relevé'] = f'{x}, {y if y is not None else "—"}'
            pt['Altitude NGF'] = z
            col.objects.link(pt)
    col.hide_viewport = True
    col.hide_render = True
    notes = bpy.data.texts.new('À lire · Rue Laffitte')
    notes.write((HERE / 'README.md').read_text(encoding='utf-8'))


def lights(scene, col):
    # Éclairage diffus constant pour lire les retraits sans changer de point de vue.
    scene.world = bpy.data.worlds.new('Lumière de travail')
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (.78, .862, 1., 1.)
    bg.inputs['Strength'].default_value = .79
    lamp = bpy.data.lights.new('Soleil voilé', 'SUN')
    lamp.energy = 2.
    lamp.color = (1., .851, .693)
    lamp.angle = radians(16)
    sun = bpy.data.objects.new(lamp.name, lamp)
    col.objects.link(sun)
    sun.rotation_euler = Vector((-.65, .71, -.85)).to_track_quat('-Z', 'Y').to_euler()


def configure(scene, samples):
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 1
    scene.cycles.sample_clamp_indirect = 4
    scene.cycles.use_adaptive_sampling = False
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_layers[0].use_pass_z = True
    scene.use_nodes = True
    nodes = scene.node_tree.nodes
    nodes.clear()
    passes = nodes.new('CompositorNodeRLayers')
    rgba = nodes.new('CompositorNodeComposite')
    rgba.location.x = 320
    scene.node_tree.links.new(passes.outputs['Image'], rgba.inputs[0])
    depth = nodes.new('CompositorNodeOutputFile')
    depth.location = (320, -200)
    depth.format.file_format = 'OPEN_EXR'
    depth.format.color_depth = '32'
    depth.format.color_mode = 'RGB'
    depth.file_slots[0].path = 'distance-'
    depth.base_path = '//'
    scene.node_tree.links.new(passes.outputs['Depth'], depth.inputs[0])


def render(scene, folder, gpu):
    if gpu:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = gpu
        prefs.refresh_devices()
        for device in prefs.devices:
            device.use = device.type == gpu
        if any(d.use for d in prefs.devices):
            scene.cycles.device = 'GPU'
    scene.render.filepath = str(folder / 'ville.png')
    bpy.ops.render.render(write_still=True)
    # Passer les distances linéaires au générateur du tracé sans quantification couleur.
    depth = bpy.data.images.load(str(folder / 'distance-0001.exr'))
    w, h = depth.size
    raw = np.empty(4*w*h, dtype='f')
    depth.pixels.foreach_get(raw)
    raw.reshape(h, w, 4)[::-1, :, 0].astype('<f4').tofile(folder / 'distance.f32')


def build(args):
    folder = args.output.resolve()
    folder.mkdir(exist_ok=True, parents=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    mats = palette()
    col = group('01 · Prise de vue')
    viewpoint(scene, col, round(2.4*args.height), args.height)
    lights(scene, col)
    premiers_plans(group('02 · Toits proches'), mats)
    landmarks(group('03 · Rue et églises'), mats)
    terrain(group('04 · Relief IGN'), mats)
    guides(group('05 · Repères de calage et de contrôle'))
    configure(scene, args.samples)
    bpy.context.view_layer.objects.active = scene.camera
    scene.camera.select_set(True)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.clip_end = 3300
                space.overlay.show_overlays = False
                space.region_3d.view_perspective = 'CAMERA'
                space.region_3d.view_camera_zoom = 18
                space.shading.color_type = 'MATERIAL'
    scene.render.filepath = '//ville.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(folder / 'Laffitte.blend'), compress=True)
    if not args.no_render:
        render(scene, folder, args.gpu)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--output', type=Path, default=ROOT / 'dist' / 'camera')
    cli.add_argument('--height', type=int, default=1500)
    cli.add_argument('--samples', type=int, default=24)
    cli.add_argument('--gpu', choices=['OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'])
    cli.add_argument('--no-render', action='store_true')
    build(cli.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []))
