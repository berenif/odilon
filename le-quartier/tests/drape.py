"""Measure the live cloth during the crossing, independently of the animation.
Use all the packed triangles in the trench below the waist, including piping.
Measure its apparent width on a 3840 px screen at 3×. Cast edges both ways.
"""
from packed import *
from tailoring import intersect
import argparse

def sections(obj):
    legs=obj.mask('Thigh.L','Thigh.R','Shin.L','Shin.R') & (obj.raw[:,13]==11)
    fabric=np.isin(obj.raw[:,13],[8,9,10])&obj.mask(*[k for k in obj.bones if k in ('Hips','Chest') or k.startswith(('Tail.','Ring'))])
    def form(mask):
        f=obj.f[mask[obj.f].all(1)&(obj.v[obj.f,2].min(1)<.929)]
        return f,np.unique(np.sort(f[:,[[0,1],[1,2],[0,2]]].reshape(-1,2),1),axis=0)
    return form(legs),form(fabric)

def measure(obj,matrices):
    legs,cloth=sections(obj)
    vertices=np.unique(np.r_[legs[0].ravel(),cloth[0].ravel()])
    rev=np.zeros(len(obj.p),'i')
    rev[vertices]=np.arange(len(vertices))
    def skin(ch):
        return np.einsum('tijk,ik->tij',matrices[:,obj.j[vertices,ch]],obj.p[vertices])
    weight=obj.w[vertices]
    posed=skin(0)*(1.-weight)+skin(1)*weight
    borders=np.unique(cloth[0].ravel())
    use=borders[obj.v[borders,2]<.50]
    width=np.ptp((posed[:,rev[use],0]-posed[:,rev[use],1])*180,axis=1)
    links=cloth[1]
    relaxed=np.linalg.norm(obj.v[links[:,1]]-obj.v[links[:,0]],axis=-1)
    links=rev[links]
    length=np.linalg.norm(posed[:,links[:,1]]-posed[:,links[:,0]],axis=-1)
    stable=relaxed>.015
    ratio=(length[:,stable]/relaxed[stable]).max(1)
    posed-=posed.mean(1)[:,None,:]
    i=np.arange(len(posed))
    posed[:,:,0]+=i[:,None]%8*3
    posed[:,:,1]+=i[:,None]//8*3
    total=np.zeros(len(posed),'i')
    peak=np.zeros(len(posed))
    for a,b in [(legs,cloth),(cloth,legs)]:
        n,cut,eg=intersect(posed,rev[a[0]],rev[b[1]],obj.v[vertices])
        total+=n.astype('i')
        peak=np.maximum(peak,cut)
    return np.column_stack((width,ratio,total,peak*1000))

def digest(obj,frames):
    mat=np.float32([q['p'] for q in frames]).reshape(len(frames),-1,3,4)
    result=np.vstack([measure(obj,mat[i:i+48]) for i in range(0,len(mat),48)])
    rows=[]
    for q,(width,stretch,hits,peak) in zip(frames,result):
        rows.append(dict(time=round(q['t'],5),cycle=round(q['cycle'],5),hemPx=round(float(width),1),
                fabricRatio=round(float(stretch),3),hits=int(hits),segment_mm=round(float(peak),3)))
    legs,coat=sections(obj)
    nearest=lambda t:min(rows,key=lambda q:abs(q['time']-t))
    return dict(samples=len(frames),legTriangles=len(legs[0]),clothTriangles=len(coat[0]),
        affected=sum(q['hits']>0 for q in rows),edgeHits=sum(q['hits'] for q in rows),
        mostHits=max(rows,key=lambda q:q['hits']),widest=max(rows,key=lambda q:q['hemPx']),
        greatestStretch=max(rows,key=lambda q:q['fabricRatio']),keyframes=[nearest(t) for t in (0,1.325,1.792,2.231,3.475,4.125,4.55)])

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--assets',type=Path,default=ROOT/'assets')
    args.add_argument('--frames',type=Path,default=Path('work/sole-frames.json'))
    args.add_argument('--out',type=Path)
    opt=args.parse_args()
    assets=Packed(base=opt.assets)
    frames=json.loads(opt.frames.read_text())
    reports={}
    for k in ('yvette','yvette~'):
        obj=assets.get(k)
        stats=digest(obj,frames)
        print(k,*[stats[k] for k in ('samples','affected','edgeHits','mostHits','widest','greatestStretch')],flush=True)
        reports[k]=stats
    if opt.out:opt.out.write_text(json.dumps(reports,indent=2)+'\n')
    assert all(not q['affected'] for q in reports.values())

