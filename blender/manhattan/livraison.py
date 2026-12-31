"""Développer les passes EXR avec les mêmes codecs et tables que Paris."""
from soleil import root,folder,dest,view,axis,width,height
from matieres import materials,save
from lueurs import lightmaps,street
from livrer import deliver
import OpenEXR
import numpy as np
from scipy.ndimage import distance_transform_edt
import sys

def check_render(name):
    # Écarter une ancienne passe 1080p avant d'écraser les cartes du site.
    header=OpenEXR.File(str(folder/(name+'.exr')),header_only=True).header()
    channels={channel.name for channel in header['channels']}
    if int(header.get('cycles.Paris.samples',0))!=256 or 'Paris.Noisy Image.R' not in channels:
        raise ValueError(f'{name} · rendu débruité à 256 échantillons attendu')
    p,q=header['dataWindow']
    w,h=q-p+1
    if w<width or h<height or w*height!=h*width:
        raise ValueError(f'{name} · résolution incompatible {w} × {h}')

def circuits():
    # Chaque baie de la maquette est un parallélépipède de douze triangles.
    data=np.load(folder/f'points-{height}.npz')
    faces=data['faces']
    windows=np.load(folder/'matiere.npy')[faces]==25
    ids=15+(faces[windows]//12)%1009
    groups=np.zeros((height,width),'i')
    groups.ravel()[data['pixels'][windows]]=ids
    near=distance_transform_edt(groups==0,return_distances=False,return_indices=True)
    homes=groups[tuple(near)]
    save(dest,'circuits',np.dstack([homes%256,homes//256,np.zeros_like(homes)]),True)

dest.mkdir(parents=True,exist_ok=True)
steps=sys.argv[1:] or ['ciel','nuit','annee']
if 'ciel' in steps:
    check_render('ciel')
    materials(folder,dest,height,view,axis)
    circuits()
if 'nuit' in steps:
    for name in ('veille','logement','eau'):
        check_render(name)
    lightmaps(folder,dest,height,width)
    street(folder,folder,dest,height,view)
if 'annee' in steps:
    deliver(folder,dest,width,height)
