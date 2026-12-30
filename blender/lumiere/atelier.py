"""Lumière du ciel, albédo, relief et triangles en coordonnées de rue.

Rouvrir Architecture.blend sans l'écrire. Lancer Blender avec --disable-autoexec.
Les maillages de contrôle de l'optique ne participent ni à la vue ni aux ombres.
"""
import argparse
import json
from pathlib import Path
import sys

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent/i) for i in ('architecture', 'cadrage', '')]
from verifier import composition, lorette
from paris import gpu_devices


def terrain(scene, path):
    graph = bpy.context.evaluated_depsgraph_get()
    parts, faces, labels, objects = [], [], [], []
    total = 0
    lookup = {}
    for ob in scene.objects:
        if ob.type != 'MESH' or ob.hide_render:
            continue
        ev = ob.evaluated_get(graph)
        mesh = ev.data
        mesh.calc_loop_triangles()
        points = np.empty((len(mesh.vertices), 3), np.float32)
        indices = np.empty((len(mesh.loop_triangles), 3), np.int32)
        mat = np.empty(len(indices), np.int32)
        mesh.vertices.foreach_get('co', points.ravel())
        mesh.loop_triangles.foreach_get('vertices', indices.ravel())
        mesh.loop_triangles.foreach_get('material_index', mat)
        transform = np.asarray(ev.matrix_world, np.float32)
        parts.append(points @ transform[:3, :3].T + transform[:3, 3])
        faces.append(indices+total)
        ids = np.asarray([m.pass_index for m in mesh.materials], np.uint8)
        labels.append(ids[mat])
        objects.append(np.full(len(indices), ob.pass_index, np.uint16))
        lookup[ob.pass_index] = ob.name
        total += len(points)
    for name, pieces in [('points', parts), ('faces', faces), ('matiere', labels), ('objet', objects)]:
        print(name, sum(len(p) for p in pieces), flush=True)
        np.save(path/name, np.concatenate(pieces))
    return lookup


def skylight(scene, path, height, samples, gpu):
    # Le soleil des trois contrôles de l'atelier 02 est retiré entièrement.
    # Les réflexions et les rebonds proviennent du ciel de la scène, sans brume.
    for obj in scene.objects:
        if obj.type == 'LIGHT':
            obj.hide_render = True
    scene.render.use_compositing = False
    scene.render.use_sequencer = False
    scene.render.film_transparent = True
    scene.render.resolution_y = height
    scene.render.resolution_x = round(2.4*height)
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    gpu_devices(scene, gpu)
    if gpu == 'OPTIX' and scene.cycles.device == 'GPU':
        scene.cycles.denoiser = 'OPTIX'
    view = scene.view_layers[0]
    view.name = 'Paris'
    view.use_pass_normal = True
    view.use_pass_environment = False
    view.use_pass_mist = False
    view.use_pass_diffuse_color = True
    view.use_pass_glossy_color = True
    view.use_pass_glossy_direct = True
    view.use_pass_material_index = True
    view.use_pass_object_index = True
    view.use_pass_z = True
    image = scene.render.image_settings
    if hasattr(image, 'media_type'):
        image.media_type = 'MULTI_LAYER_IMAGE'
    else:
        image.file_format = 'OPEN_EXR_MULTILAYER'
    image.color_mode = 'RGBA'
    image.color_depth = '16'
    image.exr_codec = 'ZIP'
    scene.render.filepath = str(path/'ciel.exr')
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('path', type=Path)
    cli.add_argument('--height', type=int, default=2160)
    cli.add_argument('--samples', type=int, default=96)
    cli.add_argument('--gpu', choices=['OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'])
    cli.add_argument('--skip-render', action='store_true')
    cli.add_argument('--skip-mesh', action='store_true')
    args = cli.parse_args(sys.argv[sys.argv.index('--')+1:])
    folder = args.path.resolve()
    folder.mkdir(exist_ok=True, parents=True)
    view = bpy.context.scene
    view.frame_set(1)
    if not args.skip_mesh:
        record = dict(crops=composition(view), church=lorette(view),
                      objects=terrain(view, folder),
                      surfaces={m.pass_index: m.get('usage', m.name) for m in bpy.data.materials})
        (folder/'geometrie.json').write_text(json.dumps(record, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    if not args.skip_render:
        skylight(view, folder, args.height, args.samples, args.gpu)
