"""Shared vestibule, stairs and landings. Z is the foot contact level."""
from plan import *
from math import hypot
def risers(level):
    return 8 if level>1 else 11
RUN=2.126
START=6.136
AXIS=(7.178,8.504)
def landing(level):
    return SHOP+(level-1)*STOREY if level>0 else 0.
def flight(level,i,j):
    n=risers(level);floor=landing(level)
    rise=floor-landing(level-1)
    x=AXIS[i]
    y=START+(n-.5-j if i else j+.5)*RUN/n
    z=floor-rise+(j+n*i+1)*rise/(n*2)
    return x,y,z
def apartment_doors():
    for h in rooms():
        key=h['id'];p=h['entry']
        surface=-1 if key[-1]=='D' or key[-1]=='C' or key[-1]=='B' and key!='L4B' else 1
        vertical=key.endswith('D') or key.endswith('A') and key!='L4A' or key=='L4B'
        side=1 if key=='L4A' or key.endswith('D') else -1
        if key in ['L1A','L2A']:side=1;surface=-1
        if key in ('L1B','L2B','L3B'):side=1
        if key=='L4B':surface=-1
        yield key+'Entry',dict(home=key,p=p,width=.832,yaw=pi/2 if vertical else 0.,
            hinge=side,swing=-side*surface,leaves=1,mode='swing',leaf=2.086)
        if key[-1]=='D' and key[1]!='4':
            yield key+'Inner',dict(home=key,p=[12.875,5.69,p[2]],width=.832,yaw=0.,
                hinge=1,swing=1 if key=='L3D' else -1,leaves=1,mode='swing',leaf=2.086)
def common(route):
    # The lobby continues beyond the letterboxes. A flight is traversed
    # once in either direction and changes to a new route on the landing.
    hall=[[8.15,-.05,.042],[8.15,.571,.052],[8.15,3.669,.052],[8.05,4.611,.022],[7.267,5.254,.022],[AXIS[0],5.747,.04]]
    route('hall','lobby','homeCounter','stair0',hall,twoWay=True,home='common')
    for level in range(1,5):
        h=landing(level)
        n=risers(level)
        z=landing(level-1)
        p=[(AXIS[0] if level==1 else AXIS[1],5.747,z+.04)]
        if level>1:p.append((AXIS[0],5.747,z+.04))
        p.append((AXIS[0],6.066,z+.04))
        for i in [0,1]:
            for j in range(n):
                x,y,r=flight(level,i,j)
                p.append((x,y,r+.031))
            if i==0:
                p.extend([(a,8.490 if level==4 else 8.501,(z+h)*.5+.029) for a in AXIS])
        p.append((AXIS[1],5.747,h+.04))
        route('flight'+str(level),'stairs','stair'+str(level-1),'stair'+str(level),p,
              twoWay=True,risers=2*n,storey=level)
    for h in rooms():
        key=h['id'];u,v,z=h['entryPaths'][0][0]
        i=h['floor']
        h0=5.28 if i==4 else 5.005
        pts=[(AXIS[1],5.747,z),(8.417,h0,z)]
        if key.endswith('D'):pts.append((u-.419,v,z))
        elif key=='L4B' or key.endswith('A') and key!='L4A':pts.append((u+.42,v,z))
        else:pts.append((u,h0,z))
        pts.append((u,v,z))
        route('landing'+key,'lobby','stair'+str(i),key+'Entry',pts,twoWay=True,storey=i,home=key,door=key+'Entry')

