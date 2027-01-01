"""Les treize courses de la rue Laffitte appliquées au capteur de Manhattan."""
from pathlib import Path
from math import radians
import sys,json
import numpy as np
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'blender/lumiere'))
from rayons import camera, world, footprints
from trajectoires import bake,penumbra

folder=root/'dist/manhattan'
dest=root/'docs/new-york/lumiere'
view=json.loads((root/'docs/odilon-prise.js').read_text().split('export const prise=')[1].strip().rstrip(';'))
width,height=view['width'],view['height']
latitude,axis=radians(40.7652),radians(29)
if __name__=='__main__':
    scene=world(folder)
    pixels,faces,pos,normals,depths=camera(scene,height,view=view)
    data=dict(pixels=pixels.astype('i'),faces=faces,normals=normals,depths=depths,
              origins=pos+normals*(.0011+depths[:,None]*.000002))
    np.savez(folder/f'points-{height}.npz',**data)
    print('Récepteurs',len(pixels),flush=True)
    samples=footprints(folder,height,data,view)
    params=dict(latitude=latitude,bearing=dict(axis=axis))
    profile=penumbra(scene,data['origins'],samples,4,**params)
    del samples
    for angle in np.linspace(-23.46,23.46,13):
        bake(scene,data['origins'],pixels,folder,height,angle,4,profile,width=width,**params)
