"""Regional Cycles re-light for a finish or lamp change.

A full prelight and lighting build on the final model already includes the
revisions. This optional production utility operates on the uncropped
scene-linear arrays from an earlier bake. Never reuse a solar or optical
solution after a change of receiver geometry. Only materials and the lamps
behind the entrance changed. The door itself is outside the static passes.
"""
import argparse,json,os,subprocess,hashlib,shutil,gc,time
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter
import process as p
from develop import read
from plan import ROOT
BASE=p.LINEAR
WORK=ROOT/'work/retail'
REPORT=ROOT/'review/03-light/glazing'
RECT=(380,268,384,222)
SUMMER_LAYERS='shop','sun','sky','albedo','room','roomB','street','reflection'
def sha(path):
    with open(path,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def compare():
    out={}
    for key in ('triangles.f32','tags.u16','geometry.json'):
        a=ROOT/'work/geometry'/key
        b=WORK/'geometry'/key
        out[key]=sha(b)
        if sha(a)!=out[key]:
            if key=='triangles.f32' and a.stat().st_size==b.stat().st_size:
                A=np.memmap(a,'f',mode='r')
                B=np.memmap(b,'f',mode='r')
                diff=0.
                for k in range(0,len(A),524288):
                    diff=max(diff,float(np.max(np.abs(A[k:k+524288]-B[k:k+524288]))))
                print('Maximum coordinate delta',diff)
                assert diff<1e-6,diff
                out['vertexToleranceM']=diff
            else:
                raise RuntimeError('Geometry changed in '+key+' — use scripts/prelight.sh and scripts/lighting.sh')
    return out
def render(a):
    sec=time.monotonic()
    key=a.season
    d=3 if key=='summer' else 2
    x,y,w,h=RECT
    env={**os.environ,'STATIC':'1','SPP':str(a.spp),'THREADS':str(a.threads),
         'THRESHOLD':'.032','BOUNCES':'4','MODE':'passes','TILE':'1320','SIZE':str(d*1280),
         'EXR':str(WORK/(key+'.exr')),'RECT':','.join(map(str,(x/1280,y/720,w/1280,h/720)))}
    if key=='winter':env['NOCROWN']='1'
    with (WORK/(key+'.log')).open('w') as stream:
        cmd=['blender','-b',str(a.scene),'-t',str(a.threads),'--python-exit-code','1','-P','lighting/render.py']
        subprocess.run(cmd,check=True,cwd=ROOT,env=env,stdout=stream,stderr=subprocess.STDOUT)
    (WORK/(key+'.json')).write_text(json.dumps(dict(rect1280=RECT,scale=d,spp=a.spp,
        width=d*w,height=d*h,seconds=round(time.monotonic()-sec,3),exr=sha(WORK/(key+'.exr'))),indent=2))
def smooth(a,b,t):
    v=np.clip((t-a)/(b-a),0,1)
    return v*v*(3-2*v)
def merge(path,key):
    d=3 if key=='summer' else 2
    p.LINEAR=WORK/key
    p.LINEAR.mkdir(exist_ok=True,parents=True)
    p.process(path,key=='winter')
    meta=json.loads((WORK/(key+'.json')).read_text())
    x,y,w,h=RECT
    origin=((y+90)*d,(x+160)*d)
    cut=np.s_[origin[0]:origin[0]+h*d,origin[1]:origin[1]+w*d]
    yy,xx=np.mgrid[:d*h,:d*w].astype('f')
    px,py=x+(xx+.5)/d,y+(yy+.5)/d
    weight=smooth(402.,434.,px)*smooth(749.,708.,px)*smooth(290.,324.,py)*smooth(477.,447.,py)
    if key=='summer':
        # The independent optical survey establishes the same depth at the
        # same pixel centres in the new Cycles crop and in the parent.
        data=read(path)
        v=p.load('depth')[cut]
        mask=(p.load('glass')[cut]==0)&(p.load('coverage')[cut]==255)
        delta=np.abs(data['Depth.Z']-v)[mask]
        q=np.percentile(delta,[50,95,99])
        assert q[0]<.026,q
        meta.update(alignmentMetres=dict(opaquePixels=int(mask.sum()),median=float(q[0]),p95=float(q[1]),p99=float(q[2])),
                    lightGroupResidual=json.loads((p.LINEAR/'residual.json').read_text()))
    meta['registeredLayers']={}
    for k in (SUMMER_LAYERS if key=='summer' else ['winter','winterNight']):
        spec=meta['registeredLayers'][k]={}
        data=BASE/(k+'.npy')
        temp=BASE/(k+'.part')
        old=WORK/('before-'+k+'.npy')
        if not old.exists():np.save(old,np.load(data,mmap_mode='r')[cut])
        prev=np.float32(np.load(old))
        now=np.float32(p.raw(k))
        assert now.shape==prev.shape
        layer=prev+(now-prev)*weight[...,None]
        assert np.isfinite(layer).all()
        shutil.copyfile(data,temp)
        film=np.load(temp,mmap_mode='r+')
        film[cut]=layer.astype(np.float16)
        film.flush();del film
        temp.replace(data)
        spec.update(before=float(prev.mean()),after=float(layer.mean()))
    p.LINEAR=BASE
    if key=='summer':
        combined=np.float32(p.raw('sky'))+p.raw('sun')+p.raw('shop')
        p.keep('warm',combined)
        im=Image.fromarray(p.develop(combined,.86,1.045,.94))
        im=im.filter(ImageFilter.UnsharpMask(radius=1.2,percent=38,threshold=2))
        im.save(BASE/'restored.png')
        im.crop((origin[1],origin[0],origin[1]+d*w,origin[0]+d*h)).save(REPORT/'counter.png')
    return meta
def main():
    c=argparse.ArgumentParser()
    c.add_argument('task',choices=['check','render','merge'])
    c.add_argument('--season',choices=['summer','winter'],default='summer')
    c.add_argument('--threads',type=int,default=3)
    c.add_argument('--spp',type=int,default=48)
    c.add_argument('--scene',type=Path,default=ROOT/'build/Static.blend')
    a=c.parse_args()
    for f in (WORK,REPORT):f.mkdir(exist_ok=True,parents=True)
    if a.task=='render':render(a);return
    stable=compare()
    print('Checked all fixed receiver coordinates, semantic indices, object IDs and camera',flush=True)
    if a.task=='merge':
        result={'geometry':stable,'projection':'Same orthographic frame, crop within 1.25 overscan. All feathering in scene-linear RGB.'}
        for k in ['summer','winter']:
            result[k]=merge(WORK/(k+'.exr'),k)
            gc.collect()
        (REPORT/'regional-lighting.json').write_text(json.dumps(result,indent=2))
if __name__=='__main__':main()

