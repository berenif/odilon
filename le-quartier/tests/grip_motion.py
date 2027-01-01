"""Track hand contact with the actual moving item between the review poses.

At each instant the prop is stationary in its own coordinates. First cast
hand edges at it. For the other direction, lay out the hand meshes in a
grid and compare the edges of the prop against the relevant triangles.
The same solver checks whether the giver's and receiver's hands intersect.
"""
from packed import *
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
import argparse

class Series:
    def __init__(self,pos,tri):
        self.p=np.ascontiguousarray(pos,'f')
        self.f=np.asarray(tri)
        self.lo=pos.min(1);self.hi=pos.max(1)
        self.e=np.unique(np.sort(tri[:,[[0,1],[1,2],[2,0]]].reshape(-1,2),axis=1),axis=0)
        self.ray_tree=None
    def edges(self):
        return self.p[:,self.e]
    def grid(self):
        idx=np.arange(len(self.p),dtype='f')
        return 2.5*np.stack((idx%6,idx//6%6,idx//36),axis=1)[:,None,:]
    def bvh(self,other):
        tree=rtcore_scene.EmbreeScene()
        triangles=self.p[:,self.f]
        if len(self.p)>1:
            near=((triangles.max(2)>=other.lo[:,None,:])&(triangles.min(2)<=other.hi[:,None,:])).all(2)
            if not near.any():return None
            ids,idx=np.where(near)
            triangles=triangles[ids,idx]+self.grid()[ids]
        mesh=TriangleMesh(tree,np.ascontiguousarray(triangles.reshape(-1,3,3),'f'))
        self.ray_tree=(tree,mesh)
        return tree
    def cuts(self,dst):
        edges=self.edges()
        window=((edges.max(2)>=dst.lo[:,None,:])&(edges.min(2)<=dst.hi[:,None,:])).all(2)
        n=max(len(self.p),len(dst.p))
        depth=np.zeros(n)
        if not window.any():return depth
        ids,idx=np.where(window)
        a,b=np.moveaxis(edges[ids if len(self.p)>1 else 0,idx],1,0)
        if len(dst.p)>1:
            shift=dst.grid()[ids,0]
            a+=shift
            b+=shift
        tree=dst.bvh(self)
        if tree is None:return depth
        delta=np.ascontiguousarray(b-a)
        hit=tree.run(np.ascontiguousarray(a),delta,dists=np.ones(len(a),'f'),output=1)
        use=(hit['primID']>=0)&(hit['tfar']<1.)
        if use.any():
            d=hit['tfar'][use]
            w=np.minimum(d,1.-d)*np.linalg.norm(delta[use],axis=1)
            np.maximum.at(depth,ids[use],w)
        return depth
    def check(self,other):
        return np.maximum(self.cuts(other),other.cuts(self))*1000

def frames(base,rows):
    poses=[x['matrix'] for x in rows]
    m=np.asarray(poses,'f').reshape(-1,3,4)
    it=(items or base).get(rows[0]['asset'])
    item=Series(it.v[None,...],it.f)
    # Centre grid cells on the item, with axes parallel to the handle.
    # Measure all absolute depths only after restoring the prop scale.
    scale=np.linalg.norm(m[:,0,:3],axis=-1)
    inverse=np.linalg.inv(m[:,:,:3])
    def part(i,area):
        arm=rows[0]['arms'][i]
        obj=base.get(arm['key'])
        tag='.R' if arm['s']<0 else '.L'
        if area=='hand':mask=obj.mask('Hand'+tag)&(obj.raw[:,9]==17)
        if area=='face':mask=obj.mask('Head')&(obj.raw[:,9]==17)
        if area=='forearm':mask=obj.mask('Lower'+tag)&(obj.v[:,2]<1.198)&(obj.v[:,2]>.866)
        if area=='shirt':mask=obj.mask('Chest','Hips')&(obj.v[:,2]<1.562)&(obj.v[:,2]>.83)
        coords=np.array([obj.posed(r['arms'][i]['pose'],mask) for r in rows])
        target=(coords-m[:,None,:,3])@inverse.transpose(0,2,1)
        f=obj.f[mask[obj.f].all(1)]
        return Series(target,(np.cumsum(mask)-1)[f])
    actor=part(0,'hand');staff=part(1,'hand')
    yield 'buyerSkin',actor.check(item)*scale
    yield 'staffSkin',staff.check(item)*scale
    yield 'hands',actor.check(staff)*scale
    if rows[0]['shop']=='cafe':
        face=part(0,'face')
        yield 'face',face.check(item)*scale
        yield 'faceToHand',face.check(actor)*scale
    if opt.cuff:
        for i,k in enumerate(['buyerCuff','staffCuff']):
            yield k,part(i,'forearm').check(part(i,'shirt'))*scale

def report(series,data):
    q=series[0]
    times=np.float64([p['t'] for p in series])
    rec={k:q[k] for k in ['shop','buyer','mode','asset']}
    rec.update(customer=q['arms'][0]['key'],staff=q['arms'][1]['key'],samples=len(times),
       start=times[0],finish=times[-1],channels={})
    print(q['shop'],q['mode'],rec['customer'],len(times),flush=True)
    for k,d in data.items():
        idx=np.where(d>0)[0]
        highest=int(np.argmax(d))
        detail=dict(framesWithCuts=len(idx),largestHalfChord_mm=round(float(d[highest]),3))
        if len(idx):
            span=np.split(idx,np.where(np.diff(idx)>1)[0]+1)
            detail.update(timeOfLargest=round(times[highest],5),
                intervals=[[round(float(times[s[0]]),5),round(float(times[s[-1]]),5)] for s in span])
            print(k,round(d[highest],3),round(times[highest],4),*[str(r) for r in detail['intervals']],flush=True)
        rec['channels'][k]=detail
    return rec

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--props',type=Path)
    args.add_argument('--assets',type=Path,default=ROOT/'assets')
    args.add_argument('--frames',type=Path,default=Path('work/contact.json'))
    args.add_argument('--out',type=Path)
    args.add_argument('--cuff',action='store_true')
    args.add_argument('--verify',action='store_true',help='Require all orders, complete samples and zero surface cuts')
    args.add_argument('--filter',default='')
    args.add_argument('--count',type=int,default=1)
    args.add_argument('--stride',type=int,default=1)
    args.add_argument('--block',type=int,default=40)
    opt=args.parse_args()
    base=Packed(base=opt.assets)
    items=Packed(base=opt.props) if opt.props else None
    cases={}
    for q in json.loads(opt.frames.read_text()):
        key=(q['shop'],q['mode'])
        if opt.filter and q['shop'] not in opt.filter.split(','):continue
        queue=cases.setdefault(key,{})
        if q['buyer'] in queue or len(queue)<opt.count:
            queue.setdefault(q['buyer'],[]).append(q)
    out=[]
    for group in cases.values():
        for rows in group.values():
            if rows[0]['arms'][0]['key'] not in {m['key'] for m in base.index['meshes']}:continue
            series=rows[::opt.stride]
            data={}
            for k in range(0,len(series),opt.block):
                for key,d in frames(base,series[k:k+opt.block]):
                    data.setdefault(key,[]).extend(d)
            out.append(report(series,{k:np.asarray(v) for k,v in data.items()}))
    if opt.out:opt.out.write_text(json.dumps(out,indent=2)+'\n')

    if opt.verify:
        expected=set(opt.filter.split(',')) if opt.filter else {'bakery','florist','market','cafe'}
        groups={(k,m) for k in expected for m in ['clear','rain']}
        assert set(cases)==groups, (set(cases),groups)
        assert len(out)==len(groups)*opt.count and all(len(q)==opt.count for q in cases.values())
        for row in out:
            expected=len(cases[row['shop'],row['mode']][row['buyer']])
            assert row['samples']==expected and expected>=180 and opt.stride==1, row
            assert row['start']<-6 and row['finish']>=-.045, row
            assert abs((row['finish']-row['start'])*24+1-expected)<.01, row
            assert len(row['channels'])>=3 and not any(q['framesWithCuts'] for q in row['channels'].values()), row
        print(len(out),'orders,',sum(q['samples'] for q in out),'frames clear of surface cuts')

