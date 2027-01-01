"""Streets, masonry paving, BEV warning studs and city fittings."""
from craft import *
from random import Random
PATH='01 · Voirie'
MOB='02 · Mobilier'
def surface(poly,m,offset=0.,depth=.035):
    if len(poly)<3:return
    # Cut the coping stones and pavers at the tangencies of every dropped
    # kerb before evaluating their heights. A planar face stretched across
    # the grade break can otherwise bury an end of the tactile warning.
    x,y=poly[0]
    sections=[poly]
    def divide(axis,t):
        out=[]
        a=(t,-60) if axis==0 else (60,t)
        b=(t,60) if axis==0 else (-60,t)
        for part in sections:
            values=[q[axis] for q in part]
            if min(values)+.0001<t<max(values)-.0001:
                for pp in [clip(part,a,b),clip(part,b,a)]:
                    clean=[q for i,q in enumerate(pp) if math.dist(q,pp[i-1])>.00001]
                    if len(clean)>2:out.append(clean)
            else:out.append(part)
        sections[:]=out
    for (u,v),angle in WARNING:
        if abs(x-u)>4.4 or abs(y-v)>4.4:continue
        axis=int(abs(sin(angle))>.5)
        for s in (-1,1):
            for d in (CROSS_W*.5,CROSS_W*.5+1.42):divide(axis,(u,v)[axis]+s*d)
            for d in (.19,2.54):divide(1-axis,(v,u)[axis]+s*d)
    for tile in sections:graded_slab(tile,m,offset,depth)
def graded_slab(poly,m,offset,depth):
    n=len(poly)
    top=[(x,y,walk_z(x,y)+offset) for x,y in poly]
    v=[(x,y,h-depth) for x,y,h in top]+top
    f=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    f.extend((i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n))
    mesh(v,f,m)
def clip(poly,a,b):
    # Intersect a convex tile with one oriented boundary
    x,y=a;dx=b[0]-x;dy=b[1]-y
    out=[]
    prev=poly[-1];past=dx*(prev[1]-y)-dy*(prev[0]-x)
    for p in poly:
        now=dx*(p[1]-y)-dy*(p[0]-x)
        if (past>0)!=(now>0):
            t=past/(past-now)
            out.append((prev[0]+(p[0]-prev[0])*t,prev[1]+(p[1]-prev[1])*t))
        if now>0:out.append(p)
        prev=p;past=now
    return out
def inset(path,d):
    res=[]
    for i,p in enumerate(path):
        a,b=path[max(0,i-1)],path[min(len(path)-1,i+1)]
        length=math.dist(a,b)
        res.append((p[0]+(a[1]-b[1])/length*d,p[1]+(b[0]-a[0])/length*d))
    return res
def stonework(rng):
    faults=Random(719)
    # Coarse fill continues under parcels, nominal 0.628 × 0.516 m cut slabs.
    for index,(c,walk) in enumerate(zip(curbs(),walks())):
        with Batch(PATH+'/Trottoirs',f'Fondation {index}'):
            polygon(walk,ROAD-.04,ROAD+.008,'sand')
        edge=inset(c,.236)
        back=inset(c,.228)
        with Batch(PATH+'/Bordures',f'Granit bouchardé {index}',.006):
            for a,b,d,e in zip(c,c[1:],back,back[1:]):
                n=max(1,round(math.dist(a,b)/.935))
                def pair(t,h):
                    x=tuple((1-t)*u+t*v for u,v in zip(a,b))
                    y=tuple((1-t)*u+t*v for u,v in zip(d,e))
                    return ((x[0]*(1-h)+y[0]*h,x[1]*(1-h)+y[1]*h))
                for i in range(n):
                    t0=(i+.006)/n;t1=(i+.994)/n
                    surface([pair(t0,0),pair(t1,0),pair(t1,1),pair(t0,1)],'curb',.001,.16)
        with Batch(PATH+'/Bordures',f'Caniveau {index}'):
            outer=inset(c,-.182)
            for a,b,d,e in zip(c,c[1:],outer,outer[1:]):
                n=max(1,round(math.dist(a,b)/.43))
                for i in range(n):
                    def lerp(aa,bb,t):return (aa[0]*(1-t)+bb[0]*t,aa[1]*(1-t)+bb[1]*t)
                    l=(i+.017)/n;r=(i+.983)/n
                    polygon([lerp(a,b,l),lerp(a,b,r),lerp(d,e,r),lerp(d,e,l)],ROAD-.008,ROAD+.003,rng.choice(['gutter','flint','gutter']))
        ranges=[(-5.65,60,-6.62,60),(-60,WEST+.1,-6.61,60),(-60,60,-37.4,-14.22)]
        x0,x1,y0,y1=ranges[index]
        width=.628;length=.516
        for start in range(0,ceil((y1-y0)/length),12):
            with Batch(PATH+'/Dallage',f'Calepinage · {index}.{start//12}',.0035,1):
                for row in range(start,min(ceil((y1-y0)/length),start+12)):
                    y=y0+row*length
                    if index==2 and y<-29.4:continue
                    for col in range(ceil((x1-x0)/width)):
                        x=x0+col*width
                        if index==0 and x>-1 and y>-1 and x+y>1.:continue
                        if index==1 and x<-15.55 and y>10.9:continue
                        if index==1 and x<-18.75 and y>4.5:continue
                        if index==2 and abs(x)>43:continue
                        if index!=2 and (x>48 or x<-46 or y>48):continue
                        joint=faults.uniform(.0049,.0072)
                        tile=[(x+joint,y+joint),(x+width-joint,y+joint),(x+width-joint,y+length-joint),(x+joint,y+length-joint)]
                        # A few broken corners, more frequent on perimeters.
                        if faults.random()<(.114 if min(abs(y-FAR),abs(x-EAST),abs(y-NEAR),abs(x-WEST))<1 else .043):
                            k=faults.randrange(4)
                            a,b,c=tile[k-1],tile[k],tile[(k+1)%4]
                            def to(p,t):return (b[0]+(p[0]-b[0])*t,b[1]+(p[1]-b[1])*t)
                            tile[k:k+1]=[to(a,faults.uniform(.029,.121)),to(c,faults.uniform(.021,.097))]
                        if index==2 or ((index==0 and x<EAST+.8+RADIUS or index==1 and x+width>WEST-.8-RADIUS) and y<FAR+RADIUS+.55):
                            for a,b in zip(edge,edge[1:]):
                                tile=clip(tile,a,b)
                                if len(tile)<3:break
                        else:
                            for a,b in [(edge[0],edge[1]),(edge[-2],edge[-1])]:
                                tile=clip(tile,a,b)
                                if len(tile)<3:break
                        if len(tile)<3:continue
                        tone=rng.choices(range(12),weights=(22,3,14,7,10,7,9,10,2,2,5,4))[0]
                        surface(tile,'paver'+str(tone),rng.uniform(-.0014,.0005))
    # Corners of the site outside the permitted window are laid as large blocks.
    with Batch(PATH+'/Dallage','Fond du mail'):
        slab(-60,60,-38,-29.3,-.13,-.018,'paver5')
    for idx,(p,a) in enumerate(WARNING):
        with local((*p,0),a),Batch(PATH+'/Éveil de vigilance',f'Bande podotactile {idx+1}',.0012,1):
            # Flush follow-on section. Raised truncated domes are 25 mm across.
            for j in range(6):
                x=-1.56+.52*j
                for d in range(2):
                    q=.504+.201*d
                    v=[]
                    for xx,yy in ((x+.003,q),(x+.517,q),(x+.517,q+.198),(x+.003,q+.198)):
                        X,Y,Z=world((xx,yy,0));v.append((xx,yy,walk_z(X,Y)+.0041))
                    mesh(v,[(0,1,2,3)],'tactile')
            for j in range(11):
                y=.527+j*.034
                for i in range(41):
                    x=-1.525+i*.075+.0375*(j%2)
                    X,Y,Z=world((x,y,0))
                    # The faint narrow skirt catches fines from the pavement.
                    z=walk_z(X,Y)
                    cyl((x,y,z+.00455),.0145,.001,'joint BEV',8,.0128)
                    cyl((x,y,z+.00675),.0128,.0048,'plot BEV',10,.0095)
def drain(p,yaw=0):
    with local((*p,ROAD),yaw):
        box((0,0,.005),(.698,.333,.012),'black')
        for side in (-1,1):
            box((.338*side,0,.015),(.025,.333,.018),'gun')
            box((0,.15*side,.015),(.681,.022,.018),'gun')
        for x in np.linspace(-.314,.314,22):
            box((x,0,.012),(.014,.289,.016),'gun')
        box((0,0,.013),(.648,.019,.016),'iron')
def manhole(p,r):
    with local((*p,ROAD)):
        cyl((0,0,.002),r+.028,.003,'iron',36)
        cyl((0,0,.005),r,.005,'gun',36)
        for k in (.26,.31,.825,.94):
            torus((0,0,.009),r*k,.004,'iron',28,5)
        for a,b in circle(12):
            rod((a*r*.32,b*r*.32,.009),(a*r*.817,b*r*.817,.009),.004,'iron',5)
        for j in (-1,1):box((r*.577*j,0,.011),(.05,.024,.004),'black')
def roads(rng):
    with Batch(PATH+'/Chaussées','Enrobé · voies'):
        slab(-60,60,-60,60,-.34,ROAD,'macadam')
    with Batch(PATH+'/Chaussées','Réfections et joints'):
        for x,y,w,d in [(-8.1,-8.6,2.4,.455),(1.6,-12.58,1.3,.227),(-2.87,-7.12,.8,.263),(13.7,-9.41,3.8,.35),(19.8,-12.5,.74,.62),(-9.65,4.6,.38,1.44),(-8.5,17.2,1.8,.334),(-4.4,-13.7,1.87,.35),(-19.1,-8.2,.89,.54)]:
            pts=[]
            for a,b in circle(28):
                xx=(1 if a>0 else -1)*abs(a)**.46
                yy=(1 if b>0 else -1)*abs(b)**.49
                pts.append((x+w*xx*rng.uniform(.945,1.015)/2,y+d*yy*rng.uniform(.74,1.29)/2))
            polygon(pts,ROAD-.014,ROAD+.0014,'patch')
        for j in range(29):
            x=rng.uniform(-24,28);y=rng.uniform(NEAR+.45,FAR-.5)
            a=rng.uniform(0,pi)
            pts=[]
            for i in range(rng.randint(6,15)):
                pts.append((x,y,ROAD+.001))
                x+=rng.uniform(.036,.122)*cos(a);y+=rng.uniform(.04,.152)*sin(a)
                a+=rng.uniform(-.63,.69)
            tube(pts,.0045,'#262327',4)
    with Batch(PATH+'/Chaussées','Passages piétons et marquage'):
        for x,y,z,w,d in [*stripes(),*road_dashes()]:
            box((x,y,z),(w,d,.002),'zebra')
            # Feather the worn edges with aggregate-sized flakes.
            if min(w,d)>.3:
                for i in range(75):
                    ax=rng.uniform(-.49,.49);ay=rng.uniform(-.49,.49)
                    if i%2:ax=rng.choice([-.494,.493])
                    box((x+ax*w,y+ay*d,z+.0017),(rng.uniform(.005,.021),rng.uniform(.006,.027),.001),'macadam',rng.random()*pi)
        for i in range(4):box((TURN_X-1.6+i*1.03,FAR+.45,ROAD+.004),(.5,.5,.002),'zebra')
        for x in [BAY_X-1.04,BAY_X+1.04]:
            for y in np.arange(BAY_Y-BAY_LENGTH*.5,BAY_Y+BAY_LENGTH*.5-.3,.78):
                box((x,y+.238,ROAD+.005),(.069,.475,.003),'roadgold')
        for y in [BAY_Y-BAY_LENGTH*.5,BAY_Y+BAY_LENGTH*.5]:
            for x in [BAY_X-.765,BAY_X,BAY_X+.765]:
                box((x,y,ROAD+.005),(.531,.068,.003),'roadgold')
        for side in [-1,1]:
            box((BAY_X,BAY_Y,ROAD+.003),(.052,math.hypot(2.08,BAY_LENGTH),.002),'roadgold',side*math.atan2(2.08,BAY_LENGTH))
        park=bays()[1]
        x,y,_=park['center']
        for yy in (y-park['length']/2,y+park['length']/2):
            box((x,yy,ROAD+.004),(2.03,.062,.003),'zebra')
        for yy in np.arange(y-park['length']/2,y+park['length']/2-.3,1.151):
            box((x-1.026,yy+.156,ROAD+.004),(.064,.31,.003),'zebra')
        inscription(PATH+'/Chaussées','LIVRAISON',(BAY_X-1.33,BAY_Y,ROAD+.007),2.52,.328,'roadgold','Sans-Bold',tilt=0,yaw=-pi/2,extrude=.001)
    with Batch(PATH+'/Chaussées','Égouts et fontes',.001,1):
        for x in [-24,-16.2,-.67,4.12,12.63,21.68,29.3,36.4]:
            drain((x,FAR-.172))
        for x in (-16.45,-6.18,-.21,6.12,17.24,28.124):
            drain((x,NEAR+.171))
        for y in (2.79,11.3,18.3,27.18,35.86):
            drain((EAST-.17,y),pi/2);drain((WEST+.17,y+.736),pi/2)
        for q in [(-7.74,-11.63),(11.58,-7.76),(-8.21,10.26),(24.4,-9.66),(-13.12,-8.6)]:
            manhole(q,rng.uniform(.246,.365))
def lamp(x,y,i):
    # Cast iron, stepped plinth & faceted lantern
    z=walk_z(x,y)
    sz=1.16 if i in (0,1,2,3) else 1.277
    with local((x,y,z)),Batch(MOB+'/Candélabres',f'Bec {i:02} · fonte et verre',.002,1,lampID=i) as fixture:
        lathe((0,0,0),[(0,.245),(.05,.252),(.083,.245),(.11,.205),(.138,.201),(.16,.19),(.188,.182),(.21,.158),(.519,.126),(.62,.119),(.641,.149),(.672,.145),(.71,.123),(.79,.087),(1.07,.076),(1.09,.088),(1.126,.083),(1.15,.064),(3.16,.045),(3.199,.068),(3.226,.074),(3.25,.049),(3.359,.044),(3.39,.075),(3.44,.084),(3.448,.064),(3.52,.112),(3.56,.158)],'post',16)
        for a,b in circle(10):
            rod((a*.152,b*.152,.241),(a*.112,b*.112,.609),.008,'iron',5)
        for zz,r in [(.178,.174),(.69,.132),(1.116,.079),(3.198,.064),(3.437,.083)]:
            torus((0,0,zz),r,.012,'iron',14,5)
        lathe((0,0,3.535),[(0,.143),(.054,.19),(.086,.181),(.11,.152)],'iron',6,False)
        cyl((0,0,3.855),.149,.456,'lamp',6,.241,False)
        for a,b in circle(6):
            rod((.156*a,.156*b,3.642),(.255*a,.255*b,4.09),.014,'black',6)
        lathe((0,0,4.068),[(0,.25),(.042,.284),(.074,.329),(.098,.316),(.112,.264),(.229,.10),(.275,.08),(.30,.043)],'post',6,False)
        lathe((0,0,4.35),[(0,.038),(.018,.066),(.06,.046),(.091,.018),(.13,.027),(.204,.009)],'iron',10)
    fixture.obj.scale=(1.174,1.174,sz)
    if i<10 or -10<x<28:
        light('Éclairage public · %02d'%i,(x,y,z+3.51*sz),'ffcb88',152,.26,group='Rue',collection_name=MOB+'/Candélabres/Lumière')
def bench(x,y,i):
    with local((x,y,.0)),Batch(MOB+'/Bancs',f'Banc double {i+1:02}',.005,2):
        for s in (-1,1):
            a=s*1.059
            for b in (-1,1):
                box((a,b*.204,.029),(.12,.139,.058),'forge')
                tube([(a,b*.22,.032),(a,b*.19,.112),(a,b*.147,.19),(a,b*.129,.33),(a,b*.209,.445)],.031,'post',8)
                cyl((a,b*.21,.086),.047,.062,'post',9,.04)
            box((a,0,.416),(.079,.61,.062),'post')
            tube([(a,-.199,.372),(a,-.278,.511),(a,-.326,.726),(a,-.361,.974)],.032,'post',8)
            tube([(a,.234,.436),(a,.254,.566),(a,.221,.64),(a,.097,.666),(a,-.321,.672)],.024,'post',8)
            torus((a,.166,.570),.066,.014,'post',14,6,'x')
        for b in range(5):box((0,-.224+.111*b,.471),(2.58,.097,.064),'chestnut')
        for b in range(3):
            with local((0,-.271-.020*b,.64+.135*b),0,.15):
                box((0,0,0),(2.62,.067,.126),'chestnut')
                for s in (-1,1):ell((s*1.062,.033,0),.012,'oldgold',6,3)
def grate(x,y,rng):
    box((x,y,.003),(1.36,1.36,.018),'iron')
    box((x,y,.013),(1.258,1.258,.013),'soil')
    for side in (-1,1):
        box((x+.631*side,y,.017),(.036,1.31,.016),'gun')
        box((x,y+.631*side,.017),(1.311,.038,.016),'gun')
    for k in range(4):
        with local((x,y,0),k*pi/2):
            for j in range(13):
                d=.249+j*.03
                box((0,d,.023),(d*2-.019,.015,.023),'#554b3d')
            for j in range(-4,5):
                rod((j*.062,.248,.021),(j*.155,.622,.021),.011,'#4e473c',5)
    cyl((x,y,.018),.242,.017,'soil',16)
    for j in range(27):
        a=rng.uniform(0,2*pi);r=rng.uniform(.31,1.68)
        px,py=x+cos(a)*r,y+sin(a)*r
        if NEAR<y<FAR or FAR<y and (py<FAR+.22 or WEST<px<EAST):continue
        blade((px,py,.008 if max(abs(x-px),abs(y-py))>.64 else .033),a,rng.uniform(.047,.105),.037,.0012,rng.choice(['#806139','#a98842','#ba9e56','#816a2e']),.012,.003)
def mobilier():
    rng=Random(1412)
    for i,(x,y) in enumerate(LAMPS):lamp(x,y,i)
    for i,(x,y) in enumerate(BENCHES):bench(x,y,i)
    with Batch(MOB+'/Grilles','Grilles et fosses d’arbres'):
        for x,y,h in TREES:grate(x,y,rng)
    # Give way sign on the driver's right and discreet decorated bollards
    with local((*YIELD_SIGN,walk_z(*YIELD_SIGN)),-pi),Batch(MOB,'Cédez le passage'):
        cyl((0,0,1.203),.035,2.45,'gutterpipe')
        lathe((0,0,0),[(-.013,.079),(.015,.078),(.021,.058),(.046,.044)],'gun',14)
        for h in (2.31,2.376):cyl((0,0,h),.044,.023,'lead',10)
        for s,y,m in [(1,.013,'lead'),(1,-.027,'#ae3022'),(.71,-.031,'milk')]:
            vs=[(s*x,y,2.61+s*z) for x,z in [(0,-.411),(.355,.205),(-.355,.205)]]
            mesh(vs,[(0,1,2)],m)
    with Batch(MOB,'Bornes et arceaux'):
        for x,y in BOLLARDS:
            lathe((x,y,walk_z(x,y)),[(0,.072),(.031,.084),(.118,.058),(.814,.043),(.872,.048),(.893,.044)],'post',10)
            ell((x,y,walk_z(x,y)+.92),.055,'cream',10,6)
        for x in RACKS:
            tube([(x,-5.27,.0),(x,-5.27,.649),(x,-5.24,.748),(x,-5.15,.81),(x,-4.66,.81),(x,-4.59,.738),(x,-4.56,.658),(x,-4.56,0)],.027,'gun',9)
def build():
    stonework(Random(2728))
    roads(Random(6919))
    mobilier()
