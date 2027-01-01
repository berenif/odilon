"""Individual street trees. Separate winter framework and tagged, folded blades."""
from craft import *
from random import Random
from math import hypot
BASE='06 · Arbres et promenade'
def linden(p,a,l,w,rise,m,bow,roll):
    # Tilia. Flattened heart-shaped shoulders, a curved midrib, unequal
    # lobes, shallow blade corrugation, a fine filament and a drooping point.
    ca,sa=cos(a),sin(a);x,y,z=p
    twist=sin(9.71*x-8.03*y+5.23*z)
    def vtx(t,u=0.):
        q=w*(.5*u+t*(1-t)*.24*twist)
        v=l*t
        h=rise*t+bow*3.71*t*(1.-t)-.071*w*(1.-abs(u))*sin(t*pi)
        h+=roll*u*(.722+.381*t)+twist*u*(t-.5)*w*.19
        return (x+v*ca-q*sa,y+v*sa+q*ca,z+h)
    v=[p,vtx(.14)]
    f=[]
    # Shared normals give a soft convex face through the midrib.
    for j,(t,u) in enumerate(((.184,.562),(.343,1.),(.562,.883),(.755,.574),(.889,.24))):
        i=len(v)
        side=t-.037 if j==0 else t+.011
        v.extend((vtx(side+.018*twist,-u*(1.-.092*twist)),vtx(t),
                  vtx(side-.021*twist,u*(1.+.069*twist))))
        if j==0:f.extend(((1,i,i+1),(1,i+1,i+2)))
        else:f.extend(((i-3,i,i+1,i-2),(i-2,i+1,i+2,i-1)))
    v.append(vtx(1.))
    f.extend(((14,17,15),(15,17,16)))
    # Petiole ends in the broad base. Keep this part on the crown receiver.
    v.extend((vtx(.00,.012),vtx(.14,.012),vtx(.14,-.012),vtx(.00,-.012)))
    f.extend(((18,19,1,0),(0,1,20,21)))
    mesh(v,f,m,True)
def crown(tree_id,x,y,h):
    rng=Random(2759+tree_id*247)
    hero=tree_id in (0,1,2,6,7,8,12,17)
    near=hero or tree_id in (3,9,13,14,18,19,20)
    path=BASE+f'/Tilleul {tree_id+1:02}'
    root=.112*(h/8.4)**.81*rng.uniform(.91,1.08)
    radius={0:1.75,1:2.08,2:2.37,6:1.886,7:2.03,8:1.86,12:2.4,17:2.79}.get(tree_id,h*.261)
    lean=(rng.uniform(-.292,.292),rng.uniform(-.218,.218))
    if tree_id==6:lean=(-.172,.174)
    if tree_id==17:
        lean=(.047,.368)
        root*=1.169
        radius=3.128
    treeShape=Random(1796+tree_id*211)
    def drift(z):
        if tree_id!=17:return 0.,0.
        f=min(1.,z/h)
        return (.196*sin(5.41*f)-.119*f,-.251*sin(f*6.86)+.115*sin(f*4.68))
    def point(a,z,r):
        dx,dy=drift(z)
        return (lean[0]*(z/h)+r*cos(a)+dx,lean[1]*(z/h)+r*sin(a)+dy,z)
    tips=[]
    with local((x,y,0.0)),Batch(path,'Bois · '+str(tree_id+1),treeID=tree_id):
        # root swell, bole, scaffold branches, secondary forks and pruning scars
        rings=[]
        phase=rng.random()*pi
        for frac,sz in [(0,1.63),(.018,1.343),(.041,1.207),(.143,1.02),(.328,.923),(.452,.84),(.518,.713),(.65,.571),(.762,.413),(.858,.262),(.943,.133)]:
            p=point(phase+frac*pi*4.11,frac*h,frac*.159)
            rings.append([(p[0]+root*sz*ca*(1+.115*sin(6.88*ca+frac)),p[1]+root*sz*sa*(1+.089*cos(14*sa+frac)),p[2]) for ca,sa in circle(12 if near else 8)])
        loft(rings,'bark')
        for k in range(6):
            a=k*1.065+rng.uniform(-.14,.14)+treeShape.uniform(-.35,.351)
            width=treeShape.uniform(1.47,2.489)*root
            h0=treeShape.uniform(.227,.547)
            end=(width*cos(a),width*sin(a),.016)
            start=point(a,h0,root*.691)
            turn=point(a+treeShape.uniform(-.171,.234),h0*.364,root*1.087)
            tube([start,turn,end],[.042,.078,.021],'bark',8)
        if hero:
            for i in range(19):
                a=treeShape.random()*2*pi
                z=treeShape.uniform(.41,2.723)
                p=point(phase+z/h*pi*4.11,z,(z/h)*.159)
                k=treeShape.uniform(.973,1.02)*root
                r=treeShape.uniform(.016,.052)
                with local((p[0]+k*cos(a),p[1]+k*sin(a),z),a):
                    ell((0,0,0),(.004,r*.732,r),'#81796a' if i%3 else '#746f58',8,4)
        for k in range(6 if hero else 2):
            a=phase+k*2.381
            z=h*(.289+k*.065)
            start=point(a,z,root*.76);end=point(a,z+.094,root*1.268)
            rod(start,end,.056,'bark',9,.04)
            rod(end,(end[0],end[1],end[2]+.005),.033,'#7e7253',8)
        branches=16 if hero else (11 if near else 8)
        for j in range(branches):
            t=(j+rng.uniform(.01,.78))/branches
            a=phase+j*2.399963+rng.uniform(-.26,.26)
            rise=h*(.173+.051*rng.random())
            # Lower limbs start over the clear pedestrian headroom.
            z=h*(.326+.427*t)+rng.uniform(-.211,.162)
            mid=point(a,z,0)
            q=radius*(.54+.465*sin((.115+.86*t)*pi))*rng.uniform(.72,1.04)
            p0=point(a+.12,z+rise*.326,q*.28)
            p1=point(a-.18,z+rise*.69,q*.517)
            p2=point(a+.114,z+rise,q*.796)
            p3=point(a,z+1.32*rise,q*.813)
            p3=(p3[0],p3[1],min(p3[2],.971*h))
            rr=root*(.544-.24*t)
            tube([mid,p0,p1,p2,p3],[rr,rr*.867,rr*.712,rr*.373,rr*.119],'bark',8 if near else 6)
            for s in range(7 if hero else 4):
                an=a+(-1 if s%2==0 else 1)*rng.uniform(.428,1.167)
                base=p1 if s<3 else p2 if s<6 else p3
                r=q*rng.uniform(.189,.454)
                v=(base[0]+r*cos(an),base[1]+r*sin(an),min(.969*h,base[2]+rng.uniform(.104,.969)))
                bud=(base[0]*.5+v[0]*.5,base[1]*.5+v[1]*.5,(base[2]+v[2])*.5-.099)
                tube([base,bud,v],[rr*.426,rr*.281,rr*.123],'bark',6 if hero else 5)
                for k in range(5 if hero else 3):
                    ang=an+rng.uniform(-2.328,2.428)
                    base2=bud if k==1 else v
                    d=rng.uniform(.131,.543)
                    end=(base2[0]+d*cos(ang),base2[1]+d*sin(ang),min(h*.997,base2[2]+rng.uniform(-.238,.442)))
                    rod(base2,end,.011,'bark',5,.0039)
                    tips.append((base2,end,ang))
        if tree_id==17:
            # One mature pollarded linden at the bench. A denser central
            # leader fills gaps left between the older radial scaffolds.
            for j in range(15):
                f=j/14
                angle=.406+j*2.399963+treeShape.uniform(-.49,.282)
                depth=(.435 if j%3==2 else 1.)*treeShape.uniform(1.344,2.68)
                low=2.91+f*4.216
                p0=point(angle,low,0.)
                p1=point(angle-.174,low+.534,depth*.422)
                p2=point(angle+.08,low+1.436,depth*.731)
                p3=point(angle,low+1.992,depth)
                tube([p0,p1,p2,p3],[.071,.056,.031,.009],'bark',8)
                for k in range(7):
                    an=angle+(1 if k%2 else -1)*treeShape.uniform(.988,2.536)
                    b=p1 if k==1 else p2 if k<5 else p3
                    q=treeShape.uniform(.179,.542)
                    twig=(b[0]+q*cos(an),b[1]+q*sin(an),b[2]+treeShape.uniform(.201,.836))
                    rod(b,twig,.022,'bark',6,.009)
                    for i in range(3):
                        turn=an+treeShape.uniform(-2.836,2.836)
                        s=treeShape.uniform(.294,.629)
                        v=(twig[0]+s*cos(turn),twig[1]+s*sin(turn),min(twig[2]+treeShape.uniform(-.116,.427),h+.013))
                        rod(twig,v,.009,'bark',5,.003)
                        tips.append((twig,v,turn))
    with local((x,y,0)),Batch(path,'Couronne · '+str(tree_id+1),crown=True,treeID=tree_id,heightMetres=h):
        for start,end,a in tips:
            palette=rng.choice([(0,1,2,8,16),(2,3,4,5,12),(1,8,11,17,5),(2,3,6,12,13),(0,9,11,15,12)])
            for j in range((23 if tree_id in (12,17) else 16) if hero else 10):
                u=rng.uniform(.031,1.131)
                pt=tuple(v0+u*(v1-v0) for v0,v1 in zip(start,end))
                ang=a+2.399963*j+rng.uniform(-.234,.245)
                l=rng.uniform(.092,.188)*(1 if hero else 1.21)
                w=l*rng.uniform(.502,.821)
                lift=rng.uniform(-.084,.092)
                c=rng.choice(palette)
                if rng.random()<.111:c=rng.choice([6,7,18,19])
                if tree_id==17 and treeShape.random()<.361:c=treeShape.choice([3,5,6,7,12,16,19])
                fn=linden if hero else blade
                fn(pt,ang,l,w,lift,'leaf'+str(c),rng.uniform(.009,.049),rng.uniform(-.411,.414)*w)
def build():
    for i,(x,y,h) in enumerate(TREES):crown(i,x,y,h)
    rng=Random(925)
    # Paved local square under the foreground roofline, planting at the back edge.
    with Batch(BASE+'/Square','Massifs et marge du square'):
        for i in range(-5,5):
            x=i*7.592
            box((x,-27.023,.197),(7.231,2.73,.411),'eve')
            box((x,-27.023,.431),(7.029,2.56,.071),'soil')
            for j in range(20):
                herb((x+rng.uniform(-3.33,3.33),-27.03+rng.uniform(-1.116,1.116),.473),.398,rng.uniform(.47,.91),rng,17,None,(0,9,11,12,15),1)
            for s in (-1,1):
                box((x,-27.025+s*1.352,.441),(7.29,.138,.096),'sill')

