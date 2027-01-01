"""Measure shop fittings against real moving bags, stems and cups.

The edges of the packed prop mesh are traced in their live pose. A second
set of rays connects each vertex to its next position. Only architecture
and its fixtures are in the BVH. Hand ownership is checked by orders.mjs.
"""
from packed import *
from atlas import source
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
import argparse
from itertools import groupby

def run(frames,out,library=None):
    all_frames=json.loads(Path(frames).read_text())
    props=Packed()
    special=Packed(base=Path(library)) if library else None
    alternates={x['key'] for x in special.index['meshes']} if special else set()
    t,tags,meta=source()
    labels=np.array([v['name'] for v in meta['objects']])
    select=(t[:,:,2].min(1)<2.13)&(t[:,:,2].max(1)>.25)&(t[:,:,0].min(1)<24)&(t[:,:,0].max(1)>-18)
    use=np.flatnonzero(select)
    table=tags[use]
    static=rtcore_scene.EmbreeScene()
    geometry=TriangleMesh(static,t[use].copy())
    scene=json.loads((WEB_ASSETS/'scene.json').read_text())
    report=[]
    for group,rows in groupby(all_frames,lambda f:(f['mode'],f['shop'],f['buyer'])):
        data=list(rows)
        mode,shop,actor=group
        key=data[0]['asset']
        m=(special if key in alternates else props).get(key)
        t0=np.array([p['t'] for p in data])
        M=np.array([p['matrix'] for p in data],'f').reshape(-1,3,4)
        P=m.v @ M[:,:,:3].transpose(0,2,1)+M[:,None,:,3]
        ed=np.vstack([m.f[:,[0,1]],m.f[:,[1,2]],m.f[:,[0,2]]])
        ed=np.unique(np.sort(ed,axis=1),axis=0)
        ed=ed[np.linalg.norm(m.v[ed[:,0]]-m.v[ed[:,1]],axis=1)>.0002]
        row=dict(shop=shop,mode=mode,buyer=actor,asset=data[0]['asset'],samples=len(P),
                 start_s=t0.min(),end_s=t0.max(),hits={},segments=0)
        def cast(a,b,base):
            for i in range(0,len(a),12):
                x=np.ascontiguousarray(a[i:i+12].reshape(-1,3))
                delta=np.ascontiguousarray(b[i:i+12].reshape(-1,3)-x)
                row['segments']+=len(x)
                h=static.run(x,delta,dists=np.ones(len(x),'f'),output=1)
                ids=np.flatnonzero((h['primID']>=0)&(h['tfar']<1))
                if not len(ids):continue
                k=table[h['primID'][ids]]
                for item in np.unique(k):
                    nums=ids[k==item]
                    times=t0[base+i+nums//a.shape[1]]
                    d=row['hits'].setdefault(str(labels[item]),dict(count=0,first_s=20.,last_s=-20.,xyz=None))
                    if times.min()<d['first_s']:
                        pick=nums[np.argmin(times)]
                        d.update(first_s=float(times.min()),xyz=(x[pick]+h['tfar'][pick]*delta[pick]).tolist())
                    d['count']+=len(nums)
                    d['last_s']=float(max(d['last_s'],times.max()))
        cast(P[:-1],P[1:],0)
        cast(P[:,ed[:,0]],P[:,ed[:,1]],0)
        if shop=='bakery':
            ok=(t0>=-4.58)&(t0<-2.66)
            row['displayGapMM']=(1000*(P[ok,:,2].min(1)-1.45)).round(3).tolist()
        print(shop,mode,actor,row['segments'],row['hits'],flush=True)
        report.append(row)
    result=dict(space='metres',test='Embree edge intersections and swept vertices',orders=report)
    if out:Path(out).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    assert all(not x['hits'] for x in report)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--frames',default='work/orders-path.json')
    p.add_argument('--out')
    p.add_argument('--props')
    a=p.parse_args()
    run(a.frames,a.out,a.props)

