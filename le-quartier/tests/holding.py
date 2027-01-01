"""Pinch grip at the café, in the coordinates of the cup.
Report an upper bound on the thumb and forefinger distances to the
handle. Measure whole skinned triangles, including nearest edges on the
two narrow sides of the ceramic loop. The seller supports the underside.
"""
from packed import *
from serving import Surface
import argparse

def closest(p,t):
    # Find the exact nearest point on each triangle by projection,
    # including each finite edge for projections outside the face.
    p=p.astype('d')[:,None,:]
    lo=np.inf
    for start in range(0,len(t),80):
        q=t[start:start+80].astype('d')
        a,b,c=np.moveaxis(q,1,0)
        n=np.cross(b-a,c-a)
        n/=np.maximum(1e-14,np.linalg.norm(n,axis=1))[:,None]
        inside=True
        for x,y in ((a,b),(b,c),(c,a)):
            d=y-x
            l=np.maximum(1e-19,(d*d).sum(-1))
            delta=p-x
            h=np.clip((delta*d).sum(-1)/l,0,1)
            lo=min(lo,((delta-h[...,None]*d)**2).sum(-1).min())
            inside=inside&((delta*np.cross(n,d)).sum(-1)>=0)
        if inside.any():
            lo=min(lo,(((p-a)*n).sum(-1)[inside]**2).min())
    return round(float(np.sqrt(lo))*1000,3)

def inspect(base,peak,receiving):
    cup=base.get('cup')
    out=dict(actor=peak['arms'][0]['key'],mode=peak['mode'],id=peak['buyer'],
             sip=peak['t'],transfer=receiving['t'],server=receiving['arms'][1]['key'])
    for row in [peak,receiving]:
        t=np.asarray(row['matrix']).reshape(3,4)
        scale=np.linalg.norm(t[0,:3])
        v=cup.p@t.T
        f=cup.f
        item=Surface(v,f)
        h=row['arms'][0]
        o=base.get(h['key'])
        side='.L' if h['s']>0 else '.R'
        x=o.posed(h['pose'])
        skin=(o.raw[:,9]==17)
        if row is peak:
            thumb=o.mask('Thumb'+side)&skin
            finger=o.mask('Hand'+side)&~thumb&(o.v[:,0]>.026)&(o.v[:,2]<.809)&skin
            # The loop is a separate torus in the cup, diameter 35.2mm
            # through its spine, tube diameter 9.84mm.
            radius=np.hypot(cup.v[:,1]-.007,cup.v[:,2]+.005)
            radius=np.hypot(radius-.0176,cup.v[:,0])
            within=((radius<.0053)&(radius>.00445))[f].all(1)
            handle=v[f[within]]
            assert len(handle)>100
            for name,m in [('thumb',thumb),('finger',finger)]:
                out[name+'_mm']=closest(x[m],handle)
            out['handToFace']=Surface(x,o.f,skin&o.mask('Head')).vs(Surface(x,o.f,skin&o.mask('Hand'+side)))
        else:
            c=row['arms'][1]
            model=base.get(c['key'])
            tag='.L' if c['s']>0 else '.R'
            k=model.mask('Hand'+tag)&(model.raw[:,9]==17)
            hand=model.posed(c['pose'],k)
            # Include the disk under the cup, down to the rolled foot.
            underside=v[f[(cup.v[:,2]<-.0359)[f].all(1)]]
            out['palmToBase_mm']=closest(hand,underside)
    return out

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--assets',type=Path,default=ROOT/'assets')
    args.add_argument('--frames',type=Path,default=ROOT/'work/contact.json')
    args.add_argument('--out',type=Path)
    args.add_argument('--verify',action='store_true')
    opt=args.parse_args()
    base=Packed(base=opt.assets)
    samples={}
    for q in json.loads(opt.frames.read_text()):
        if q['shop']=='cafe':samples.setdefault((q['mode'],q['buyer']),[]).append(q)
    out=[]
    for rows in samples.values():
        grab=lambda p:min(rows,key=lambda q:abs((1-q['t']/q['start'])-p))
        result=inspect(base,grab(.475),grab(.122))
        print(result['actor'],result['mode'],*[result[k] for k in ('thumb_mm','finger_mm','palmToBase_mm')],result['handToFace']['cuts'],flush=True)
        out.append(result)
    if opt.out:opt.out.write_text(json.dumps(out,indent=2)+'\n')
    if opt.verify:
        assert len(out)>=10
        assert all(max(v['thumb_mm'],v['finger_mm'])<4.2 and v['handToFace']['cuts']==0 for v in out)
