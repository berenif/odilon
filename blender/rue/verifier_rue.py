"""Contrôler la copie enregistrée avec les trajectoires et les feux du navigateur."""
import argparse
import json
from pathlib import Path
import sys

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from animation import MOVING, NAMES, SIGNALS, composition, curvature, fingerprint, lorette


def inspect(scene, folder):
    plan = json.loads((folder/'rue.json').read_text(encoding='utf8'))
    proof = json.loads((folder/'scene-rue.json').read_text(encoding='utf8'))
    assert scene.frame_end == scene.frame_preview_end == plan['last']
    assert scene.render.fps == plan['fps']
    images = [im for im in bpy.data.images if im.source == 'FILE']
    assert len(images)>=4 and all(im.packed_file for im in images)
    street = [obj for obj in scene.objects if MOVING in obj]
    assert len(street)==len(plan['actors'])
    assert all(obj.visible_camera for obj in street)
    for obj in street:
        obj.visible_camera=False
    assert fingerprint(scene)==proof['geometrie']
    assert lorette(scene)==proof['lorette']
    for obj in street:
        obj.visible_camera=True
    count,steps,error = 0,0,0
    frames = {row['frame'] for row in plan['frames']}
    for signal in plan['lenses']:
        for f,_ in signal['keys']:
            frames.update([max(1,f-1),f])
    for frame in sorted(frames):
        scene.frame_set(frame)
        assert composition(scene)==proof['cadrage']
        for s in plan['lenses']:
            live = next(value for f,value in reversed(s['keys']) if frame>=f)
            for name in SIGNALS:
                material = bpy.data.materials['Feu '+name+' · '+str(s['line'])]
                shader = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
                assert (shader.inputs['Emission Strength'].default_value>1)==(name==live), (frame,live,name)
        for actor in plan['actors']:
            obj = scene.objects[NAMES[actor['type']]+' · '+str(actor['id'])]
            keys = actor['keys']
            visible = actor['fixed'] or keys[0][0]<=frame<=keys[-1][0]
            assert obj.hide_render!=visible and obj.hide_viewport!=visible, (frame,obj.name)
            if not visible:
                continue
            key = keys[0] if actor['fixed'] else keys[frame-keys[0][0]]
            _,u,v,z,angle,pose,*rest = key
            diff = (np.array(obj.location)-np.array([u,v,z-curvature(u,v)]))
            error = max(error,float(np.linalg.norm(diff)))
            assert abs(angle+obj.rotation_euler.z)<1e-5
            poses = obj.data.shape_keys
            if poses:
                assert poses.eval_time==poses.key_blocks[pose].frame, (frame,obj.name,pose,poses.eval_time)
                steps+=1
            count+=1
    assert error<.0001, error
    proof.update(imagesIntegrees=len(images),instants=len(frames),positions=count,
                 pas=steps,erreurMetres=error)
    print(proof,flush=True)
    (folder/'controle-rue.json').write_text(json.dumps(proof,indent=2,ensure_ascii=False)+'\n',encoding='utf8')


def detail(scene, folder):
    scene.frame_set(1276)
    r = scene.render
    r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_max_x = 1570/3456,1920/3456
    r.border_min_y, r.border_max_y = 0,470/1440
    r.resolution_x,r.resolution_y = 3456,1440
    scene.cycles.samples=24
    r.filepath = str(folder/'detail-rue.png')
    r.image_settings.file_format='PNG'
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('dossier',type=Path)
    cli.add_argument('--detail',action='store_true')
    args=cli.parse_args(sys.argv[sys.argv.index('--')+1:])
    inspect(bpy.context.scene,args.dossier.resolve())
    if args.detail:
        detail(bpy.context.scene,args.dossier.resolve())
