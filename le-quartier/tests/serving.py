"""Cross-check the hands, merchandise, cuffs and trunk on retail exchanges.
Coordinates are sampled on the original packed skin. A vertex-to-vertex gap
is an upper bound on the space between smooth surfaces. Edge casts check
for intersections that a gap alone would miss.
"""
from packed import *
from scipy.spatial import cKDTree
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
import argparse

class Surface:
    def __init__(self,pos,tri,mask=None):
        if mask is not None:tri=tri[mask[tri].all(1)]
        keep,lookup=np.unique(tri.ravel(),return_inverse=True)
        self.p=np.ascontiguousarray(pos[keep],'f')
        self.f=lookup.reshape(-1,3)
        self.edges=np.ascontiguousarray(self.p[self.f[:,[[1,0],[2,1],[0,2]]].reshape(-1,2)])
        assert len(self.p)>0
    def casts(self,t):
        low,high=t.p.min(0),t.p.max(0)
        edges=self.edges
        subset=((edges.max(1)>=low)&(edges.min(1)<=high)).all(1)
        if not subset.any():return 0,0.
        start,end=np.moveaxis(edges[subset],1,0)
        shot=np.ascontiguousarray(end-start)
        mesh=rtcore_scene.EmbreeScene()
        index=TriangleMesh(mesh,np.ascontiguousarray(t.p[t.f]))
        hit=mesh.run(np.ascontiguousarray(start),shot,dists=np.ones(len(start),'f'),output=1)
        use=(hit['primID']>=0)&(hit['tfar']<1.)
        if not use.any():return 0,0.
        d=hit['tfar'][use]
        segment=np.minimum(1.-d,d)*np.linalg.norm(shot[use],axis=1)
        return int(use.sum()),float(segment.max())
    def vs(self,other):
        a,b=self.casts(other)
        c,d=other.casts(self)
        gap=float(cKDTree(other.p).query(self.p)[0].min())
        return dict(cuts=a+c,maxSegment_mm=round(1000*max(b,d),3),upperBoundGap_mm=round(gap*1000,3))

def articulated(a,q):
    obj=a.get(q['key'])
    tag='.R' if q['s']<0 else '.L'
    pos=obj.posed(q['pose'])
    def subset(mask):
        return Surface(pos,obj.f,mask)
    hands=subset(obj.mask('Hand'+tag)&(obj.raw[:,9]==17))
    sleeve=subset(obj.mask('Lower'+tag)&(obj.v[:,2]<1.198)&(obj.v[:,2]>.866))
    torso=subset(obj.mask('Chest','Hips')&(obj.v[:,2]<1.562)&(obj.v[:,2]>.83))
    return hands,sleeve,torso

def test(a,q):
    prop=a.get(q['asset'])
    item=Surface(prop.p@np.float32(q['matrix']).reshape(3,4).T,prop.f)
    (b,h,s),(d,j,u)=[articulated(a,x) for x in q['arms']]
    customer,clerk=q['arms']
    summary=dict(shop=q['shop'],mode=q['mode'],buyer=q['buyer'],time=q['t'],customer=customer['key'],staff=clerk['key'],
        buyerSkin=b.vs(item),staffSkin=d.vs(item),hands=b.vs(d),buyerCuff=h.vs(s),staffCuff=j.vs(u))
    if q['shop']=='cafe':
        obj=a.get(customer['key'])
        skin=obj.mask('Head')&(obj.raw[:,9]==17)
        head=Surface(obj.posed(customer['pose']),obj.f,skin)
        summary.update(face=head.vs(item))
    return summary

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--assets',type=Path,default=ROOT/'assets')
    args.add_argument('--frames',type=Path,default=Path('work/contact.json'))
    args.add_argument('--out',type=Path)
    args.add_argument('--diagnostic',action='store_true')
    opt=args.parse_args()
    assets=Packed(base=opt.assets)
    frames=json.loads(opt.frames.read_text())
    out=[]
    for shop,t in [('bakery',-4.37),('florist',-3.769),('market',-3.92),('cafe',-3.63)]:
        subset=[q for q in frames if q['shop']==shop]
        for mode,who in sorted(set((q['mode'],q['buyer']) for q in subset)):
            sample=[q for q in subset if q['buyer']==who and q['mode']==mode]
            time=t if shop!='cafe' else .479*sample[0]['start']
            q=min(sample,key=lambda x:abs(x['t']-time))
            r=test(assets,q)
            out.append(r)
            print(shop,mode,r['customer'],round(q['t'],3),' '.join(f"{k} {v['cuts']}/{v['upperBoundGap_mm']}" for k,v in r.items() if isinstance(v,dict)),flush=True)
    if opt.out:opt.out.write_text(json.dumps(out,indent=2)+'\n')
    if not opt.diagnostic:
        for shop in ('bakery','florist','market','cafe'):
            for mode in ('clear','rain'):
                assert sum(r['shop']==shop and r['mode']==mode for r in out)>=5,(shop,mode)
        for obs in out:
            for k,v in obs.items():
                if isinstance(v,dict):
                    assert not v['cuts'],(obs['buyer'],obs['mode'],obs['time'],k,v)
            if 'face' in obs:
                assert obs['face']['upperBoundGap_mm']<4,(obs['buyer'],obs['face'])

