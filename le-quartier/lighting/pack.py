"""Distance-limited ambient visibility and deterministic web mesh packing."""
from pathlib import Path
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
import gzip,json,hashlib,sys,os
from plan import ROOT,WEB_ASSETS
SRC=Path(os.environ.get('PORTABLE',ROOT/'work/portable'))
ASSET=Path(os.environ.get('PACKED',WEB_ASSETS))
def hemisphere(vtx,tri,maxDist=.32,count=24):
    loc=np.float32(vtx[:,:6].copy().view('<i2'))/4096.
    face=tri.reshape(-1,3)
    nonGlass=~np.isin(vtx[face[:,0],9],[5,24])
    if not nonGlass.any():return
    tree=rtcore_scene.EmbreeScene()
    mesh=TriangleMesh(tree,np.ascontiguousarray(loc[face[nonGlass]]))
    n=np.float32(vtx[:,6:9].copy().view('i1'))/127.
    axis=np.zeros_like(n)
    x=np.abs(n[:,0])<.8
    axis[x,0]=1;axis[~x,1]=1
    u=np.cross(axis,n)
    u/=np.maximum(1e-6,np.linalg.norm(u,axis=1,keepdims=True))
    v=np.cross(n,u)
    # One low-discrepancy cosine-weighted hemisphere, aligned per vertex.
    # Limit the contribution of the rest pose at clothing seams and hands.
    occ=np.zeros(len(vtx),np.float32)
    origin=loc+n*.0017
    for j in range(count):
        a=j*2.39996323
        r=np.sqrt((j+.5)/count)
        d=n*np.sqrt(1-r*r)+u*(r*np.cos(a))+v*(r*np.sin(a))
        hit=tree.run(origin,np.ascontiguousarray(d,dtype='f'),dists=np.full(len(loc),maxDist,np.float32),output=1)
        dist=hit['tfar']
        occ+=np.where(hit['primID']>=0,np.maximum(0.,1-dist/maxDist)**.75,0.)
    vtx[:,17]=np.uint8(np.clip(255.-occ/count*205,52,255))
def pack(name):
    meta=json.loads((SRC/(name+'.json')).read_text())
    v=np.fromfile(SRC/(name+'.vertices'),np.uint8).reshape(-1,20)
    t=np.fromfile(SRC/(name+'.indices'),'<u4')
    assert len(v)==meta['vertexCount'] and len(t)==meta['indexCount']
    if name=='actors':
        from lips import calibrate
        calibrate(meta,v,t)
    for i,rec in enumerate(meta['meshes']):
        start=rec['first']
        local=v[start:start+rec['vertices']]
        tri=t[rec['start']:rec['start']+rec['count']]-start
        assert np.max(tri)<len(local)
        if rec['dynamic'] not in ['shutter','wind']:
            hemisphere(local,tri,.255 if name=='actors' else .395,32 if name=='actors' else 24)
        if rec.get('rig'):
            assert np.max(local[:,14:16])<len(rec['rig']['joints'])
        assert rec['opaque']+rec['glassIndices']==len(tri)
        if i%10==0:print(name,i,rec['key'],len(local),flush=True)
    data=v.tobytes()+t.tobytes()
    meta.update(path=name+'.gz',compression='gzip',size=len(data),sha256=hashlib.sha256(data).hexdigest())
    folder=SRC if name=='probe' else ASSET
    folder.mkdir(exist_ok=True,parents=True)
    (folder/meta['path']).write_bytes(gzip.compress(data,compresslevel=7,mtime=0))
    (folder/(name+'.json')).write_text(json.dumps(meta,indent=2,ensure_ascii=False))
    print(name,len(v),'vertices,',len(t)//3,'triangles,',(folder/meta['path']).stat().st_size,'bytes',flush=True)
if __name__=='__main__':
    for name in sys.argv[1:]:pack(name)
