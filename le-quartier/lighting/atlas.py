"""Orthographic primary rays and seasonal visibility for the shared scene.
Reads evaluated triangles from Blender. Directions use the same NOAA approximation
as the browser. Output coordinates increase right and down, including the overscan.
"""
import json,os,sys,gzip,time,math,hashlib
import numpy as np
from pathlib import Path
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from PIL import Image
from scipy import ndimage as ndi
from plan import *
from solar import solar,direction,MATCH
GEOM=ROOT/os.environ.get('GEOMETRY','work/geometry')
CACHE=ROOT/os.environ.get('MAPS','work/maps')
ASSETS=ROOT/os.environ.get('BAKES',WEB_ASSETS/'bakes')
for p in (CACHE,ASSETS):p.mkdir(exist_ok=True,parents=True)
EXPAND=1.25
def gzip_save(file,data,level=6):
    file=Path(file);file.parent.mkdir(exist_ok=True,parents=True)
    file.write_bytes(gzip.compress(np.ascontiguousarray(data).tobytes(),compresslevel=level,mtime=0))
def source():
    meta=json.loads((GEOM/'geometry.json').read_text())
    tri=np.memmap(GEOM/'triangles.f32',np.float32,'r').reshape((-1,3,3))
    tag=np.memmap(GEOM/'tags.u16',np.uint16,'r').reshape((-1,3))
    assert len(tri)==len(tag)==meta['triangles']
    assert np.allclose(meta['camera']['view'],VIEW)
    return tri,tag,meta
def orthographic(width,height,a,b,ox=.5,oy=.5):
    x=((np.arange(width,dtype=np.float32)+ox)/width-.5)*WIDTH*EXPAND
    y=(.5-(np.arange(a,b,dtype=np.float32)+oy)/height)*HEIGHT*EXPAND
    p=np.asarray(EYE,np.float32)+x[None,:,None]*np.float32(R)+y[:,None,None]*np.float32(U)
    return np.ascontiguousarray(p.reshape(-1,3))
def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),.0000001)
def octencode(normal):
    v=normal/np.maximum(np.sum(np.abs(normal),axis=-1,keepdims=True),.0000001)
    r=np.where(v[...,2:3]>=0,v[...,:2],(1-np.abs(v[...,1::-1]))*np.where(v[...,:2]>=0,1,-1))
    return np.round((r+1)*127.5).clip(0,255).astype(np.uint8)
def octdecode(xy):
    xy=np.float32(xy)/127.5-1
    z=1.-np.sum(np.abs(xy),axis=-1,keepdims=True)
    return unit(np.concatenate((xy-np.where(xy>=0,1,-1)*np.maximum(-z,0.),z),axis=-1))
class Model:
    def __init__(self,tri,tag,mask):
        self.scene=rtcore_scene.EmbreeScene()
        self.tag=tag[mask]
        self.mesh=TriangleMesh(self.scene,np.asarray(tri[mask],dtype='f'))
        print('BVH',len(self.tag),flush=True)
    def camera(self,origins):
        d=np.empty_like(origins);d[:]=-B
        hit=self.scene.run(origins,d,output=1)
        # At exactly 45 degrees some edge-on triangular flanks of the ironwork
        # are coplanar with a ray. Recast only grazing samples on the same pixel,
        # shifted 0.21 mm (0.018 px on the 4K core) to avoid a spurious tfar.
        for shift in (.00021,-.00039,.00082):
            g=hit['Ng']
            shallow=(hit['primID']>=0)&(np.abs(g[:,0]*B[0]+g[:,1]*B[1]+g[:,2]*B[2]) < np.max(np.abs(g),axis=1)*.000014)
            if not np.any(shallow):break
            retry=self.scene.run(origins[shallow]+np.float32(R*shift),d[shallow],output=1)
            for k in ('primID','Ng','tfar'):hit[k][shallow]=retry[k]
        idx=hit['primID']
        depth=hit['tfar'].copy()
        normal=unit(hit['Ng'])
        tag=self.tag[idx]
        misses=idx<0
        tag[misses]=0
        depth[misses]=255
        nd=np.sum(normal*np.float32(B),axis=1)
        normal[nd<0]*=-1
        return depth,normal,tag
    def sun(self,origins,vec):
        d=np.empty_like(origins);d[:]=vec
        return self.scene.run(origins,d,query="OCCLUDED")==-1
def slices(h,n=64):
    for j in range(0,h,n):yield j,min(j+n,h)
def array(name,dtype,shape):
    return np.lib.format.open_memmap(CACHE/(name+'.npy'),dtype=dtype,mode='w+',shape=shape)
def load(name):
    return np.load(CACHE/(name+'.npy'),mmap_mode='r')
def primary(width=4800,extras=True,coverage=True):
    start=time.time()
    height=width*9//16
    tri,tag,meta=source()
    shape=(height,width)
    raw=array('depth','f4',shape)
    glass=array('glass','f4',shape)
    code=array('semantic','u1',(*shape,4))
    normal=array('normal','f2',(*shape,3))
    ids=array('object','u2',shape)
    through=array('bare','f4',shape)
    reason=array('barecode','u1',(*shape,2))
    skyhit=array('solarRef','u1',shape)
    ref=np.float32(direction()['direction'])
    opaque=Model(tri,tag,tag[:,0]!=5)
    for a,b in slices(height):
        p=orthographic(width,height,a,b)
        z,n,t=opaque.camera(p)
        if z.max()>231:raise RuntimeError('Empty pan margin at row '+str(a))
        raw[a:b]=z.reshape(-1,width)
        normal[a:b]=n.reshape(-1,width,3)
        code[a:b,:,:2]=t[:,:2].reshape(-1,width,2)
        ids[a:b]=t[:,2].reshape(-1,width)
        # 0.8 mm bias perpendicular to each receiver reduces self-intersections.
        q=p-z[:,None]*np.float32(B)+n*.0008
        vis=opaque.sun(q,ref)&(np.sum(n*ref,axis=1)>0.)
        skyhit[a:b]=vis.reshape(-1,width)
        if a%512==0:print('Primary',a,'of',height,round(time.time()-start,1),flush=True)
    print('Depth extrema',raw.min(),raw.max(),flush=True)
    assert raw.min()>=64 and raw.max()<192
    if coverage:
        cover=array('coverage','u1',shape)
        # Four independently offset sub-samples around the unjittered centre ray.
        for a,b in slices(height):
            k=np.zeros((b-a,width),np.uint8)
            for x,y in ((.27,.23),(.78,.28),(.21,.76),(.74,.82)):
                p=orthographic(width,height,a,b,x,y)
                d=np.empty_like(p);d[:]=-B
                idx=opaque.scene.run(p,d)
                same=opaque.tag[idx,2].reshape(b-a,width)==ids[a:b]
                k+=same.astype(np.uint8)
            cover[a:b]=np.rint(k*63.75)
            if a%512==0:print('Coverage',a,'of',height,round(time.time()-start,1),flush=True)
    else:
        cover=array('coverage','u1',shape);cover[:]=255
    del opaque
    panes=Model(tri,tag,tag[:,0]==5)
    for a,b in slices(height):
        p=orthographic(width,height,a,b)
        z,n,t=panes.camera(p)
        mask=z<raw[a:b].reshape(-1)+.0001
        z[~mask]=0.
        t[~mask]=0
        glass[a:b]=z.reshape(-1,width)
        code[a:b,:,2:]=t[:,:2].reshape(-1,width,2)
    del panes
    # Leafless depth lets the background show between branches in winter.
    if extras:
        model=Model(tri,tag,(tag[:,0]!=5)&(tag[:,1]<150))
        for a,b in slices(height):
            through[a:b]=raw[a:b];reason[a:b]=code[a:b,:,:2]
            index=code[a:b,:,1].reshape(-1)>=150
            if not np.any(index):continue
            p=orthographic(width,height,a,b)
            z,n,t=model.camera(p[index])
            through[a:b].reshape(-1)[index]=z
            reason[a:b].reshape(-1,2)[index]=t[:,:2]
        del model
    else:
        through[:]=raw;reason[:]=code[:,:,:2]
    stats=dict(width=width,height=height,triangles=meta['triangles'],depth=[float(raw.min()),float(raw.max())],glassPixels=int(np.count_nonzero(glass)),trees=int(np.count_nonzero(code[:,:,1]>=150)),coveredFraction=float(np.mean(raw<192)),seconds=round(time.time()-start,3),samplesCoverage=4 if coverage else 1)
    (CACHE/'stats.json').write_text(json.dumps(stats,indent=2))
    print(stats,flush=True)
def pick(a,w,h):
    i=np.minimum(a.shape[0]-1,np.int32((np.arange(h)+.5)*a.shape[0]/h))
    j=np.minimum(a.shape[1]-1,np.int32((np.arange(w)+.5)*a.shape[1]/w))
    return a[i[:,None],j]
def u16(z):
    return np.uint16(np.clip(np.rint((z-64.)*512),0,65535))
def pack_maps(width=3200,suffix=''):
    h=width*9//16
    dep=pick(load('depth'),width,h);tag=pick(load('semantic'),width,h)
    gl=pick(load('glass'),width,h)
    # Store 16-bit integers planar/interleaved by purpose. Byte zero is little endian.
    def save(name,data):
        gzip_save(ASSETS/(name+suffix+'.gz'),data)
    dp=u16(dep)
    sn=np.empty((h,width,4),np.uint8)
    sn[:,:,0]=dp&255;sn[:,:,1]=dp>>8
    sn[:,:,2:]=tag[:,:,:2]
    save('surface',sn)
    glq=u16(gl);sn[:,:,0]=glq&255;sn[:,:,1]=glq>>8
    sn[:,:,2]=tag[:,:,3]
    sn[:,:,3]=pick(load('coverage'),width,h)
    save('glass',sn)
    bn=u16(pick(load('bare'),width,h))
    sn[:,:,0]=np.where(tag[:,:,1]>=150,bn&255,0)
    sn[:,:,1]=np.where(tag[:,:,1]>=150,bn>>8,0)
    sn[:,:,2:]=np.where(tag[:,:,1:] [:,:,:1]>=150,pick(load('barecode'),width,h),0)
    # The denoised / resampled summer radiance at a silhouette contains
    # a fringe of reflected leaf colour beyond its nearest opaque sample.
    # In empty records only, encode the extent of that fringe in alpha.
    # Never expand the physical canopy, receiver IDs or depths.
    leaf=tag[:,:,1]>=150
    near=ndi.maximum_filter(leaf,size=3)
    if width>1600:
        rim=ndi.maximum_filter(near,size=3)
        sn[:,:,3][rim&~near]=150
    sn[:,:,3][near&~leaf]=255
    save('bare',sn)
    normal=pick(load('normal'),width,h)
    sn[:,:,:2]=octencode(np.float32(normal))
    sn[:,:,2]=pick(load('solarRef'),width,h)*255
    # High-pass curvature and coarse local occlusion for actor foot darkening.
    coarse=ndi.uniform_filter(dep,size=9)
    sn[:,:,3]=np.uint8(np.clip(255-(dep-coarse)*168,15,255))
    import zlib
    meta=json.loads((GEOM/'geometry.json').read_text())
    # Neighbour windows already own one Blender object per opening, with a
    # stable source name. Preserve the id for independent evening activity.
    old=np.zeros(len(meta['objects']),dtype=np.uint8)
    for i,rec in enumerate(meta['objects']):
        name=rec.get('lit','')
        if name and name.startswith('ancien-'):old[i]=1+zlib.crc32(name.encode())%251
    lights=old[pick(load('object'),width,h)]
    mask=(tag[:,:,1]>=50)&(tag[:,:,1]<80)
    sn[:,:,3][mask]=lights[mask]
    if (CACHE/'mirror.npy').exists():
        mirror=pick(load('mirror'),width,h)
        mask=np.isin(tag[:,:,0],[2,3,8])
        sn[:,:,3][mask]=np.uint8(255*np.sqrt(mirror[mask]/36.)+.5)
    save('vectors',sn)
    print('Web map',width,h,'depth error',np.abs((dp.astype('f')/512.+64)-dep).max(),flush=True)
def masks():
    # Film positive inspection images. Full precision arrays are saved in the EXR.
    d=ROOT/'review/03-light/masks';d.mkdir(parents=True,exist_ok=True)
    raw=load('depth');z=pick(raw,1600,900)
    color=np.array([[39,48,59],[159,135,105],[78,80,87],[196,180,167],[103,122,149],[120,170,182],[97,126,69],[171,97,46],[236,225,199],[255,166,45],[117,91,97],[221,158,87],[70,48,35],[201,132,147],[53,106,155],[30,35,59],[93,65,56]],np.uint8)
    tag=pick(load('semantic'),1600,900)
    rgb=color[tag[:,:,0]]
    rgb[tag[:,:,2]==5]=color[5]
    Image.fromarray(rgb).save(d/'material.png')
    Image.fromarray(np.uint8(255*(z.max()-z)/np.ptp(z))).save(d/'depth.png')
    Image.fromarray(np.uint8((np.float32(pick(load('normal'),1600,900))+1)*127.5)).save(d/'normal.png')
    Image.fromarray(np.uint8(255*(pick(load('glass'),1600,900)>0))).save(d/'glass.png')
    Image.fromarray(np.uint8(255*pick(load('solarRef'),1600,900))).save(d/'sun.png')
    Image.fromarray(pick(load('coverage'),1600,900)).save(d/'coverage.png')
if __name__=='__main__':
    args=sys.argv[1:]
    if 'primary' in args:primary(int(os.environ.get('PRIMARY_WIDTH',4800)))
    if 'web' in args:
        pack_maps(3200);pack_maps(1600,'-s')
    if 'masks' in args:masks()
