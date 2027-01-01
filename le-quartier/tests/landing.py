"""Sweep actual shoe vertices across both sides of the commercial loading bay."""
import argparse
from packed import *
from atlas import source
from plan import TREES,ROAD
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

def run(frames,out):
    obj=Packed().get('driver')
    d=json.loads(Path(frames).read_text())
    t,tags,meta=source()
    take=(t[:,:,2].max(1)<.038)&(t[:,:,2].max(1)>ROAD-.052)
    idx=np.flatnonzero(take)
    q=t[idx]
    idx=idx[(q[:,:,0].min(1)<-1)&(q[:,:,0].max(1)>-14)&(q[:,:,1].min(1)<25)&(q[:,:,1].max(1)>0)]
    gi=next(i for i,row in enumerate(meta['objects'])if row['name']=='Grilles et fosses d’arbres')
    fixed=tags[idx,2]!=gi
    for x,y,_ in TREES:fixed|=(np.abs(t[idx,:,:2]-[x,y]).max(axis=(1,2))<=.681)
    idx=idx[fixed]
    mesh=rtcore_scene.EmbreeScene()
    collider=TriangleMesh(mesh,t[idx].copy())
    results=dict(samples=len(d),asset='driver',fps=96,triangles=len(idx),rays=0,sections=[])
    for inward in [False,True]:
        rows=[f for f in d if f['key']=='van' and f['returning']==inward]
        ts=np.array([q['dt'] for q in rows])
        matrices=np.float32([q['body']['pose'] for q in rows]).reshape(len(rows),-1,3,4)
        section={'returning':inward,'poses':len(rows),'feet':{}}
        results['sections'].append(section)
        support=np.full(len(ts),np.inf)
        for side in ['L','R']:
            key='Foot.'+side;j=obj.bones.index(key)
            ids=obj.mask(key)&(obj.v[:,2]<.032)&(obj.w[:,0]<.001)
            sole=np.unique(obj.p[ids],axis=0)
            q=np.einsum('tij,kj->tki',matrices[:,j],sole)
            p=q.reshape(-1,3).copy()
            p[:,2]=.06
            down=np.zeros_like(p)
            down[:,2]=-1.
            h=mesh.run(p,down,dists=np.full(len(p),.5,'f'),output=1)
            assert np.min(h['primID'])>=0
            gap=q[:,:,2]-(.06-h['tfar'].reshape(q.shape[:2]))
            m,n=np.unravel_index(gap.argmin(),gap.shape)
            ix=idx[h['primID'].reshape(gap.shape)[m,n]]
            results['rays']+=gap.size
            section['feet'][side]=dict(min_mm=round(1000*float(gap[m,n]),3),time=ts[m],
                point=q[m,n].tolist(),surface=meta['objects'][tags[ix,2]]['name'])
            support=np.minimum(support,gap.min(axis=1))
        i=int(np.where(ts>.65,support,-1).argmax())
        section['largestStandingGapMM']=float(support[i])*1000
        section['peak_s']=float(ts[i])
        early=(ts>=.7)&(ts<=.83)
        section['transfer_700to830ms']=dict(maxGap_mm=round(float(support[early].max())*1000,3),
            times_s=[round(float(t),6) for t in ts[early]],
            gaps_mm=[round(float(g)*1000,3) for g in support[early]])
        print(inward,[(k,v['min_mm'],round(v['time'],3),v['surface']) for k,v in section['feet'].items()],'gap',section['largestStandingGapMM'],flush=True)
    if out:Path(out).write_text(json.dumps(results,indent=2,ensure_ascii=False)+'\n')
    assert all(v['min_mm']>0 for s in results['sections'] for v in s['feet'].values())
    assert all(s['largestStandingGapMM']<25 for s in results['sections'])
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('frames',nargs='?',default='work/landing-poses.json')
    args.add_argument('--out')
    arg=args.parse_args()
    run(arg.frames,arg.out)

