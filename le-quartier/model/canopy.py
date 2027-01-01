"""Folding rain cover with eight sprung ribs and a sliding runner."""
from atelier import *

# Horizontal radius and elevation along the steel spine in the open pose.
ARCH=[(0,.917),(.22,.909),(.51,.87),(.761,.805),(.96,.724),(1.,.693)]
RADIUS=.547
OPEN=.664
SEGMENTS=[(a*RADIUS,z) for a,z in ARCH]

def bind(bone):
    bone('Runner',(0,0,OPEN),(0,0,OPEN+.045))
    for k in range(8):
        angle=k*pi/4
        def p(j):
            r,z=SEGMENTS[j]
            return r*cos(angle),r*sin(angle),z
        for j in range(5):
            bone(f'Spring{k}.{j}',p(j),p(j+1),f'Spring{k}.{j-1}' if j else 'Root')
        bone(f'Strut{k}',(0.,0.,OPEN),p(2),'Runner')

def weights(v):
    x,y,z=v
    w=(math.atan2(y,x)*4/pi)%8
    k=int(w)%8
    r=math.hypot(x,y)
    if r<.021:return 'Root'
    # The edge is scalloped inwards between two tips. Put the entire
    # scallop on the terminal rib rather than leaving its middle behind.
    frac=w-int(w)
    scallop=sin(pi*frac)
    j=min(range(1,6),key=lambda j: abs(r-SEGMENTS[j][0]+.048*scallop**2*ARCH[j][0]**3)
                       +abs(z-SEGMENTS[j][1]-.026*ARCH[j][0]**3*scallop))
    return f'Spring{k}.{j-1}',f'Spring{(k+1)%8}.{j-1}',frac

def umbrella(path):
    d=Dye('Parapluie')
    d.add('tissu','425565',19,.418,.04,swatch=8)
    d.add('bord','33404c',19,.401,.0,swatch=9)
    with Atelier('canopy','Parapluie • toile enduite',path) as o:
        with o.group('Root'):
            rod((0,0,-.077),(0,0,.927),.0068,'arête de fer',7)
            # Sample levels under the palm, including the toroidal collar.
            lathe((0,0,0),[(z,.0154) for z in (-.109,-.06,-.035,-.018,0.,.019,.038,.059,.072)],'leather · chestnut',14)
            torus((0,0,.071),.0141,.0017,'bronze usé',15,5)
            round_trail([(0,0,-.103),(.014,0,-.134),(.049,0,-.142),(.069,0,-.121),(.068,0,-.091)],.013,'leather · chestnut')
            oval((0,0,.931),(.043,.043,.039),'lacquer · black',.661,10,5)
        with o.group('Runner'):
            cyl((0,0,OPEN+.005),.021,.067,'lacquer · black',10)
            cyl((0,0,OPEN-.019),.023,.009,'arête de fer',12)
        for i in range(8):
            a=pi*.25*i
            sheet=[]
            for j in range(7):
                k=j/6
                theta=a+pi*.25*k
                line=[]
                for t,z in ARCH:
                    r=(RADIUS-.048*(sin(k*pi))**2*t*t)*t
                    line.append((r*cos(theta),r*sin(theta),z+.026*t**3*sin(pi*k)))
                sheet.append(line)
            with o.group(weights):
                for q,v in zip(sheet,sheet[1:]):panel(list(zip(q,v)),d['tissu'])
                edge=[p[-1] for p in sheet]
                seam(edge,.0031,d['bord'])
                seam(sheet[0],.0042,d['bord'])
                seam([(x,y,z-.003) for x,y,z in sheet[0]],.0034,'arête de fer')
                ell(edge[0],.0068,'bronze usé',7,4)
            with o.group('Strut'+str(i)):
                rod((0,0,OPEN),sheet[0][2],.0035,'arête de fer',7)
                ell(sheet[0][2],.0056,'bronze usé',6,4)
    return o.obj
