"""Crossing approach visibility at the prescribed speeds.

Eye location includes an allowance for the distance behind the bonnet. Tests
against the evaluated building, pavement furniture and parked van are separate.
"""
from lanes import *
from atlas import source,Model
import shapely as s
import json
def run():
    tri,tag,meta=source()
    near=(np.min(tri[:,:,2],axis=1)<1.76)&(np.max(tri[:,:,2],axis=1)>.55)&(tag[:,0]!=5)
    model=Model(tri,tag,near)
    v=FLEET['van']
    x=BAY_TARGET_X;y=bays()[0]['center'][1]+1.481
    parked=s.box(x-v['width']/2,y-v['front'],x+v['width']/2,y+v['back'])
    limits=[]
    for name,speed in [('east',7.8),('west',7.8),('inbound',6.4),('loading',3.2)]:
        stop=speed+speed**2/(2*3.2)
        d=stop+CROSS_W*.5+1.6+1.41
        axis=name not in ['east','west']
        eye=[TURN_X+.349,SIDE_Y+d,ROAD+1.205] if axis else [AV_X-d if name=='east' else AV_X+d,UP_LANE+.349 if name=='east' else DOWN_LANE-.349,ROAD+1.205]
        for side in (-1,1):
            q=[WEST-.462 if side==-1 else EAST+.462,SIDE_Y] if axis else [AV_X,NEAR-.462 if side==-1 else FAR+.462]
            target=[*q,walk_z(*q)+.946]
            a=np.array([eye],np.float32)
            diff=np.array([target],np.float32)-a
            hit=model.scene.run(a,diff/np.linalg.norm(diff),output=1)
            obj=meta['objects'][model.tag[hit['primID'][0],2]]['name'] if hit['primID'][0]>=0 else None
            clear=not obj or hit['tfar'][0]>np.linalg.norm(diff)
            vanClear=not s.LineString([eye[:2],q]).intersects(parked)
            data={'approach':name,'speed':speed,'reactionPlusBrake':round(stop,3),'eye':eye,'target':target,'structureClear':bool(clear),'lineIfVanParked':vanClear,'firstBlocker':obj if not clear else None}
            print(name,speed,side,clear,vanClear,obj if not clear else '')
            limits.append(data)
    note='One second reaction plus deceleration at 3.2 m/s². Test to 0.946 m above the two lowered kerbs. Reduce side street speed to 3.2 m/s while the bay is occupied.'
    (ROOT/'review/02-architecture/visibility.json').write_text(json.dumps({'method':note,'results':limits},indent=2))
    assert all(r['structureClear'] and (r['lineIfVanParked'] or r['approach']=='inbound') for r in limits)
if __name__=='__main__':run()
