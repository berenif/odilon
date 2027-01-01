"""Audit extended and curled hand skin, as well as rig landmarks.

Check the physical parcel at 24 Hz, including before and after each lift.
The separate slatted shutter and sled are evaluated at their own transforms
from the same pose record as the hands. Units in the report are millimetres.
"""
import argparse
from packed import *
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
def samples(obj,frames,key,side):
    name='Hand.'+side
    v=obj.mask(name)&(obj.raw[:,9]==17)
    m=np.flatnonzero(v)
    lookup=np.arange(len(v))
    lookup[m]=np.arange(len(m))
    edges=obj.f[v[obj.f].all(1)][:,[[0,1],[1,2],[2,0]]].reshape(-1,2)
    edges=np.unique(np.sort(lookup[edges],axis=1),axis=0)
    active=np.array([q['hands'][key]['active'] for q in frames])
    H=np.float32([q['hands'][key]['matrices'][name] for q in frames]).reshape(-1,3,4)
    L=np.float32([q['hands'][key]['matrices']['Lower.'+side] for q in frames]).reshape(-1,3,4)
    # The carton is palmed with the fingers relaxed. Only vertices at
    # the sleeve boundary can blend between a hand and the forearm.
    w=obj.w[v]*np.equal(obj.j[v,1:2],obj.bones.index('Lower.'+side))
    M=np.float32([q['mat'] for q in frames]).reshape(-1,3,4)
    pos=obj.p[v] @ H.transpose(0,2,1)*(1.-w)+obj.p[v] @ L.transpose(0,2,1)*w
    return pos,edges,M,active

def signed(vertices,lo,hi):
    d=np.maximum(vertices-hi,lo-vertices)
    return np.sqrt(np.square(np.maximum(d,0.)).sum(2))+np.minimum(d.max(2),0.)

def describe(data,t):
    j=int(data.argmin());i=int(data.argmax())
    return dict(n=len(data),min_mm=round(float(data[j])*1000,3),max_mm=round(float(data[i])*1000,3),
       atMin=round(float(t[j]),4),atMax=round(float(t[i]),4),outside_mm=round(float(np.max(data))*1000,3))

def hatchTest(hatch,poses,edges,q):
    hits={}
    totalRays=0
    for name in q[0]['hatch']:
        if not len(poses):break
        row=hatch.mask(name)
        tri=hatch.f[row[hatch.f].all(1)]
        assert len(tri)>0
        frame=np.float32([v['hatch'][name] for v in q]).reshape(-1,3,4)
        matrix=(poses-frame[:,None,:,3]) @ frame[:,:,:3]
        lo=hatch.v[tri].min(axis=(0,1));hi=hatch.v[tri].max(axis=(0,1))
        touch=np.flatnonzero(((matrix.min(1)<=hi)&(matrix.max(1)>=lo)).all(1))
        if not touch.size:continue
        tree=rtcore_scene.EmbreeScene()
        collider=TriangleMesh(tree,hatch.v[tri].copy())
        line=matrix[touch][:,edges]
        origin=line[:,:,0].reshape(-1,3).copy()
        delta=(line[:,:,1]-line[:,:,0]).reshape(-1,3).copy()
        hit=tree.run(origin,delta,dists=np.ones(len(origin),'f'),output=1)
        use=(hit['primID']>=0)&(hit['tfar']<1.)
        totalRays+=len(delta)
        if use.any():
            sub=touch[np.flatnonzero(use)//len(edges)]
            hits[name]=dict(edges=len(sub),begin=q[sub.min()]['dt'],end=q[sub.max()]['dt'])
    return hits,totalRays

def evaluate(path,out):
    base=Packed()
    van=base.get('van')
    poses=json.loads(path.read_text())
    total,invalid=0,[]
    results=dict(poses=len(poses),unit='mm',shops={})
    for shop in ('bakery','florist','market','cafe'):
        data=[q for q in poses if q['shop']==shop]
        tests=results['shops'][shop]={}
        for key in sorted({k for q in data for k in q['hands']}):
            obj=base.get(key)
            frames=[q for q in data if key in q['hands']]
            sec=np.array([f['t'] for f in frames])
            for side in ['L','R']:
                tag=key+'.'+side
                report=tests[tag]={}
                gaps=[]
                for i in range(0,len(frames),200):
                    rows=frames[i:i+200]
                    v,edges,M,active=samples(obj,rows,key,side)
                    local=(v-M[:,None,:,3]) @ M[:,:,:3]
                    dist=signed(local,np.array([-.1845,-.254,-.24],'f'),np.array([.1845,.254,.008],'f'))
                    gaps.append(dist.min(axis=1));total+=dist.size
                    if i==0 and rows[0]['hatch']:
                        n=sum(bool(q['hatch']) for q in rows)
                        hits,rays=hatchTest(van,v[:n],edges,rows[:n])
                        report['hatch']=dict(frames=n,edges=rays,hits=hits)
                        if hits:invalid.append((shop,tag,'shutter',hits))
                        if tag=='driver.L':
                            pad=van.item['rig']['cargo']['wave']
                            H=np.float32([q['hatch'][pad['joint']] for q in rows[:n]]).reshape(-1,3,4)
                            palm=(v[:n]-H[:,None,:,3]) @ H[:,:,:3]
                            c=np.asarray(pad['centre']);half=np.asarray(pad['size'])*.5
                            gap=signed(palm,c-half,c+half).min(1)
                            p=np.array([q['dt'] for q in rows[:n]])
                            entering=np.flatnonzero(gap<pad['range'])
                            start=p[entering[0]] if len(entering) else -1.
                            report['wave']=dict(joint=pad['joint'],min_mm=round(1000*float(gap.min()),3),
                                closestSecond=float(p[gap.argmin()]),range_mm=1000*pad['range'],
                                detectedSecond=float(start),triggerSecond=pad['trigger'])
                            if gap.min()<=0 or abs(start-pad['trigger'])>max(.008,1.08*(p[1]-p[0])):
                                invalid.append((shop,tag,'wave',report['wave']))
                active=np.array([q['hands'][key]['active'] for q in frames])
                d=np.concatenate(gaps)
                report['skinVertices']=v.shape[1]
                report['holding']=describe(d[active],sec[active])
                report['all']=describe(d,sec)
                # The test admits skin compression of 2 mm. A held wall
                # farther than 3 mm from every finger is counted as a miss.
                if d.min()<-.002 or d[active].max()>.003:invalid.append((shop,tag,report['holding'],report['all']['min_mm']))
                print(shop,tag,'active range',report['holding']['min_mm'],report['holding']['max_mm'],'all min',report['all']['min_mm'],'at',report['all']['atMin'],'shutter',report.get('hatch',{}).get('hits',''),flush=True)
    results['vertexObservations']=total
    results['failed']=invalid
    if out:Path(out).write_text(json.dumps(results,indent=2)+'\n')
    assert not invalid,invalid[:1]
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('frames',nargs='?',type=Path,default=Path('work/parcel-frames.json'))
    args.add_argument('--out')
    arg=args.parse_args()
    evaluate(arg.frames,arg.out)

