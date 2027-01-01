"""Extract only two CC0 study meshes in Blender. No rigs, materials, scenes,
actions, drivers, textures or body assets are linked to Le Quartier.
"""
from pathlib import Path
import bpy,sys,hashlib,zipfile,os
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
src=Path(os.environ.get('HUMAN_BASE',ROOT/'work/research/people/human-base-meshes-bundle-v1.4.1.zip'))
digest='811f43accbb31a88266d932f8f5563b2d13586fca0ba2693aad1f5fe582b3515'
assert hashlib.sha256(src.read_bytes()).hexdigest()==digest
dest=ROOT/'work/anatomy'
dest.mkdir(exist_ok=True,parents=True)
blend=dest/'cc0-source.blend'
with zipfile.ZipFile(src) as z:
    path=next(p for p in z.namelist() if p.endswith('human_base_meshes_bundle.blend'))
    blend.write_bytes(z.read(path))
names=['GEO-head_animation_realistic','Hand  - Realistic']
with bpy.data.libraries.load(str(blend),link=False) as (source,parts):
    assert set(names).issubset(source.meshes)
    parts.meshes=names
out={}
for i,key in enumerate(('head','hand')):
    me=parts.meshes[i]
    assert len(me.vertices)==(3242,831)[i]
    pts=np.asarray([list(v.co) for v in me.vertices],dtype='<f4')
    faces=np.full((len(me.polygons),max(len(p.vertices) for p in me.polygons)),-1,'<i2')
    for j,f in enumerate(me.polygons):faces[j,:len(f.vertices)]=list(f.vertices)
    print(key,pts.shape,faces.shape,pts.min(0),pts.max(0))
    out[key+'V']=pts;out[key+'F']=faces
np.savez_compressed(ROOT/'model/anatomy.npz',**out)
