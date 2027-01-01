"""Le Quartier • shared survey assumptions, coordinates in metres, Z up.
All screen coordinates here are in the 1280 × 720 comparison frame (top left).
The threshold centre is the world origin. Positive X follows the avenue ENE.
"""
import math
from math import cos,sin,pi,sqrt,radians
from pathlib import Path
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT.parent/'docs/le-quartier'
WEB_ASSETS=SITE/'assets'
G=0.
ROAD=-.125
FAR=-6.1
NEAR=-14.4
WEST=-10.95
EAST=-5.55
RADIUS=4.25
SIDE_Y=.08
AV_X=1.85
CROSS_W=3.12
TURN_X=-9.16
UP_LANE=NEAR+2.10
DOWN_LANE=FAR-2.10
BAY_X=(EAST-1.04)
BAY_Y=11.6
BAY_LENGTH=8.5
CH=1.38
E_END=15.82
N_END=9.36
SHOP=3.92
STOREY=2.86
TERRACE=SHOP+3*STOREY
# Left front, right front, right rear, rear left, left return (CCW).
MAIN=[(-CH,CH),(CH,-CH),(E_END,-CH),(E_END,N_END),(-CH,N_END)]
PAV=[(.50,4.24),(4.24,.50),(13.6,.50),(13.6,8.94),(.50,8.94)]
# Outward-facing pavilion units share two glazed returns. Four doors open into a rear hall.
PAV_FACES=[((.5,8.94),(.5,4.24)),((.50,4.24),(2.37,2.37)),((2.37,2.37),(4.24,.50)),((4.24,.50),(13.6,.50))]
BAYS_W=[(2.84,2.4),(5.7,2.17),(8.12,1.77)]
BAYS_E=[(3.00,2.56),(5.83,1.78),(8.43,2.18),(11.24,2.11),(14.16,2.45)]
WEST_HOUSE=-18.30
WEST_START=3.85
CAFE=-13.14
CAFE_START=3.21
SOUTH_HOUSE=-36.78
TREES=[(-4.32,6.03,8.81),(-4.3,12.12,9.12),(-4.28,20.72,10.38),(-4.3,32.8,7.3),(-4.32,42.0,7.85),(-4.3,50.7,8.4),
       (6.56,-4.95,9.56),(19.8,-4.95,8.30),(28.1,-4.9,7.4),(38.0,-4.88,8.6),(47,-4.88,7.86),(56,-4.88,8),
       (-19.68,.27,11.86),(-31.8,-4.84,6.83),(-36,-4.9,8.6),(-45,-4.9,8.8),(-54,-4.9,8),
       (5.30,-19.85,9.92),(21.05,-19.3,9.3),(-14.35,-27.3,7.18),(-20.5,-23.3,8),(28,-19.3,8.5),(40,-19.3,9.1),(52,-19.3,8.85)]
LAMPS=[(-4.67,8.95),(-4.69,23),(-4.7,37),(-4.7,52),(3.99,-5.43),(16.1,-5.43),(31.4,-5.43),(46.1,-5.43),(-14.30,0),(-34.2,-5.45),(-43,-5.4),(-6.55,-16.05),(21.33,-17.15),(28,-17.15),(-20.2,-17.15),(-31,-17.15)]
BENCHES=[(1.80,-19.0),(19.2,-18.96),(-9.2,-18.96),(33.2,-18.96),(-22.2,-18.96)]
TABLES=[(-15.27,1.65,.399),(-16.94,1.369,-.092),(-18.467,1.928,.231)]
RACKS=[10.55,11.45,12.35]
BOLLARDS=[(EAST+.38,2.49),(WEST-.38,2.49),(4.13,NEAR-.465),(-.29,NEAR-.465),(-.43,FAR+.65),(-15.53,FAR+.41),(-17.48,FAR+.41)]
YIELD_SIGN=(WEST-.65,-2.16)
INSPECTIONS=[dict(p=[x,y],yaw=.036*(i%3),size=[.452,.609],z=.0195) for i,(x,y) in enumerate([(7.398,-2.496),(18.745,-3.744),(-3.172,4.921),(-14.475,.516),(-1.358,-16.135),(8.584,-17.07),(-2.732,16.58),(27.623,-2.12)])]
WARNING=[((AV_X,FAR),0),((AV_X,NEAR),pi),((WEST,SIDE_Y),pi/2),((EAST,SIDE_Y),-pi/2)]
FLOWER_TRAYS=[(13.269+1.137*j,-CH-.514,0.) for j in range(2)]
FRUIT_CARTS=[(17.235+j*2.013,-CH-.696,0) for j in range(2)]
def bays():
    return [dict(id="delivery",center=[BAY_X,BAY_Y,ROAD],width=2.08,length=BAY_LENGTH,usage="commercial loading",orientation=-pi/2),
            dict(id="parking",center=[BAY_X,BAY_Y+BAY_LENGTH*.5+4.1,ROAD],width=2.08,length=7.32,usage="parallel parking",orientation=-pi/2)]
def cafe_tables():
    for i,(x,y,a) in enumerate(TABLES):
        seats=[]
        for j in range(2):
            r=a+pi*j
            seats.append(dict(p=[x+.616*cos(r),y+.616*sin(r),0.],yaw=r+pi,h=.479))
        yield dict(table=i,p=[x,y,0.],radius=.364,top=.756,seats=seats)
RAMP=dict(drop=.112,reveal=.19,run=2.35,flare=1.42)
def walk_z(x,y):
    # 13 mm reveal. The two approach ramps have a 2.35 m run.
    v=0
    for a,b in [(abs(x-AV_X),min(abs(y-FAR),abs(y-NEAR))),(abs(y-SIDE_Y),min(abs(x-WEST),abs(x-EAST)))]:
        v=max(v,min(1,max(0,1-(a-CROSS_W*.5)/RAMP['flare']))*max(0,1-max(b-RAMP['reveal'],0)/RAMP['run']))
    return -RAMP['drop']*v
# width based on projected 45 degree road grid spacing of 20 pixels per metre
WIDTH=1280/(20*sqrt(2))
HEIGHT=WIDTH*9/16
ANGLE=radians(35.26)
R=np.array([1,-1,0])/sqrt(2)
U=np.array([sin(ANGLE)/sqrt(2),sin(ANGLE)/sqrt(2),cos(ANGLE)])
B=np.cross(R,U)
Q=np.array([R,U,B])
AIM=(64*R+79*U)*(WIDTH/1280)
EYE=AIM+B*120
WORLD=np.eye(4); WORLD[:3,:3]=Q.T; WORLD[:3,3]=EYE
VIEW=np.linalg.inv(WORLD)
PROJECTION=np.diag([2/WIDTH,2/HEIGHT,-2/239,1]);PROJECTION[2,3]=-241/239
# Paris, 9e.  X clockwise from north, Y 90 degrees to its left.
LOCATION=dict(latitude=48.87323,longitude=2.33745,elevation=40,timezone="Europe/Paris",xBearing=74.0)
NORTH=[cos(radians(LOCATION['xBearing'])),sin(radians(LOCATION['xBearing'])),0]
def project(p):
    p=np.asarray(p)-AIM
    return np.array([640+np.dot(R,p)*1280/WIDTH,360-np.dot(U,p)*1280/WIDTH])
def unproject(p,z=0):
    base=AIM+(R*(p[0]-640)+U*(360-p[1]))*WIDTH/1280
    return base+B*(z-base[2])/B[2]
def camera():
    return dict(type='orthographic',width=WIDTH,height=HEIGHT,azimuthGrid=45,declination=35.26,near=1,far=240,eye=EYE.tolist(),aim=AIM.tolist(),right=R.tolist(),up=U.tolist(),back=B.tolist(),matrixOrder='row-major',world=WORLD.tolist(),view=VIEW.tolist(),projection=PROJECTION.tolist(),viewProjection=(PROJECTION@VIEW).tolist(),reset=[1280,720],panBounds=[-.125,-.125,1.125,1.125],zoom=[1,3],bakery=[.45,439/720])
def arc(center,radius,start,end,n=36):
    return [(center[0]+radius*cos(radians(a)),center[1]+radius*sin(radians(a))) for a in np.linspace(start,end,n+1)]
def curbs():
    a=arc((EAST+RADIUS,FAR+RADIUS),RADIUS,180,270)
    b=arc((WEST-RADIUS,FAR+RADIUS),RADIUS,270,360)
    return [[(EAST,60),*a,(60,FAR)],[(-60,FAR),*b,(WEST,60)],[(60,NEAR),(-60,NEAR)]]
def walks():
    a,b,c=curbs()
    return [a+[(60,60)],b+[(-60,60)],c+[(-60,-60),(60,-60)]]
def crossing_defs():
    return [dict(id="rue",axis="x",start=[WEST,SIDE_Y],end=[EAST,SIDE_Y],width=CROSS_W),dict(id="avenue",axis="y",start=[AV_X,FAR],end=[AV_X,NEAR],width=CROSS_W)]
def stripes():
    for xx in [(WEST+EAST)*.5+i*1.10 for i in range(-2,3)]:
        yield (xx,SIDE_Y,ROAD+.0045,.50,CROSS_W)
    for yy in [(NEAR+FAR)*.5+(i-.5)*1.05 for i in range(-3,5)]:
        yield (AV_X,yy,ROAD+.0045,CROSS_W,.50)
def road_dashes():
    for i in range(-14,15):
        if -10<i*4.2<-5 or -1<i*4.2<4.2: continue
        yield (i*4.2+.65,(NEAR+FAR)/2,ROAD+.003,1.8,.092)
def buildings():
    # axis, street position a:b, façade plane, depth, eaves, crown, parcel index
    for i,(axis,a,b,h,d,t,e) in enumerate([
     ('x',E_END,26.8,-CH,12.4,9.43,3.16),('x',26.8,38.2,-CH,12.4,14.4,3.24),('x',38.2,49.8,-CH,12.4,13.8,3.68),('x',49.8,60,-CH,12.4,12,3.5),
     ('y',N_END,21.5,-CH,12.9,12.25,3.2),('y',21.5,32.2,-CH,12.9,13.82,3.1),('y',32.2,46,-CH,12.9,12.3,3.33),('y',46,60,-CH,12.9,14,3),
     ('w',WEST_START,10.45,WEST_HOUSE,15.,12.55,3.25),('w',10.45,21.8,-15.10,13.5,11.4,3.4),('w',21.8,34,-15.10,13.5,12.2,3.2),('w',34,48,-15.10,13.5,12.2,3.1),('w',48,60,-15.10,13.5,13.45,3.2),
     ('x',-44.5,-33.3,3.85,11.7,14,3.44),('x',-60,-44.5,3.85,11.7,12.25,3.7),
     ('s',-11.8,1.35,SOUTH_HOUSE,13,12.9,3.2),('s',1.35,12.2,SOUTH_HOUSE,13,13.24,3.6),('s',12.2,27.2,SOUTH_HOUSE,13,14.4,3.6),('s',27.2,40,SOUTH_HOUSE,13,12.6,3.1),('s',40,60,SOUTH_HOUSE,13,13.6,3.4),('s',-25,-11.8,SOUTH_HOUSE,13,11.8,3.5),('s',-42,-25,SOUTH_HOUSE,13,13.46,3.32),('s',-60,-42,SOUTH_HOUSE,13,13.45,3.34)
    ]):
        yield (axis,a,b,h,d,t,e,i)
def orient(axis,a,b,h):
    return {'x':((a,h,0.),0),'y':((h,b,0.),-pi/2),'w':((h,a,0.),pi/2),'s':((b,h,0.),pi)}[axis]
def room_sights():
    # Actual opening centres. All co-ordinates lie on the glazing planes.
    for n in range(3):
        z=SHOP+n*STOREY+1.53
        for i,(x,y) in enumerate([(-CH+.37,5.7),(-CH+.61,2.84),(5.83,-CH+.37),(11.24,-CH+.43)]):
            yield (f'L{n+1}{"ABCD"[i]}',[x,y,round(z,4)])
    for i,(x,y) in enumerate([(.61,6.99),(1.51,3.38),(6.64,.61),(9.63,.61)]):
        yield (f'L4{"ABCD"[i]}',[x,y,TERRACE+1.06])
if __name__=="__main__":
    print('Width and height:',WIDTH,HEIGHT)
    for i,p in room_sights():
        print(i,project(p))
# Width is the clear leaf aperture. Positive yaw turns a local storefront counterclockwise.
DOORS={
 'bakery':dict(p=[0.,0.,0.],yaw=-pi/4,width=1.89,leaf=2.63,shop='bakery'),
 'florist':dict(p=[11.74,-CH,0.],yaw=0,width=1.19,leaf=2.48,shop='florist'),
 'market':dict(p=[21.18,-CH,0.],yaw=0,width=1.29,leaf=2.47,shop='market'),
 'cafe':dict(p=[-14.14,CAFE_START,0.],yaw=0,width=1.13,leaf=2.47,shop='cafe',pivotZ=.028),
 'home':dict(p=[8.15,-CH,0.],yaw=0,width=1.84,leaf=3.24,shop=None),
 'atelier':dict(p=[-CH,7.92,0.],yaw=-pi/2,width=1.1,leaf=2.57,shop=None),
}
SHOP_HEIGHTS={'bakery':3.92,'florist':3.92,'market':3.51,'cafe':3.24}
def bydoor(name,x=0,y=0,z=0):
    d=DOORS[name]
    return [round(d['p'][0]+cos(d['yaw'])*x-sin(d['yaw'])*y,5),round(d['p'][1]+sin(d['yaw'])*x+cos(d['yaw'])*y,5),round(z+d['p'][2],5)]
ROOM_THEMES=[
 ('Aquarelle','sitting','atelier'),('Miel','kitchen','reading'),('Noyer','work','sitting'),('Bleu de Prusse','sitting','kitchen'),
 ('Lilas','reading','dining'),('Orme','sitting','atelier'),('Ambre','kitchen','music'),('Écru','work','dining'),
 ('Verveine','work','kitchen'),('Sienne','dining','library'),('Perle','reading','work'),('Pivoine','music','sitting'),
 ('Zinc','sitting','work'),('Soie','reading','dining'),('Sauge','work','kitchen'),('Ciel','dining','atelier')]
def rooms():
    for i,(ident,point) in enumerate(room_sights()):
        level=i//4+1; which=i%4
        z=round(SHOP+(level-1)*STOREY,4)
        # Habitable footprints. Polygons include internal wall half-thickness.
        if level<4:
            walls=[
              [(-CH,4.27),(3.14,4.27),(3.14,5.71),(4.36,5.71),(4.36,N_END),(-CH,N_END)],
              [(-CH,4.27),(-CH,CH),(CH,-CH),(4.28,-CH),(4.28,4.27)],
              [(4.28,-CH),(9.82,-CH),(9.82,4.27),(4.28,4.27)],
              [(9.82,-CH),(E_END,-CH),(E_END,N_END),(9.82,N_END)]]
            doors=[(3.14,5.04),(3.683,4.27),(7.22,4.27),(9.82,5.01)]
            paths=[[[.526,5.8],[1.35,6.58],[1.54,8.05],[2.25,8.05]],[[.08,2.89],[.49,1.681],[1.677,.534],[2.82,.33]],[[5.71,.41],[6.71,1.21],[7.62,1.58],[8.49,.57]],[[11.06,.3],[12.32,1.34],[13.17,1.01],[14.12,.7]]]
        else:
            walls=[[(.5,5.88),(6.29,5.88),(6.29,8.94),(.5,8.94)],[(.5,5.88),(.5,4.24),(4.24,.5),(5.73,.5),(5.73,4.7),(4.12,4.7),(4.12,5.88)],[(5.73,.5),(8.945,.5),(8.945,4.7),(5.73,4.7)],[(8.945,.5),(13.6,.5),(13.6,8.94),(10.17,8.94),(10.17,4.7),(8.945,4.7)]]
            doors=[(5.28,5.88),(4.12,5.3),(7.47,4.70),(10.17,5.23)]
            paths=[[[1.541,7.09],[2.61,7.19],[3.41,7.158],[4.243,7.13]],[[1.417,4.61],[2.29,3.666],[3.61,2.107],[4.597,1.635]],[[6.393,1.785],[6.953,1.887],[7.705,1.918],[8.337,1.896]],[[9.921,1.714],[10.806,1.85],[11.711,1.76],[12.056,2.04]]]
        name,purpose,other=ROOM_THEMES[i]
        walk=[[x,y,round(z+.04,3)] for x,y in paths[which]]
        extra=[]
        if level<4:
            aisle=([[(2.67,5.04),paths[0][1]],[(3.747,3.911),(3.747,3.211),(3.811,2.831),(3.811,.6),paths[1][3]],[(7.22,3.527),paths[2][1]],[(10.332,5.01),(10.332,2.411),paths[3][0]]])[which]
            if which==3:extra=[[(10.332,5.01),(12.875,5.01),(12.875,7.655)]]
        else:
            aisle=([[(5.223,6.615),paths[0][3]],[(3.781,5.209),(3.831,3.832),paths[1][1]],[(7.438,4.211),(7.438,2.214),paths[2][2]],[(10.786,5.23),paths[3][1]]])[which]
            if which==3:extra=[[(10.806,1.85),(10.69,.502),(10.69,-.373)]]
        reach=[[[px,py,round(z+.04,3)] for px,py in route] for route in [[doors[which],*aisle]]+extra]
        if ident=='L4D':
            # Raised zinc track and the single, shallow terrace step.
            reach[1][1:]=[[10.69,.844,z+.04],[10.69,.716,z+.155],[10.69,.41,z+.167],[10.69,.22,z+.155],
                          [10.69,.036,z+.06],[10.69,-.373,z+.06]]
        yield dict(id=ident,entryPaths=reach,theme=name,floor=level,outline=walls[which],floorZ=z,entry=[*doors[which],z],sight=point,rooms=[dict(id=ident+'a',use=purpose,anchor=walk[0]),dict(id=ident+'b',use=other,anchor=walk[-1])],path=walk)
