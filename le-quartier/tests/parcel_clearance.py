"""Trace cardboard volume against the actual Blender environment and shop leaves.

A 20 mm grid spans the carton in all three directions. Opposed passes through
the same static triangles use the master receiver geometry. For swinging doors
the test is performed in the leaf's rigid local frame. Reports are timestamped
relative to the scheduled handover with its owner on the far side of the door.
"""
import argparse
from packed import *
from atlas import source
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
GAP=.002
STEP=.020
def sections():
    lengths=np.array([.369,.508,.248],'f')-2*GAP
    pts,vec=[],[]
    for a in range(3):
        slots=[np.linspace(-l*.5,l*.5,int(np.ceil(l/STEP))+1,dtype='f') if i!=a else [-l*.5] for i,l in enumerate(lengths)]
        p=np.stack(np.meshgrid(*slots,indexing='ij'),axis=-1).astype('f').reshape(-1,3)
        v=np.zeros_like(p)
        v[:,a]=lengths[a]
        pts.append(p)
        vec.append(v)
    p=np.vstack(pts)
    p[:,2]-=.116
    return p,np.vstack(vec)
PTS,DIR=sections()

def trace(mesh,mat,indices,labels,stamps):
    counts={}
    for start in range(0,len(indices),72):
        ids=indices[start:start+72]
        T=mat[ids]
        x=(PTS @ T[:,:,:3].transpose(0,2,1)+T[:,None,:,3]).reshape(-1,3).copy(order='C')
        d=(DIR @ T[:,:,:3].transpose(0,2,1)).reshape(-1,3).copy(order='C')
        res=mesh.run(x,d,dists=np.ones(len(x),'f'),output=1)
        hits=np.flatnonzero((res['primID']>=0)&(res['tfar']<=1.))
        if not len(hits):continue
        tile=ids[hits//len(PTS)]
        why=labels[res['primID'][hits]]
        for k in np.unique(why):
            box=tile[why==k]
            t=stamps[box]
            s=counts.setdefault(int(k),dict(hits=0,start=float(t.min()),last=float(t.max())))
            s['hits']+=len(t)
            s['last']=float(t.max())
    return counts

def run(frames,out):
    data=json.loads(Path(frames).read_text())
    t,tags,meta=source()
    take=(t[:,:,2].min(1)<2.06)&(t[:,:,2].max(1)>.25)&(t[:,:,0].min(1)<24)&(t[:,:,0].max(1)>-18)
    use=np.flatnonzero(take)
    static=rtcore_scene.EmbreeScene()
    solid=TriangleMesh(static,t[use].copy())
    names=np.array([ob['name'] for ob in meta['objects']])
    elements=Packed('elements')
    summary=dict(poses=len(data),cardboard=[.369,.508,.248],inset=GAP,spacing=STEP,raysPerPose=len(PTS),
        staticTriangles=len(use),rays=0,violations=0,shops={})
    for shop in ('bakery','florist','market','cafe'):
        chosen=[q for q in data if q['shop']==shop]
        mats=np.float32([q['mat'] for q in chosen]).reshape(-1,3,4)
        stamps=np.array([q['t'] for q in chosen])
        row=dict(poses=len(chosen),start=stamps.min(),end=stamps.max(),movingDoors={},intersections={})
        summary['shops'][shop]=row
        hits=trace(static,mats,np.arange(len(chosen)),tags[use,2],stamps)
        summary['rays']+=len(PTS)*len(chosen)
        for k,s in hits.items():row['intersections'][names[k]]=s
        for key in chosen[0]['panes']:
            model=elements.get(key)
            door=rtcore_scene.EmbreeScene()
            leaf=TriangleMesh(door,np.ascontiguousarray(model.v[model.f]))
            m=np.float32([q['panes'][key] for q in chosen]).reshape(-1,3,4)
            inv=m[:,:,:3].transpose(0,2,1)
            loc=mats.copy()
            loc[:,:,3]-=m[:,:,3]
            relative=inv @ loc
            dim=np.abs(model.v).max(axis=0)+.72
            near=np.flatnonzero((np.abs(relative[:,:,3])<=dim).all(1))
            row['movingDoors'][key]=len(near)
            hits=trace(door,relative,near,np.zeros(len(model.f),int),stamps)
            summary['rays']+=len(PTS)*len(near)
            if hits:row['intersections'][model.item['name']]=hits[0]
        summary['violations']+=sum(s['hits'] for s in row['intersections'].values())
        print(shop,len(chosen),row['movingDoors'],str(row['intersections'])[:800],flush=True)
    if out:Path(out).write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
    assert summary['violations']==0,summary['violations']
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('frames',nargs='?',default='work/parcel-frames.json')
    args.add_argument('--out')
    opts=args.parse_args()
    run(opts.frames,opts.out)

