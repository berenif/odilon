"""Rouvrir la copie, relire les images clés et examiner quelques tirages de la ville."""
import argparse
import json
from math import log
from pathlib import Path
import sys
import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from scene import atmosphere, composition, fingerprint, lorette
from paris import gpu_devices


def verify(scene, folder):
    plan = json.loads((folder/'chronologie.json').read_text(encoding='utf8'))
    proof = json.loads((folder/'scene-lumiere.json').read_text(encoding='utf8'))
    images = [im for im in bpy.data.images if im.source == 'FILE']
    assert len(images) >= 4 and all(im.packed_file for im in images)
    assert scene.render.fps == plan['fps']
    assert scene.frame_preview_end == plan['last']
    assert proof['geometrie'] == fingerprint(scene)
    assert proof['lorette'] == lorette(scene)
    assert proof['cadrage'] == composition(scene)
    casts = scene.objects['Toits voisins · ombres seules']
    assert not casts.visible_camera and casts.visible_shadow
    assert len(casts.data.polygons) == proof['occultants']
    assert len(bpy.data.collections['10 · Éclairage du soir'].objects) == proof['sources']
    sun = scene.objects['Soleil · 19 boulevard des Italiens']
    direction, density, energy = [], [], []
    mist = atmosphere(scene).nodes['Densité de brume']
    for key in plan['frames']:
        scene.frame_set(key['frame'])
        assert proof['cadrage'] == composition(scene)
        axis = np.asarray(sun.matrix_world.to_3x3())[:, 2]
        direction.append(float(np.linalg.norm(axis-key['sun'])))
        factor = mist.inputs[1].default_value
        density.append(abs(factor/log(.05)*key['visibility']/2510-1))
        energy.append(abs(sun.data.energy - 2.59*key['beam'][0]))
        assert abs(scene['Visibilité (m)'] - key['visibility']) < .005
    assert max(direction) < 1e-5 and max(density) < 1e-5 and max(energy) < 1e-5
    proof.update(imagesIntegrees=len(images), controles=len(plan['frames']),
                 ecartDirection=max(direction), ecartBrume=max(density), ecartEnergie=max(energy))
    print(proof, flush=True)
    (folder/'controle-blender.json').write_text(json.dumps(proof, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


def render(scene, args):
    folder = args.dossier.resolve()/'tirages'
    folder.mkdir(exist_ok=True, parents=True)
    scene.render.resolution_y = args.height
    scene.render.resolution_x = round(2.4*args.height)
    scene.cycles.samples = args.samples
    gpu_devices(scene, args.gpu)
    if args.gpu == 'OPTIX' and scene.cycles.device == 'GPU':
        scene.cycles.denoiser = 'OPTIX'
    for k in args.frames:
        scene.frame_set(k)
        scene.render.filepath = str(folder/f'{k:04}.png')
        bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('dossier', type=Path)
    cli.add_argument('--gpu', choices=['OPTIX', 'CUDA', 'METAL', 'ONEAPI', 'HIP'])
    cli.add_argument('--height', type=int, default=600)
    cli.add_argument('--samples', type=int, default=16)
    cli.add_argument('--frames', type=int, nargs='+')
    options = cli.parse_args(sys.argv[sys.argv.index('--')+1:])
    view = bpy.context.scene
    verify(view, options.dossier.resolve())
    if options.frames:
        render(view, options)
