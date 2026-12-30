"""Modèle 02 · architecture et matières, toujours depuis la caméra de la rue Laffitte."""
import argparse
import gzip
import json
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path[:0] = [str(HERE), str(HERE.parent/'cadrage'), str(HERE.parent)]
import maquette
from quartier import rue
from horizon import hill as landscape
from camera import AXIS, PARAMS, SURVEY, curvature, street
from coeur import AZ, nave
from crete import campanile, dome, crete
from elements import collection
from lorette import church
from angle import angle
from pavillon import est
from ouest import ouest
from surfaces import palette
from lumiere import TESTS, rig, sunlight


def footprints():
    with gzip.open(HERE.parent/'geo'/'laffitte.json.gz', 'rt', encoding='utf-8') as stream:
        data = json.load(stream)
    assert data['origin'] == SURVEY['origin']
    lot = {b['id']: (b, [street(*q) for q in b['ring']]) for b in data['buildings']}
    return lot, data['terrain']


def make_city(scene, mats, hill):
    lots, terrain = footprints()
    church(collection('02 · Notre-Dame-de-Lorette'), mats, *lots['BATIMENT0000000245190217'])
    col = collection('03 · Toits proches')
    angle(col, mats)
    est(col, mats, lots)
    ouest(col, mats)
    rue(collection('04 · Rue Laffitte'), mats, lots)
    col = collection('05 · Sacré-Cœur et voisins')
    for mesh, name, u, v in [
        (nave(), 'Nef, parvis et coupoles', 36.26, 1794.95),
        (dome(), 'Dôme central', 36.26, 1794.95),
        (campanile(), 'Campanile', 19.29, 1846.65),
    ]:
        ob = mesh.finish('Sacré-Cœur · '+name, hill, col)
        ob.location = (u, v, -curvature(u, v))
        ob.rotation_euler.z = AZ + AXIS
    crete(col, hill)
    landscape(collection('06 · Montmartre et les toits de Paris'), hill, lots, terrain)
    for i, ob in enumerate((o for o in scene.objects if o.type == 'MESH'), 1):
        ob.pass_index = i
    print('Maillages :', len(bpy.data.meshes), '· faces :', sum(len(m.polygons) for m in bpy.data.meshes), flush=True)


def compositor(scene):
    """Garder la même composition dans 4.5, 5.0 et la pile d'effets de 5.3."""
    if bpy.app.version < (5, 0, 0):
        scene.use_nodes = True
        return scene.node_tree
    tree = bpy.data.node_groups.new('Atmosphère de Paris', 'CompositorNodeTree')
    if hasattr(scene, 'compositor_effects'):
        scene.compositor_effects.new('Atmosphère de Paris').node_group = tree
    else:
        scene.compositing_node_group = tree
    tree.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    return tree


def composite(scene, aux):
    tree = compositor(scene)
    nodes = tree.nodes
    nodes.clear()
    link = tree.links.new
    modern = bpy.app.version >= (5, 0, 0)
    def node(t, x, y):
        name = 'CompositorNode'+t
        if modern and t == 'Composite':
            name = 'NodeGroupOutput'
        if modern and t in ('Math', 'MixRGB'):
            name = 'ShaderNode'+t
        o = nodes.new(name)
        o.location = (x, y)
        return o
    passes = node('RLayers', -806, 157)
    def signal(name):
        names = {'Env': 'Environment', 'IndexOB': 'Object Index', 'IndexMA': 'Material Index',
                 'DiffDir': 'Diffuse Direct', 'GlossDir': 'Glossy Direct', 'DiffCol': 'Diffuse Color'}
        return passes.outputs[name if name in passes.outputs else names[name]]
    # La brume de Cycles vaut 1 sur le fond du monde. La retirer du ciel
    # avec la couverture anticrénelée de l'image transparente.
    opaque = node('Math', -562, -178)
    opaque.operation = 'ADD'
    link(passes.outputs['Mist'], opaque.inputs[0])
    link(passes.outputs['Alpha'], opaque.inputs[1])
    distance = node('Math', -368, -187)
    distance.operation = 'SUBTRACT'
    link(opaque.outputs[0], distance.inputs[0])
    distance.inputs[1].default_value = 1
    fraction = node('Math', -161, -190)
    fraction.operation = 'DIVIDE'
    link(distance.outputs[0], fraction.inputs[0])
    link(passes.outputs['Alpha'], fraction.inputs[1])
    mist = node('Math', 51, -198)
    mist.operation = 'MULTIPLY'
    mist.name = 'Densité de brume'
    mist.label = mist.name
    link(fraction.outputs[0], mist.inputs[0])
    mist.inputs[1].default_value = .351
    fog = node('MixRGB', -5, 335)
    fog.blend_type = 'MULTIPLY'
    fog.inputs[0].default_value = 1
    link(passes.outputs['Alpha'], fog.inputs[1])
    haze = node('MixRGB', 281, 215)
    haze.label = 'Diffusion avec la distance'
    link(mist.outputs[0], haze.inputs[0])
    link(passes.outputs['Image'], haze.inputs[1])
    link(fog.outputs[0], haze.inputs[2])
    result = node('MixRGB', 506, 225)
    result.blend_type = 'ADD'
    result.inputs[0].default_value = 1
    link(haze.outputs[0], result.inputs[1])
    link(signal('Env'), result.inputs[2])
    # Restaurer un alpha opaque pour les exports RGBA éventuels.
    full = node('SetAlpha', 698, 224)
    if hasattr(full, 'mode'):
        full.mode = 'REPLACE_ALPHA'
    else:
        full.inputs['Type'].default_value = 'Replace Alpha'
    full.inputs[1].default_value = 1
    link(result.outputs[0], full.inputs[0])
    link(full.outputs[0], node('Composite', 893, 155).inputs[0])
    output = None
    if aux:
        output = node('OutputFile', 151, -521)
        output.mute = True
        if modern:
            output.format.media_type = 'IMAGE'
            output.directory = '//'
            output.file_name = ''
        else:
            output.base_path = '//'
        output.format.file_format = 'OPEN_EXR'
        output.format.color_depth = '32'
        output.format.color_mode = 'RGB'
        output.format.exr_codec = 'ZIP'
        mask = node('CombineColor', -381, -436)
        for i, key in enumerate(['Depth', 'IndexOB', 'IndexMA']):
            link(signal(key), mask.inputs[i])
        for i, (name, source) in enumerate([('surfaces-', mask.outputs[0]), ('direct-', signal('DiffDir')),
                                           ('reflets-', signal('GlossDir')), ('diffus-', signal('DiffCol'))]):
            if modern:
                output.file_output_items.new('RGBA', name+'####')
            elif i:
                output.file_slots.new(name)
            else:
                output.file_slots[0].path = name
            link(source, output.inputs[i])
    return fog.inputs[2], mist.inputs[1], output


def settings(scene, args):
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    scene.cycles.max_bounces = 5
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transmission_bounces = 5
    scene.cycles.sample_clamp_indirect = 4
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.seed = 192593
    scene.render.filter_size = 1.27
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'
    scene.render.image_settings.compression = 32
    view = scene.view_layers[0]
    view.name = 'Paris · matières'
    view.use_pass_mist = True
    view.use_pass_environment = True
    view.use_pass_z = True
    if args.aux:
        view.use_pass_object_index = True
        view.use_pass_material_index = True
        view.use_pass_diffuse_color = True
        view.use_pass_diffuse_direct = True
        view.use_pass_glossy_direct = True
    scene.render.filepath = '//Paris-'
    return composite(scene, args.aux)


def gpu_devices(scene, gpu):
    if gpu:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = gpu
        prefs.refresh_devices()
        for device in prefs.devices:
            device.use = device.type == gpu
        if any(d.use for d in prefs.devices):
            scene.cycles.device = 'GPU'
            # Limiter les passes simultanées en mémoire, surtout sur le
            # tirage de détail et le ciel EXR multicalque.
            scene.cycles.use_auto_tile = True
            scene.cycles.tile_size = 768
        print('Périphériques :', [d.name for d in prefs.devices if d.use], flush=True)


def record(scene, folder, args):
    measurements = dict(camera=PARAMS.tolist(), layers=[
        dict(frame=n, light=name, azimuth=TESTS[name][1], elevation=TESTS[name][2],
             vector=list(sunlight(name)), energy=TESTS[name][4]) for n, name in enumerate(TESTS, 1)],
        resolution=[scene.render.resolution_x, scene.render.resolution_y], crop=args.crop,
        objects={o.pass_index: o.name for o in scene.objects if o.type == 'MESH'},
        materials={m.pass_index: m.get('usage', m.name) for m in bpy.data.materials})
    (folder/'scene.json').write_text(json.dumps(measurements, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')


def render(scene, folder, args, chalk, mist, aux):
    gpu_devices(scene, args.gpu)
    if args.gpu == 'OPTIX' and scene.cycles.device == 'GPU':
        scene.cycles.denoiser = 'OPTIX'
    # Libérer les tampons Cycles entre les tirages de plusieurs millions
    # de pixels, surtout lors du passage des matières au plâtre.
    scene.render.use_persistent_data = False
    if aux and hasattr(aux, 'directory'):
        aux.directory = str(folder)
    elif aux:
        aux.base_path = str(folder)
    for name in args.views:
        clay = name.startswith('platre-')
        dense = name == 'brume'
        light = 'jour' if dense else name.removeprefix('platre-')
        mist.default_value = .823 if dense else .351
        scene.view_layers[0].material_override = chalk if clay else None
        if aux:
            aux.mute = clay or dense
        scene.frame_set(list(TESTS).index(light)+1)
        scene.render.filepath = str(folder/(name+'.png'))
        print('Rendu', name, flush=True)
        bpy.ops.render.render(write_still=True)


def framing(scene):
    """Les deux ouvertures du balcon en unités de hauteur du capteur vertical.
    Les valeurs proviennent de frameOf + cadrage et sont contrôlées dans Node.
    """
    folder = collection('08 · Ouvertures du balcon')
    folder.hide_render = True
    folder.hide_select = True
    data = scene.camera.data
    distance = 1.0
    size = distance*data.sensor_height/data.lens
    for name, left, right, color in [
        ('Écran · 1 600 × 900', -.882149689, .670149689, (1., .42, .08, 1.)),
        ('Téléphone · 390 × 844', -.332955531, .120955531, (.045, .669, .983, 1.)),
    ]:
        lines = bpy.data.curves.new(name, 'CURVE')
        lines.dimensions = '3D'
        lines.bevel_depth = size*.001
        lines.bevel_resolution = 0
        for x in (left, right):
            edge = lines.splines.new('POLY')
            edge.points.add(1)
            for i, t in enumerate((-.5, .5)):
                edge.points[i].co = (x*size, t*size, -distance, 1)
        material = bpy.data.materials.new(name)
        material.diffuse_color = color
        lines.materials.append(material)
        ob = bpy.data.objects.new(name, lines)
        folder.objects.link(ob)
        ob.parent = scene.camera
        ob.show_in_front = True
        ob.hide_render = True
    bpy.context.view_layer.layer_collection.children[folder.name].hide_viewport = True


def save(scene, folder):
    framing(scene)
    maquette.guides(collection('09 · Repères du cliché'))
    bpy.data.texts['À lire · Rue Laffitte'].name = '01 · Calage de la caméra'
    notes = bpy.data.texts.new('02 · Architecture et matières')
    notes.write((HERE/'README.md').read_text(encoding='utf-8'))
    notes.current_line_index = 0
    scene.camera.data.background_images[0].image.filepath = '//rue-laffitte.jpg'
    scene.unit_settings.system = 'METRIC'
    bpy.context.view_layer.objects.active = scene.camera
    scene.camera.select_set(True)
    for screen in bpy.data.screens:
        for area in screen.areas:
            space = area.spaces.active
            if area.type == 'VIEW_3D':
                space.clip_end = 3300
                space.overlay.show_overlays = False
                space.region_3d.view_perspective = 'CAMERA'
                space.region_3d.view_camera_zoom = 18
                space.shading.color_type = 'MATERIAL'
            elif area.type == 'TEXT_EDITOR':
                space.text = notes
                space.show_word_wrap = True
                space.top = 0
    for image in bpy.data.images:
        if image.source == 'FILE':
            assert image.packed_file, image.name
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'Architecture.blend'), compress=True, relative_remap=False)


def build(args):
    folder = args.output.resolve()
    folder.mkdir(exist_ok=True, parents=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.name = 'Rue Laffitte · Architecture et matières'
    col = collection('01 · Caméra et lumière de contrôle')
    maquette.viewpoint(scene, col, round(2.4*args.height), args.height)
    if args.crop:
        # Rendu partiel de contrôle en pixels du tirage, origine en haut
        # à gauche. Aucun décentrement ni changement de focale.
        l, t, w, h = args.crop
        r = scene.render
        if not (0 <= l < l+w <= r.resolution_x and 0 <= t < t+h <= r.resolution_y):
            raise ValueError('Le détail doit être entièrement dans le tirage.')
        r.use_border = r.use_crop_to_border = True
        r.border_min_x = l/r.resolution_x
        r.border_max_x = (l+w)/r.resolution_x
        r.border_max_y = 1-t/r.resolution_y
        r.border_min_y = 1-(t+h)/r.resolution_y
    mats, hill, chalk = palette()
    chalk.use_fake_user = True
    make_city(scene, mats, hill)
    fog, mist, aux = settings(scene, args)
    rig(scene, col, fog)
    record(scene, folder, args)
    if args.save:
        save(scene, folder)
    if args.views:
        render(scene, folder, args, chalk, mist, aux)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--output', type=Path, default=ROOT/'dist'/'architecture')
    cli.add_argument('--height', type=int, default=1800)
    cli.add_argument('--samples', type=int, default=48)
    cli.add_argument('--gpu', choices=['OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'])
    cli.add_argument('--save', action='store_true')
    cli.add_argument('--aux', action='store_true')
    cli.add_argument('--crop', nargs=4, type=int, metavar=('X', 'Y', 'L', 'H'))
    views = list(TESTS)+['brume']+['platre-'+k for k in TESTS]
    cli.add_argument('--views', nargs='*', choices=views, default=views)
    build(cli.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []))
