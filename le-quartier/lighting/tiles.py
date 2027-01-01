"""Native close-up Cycles renders and their web detail bands.

Each ray is evaluated at 3× the 3840 × 2160 master density. Overlap leaves 24
pixels outside every page for OIDN and texture filtering. The high band carries
luminance only so it can also refine other times of day. The base retains colour,
shadow, material and exposure. Pages can be generated independently and resumed.
"""
from pathlib import Path
import math,os,argparse,time,subprocess,hashlib,sys,json
import numpy as np
from PIL import Image,ImageFilter
from scipy.ndimage import gaussian_filter
from plan import ROOT
from develop import read,clean,develop,guides
from atlas import ASSETS
WORK=ROOT/'work/tiles'
TARGET=ASSETS/'detail'
W,H=1800,1620
PAD=24
FW,FH=W+2*PAD,H+2*PAD
NX,NY=8,5
SIZE=11520
def bounds(slot):
    x=slot%NX*W-PAD;y=slot//NX*H-PAD
    return (x/SIZE-.125,y/(SIZE*9/16)-.125,FW/SIZE,FH/(SIZE*9/16))
def camera(slot):
    return ','.join('%0.15f'%x for x in bounds(slot))
def brightness(im):
    x=np.float32(im)
    return x[:,:,0]*.2126+x[:,:,1]*.7152+x[:,:,2]*.0722
def encode_detail(im,output,compact=False):
    assert im.size==(FW,FH),im.size
    if compact:
        im=im.resize((FW//2,FH//2),Image.Resampling.LANCZOS)
    y=brightness(im)
    # Construct a reference at exactly the scale of the 4K capture. Derive
    # a local EV-scale deviation from that low band. No reference photo enters.
    scale=1920/14400 if compact else 1/3
    coarse=im.resize((round(FW*scale),round(FH*scale)),Image.Resampling.LANCZOS)
    recon=coarse.resize(im.size,Image.Resampling.BILINEAR)
    low=brightness(recon)
    delta=np.log2((y+15.)/(low+15.))
    # Smoothly roll off isolated path-tracing sparkles.
    delta=delta/(1+np.abs(delta)*.19)
    code=np.uint8(np.clip(128+delta*(255/2.1),0,255).round())
    Image.fromarray(code).save(output,format='WEBP',method=5,quality=95,exact=True)
    coded=np.float32(Image.open(output).convert('L'))
    recover=low*2**((coded-128)*(2.1/255))
    error0=np.abs(y-low); error1=np.abs(y-recover)
    return dict(lumaSDev=float(y.std()),meanDeviation=float(error0.mean()),residual=float(error1.mean()),
        nativePixels=int(y.size),gainPercent=float(100*(1-error1.mean()/max(.0001,error0.mean()))))
def record(slot,img,secs,spp):
    output=TARGET/f'tile{slot:02}.webp'
    metrics=encode_detail(img,output)
    # Smaller screens use a half-resolution native pass. Include the
    # frequencies missing between their 1920-wide lighting and the 4800
    # lighting used at full quality, in addition to the very fine relief.
    small=TARGET/f'tile{slot:02}-s.webp'
    preview=encode_detail(img,small,True)
    preview.update(file='detail/'+small.name,sha256=hashlib.sha256(small.read_bytes()).hexdigest(),
                   bytes=small.stat().st_size)
    # Inspection prints are kept in work, outside the two distributions.
    safe=img.crop((PAD,PAD,PAD+W,PAD+H))
    safe.save(WORK/f'{slot:02}-native.jpg',quality=97,subsampling=0)
    item=dict(index=slot,rectangle=bounds(slot),file='detail/'+output.name,
          bytes=output.stat().st_size,samples=spp,seconds=round(secs,2),preview=preview,
          sha256=hashlib.sha256(output.read_bytes()).hexdigest(),**metrics)
    (WORK/f'{slot:02}.json').write_text(json.dumps(item,indent=2))
    print(slot,output.name,item['bytes'],'bytes',f"{item['gainPercent']:.2f}%",'error reduction',round(secs,1),'s',flush=True)
def generate(slot,args):
    outfile=WORK/f'{slot:02}.json'
    if not args.force and outfile.exists() and (TARGET/f'tile{slot:02}.webp').exists() and (TARGET/f'tile{slot:02}-s.webp').exists():return
    start=time.monotonic()
    temp=WORK/f'{slot:02}.exr'
    if not args.develop:
        env={**os.environ,'STATIC':'1','SPP':str(args.spp),'THREADS':str(args.threads),'BOUNCES':'3',
             'MODE':'preview','TILE':'1950','SIZE':str(SIZE),'EXR':str(temp),'RECT':camera(slot),
             'FILTER':'1.13','THRESHOLD':'.054'}
        with open(WORK/f'{slot:02}.log','w') as stream:
            cmd=['blender','-b',str(args.scene),'-t',str(args.threads),'--python-exit-code','1','-P','lighting/render.py']
            subprocess.run(cmd,check=True,cwd=ROOT,env=env,stdout=stream,stderr=subprocess.STDOUT)
    p=read(temp)
    img=Image.fromarray(develop(clean(p['Combined'],guides(p)),.86,1.045,.94))
    prior=json.loads(outfile.read_text()) if args.develop and outfile.is_file() else {}
    record(slot,img,time.monotonic()-start+prior.get('seconds',0.),prior.get('samples',args.spp))
    if not args.keep:temp.unlink()
def index():
    # A fresh checkout contains the published manifest, but no work/ sidecars.
    # Keep untouched pages and reject stale metadata from another bake.
    manifest=ASSETS/'tiles.json'
    previous={p['index']:p for p in json.loads(manifest.read_text())['pages']} if manifest.is_file() else {}
    pages=[]
    for i in range(NX*NY):
        item=WORK/f'{i:02}.json'
        candidates=[previous.get(i)]
        if item.is_file():candidates.insert(0,json.loads(item.read_text()))
        for row in candidates:
            if not row or row['index']!=i or not row.get('preview'):continue
            if all((ASSETS/e['file']).is_file() and
                   hashlib.sha256((ASSETS/e['file']).read_bytes()).hexdigest()==e['sha256']
                   for e in (row,row['preview'])):
                pages.append(row)
                break
        else:
            if i in previous:raise ValueError(f'No matching native and compact files for tile {i}')
    data={'columns':NX,'rows':NY,'size':[W,H],'padding':PAD,'full':[FW,FH],'compact':[FW//2,FH//2],
       'pixelsPerReset':[SIZE,SIZE*9//16],'field':[NX*W,NY*H],
       'channels':'log2 luminance ratio, 128 neutral, 2.1 stops','pages':pages,
       'complete':len(pages)==NX*NY}
    pending=manifest.with_suffix('.tmp')
    pending.write_text(json.dumps(data,indent=2),encoding='utf-8',newline='\n')
    pending.replace(manifest)
    print(len(pages),'of 40 tiles',sum(p['bytes'] for p in pages),'bytes',flush=True)
    # Keep one authoritative per-tile manifest. The review only needs totals.
    report={'tiles':len(pages),'complete':data['complete'],
        'sampledPixels':sum(p['nativePixels'] for p in pages),
        'totalSeconds':round(sum(p['seconds'] for p in pages),2),
        'nativeBytes':sum(p['bytes'] for p in pages),
        'compactBytes':sum(p['preview']['bytes'] for p in pages)}
    (ROOT/'review/03-light/detail-export.json').write_text(json.dumps(report,indent=2)+'\n')
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('slots',nargs='*',type=int)
    parser.add_argument('--threads',type=int,default=4)
    parser.add_argument('--spp',type=int,default=9)
    parser.add_argument('--force',action='store_true')
    parser.add_argument('--keep',action='store_true')
    parser.add_argument('--develop',action='store_true')
    parser.add_argument('--scene',type=Path,default=ROOT/'build/Static.blend')
    args=parser.parse_args()
    for folder in (WORK,TARGET):folder.mkdir(parents=True,exist_ok=True)
    order=[19,27,18,26,20,28,11,12,10,3,4,5,13,21,29,30,17,25,9,2,34,35,36,37,38]
    for slot in (args.slots or order+[i for i in range(40) if i not in order]):
        assert 0<=slot<NX*NY
        generate(slot,args)
        index()
