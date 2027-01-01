"""Sample solar visibility in the Blender geometry for each hour-angle × declination.
Store the bits of 32 consecutive angles per RGBA8UI array slice. Four slices per
declination. Each ray tests the receiver normal before an Embree occlusion query.
"""
from atlas import *
import argparse
DEC=np.linspace(-23.44,23.44,13)
HOUR=np.linspace(-120.65,120.65,128)
def pack(depth,width,current,model,bare):
    height=width*9//16
    p=orthographic(width,height,0,height)
    if bare:
        # Retrace clipped foliage on the bare structure to recover behind-leaf normals.
        z,n,t=model.camera(p)
    else:
        z=pick(depth,width,height).ravel()
        n=np.float32(pick(load('normal'),width,height)).reshape(-1,3)
    p-=np.float32(B)*z[:,None]
    p+=n*.00145
    return p,n
def compute(id,width,p,n,model):
    height=width*9//16
    data=np.zeros((4,height*width,4),np.uint8)
    start=time.time()
    rays=0
    for j,ha in enumerate(HOUR):
        info=solar(radians(DEC[id]),radians(ha))
        if info['altitude']<-1.05:continue
        v=np.float32(info['direction'])
        positive=(n[:,0]*v[0]+n[:,1]*v[1]+n[:,2]*v[2])>.002
        # Chunk for cache locality and bounded intermediate arrays.
        hit=np.zeros(len(n),np.uint8)
        for a,b in slices(len(n),200000):
            mask=positive[a:b]
            if not np.any(mask):continue
            rays+=int(mask.sum())
            hit[a:b][mask]=model.sun(p[a:b][mask],v)
        data[j//32,:,(j>>3)&3]|=(hit<<(j&7))
        if j%32==31:print('   solar',id,j,round(time.time()-start,1),'s',flush=True)
    data=data.reshape(4,height,width,4)
    for name,q in [('',data),('-s',data[:,1::2,1::2,:])]:
        dst=ASSETS/f'sun-{id:02}{name}.gz'
        # Horizontal XOR, restarted at each line.
        delta=q.copy()
        delta[:,:,1:,:]^=q[:,:,:-1,:]
        gzip_save(dst,delta,5)
    elapsed=round(time.time()-start,1)
    print('Declination',id,round(DEC[id],2),'rays',rays,'seconds',elapsed,flush=True)
    (CACHE/f'sun-{id:02}.json').write_text(json.dumps(dict(declination=float(DEC[id]),rays=rays,elapsed=elapsed,width=width,height=height)))
def run(width,ids,force=False):
    tri,tag,_=source();depth=load('depth')
    assert depth.shape[1]%width==0 and (depth.shape[1]//width)%2==1
    assert width%32==0
    for bare in (False,True):
        group=[j for j in ids if (DEC[j]<-10)==bare and (force or not (ASSETS/f'sun-{j:02}-s.gz').exists())]
        if not group:continue
        mask=tag[:,0]!=5
        if bare:mask&=tag[:,1]<150
        model=Model(tri,tag,mask)
        p,n=pack(depth,width,group[0],model,bare)
        for j in group:compute(j,width,p,n,model)
        del model
    settings=dict(width=width,height=width*9//16,declinations=np.round(DEC,8).tolist(),hourAngles=[float(HOUR[0]),float(HOUR[-1]),len(HOUR)],layers=4,seasonBreak=-10,encoding='RGBA8UI / 128 angular samples, LSB first, horizontal XOR per row, gzip')
    (ASSETS/'sun.json').write_text(json.dumps(settings,indent=2))
    if len(list(CACHE.glob('sun-??.json')))==len(DEC):
        results=[json.loads(path.read_text()) for path in sorted(CACHE.glob('sun-??.json'))]
        (ROOT/'review/03-light/solar-samples.json').write_text(json.dumps(dict(settings=settings,results=results,totalRays=sum(k['rays'] for k in results)),indent=2))
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--width',type=int,default=1600)
    parser.add_argument('--force',action='store_true')
    parser.add_argument('indices',nargs='*',type=int)
    args=parser.parse_args()
    run(args.width,args.indices or [12,11,6,5,7,10,9,8,4,0,1,2,3],args.force)
