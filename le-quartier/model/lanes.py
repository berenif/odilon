"""Shared travel geometry. Metres along the road are measured at the rear axle.
No route depends on the artist's screen or a bitmap. Nodes are explicit endpoints.
"""
from plan import *
import numpy as np
from math import hypot,atan2
NORTH_WALK=-CH-1.998
EAST_WALK=(EAST-CH)/2+.846
WEST_WALK=(WEST+CAFE)/2-.161
SOUTH_WALK=NEAR-1.571
WEST_AV_WALK=FAR+2.86
TURN_W=5.38
TURN_E=7.64
BAY_GUIDE_X=TURN_X+.642
BAY_TARGET_X=BAY_X-.084
RIDER_E=NEAR+.967
RIDER_W=FAR-.967
WALK_Z=.012
QUEUE=[[.0,-1.242],[.631,-1.886],[1.474,-2.055],[2.358,-2.063],[3.252,-2.063]]
FLEET={
    'saloon':dict(wheelbase=2.686,front=3.496,back=.852,width=1.812,radius=.319,height=1.462),
    'compact':dict(wheelbase=2.48,front=3.226,back=.697,width=1.748,radius=.303,height=1.493),
    'estate':dict(wheelbase=2.771,front=3.632,back=.979,width=1.847,radius=.329,height=1.52),
    'van':dict(wheelbase=2.96,front=3.831,back=.982,width=1.913,radius=.344,height=2.072),
    'cycle':dict(wheelbase=1.051,front=1.391,back=.34,width=.634,radius=.34,height=1.692),
    'scooter':dict(wheelbase=1.325,front=1.59,back=.431,width=.755,radius=.267,height=1.75)}
def lerp(a,b,t):return a+(b-a)*t
def smooth(t):return t*t*(3-2*t)
def smooth5(t):return t*t*t*(10+t*(-15+6*t))
def bez2(a,c,b,n=14):
    a,c,b=map(np.asarray,(a,c,b))
    return [(1-t)*(1-t)*a+2*t*(1-t)*c+t*t*b for t in np.linspace(0,1,n+1)]
def arc_turn(x,y,r,side):
    # A constant-curvature centre and short clothoids at both tangencies.
    # Integrate the heading, then choose length to hit the two lane centrelines.
    n=96
    u=(np.arange(n)+.5)/n
    k=np.clip(np.minimum(u,1-u)/.121,0,1)
    yaw=(np.cumsum(k)-.5*k)*pi/(2*np.sum(k))
    diff=np.column_stack((side*np.sin(yaw),-np.cos(yaw)))
    p=np.concatenate([np.zeros((1,2)),np.cumsum(diff,axis=0)])
    p*=r/abs(p[-1,0])
    return p+np.array((x,y+r))
def park_s(x0,y0,x1,y1):
    # Park in reverse. The nose swings away from the kerb. Buff transitions to
    # zero curvature before changing steering direction.
    n=128
    u=(np.arange(n)+.5)/n
    s=np.minimum(u,1-u)*2
    ramp=np.clip(np.minimum(s,1-s)/.126,0,1)
    delta=np.where(u<.5,ramp,-ramp)
    relative=(np.cumsum(delta)-.5*delta)/np.sum(delta[:n//2])
    lo=0;hi=pi*.48
    for _ in range(32):
        theta=(lo+hi)*.5*relative
        diff=np.column_stack((np.sin(theta),np.cos(theta)))
        length=(y1-y0)/np.sum(diff[:,1])
        if length*np.sum(diff[:,0])<x1-x0:lo=(lo+hi)*.5
        else:hi=(lo+hi)*.5
    p=np.concatenate([np.zeros((1,2)),np.cumsum(diff*length,axis=0)])+np.array((x0,y0))
    p[-1]=[x1,y1]
    return p
def road_height(x,y):return ROAD+.004
def foot_height(x,y):return walk_z(x,y)+WALK_Z
def crossing_height(x,y):
    if (NEAR<y<FAR or WEST<x<EAST):return ROAD+.012
    return walk_z(x,y)+WALK_Z
def ramp(a,b,h=foot_height,step=.196):
    dist=math.dist(a,b)
    count=max(1,int(math.ceil(dist/step)))
    pts=[]
    for t in np.linspace(0,1,count+1):
        x,y=lerp(a[0],b[0],t),lerp(a[1],b[1],t)
        pts.append([x,y,h(x,y)])
    # Keep samples at slope changes. Flat pieces only need endpoints.
    small=[pts[0]]
    for i in range(1,len(pts)-1):
        if abs(pts[i][2]*2-pts[i-1][2]-pts[i+1][2])>.000001:small.append(pts[i])
    return small+[pts[-1]]
def profile(pts,h=foot_height):
    out=[]
    for a,b in zip(pts,pts[1:]):out.extend(ramp(a,b,h)[:-1])
    return out+[[*pts[-1],h(*pts[-1])]]
def align_avenue(west):
    y=DOWN_LANE if west else UP_LANE
    return [(-53 if not west else 53,y),(53 if not west else -53,y)]
def pull_parallel(bay):
    yi=bay['center'][1]
    yn=yi+1.481 if bay['id']=='delivery' else yi+1.338
    start=yn-7.03
    q=park_s(BAY_GUIDE_X,start,BAY_TARGET_X,yn)
    approach=[(TURN_X,52)]
    approach.extend([(lerp(TURN_X,BAY_GUIDE_X,smooth5(t)),start+12.3-10.83*t) for t in np.linspace(0,1,39)])
    approach.append(q[0])
    end=[q[0]]
    targety=DOWN_LANE+TURN_W
    end.extend([(lerp(BAY_GUIDE_X,TURN_X,smooth5(t)),lerp(start,targety,t)) for t in np.linspace(0,1,47)[1:]])
    return approach,q,end
def routes():
    entries=[]
    def route(ident,kind,a,b,pts,*,reverse=False,road=False,**props):
        coords=[]
        for point in pts:
            p=list(point)
            if len(p)<3:p.append(road_height(*p) if road else foot_height(*p))
            p=[float(round(norm,6)) for norm in p]
            if not coords or math.dist(p,coords[-1])>.0001:coords.append(p)
        lengths=np.cumsum([0]+[math.dist(q,t) for q,t in zip(coords,coords[1:])])
        data=dict(id=ident,kind=kind,start=a,end=b,points=coords,s=np.round(lengths,6).tolist(),length=round(float(lengths[-1]),6),reverse=reverse,**props)
        entries.append(data)
        return data
    # Positive x travels on the south half. Both kinds of two-wheelers give way.
    for west in [False,True]:
        dest='west' if west else 'east';src='east' if west else 'west'
        route(dest,'lane',src+'In',dest+'Out',align_avenue(west),road=True,speed=7.8,conflicts=['avenue','junction'])
        pts=[(x,RIDER_W if west else RIDER_E) for x,y in align_avenue(west)]
        route('bike'+dest.title(),'cycle',src+'CycleIn',dest+'CycleOut',pts,road=True,speed=4.5,conflicts=['avenue','junction'])
    start=(TURN_X,DOWN_LANE+TURN_W)
    route('inbound','lane','rueIn','turn',[(TURN_X,52),start],road=True,speed=6.4,loadingSpeed=3.2,conflicts=['rue'])
    for y,r,sign,name in [(DOWN_LANE,TURN_W,-1,'west'),(UP_LANE,TURN_E,1,'east')]:
        pts=[start,*arc_turn(TURN_X,y,r,sign),(53*sign,y)]
        route('turn'+name.title(),'turn','turn',name+'Out',pts,road=True,speed=3.47,conflicts=['junction']+(['avenue'] if sign>0 else []))
    for bay in bays():
        k=bay['id']
        approach,q,end=pull_parallel(bay)
        route(k+'Approach','lane','rueIn',k+'Start',approach,road=True,conflicts=['manoeuvre'],speed=5.2)
        route(k+'Reverse','bay',k+'Start',k+'Stop',q,reverse=True,road=True,conflicts=['manoeuvre'],speed=1.14,bay=k)
        route(k+'Exit','bay',k+'Stop',k+'Start',q[::-1],road=True,conflicts=['manoeuvre'],speed=1.28,bay=k)
        route(k+'Rejoin','lane',k+'Start','turn',end,road=True,conflicts=['manoeuvre','rue'],speed=2.28)
    # Continuous pedestrian routes. The two door-to-door corridors are split
    # at each business and at each accessible crossing, never in the road.
    a=(EAST_WALK,SIDE_Y)
    b=(WEST_WALK,SIDE_Y)
    c=(AV_X,NORTH_WALK)
    d=(AV_X,SOUTH_WALK)
    def walk(k,start,end,p,**props):return route(k,'walk',start,end,profile(p),twoWay=True,**props)
    walk('sideByShops','northF','footE',[(EAST_WALK,51),a])
    walk('sideByCafe','northC','footW',[(WEST_WALK,51),b])
    walk('cafeBend','footW','cafeLink',[b,(WEST_WALK-.42,-.49),(-13.314,-1.624),(-14.153,-2.184)])
    walk('cafeWalk','cafeLink','westF',[(-14.153,-2.184),(-15.775,WEST_AV_WALK),(-51,WEST_AV_WALK)])
    corner=bez2((EAST_WALK,-1.412),(EAST_WALK,NORTH_WALK),(-.21,NORTH_WALK))
    walk('corner','footE','breadLink',[a,*corner[:9]])
    walk('offCorner','breadLink','footN',corner[8:]+[c])
    walk('timber','footN','houseLink',[c,(DOORS['home']['p'][0],NORTH_WALK)])
    walk('flowerWalk','houseLink','floristLink',[(DOORS['home']['p'][0],NORTH_WALK),(DOORS['florist']['p'][0],NORTH_WALK)])
    walk('marketWalk','floristLink','marketLink',[(DOORS['florist']['p'][0],NORTH_WALK),(DOORS['market']['p'][0],NORTH_WALK)])
    walk('eastWalk','marketLink','eastF',[(DOORS['market']['p'][0],NORTH_WALK),(51,NORTH_WALK)])
    walk('mailW','westS','footS',[(-51,SOUTH_WALK),(-11,SOUTH_WALK),(-8.34,-17.35),(-5.06,-17.35),(-2.866,SOUTH_WALK),d])
    walk('mailE','footS','eastS',[d,(51,SOUTH_WALK)])
    for cross,a0,b0,u,v in [(crossing_defs()[0],b,a,'footW','footE'),(crossing_defs()[1],d,c,'footS','footN')]:
        x0,y0=cross['start'];x1,y1=cross['end']
        way=[a0,(x0,y0),(x1,y1),b0] if u=='footW' else [a0,(x1,y1),(x0,y0),b0]
        route('zebra'+cross['id'].title(),'crossing',u,v,profile(way,crossing_height),twoWay=True,crossing=cross['id'],conflicts=[cross['id']])
    for key,node,link in [
       ('bakery','breadLink',corner[8]),('cafe','cafeLink',(-14.153,-2.184)),
       ('florist','floristLink',(11.74,NORTH_WALK)),('market','marketLink',(21.18,NORTH_WALK)),('home','houseLink',(8.15,NORTH_WALK))]:
        ent=bydoor(key,0,0,.033)
        own={'bakery':1.594,'cafe':1.782,'market':1.732,'florist':1.81,'home':1.33}[key]
        z={'bakery':.048,'cafe':.053,'market':.048,'florist':.034,'home':.042}[key]
        pts=[link]
        if key=='cafe':pts.extend([(-13.524,-.658),(-13.518,.531),(-13.914,1.779)])
        pts+=[bydoor(key,0,-.452)[:2]]
        route('enter'+key.title(),'threshold',node,key+'Door',profile(pts)+[ent],twoWay=True,door=key)
        route('inside'+key.title(),'inside',key+'Door',key+'Counter',[ent,bydoor(key,0,.566,z),bydoor(key,0,own,z)],door=key,twoWay=True)
    # The approach from the side street runs between the tables and the
    # crossing. There is no reason to walk to the far end of the terrace
    # and then turn back to enter the café.
    porch=[b,(-12.855,.128),(-13.299,.297),(-13.541,.671),(-13.914,1.779),
           bydoor('cafe',0,-.452)[:2]]
    route('porchCafe','threshold','footW','cafeDoor',profile(porch)+[bydoor('cafe',0,0,.033)],
           twoWay=True,door='cafe')
    bakery=[*reversed(QUEUE),bydoor('bakery',.273,-.81)[:2]]
    route('queue','queue','queueBack','bakeryDoor',profile(bakery)+[bydoor('bakery',0,0,.033)],door='bakery',slots=[list(k) for k in QUEUE])
    from services import extend
    extend(entries,route,foot_height,profile,BAY_TARGET_X)
    # Additional standing positions measured in the evaluated geometry.
    import json
    from connections import common
    common(route)
    viewing=ROOT/'model/window-routes.json'
    apertures=json.loads(viewing.read_text()) if viewing.exists() else {}
    stops=ROOT/'model/home-stops.json'
    fitted=json.loads(stops.read_text()) if stops.exists() else {}
    for h in rooms():
        ident=h['id']
        main=route('room'+ident,'home',ident+'a',ident+'b',h['path'],home=ident,twoWay=True)
        if ident in apertures:
            stop=apertures[ident]
            route('window'+ident,'home',ident+stop['parent'],ident+'Window',stop['points'],home=ident,twoWay=True,window=True)
        links=[main]
        for j,q in enumerate(h['entryPaths']):
            origin=q[-1] if j==0 else q[0]
            dist,k,target=min((math.dist(origin,p),k,u) for k,r in enumerate(links) for u,p in enumerate(r['points']))
            assert dist<.0001,(ident,origin,dist)
            parent=links[k]
            if target==0:branch=parent['start']
            elif target==len(parent['points'])-1:branch=parent['end']
            else:
                branch=parent.setdefault('via',{}).setdefault(str(target),parent['id']+'p'+str(target))
            door=(ident+'Entry' if j==0 else ident+'Terrace' if ident=='L4D' else ident+'Alcove')
            links.append(route('access'+ident+str(j),'home',door if j==0 else branch,branch if j==0 else door,q,home=ident,twoWay=True,joins=[parent['id'],target]))
        for name,tip in fitted.get(ident,{}).items():
            branch=ident+'_'+name
            route('reach'+branch,'home',ident+tip['parent'],branch,tip['points'],home=ident,twoWay=True,task=name,clearance=tip['clearance'])
    return entries
def zones():
    return [
        dict(id='avenue',kind='crossing',rectangle=[AV_X-CROSS_W/2,NEAR,AV_X+CROSS_W/2,FAR],yieldTo='pedestrian committed to either ramp or roadway',priority=1),
        dict(id='rue',kind='crossing',rectangle=[WEST,SIDE_Y-CROSS_W/2,EAST,SIDE_Y+CROSS_W/2],yieldTo='pedestrian committed to either ramp or roadway',priority=1),
        dict(id='junction',kind='give-way',rectangle=[WEST-5,NEAR,EAST+5,FAR],yieldTo='avenue traffic including cycles',priority=2),
        dict(id='manoeuvre',kind='parking',rectangle=[WEST,SIDE_Y+CROSS_W/2,EAST,bays()[1]['center'][1]+5],yieldTo='occupying vehicle',priority=3)]
if __name__=='__main__':
    for r in routes():print(r['id'],r['start'],r['end'],r['length'])
