"""Hand, head and jacket against the moving rain cover, in millimetres."""
from serving import Surface
from packed import *
import argparse

def check(source,rows,quick=False):
    import os
    item=(Packed(base=Path(os.environ['CANOPY'])) if 'CANOPY' in os.environ else source).get('canopy')
    q={}
    count=0
    for row in rows:
        key=row['key']
        if quick and key not in ('mariam','leon','paul','oscar','nora'):continue
        o=source.get(key)
        head=o.mask('Head','Chest','Lower.R','Upper.R')&(o.v[:,2]>.861)
        right=o.mask('Hand.R')&(o.raw[:,9]==17)
        pos=o.posed(row['pose'])
        skin=Surface(pos,o.f,right)
        cover=item.posed(row['cover'])
        shade=Surface(cover,item.f)
        cuts=skin.vs(shade)
        # Cull triangles outside the volume occupied by the opened or
        # folded cover before allocating the body acceleration structure.
        lo,hi=cover.min(0),cover.max(0)
        f=o.f[head[o.f].all(1)]
        keep=(pos[f].max(1)>=lo).all(1)&(pos[f].min(1)<=hi).all(1)
        if keep.any():
            body=Surface(pos,f[keep])
            jacket=body.vs(shade)
        else:
            jacket=dict(cuts=0,maxSegment_mm=0,upperBoundGap_mm=None)
        count+=1
        stats=q.setdefault(key,dict(samples=0,handCuts=0,upperBodyCuts=0,fullyRaised_mm=[],events=[]))
        stats['samples']+=1
        stats['handCuts']+=cuts['cuts']
        stats['upperBodyCuts']+=jacket['cuts']
        if row['opening']>.999:stats['fullyRaised_mm'].append(cuts['upperBoundGap_mm'])
        if cuts['cuts'] or jacket['cuts']:
            stats['events'].append(dict(frame=row['frame'],opening=round(row['opening'],4),
                    grip=cuts,body=jacket))
    for k,data in q.items():
        events=data['events']
        print(k,data['fullyRaised_mm'],data['handCuts'],data['upperBodyCuts'],
              [e['frame'] for e in events],flush=True)
    total=sum(len(data['events']) for data in q.values())
    print(len(q),'walkers',count,'poses',total,'frames with cuts',flush=True)
    return dict(observations=count,intersectingFrames=total,cast=q)

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--assets',type=Path,default=ROOT/'assets')
    args.add_argument('--quick',action='store_true')
    args.add_argument('--out',type=Path)
    args.add_argument('--verify',action='store_true')
    opt=args.parse_args()
    result=check(Packed(base=opt.assets),json.loads((ROOT/'work/canopies.json').read_text()),opt.quick)
    if opt.out:opt.out.write_text(json.dumps(result,indent=2)+'\n')
    if opt.verify:
        assert result['observations']>=360 and result['intersectingFrames']==0
        assert all(data['fullyRaised_mm'] and max(data['fullyRaised_mm'])<4 for data in result['cast'].values())
