"""Trace exported, posed outsole vertices to the modeled paving in Embree."""
import argparse
from packed import *
from atlas import source
from plan import AV_X,FAR,NEAR,CROSS_W,ROAD,TREES
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

def run(frames,out):
    obj=Packed().get('yvette')
    data=json.loads(Path(frames).read_text())
    ts=np.array([q['t'] for q in data])
    matrices=np.float32([q['p'] for q in data]).reshape(len(data),-1,3,4)
    t,tags,meta=source()
    # Restrict to low tread surfaces and the surrounding apron. This keeps
    # bolts, tactile domes and road paint, not the solid parts of the lamps.
    take=(t[:,:,2].max(1)<.038)&(t[:,:,2].max(1)>ROAD-.052)
    # Tree grilles also contain individual shed leaves. Only those outside
    # every 1.36 m casting are treated as loose, compressible litter.
    grate=next(i for i,row in enumerate(meta['objects']) if row['name']=='Grilles et fosses d’arbres')
    idx=np.flatnonzero(take&(tags[:,2]==grate))
    corners=t[idx,:,:2]
    fixed=np.zeros(len(idx),bool)
    for x,y,_ in TREES:fixed|=(np.abs(corners-[x,y]).max(axis=(1,2))<=.681)
    loose=np.ascontiguousarray(t[idx[~fixed]])
    take[idx[~fixed]]=False
    debris=rtcore_scene.EmbreeScene()
    debrisMesh=TriangleMesh(debris,loose)
    tread=np.ascontiguousarray(t[take])
    surfaces=tags[take]
    tree=rtcore_scene.EmbreeScene()
    mesh=TriangleMesh(tree,tread)
    results=dict(samples=len(data),asset='yvette',start=ts[0],end=ts[-1],triangles=len(tread),feet={})
    results['looseLeafTrianglesExcludedFromSupport']=len(loose)
    for side in ['L','R']:
        key='Foot.'+side; idx=obj.bones.index(key)
        subset=obj.mask(key)&(obj.v[:,2]<.032)&(obj.w[:,0]<.001)
        sole=np.unique(obj.p[subset],axis=0)
        q=np.einsum('tij,kj->tki',matrices[:,idx],sole)
        x,y,z=q.transpose(2,0,1)
        p=q.reshape(-1,3).copy()
        p[:,2]=.047
        down=np.zeros_like(p)
        down[:,2]=-1.
        hits=tree.run(p,down,dists=np.full(len(p),.45,'f'),output=1)
        distance=hits['tfar'].reshape(z.shape)
        primitive=hits['primID'].reshape(z.shape)
        gap=z-(.047-distance)
        assert np.min(primitive)>=0,'Missing floor'
        delta=np.minimum(np.abs(y-FAR),np.abs(y-NEAR))
        street=(y>NEAR)&(y<FAR)
        tactile=(~street)&(delta>.504)&(delta<.904)&(np.abs(x-AV_X)<CROSS_W*.5)
        phase=np.mod([q['cycle']+(.5 if side=='R' else 0)for q in data],1.)
        supported=(phase>.106)&(phase<.364)
        def lowest(where):
            ii,jj=np.unravel_index(np.argmin(np.where(where,gap,np.inf)),z.shape)
            return dict(mm=round(1000.*float(gap[ii,jj]),4),time=ts[ii],phase=round(phase[ii],4),xyz=q[ii,jj].tolist(),
                        surface=surfaces[primitive[ii,jj]].tolist())
        contact=debris.run(p,down,dists=np.full(len(p),.45,'f'),output=1)
        leafGap=np.where(contact['primID']>=0,z.ravel()-(.047-contact['tfar']),np.inf)
        result=dict(looseLeafContacts=int(np.sum(leafGap<0)),
                    deepestLeafCompressionMM=max(0.,-float(leafGap.min())*1000),points=len(sole),rays=gap.size,min=lowest(True),
             streetside=lowest(street),nearStuds=lowest(tactile&(y<NEAR)),farStuds=lowest(tactile&(y>FAR)),
             pavement=lowest((~street)&(delta>1.82)&~tactile),contactMeanMM=float(gap.min(1)[supported].mean()*1000))
        results['feet'][side]=result
        print(key, result['rays'],'rays, min mm',result['min']['mm'],'at',result['min']['time'],
              'near',result['nearStuds']['mm'],'far',result['farStuds']['mm'],flush=True)
    Path(out).write_text(json.dumps(results,indent=2)+'\n')
    assert all(f['min']['mm']>=-.18 for f in results['feet'].values()),'Ground penetration beyond quantization'
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--packets',default='work/sole-frames.json')
    args.add_argument('--out',default='review/04-street/ground.json')
    a=args.parse_args();run(a.packets,a.out)

