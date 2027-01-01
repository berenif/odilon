"""Conserver la lumière des pièces et des foyers dans deux passes additives.

La troisième, limitée à l'emprise de la rue, donne la réflexion sur l'asphalte
détrempé, l'éclat spéculaire des lampes et le dessin fixe de la rétention.
"""
import argparse
import json
from pathlib import Path
import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter

from matieres import DOCS, HERE, save, scale
from rayons import PARAMS, world
from camera import SURVEY, curvature


def flux(image):
    # La réponse inverse est calculée une fois au démarrage du navigateur.
    return np.log1p(np.clip(image,0,4)*100)*(255/6)


def lit(path, name):
    channels=OpenEXR.File(str(path/(name+'.exr'))).channels()
    return channels['RGBA' if 'RGBA' in channels else 'Paris.Combined'].pixels[:,:,:3].astype('f')


def lightmaps(folder, dest, height, width=None):
    w = width or round(2.4*height)
    for name in ['veille','logement']:
        image=np.maximum(0,scale(lit(folder,name),w,height))
        # Diffusion de l'objectif. Le petit halo autour des lampes et le
        # retour plus large sur la pierre suivent les circuits indépendants.
        glare=np.minimum(1.71,np.maximum(0,image-.061))
        image+=.082*gaussian_filter(glare,(3.4,3.4,0))
        image+=.043*gaussian_filter(glare,(13,13,0))
        # Estimer le rayon large sur un niveau réduit.
        coarse=gaussian_filter(scale(glare,w//4,height//4),(10,10,0))
        image+=.027*scale(coarse,w,height)
        save(dest,name,flux(image))


def street(folder, scene, dest, height, view=None):
    if view:
        w=view['width']
        x0,y0,width,rows=0,0,w,height
    else:
        w=round(2.4*height)
        x0,y0=int(.44*w),height-int(.37*height)
        width,rows=int(.58*w)-x0,height-y0
    data=np.load(scene/f'points-{height}.npz')
    # Seules les surfaces visibles de la chaussée peuvent recevoir un éclat.
    mask=np.isin(np.load(scene/'matiere.npy')[data['faces']],[31,32])
    x,y=data['pixels'][mask]%w-x0,data['pixels'][mask]//w-y0
    pos=data['origins'][mask]
    facing=data['normals'][mask]
    valid=(x>=0)&(x<width)&(y>=0)&(y<rows)&(facing[:,2]>.85)
    x,y,pos,n=x[valid],y[valid],pos[valid],facing[valid]
    print('Chaussée',len(x),pos.min(axis=0),pos.max(axis=0),flush=True)
    city=view
    view=(np.array(city['origin'],'f') if city else PARAMS[:3].astype('f'))-pos
    if city and 'orthoScale' in city:
        view[:]=-np.asarray(city['forward'])
    view/=np.linalg.norm(view,axis=1,keepdims=True)
    def noise(sigma):
        v=gaussian_filter(rng.normal(size=(rows,width)),sigma)
        return (v-v.mean())/v.std()
    rng=np.random.default_rng(3123)
    breaks=noise([.52,3.8])+.53*noise([1.37,5.9])+.27*noise(.57)
    strength=np.clip(.54+.29*breaks,0,1)
    retention=np.clip(.53+.146*noise([2.9,6.64])+.16*breaks,.01,1)
    # Rayons vers les foyers. Le demi-vecteur donne la pente qui réfléchit
    # effectivement le luminaire vers l'objectif, sur chaque tronçon incliné.
    graph=world(scene,True,neighbours_visible=not city)
    lamps=json.loads((HERE/'lampes.json').read_text(encoding='utf8'))['positions']
    if city:
        lamps=[(i,u,v,h-.46,3000,3500) for i,(u,v,h) in enumerate(city['lamps']) if v<=140]
    profile=np.array(SURVEY['sections'])
    glow=np.zeros(len(x),'f')
    samples=[]
    for ident,u,v,h,k,power in lamps:
        z=h if city else np.interp(v,profile[:,0],profile[:,1])+(h or 6.4)-curvature(u,v)
        vector=np.array([u,v,z],'f')-pos
        dist=np.linalg.norm(vector,axis=1)
        direction=vector/dist[:,None]
        half=direction+view
        half/=np.linalg.norm(half,axis=1,keepdims=True)
        slope=half[:,:2]-n[:,:2]
        # Distribution de pentes plus étroite dans les petites flaques.
        side=(slope[:,0]+.025*breaks[y,x])
        angle=(slope[:,1]-.018*breaks[y,x])
        alignment=np.exp(-.5*((side/.064)**2+(angle/.088)**2))
        ray=graph.run(pos,direction,output=1)['tfar']
        clear=ray>=dist-.12
        mirror=(1-np.maximum(0,(view*n).sum(axis=1)))**5
        gain=(power/4129)*mirror*clear*alignment*np.minimum(1,72/np.maximum(dist,1))**2
        gain*=strength[y,x]**1.61
        glow+=gain
        if gain.max()>.005:
            samples.append((ident,round(float(gain.max()),3),int((gain>.005).sum())))
    print('Foyers avec reflet',samples,flush=True)
    light=scale(lit(folder,'eau' if city else 'pave')[:,:,0],width,rows)
    plate=np.zeros((rows,width),'f')
    plate[y,x]=np.minimum(1,glow*1.35)
    save(dest,'eau',np.dstack([flux(light),plate*255,retention*255]),True)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('path',type=Path)
    cli.add_argument('--dest',type=Path,default=DOCS)
    cli.add_argument('--height',type=int,default=1440)
    args=cli.parse_args()
    args.dest.mkdir(exist_ok=True,parents=True)
    lightmaps(args.path,args.dest,args.height)
    street(args.path,args.path.parent,args.dest,args.height)
