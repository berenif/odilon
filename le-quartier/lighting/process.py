"""Turn the static Cycles light groups into a scene-linear master and HDR textures.

All arrays use top-left origin. Only the EXR delivered for compositing is cropped.
The browser's optical centre stays in the middle of a 1.25x overscan render.
"""
from pathlib import Path
import argparse, json, os, time, gc, hashlib
import numpy as np
from PIL import Image,ImageFilter
import OpenEXR
from develop import read,guides,clean,develop
from plan import ROOT,camera
from solar import direction,MATCH
from atlas import load,ASSETS,CACHE
LINEAR=ROOT/'work/linear'
REPORT=ROOT/'review/03-light'
SOURCE={'sky':'Ciel','sun':'Soleil','shop':'Boutiques','room':'Foyers','roomB':'Chambres','street':'Rue'}
# These are empirical codecs for positive scene-linear radiance. With a sparse
# artificial light pass, smaller values retain detail in penumbrae.
CODEC={'sky':.66,'sun':.78,'shop':.43,'room':.35,'roomB':.35,'street':.16,
       'albedo':.7,'reflection':.18,'winter':.66,'winterNight':.27}
# High and low widths of the complete frame including overscan.
RES={'sky':(4800,1920),'sun':(4800,1920),'shop':(3840,1600),'room':(3840,1600),'roomB':(3840,1600),
     'street':(2880,1280),'albedo':(3840,1600),'reflection':(3200,1280),
     'winter':(3200,1600),'winterNight':(2400,1280)}
QUAL={'sky':96,'sun':95,'shop':95,'room':95,'roomB':95,'street':94,'albedo':94,'reflection':95,'winter':96,'winterNight':94}
def keep(k,data):
    if not np.isfinite(data).all():raise ValueError(k+' contains nonfinite radiance')
    data=np.clip(data,0,5000).astype(np.float16)
    np.save(LINEAR/(k+'.npy'),data,allow_pickle=False)
    print('    linear',k, data.shape, float(data.max()),flush=True)
def raw(k):
    return np.load(LINEAR/(k+'.npy'),mmap_mode='r')
def compress(values,k):
    x=np.float32(values)
    np.maximum(x,0.,out=x)
    np.divide(x,x+CODEC[k],out=x)
    np.sqrt(x,out=x)
    return np.uint8(np.minimum(254,x*255+.5))
def expand(encoded,k):
    q=np.square(np.float32(encoded)/255)
    return CODEC[k]*q/np.maximum(.0078,1.-q)
def process(src,winter=False):
    p=read(src)
    print('Read',src,'channels',list(p),flush=True)
    g=guides(p)
    shape=p['Combined'].shape[:2]
    if winter and 'Combined_Ciel' not in p:
        keep('winter',clean(p['Combined'],g))
        return
    if 'Combined_Chambres' not in p:p['Combined_Chambres']=np.zeros_like(p['Combined_Foyers'])
    total=np.zeros((*shape,3),np.float32)
    for k in SOURCE:total+=p['Combined_'+SOURCE[k]]
    err=np.abs(np.float32(p['Combined'][:,:,:3])-total)
    print('  light group residual mean, max',float(np.mean(err)),float(np.max(err)),flush=True)
    if not winter:
        (LINEAR/'residual.json').write_text(json.dumps({'mean':float(np.mean(err)),'max':float(np.max(err))}))
    del err,total
    if winter:
        # Keep environment and artificial lights independent behind lost leaves.
        background=np.float32(p['Combined_Ciel'])+p['Combined_Soleil']*.21
        keep('winter',clean(background,g))
        lamp=np.float32(p['Combined_Boutiques'])+p['Combined_Foyers']+p['Combined_Chambres']+p['Combined_Rue']
        keep('winterNight',clean(lamp,g))
        return
    for k,value in SOURCE.items():
        field='Combined_'+value
        layer=clean(p.pop(field),g)
        keep(k,layer)
        del layer
    reflection=(np.float32(p.pop('GlossDir'))+p.pop('GlossInd'))*p.pop('GlossCol')
    keep('reflection',clean(reflection,g))
    del reflection
    keep('albedo',p.pop('DiffCol'))
    # Diagnostic render, same light switches as the architectural comparison.
    warm=np.float32(raw('sky'))+raw('sun')+raw('shop')
    keep('warm',warm)
    im=Image.fromarray(develop(warm,.86,1.045,.94))
    im=im.filter(ImageFilter.UnsharpMask(radius=1.2,percent=38,threshold=2))
    im.save(LINEAR/'restored.png')
    if shape==(2700,4800):
        # Edge samples differ because Cycles samples through transparent panels and
        # anti-aliases hits, whereas the receiver map uses the solid centre sample.
        depth=load('depth')
        z=p['Depth.Z']
        delta=np.abs(z-depth)
        opaque=(load('glass')==0)&(load('coverage')>=255)
        quantiles=np.percentile(delta[opaque],[50,95,99])
        d={'origin':'upper left','comparisonPixels':int(opaque.sum()),'median':float(quantiles[0]),'p95':float(quantiles[1]),'p99':float(quantiles[2])}
        print('  centre sample error in m',d,flush=True)
        (LINEAR/'alignment.json').write_text(json.dumps(d,indent=2))
        if quantiles[0]>.026:raise ValueError('Camera mismatch with Embree receiver atlas')
def resize(img,w):
    if w>=img.width:return img
    return img.resize((w,round(img.height*w/img.width)),Image.Resampling.LANCZOS)
def encode(names):
    for k in names:
        im=Image.fromarray(compress(raw(k),k))
        for w,tag in zip(RES[k],('','-s')):
            src=resize(im,w)
            path=ASSETS/(k+tag+'.webp')
            dst=path.with_suffix('.tmp')
            src.save(dst,format='WEBP',method=5,quality=QUAL[k],exact=True)
            dst.replace(path)
            print('   web',path.name,src.size,path.stat().st_size,flush=True)
        del im
def catalog():
    entries={}
    for k in RES:
        if not (ASSETS/(k+'.webp')).is_file():continue
        sizes=[list(Image.open(ASSETS/(k+tag+'.webp')).size) for tag in ('','-s')]
        entries[k]=dict(files=[k+'.webp',k+'-s.webp'],sizes=sizes,curve=CODEC[k])
    meta={'referenceUTC':MATCH,'solar':direction(),'origin':'upper-left','coverage':camera()['panBounds'],'compression':'v = sqrt(linearRGB / (linearRGB + curve))','exposure':.86,'groups':entries}
    (ASSETS/'lights.json').write_text(json.dumps(meta,indent=2))
def master():
    centre=np.s_[270:2430,480:4320]
    assert raw('sky').shape==(2700,4800,3)
    channels={}
    for key in [*SOURCE,'reflection','albedo','warm']:
        name=key[0].upper()+key[1:]
        channels[name]=np.ascontiguousarray(raw(key)[centre])
    for name,key in [('Depth','depth'),('GlassZ','glass'),('DepthBare','bare')]:
        channels[name]=np.ascontiguousarray(load(key)[centre],dtype=np.float32)
    if (CACHE/'mirror.npy').exists():channels['WetReflectionDepth']=np.ascontiguousarray(load('mirror')[centre])
    channels['Coverage']=np.ascontiguousarray(load('coverage')[centre],np.float16)/np.float16(255)
    for key,sample in [('Object',load('object')),('Material',load('semantic')[:,:,0]),('Region',load('semantic')[:,:,1]),('GlassRegion',load('semantic')[:,:,3]),('SolarRay',load('solarRef'))]:
        channels[key]=np.ascontiguousarray(sample[centre],dtype=np.uint32)
    for i,axis in enumerate('XYZ'):channels['N.'+axis]=np.ascontiguousarray(load('normal')[centre][:,:,i])
    header={'compression':OpenEXR.ZIP_COMPRESSION,'name':'Le Quartier','cameraJSON':json.dumps(camera()),
            'referenceUTC':MATCH,'workingSpace':'Linear Rec.709 / D65',
            'channelNote':'Warm = Sky + Sun + Shop. Reflection is the glossy component already included in light groups. Distances are metres along camera rays.'}
    out=ROOT/'build/Le-Quartier-lighting.exr'
    OpenEXR.File(header,channels).write(str(out))
    del channels
    check=OpenEXR.File(str(out),header_only=True)
    lo,hi=check.header()['dataWindow']
    assert tuple(hi+1-lo)==(3840,2160)
    print('  master',out,out.stat().st_size,flush=True)
    report={'master':out.name,'dataWindow':[3840,2160],'sha256':hashlib.file_digest(open(out,'rb'),'sha256').hexdigest(),
       'solar':direction(),'referenceUTC':MATCH,'receiver':json.loads((CACHE/'stats.json').read_text()),
       'alignmentMetres':json.loads((LINEAR/'alignment.json').read_text()),'linearLightGroupResidual':json.loads((LINEAR/'residual.json').read_text())}
    (REPORT/'lighting-export.json').write_text(json.dumps(report,indent=2))
def proof():
    folder=REPORT/'layers';folder.mkdir(exist_ok=True)
    for k in [*SOURCE,'albedo','reflection','warm','winter','winterNight']:
        if not (LINEAR/(k+'.npy')).is_file():continue
        im=Image.fromarray(develop(np.float32(raw(k)),{'reflection':4,'street':3,'room':1.32,'winterNight':1.1}.get(k,.86),1,.94))
        resize(im,1600).save(folder/(k+'.jpg'),quality=92,subsampling=0)
if __name__=='__main__':
    a=argparse.ArgumentParser()
    a.add_argument('--input',type=Path)
    a.add_argument('--winter',action='store_true')
    a.add_argument('--encode',action='store_true')
    a.add_argument('--master',action='store_true')
    a.add_argument('--proof',action='store_true')
    a.add_argument('--probe',action='store_true')
    args=a.parse_args()
    if args.probe:
        LINEAR=ROOT/'work/probe-layers'
        ASSETS=LINEAR/'bakes'
        REPORT=LINEAR/'report'
    for folder in (LINEAR,ASSETS,REPORT):folder.mkdir(parents=True,exist_ok=True)
    if args.input:process(args.input,args.winter)
    gc.collect()
    if args.master:master()
    if args.encode:
        encode(['winter','winterNight'] if args.winter else [*SOURCE,'albedo','reflection'])
        catalog()
    if args.proof:proof()
