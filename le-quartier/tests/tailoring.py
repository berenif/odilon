"""Test blazers and suit trousers on actual articulated Blender meshes.
Use independent edge casts in both directions for each sample of the movement.
"""
import argparse
from packed import *
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

def clothing(model,role):
    slot=model.raw[:,13]
    mask=np.isin(slot,[11,12]) if role=='legs' else np.isin(slot,[8,9]) & np.isin(model.j[:,0],[model.bones.index(k) for k in ['Hips','Tail.L','Tail.R','Chest']])
    f=model.f
    a=model.v[f,2]
    selected=mask[f].all(1)&(a.max(1)>.64)&(a.min(1)<1.17)
    f=f[selected]
    edges=np.unique(np.sort(f[:,[[0,1],[1,2],[0,2]]].reshape(-1,2),1),axis=0)
    return f,edges

def intersect(matrix,faces,edges,subject):
    # Shift different poses 3 metres apart so queries cannot hit adjacent
    # bodies. One grouped Embree build also covers consecutive time samples.
    n=len(matrix)
    tris=np.ascontiguousarray(matrix[:,faces].reshape(-1,3,3))
    scene=rtcore_scene.EmbreeScene()
    index=TriangleMesh(scene,tris)
    line=matrix[:,edges,:].reshape(-1,2,3)
    ray=line[:,1]-line[:,0]
    start=np.ascontiguousarray(line[:,0])
    length=np.linalg.norm(ray,axis=1)
    hit=scene.run(start,ray,dists=np.ones(len(start),'f'),output=1)
    used=(hit['primID']>=0)&(hit['tfar']<1.)
    # Deviation is reported as the minimum cut-off segment of an edge,
    # providing a reproducible metric without claiming normal penetration.
    deviation=length[used]*np.minimum(1-hit['tfar'][used],hit['tfar'][used])
    frame=np.flatnonzero(used)//len(edges)
    nHits=np.bincount(frame,minlength=n)
    peak=np.zeros(n)
    np.maximum.at(peak,frame,deviation)
    if len(frame):
        j=deviation.argmax()
        i=np.flatnonzero(used)[j]
        uv=subject[edges[i%len(edges)]]
        example=(uv[0]+hit['tfar'][i]*(uv[1]-uv[0])).round(4).tolist()
    else:example=None
    return nHits,peak,example

def audit(obj,poses):
    tail=clothing(obj,'jacket')
    legs=clothing(obj,'legs')
    indices=np.unique(np.hstack((tail[0].ravel(),legs[0].ravel())))
    remap=np.zeros(len(obj.v),dtype=np.int32)
    remap[indices]=np.arange(len(indices))
    records=[]
    link=legs[1]
    relaxed=np.linalg.norm(obj.v[link[:,1]]-obj.v[link[:,0]],axis=-1)
    # Ignore piping thickness and sub-millimetre gaps in the ratio.
    stable=relaxed>.005
    links=remap[link]
    for i in range(0,len(poses),64):
        group=poses[i:i+64]
        M=np.float32([q['pose'] for q in group]).reshape(len(group),-1,3,4)
        weight=obj.w[indices]
        v=obj.p[indices]
        def xform(j):return np.einsum('tijk,ik->tij',M[:,obj.j[indices,j]],v)
        mat=xform(0)*(1.-weight)+xform(1)*weight
        long=np.linalg.norm(mat[:,links[:,1]]-mat[:,links[:,0]],axis=-1)
        ratio=(long[:,stable]/relaxed[stable]).max(1)
        mat-=mat.mean(1)[:,None,:]
        mat[:,:,0]+=np.arange(len(group))[:,None]%8*3
        mat[:,:,1]+=np.arange(len(group))[:,None]//8*3
        total=np.zeros(len(mat),'i')
        peak=np.zeros(len(mat))
        for test,other in [(tail,legs),(legs,tail)]:
            n,cut,eg=intersect(mat,remap[test[0]],remap[other[1]],obj.v[indices])
            total+=n.astype('i')
            peak=np.maximum(peak,cut)
        for j,q in enumerate(group):
            records.append({'label':q['label'],'hits':int(total[j]),'segment_mm':round(1000*float(peak[j]),3),
                'longestEdge_mm':round(1000*float(long[j].max()),2),'stretch':round(float(ratio[j]),3)})
    return records

def trial(assets,packet,step,case):
    obj=assets.get('paul')
    frames=json.loads(Path(packet).read_text())
    for q in frames:
        q['label']=q['key']+('/in' if q['returning'] else '/out')+'/%0.4f'%q['dt']
        q['pose']=q['body']['pose']
    use=[q for q in frames if q['body']['key']=='paul' and (not case or case in q['key'])][::step]
    return obj,use
def summary(check):
    return {'samples':len(check),'affected':sum(r['hits']>0 for r in check),'raysHit':sum(r['hits'] for r in check),
        'maxCut':max(check,key=lambda r:r['segment_mm']),'worstCount':max(check,key=lambda r:r['hits']),
        'peakStretch':max(check,key=lambda r:r['stretch']),'longestEdge':max(check,key=lambda r:r['longestEdge_mm'])}

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--assets',type=Path,default=ROOT/'assets')
    args.add_argument('--frames',default='work/cabin-frames.json')
    args.add_argument('--out')
    args.add_argument('--step',default=1,type=int)
    args.add_argument('--case')
    args.add_argument('--controls')
    opt=args.parse_args()
    assets=Packed(base=opt.assets)
    obj,frames=trial(assets,opt.frames,opt.step,opt.case)
    results={'boarding':summary(audit(obj,frames))}
    if opt.controls:
        for key,rows in json.loads(Path(opt.controls).read_text()).items():
            results[key]=summary(audit(assets.get(key),rows[::opt.step]))
    for k,v in results.items():print(k,v,flush=True)
    if opt.out:Path(opt.out).write_text(json.dumps(results,indent=2)+'\n')
    assert all(not v['affected'] for v in results.values())

