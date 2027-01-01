"""Joinery, ironwork, set dressing and vegetation primitives. +Y is the interior."""
from geom import *
import geom
from math import tan,ceil
from random import Random
TEXT=[]
def inscription(path,body,pos,width,height,m='lettres',face='Serif-Bold',tilt=pi/2,yaw=0,extrude=.003,spacing=1.04):
    # Vector lettering with packed fonts. Centre-aligned across the shopfront.
    fontpath=os.path.join(os.environ.get('LIBERATION_FONTS','/usr/share/fonts/truetype/liberation'),
                          'Liberation'+face+'.ttf')
    c=bpy.data.curves.new('Typographie · '+body,'FONT')
    c.body=body;c.align_x='CENTER';c.align_y='CENTER'
    c.font=bpy.data.fonts.load(fontpath,check_existing=True)
    c.size=1;c.extrude=extrude;c.resolution_u=6;c.space_character=spacing
    c.materials.append(mat(m))
    ob=bpy.data.objects.new(body,c);collection(path).objects.link(ob)
    ob.matrix_world=geom.FRAME@matrix(pos,yaw,tilt)
    ob['text_width']=width
    TEXT.append((ob,width,height))
    return ob
def fit_text():
    bpy.context.view_layer.update()
    for ob,w,h in TEXT:
        bb=np.array([list(x) for x in ob.bound_box])
        dx,dy,_=np.ptp(bb,axis=0)
        if dx*dy>0:
            s=np.array([w/dx,h/dy,1.])
            mid=(bb.max(axis=0)+bb.min(axis=0))*.5
            shift=Vector(tuple(mid*s))
            ob.location-=ob.rotation_euler.to_matrix()@shift
            ob.scale=tuple(s)
    bpy.context.view_layer.update()
def pane(x0,x1,y,z0,z1,m='verre'):
    quad((x0,y,z0),(x1,y,z0),(x1,y,z1),(x0,y,z1),m)
def frame(x,y,z,w,h,face,depth,m,sill=True):
    box((x-w/2+face*.5,y,z),(face,depth,h),m)
    box((x+w/2-face*.5,y,z),(face,depth,h),m)
    if sill:box((x,y,z-h/2+face*.5),(w-2*face,depth,face),m)
    box((x,y,z+h/2-face*.5),(w-2*face,depth,face),m)
def panel(x,y,z,w,h,m,trim=None):
    box((x,y,z),(w,.066,h),m)
    frame(x,y-.04,z,w-.058,h-.058,.029,.035,trim or m)
    box((x,y-.043,z),(w-.155,.028,h-.155),m)
def knob(x,y,z,m='brass',vertical=.31):
    for zz in [-vertical/2,vertical/2]:
        rod((x,y,z+zz),(x,y-.075,z+zz),.013,m,10)
        rod((x,y+.01,z+zz),(x,y-.015,z+zz),.027,m,10)
    rod((x,y-.078,z-vertical*.5-.035),(x,y-.078,z+vertical*.5+.035),.017,m,10)
def railing(a,b,z=0,height=1.045,mode=0,m='forge',spacing=.133):
    w=math.dist(a,b)
    if w<.04:return
    with faceframe(a,b,z):
        n=max(1,round(w/spacing));d=w/n
        for y,zz,r in [(0,.083,.012),(0,height-.032,.016)]:
            rod((0,y,zz),(w,y,zz),r,m,8)
        box((w/2,0,height-.014),(w+.033,.052,.034),m)
        if mode>0:
            for zz in [.204,height-.18]:
                box((w/2,0,zz),(w,.022,.021),m)
        for i in range(n+1):
            x=i*d
            major=(i==0 or i==n or (i%9==0 and i<n-2))
            r=.0175 if major else .009
            box((x,0,height*.5+(.04 if not major else 0)),(2*r,2*r,height-(.086 if not major else 0)),m)
            if major:
                cyl((x,0,.065),.029,.13,m,8,.021)
                box((x,0,.015),(.075,.075,.026),m)
            if mode and i<n:
                if mode==1:
                    if i%2==0:
                        box((x,0,.486),(.046,.036,.046),m,pi/4)
                elif mode==2:
                    rod((x,0,.22),(x+d,0,.44),.0075,m,5)
                    rod((x,0,.44),(x+d,0,.22),.0075,m,5)
                    if i%2==0:
                        ell((x,0,.55),(.032,.024,.044),m,6,4)
                elif mode==3:
                    for side in (-1,1):
                        zc=height*.5+.02
                        tube([(x+d*(.5+.45*cos(t)),0,zc+side*(.142+.135*sin(t))) for t in np.linspace(-pi/2,pi*1.5,11)],.008,m,5,False)
        if mode>1:
            for i in range(n//2):
                xc=(2*i+1)*d
                rod((xc,0,height-.18),(xc+d,0,height-.032),.009,m,5)
                rod((xc,0,height-.18),(xc-d,0,height-.032),.009,m,5)
def stone_skin(x0,x1,y,z0,z1,rng,mix=(0,2,3,5,6),depth=.072,joint=.009,row=.47,w=1.21):
    if x1-x0<=.01 or z1-z0<=.01:return
    rows=max(1,round((z1-z0)/row))
    for j in range(rows):
        z=z0+j*(z1-z0)/rows
        top=z0+(j+1)*(z1-z0)/rows
        x=x0;first=True
        while x<x1-.01:
            xx=min(x1,x+rng.uniform(.88,1.15)*w*(.57 if first and j%2 else 1))
            if x1-xx<.35:xx=x1
            first=False
            matkey=rng.choice(mix)
            slab(x+joint*.42,xx-joint*.42,y+rng.uniform(-.002,.002),y+depth,z+joint*.48,top-joint*.48,('lutece'+str(matkey)) if isinstance(matkey,int) else matkey)
            x=xx
def curtain(x,y,z,w,h,m,fold=.092,pull=0,seed=5):
    # A two-sided pleated surface. The irregular hem is visible through the glazing.
    rng=Random(seed);phase=rng.uniform(-.3,.3)
    n=max(9,int(w/fold*5));layers=8
    vs=[];fs=[]
    for j in range(layers+1):
        v=j/layers;gain=1+.22*(1-v)
        for i in range(n+1):
            u=i/n;theta=u*w/fold*pi*2
            s=sin(theta+.08*gain+v*.08)
            dx=(u-.5)*w*(1-.09*v)+pull*sin(pi*v)**1.37
            dy=(s+.22*sin(theta*.47))*fold*.294*gain
            vs.append((x+dx,y+dy,z+h*v+.018*sin(u*13+phase)*(1-v)))
            if i*j:
                a=len(vs)-1
                fs.append((a-n-2,a-n-1,a,a-1))
    mesh(vs,fs,m,True)
def blind(x,y,z,w,h,m='vieil',slat=.044):
    if h<.016:return
    box((x,y,z-h*.5),(w,.027,h),m)
    for i in range(1,int(h/slat)+1):
        box((x,y-.018,z-i*slat),(w,.021,.009),m)
    box((x,y-.014,z-h),(w,.046,.039),'gun')
def chair(p,yaw=0,a='cedar',b='laurel',detail=1):
    with local(p,yaw):
        # bentwood dining chair. Facing local -Y
        for x in (-1,1):
            for y in (-1,1):
                rod((x*.208,y*.213,.015),(x*.155,y*.16,.437),.018,a,8,.022)
                cyl((x*.207,y*.212,.022),.022,.032,'rubber',7)
        cyl((0,0,.435),.237,.054,a,20)
        cyl((0,0,.466),.221,.019,b,20)
        if detail:
            for k in range(-9,10):
                w=sqrt(max(.217**2-(k*.022)**2,0))
                rod((-w,k*.022,.479),(w,k*.022,.479),.0062,b if k%3 else a,5)
        for zz,r in [(.29,.191),(.405,.213)]:
            torus((0,0,zz),r,.013,a,16,5)
        tube([(-.18,.153,.407),(-.193,.187,.61),(-.218,.18,.84),(-.201,.19,.913),(-.162,.219,.94),(0,.249,.957),(.162,.219,.94),(.201,.19,.913),(.218,.18,.84),(.193,.187,.61),(.18,.153,.407)],.021,a,8)
        for i in range(8 if detail else 3):
            z=.71+i*(.027 if detail else .081)
            tube([(.201*t,.235-.052*t*t,z+.027*(1-t*t)) for t in (-1,-.5,0,.5,1)],.014 if detail else .026,b if i%3 else a,6)
        if detail:
            for i in range(-6,7):
                x=i*.03;yy=.235-.05*(i/6)**2
                rod((x,yy,.723),(x,yy,.926),.006,a if i%3 else b,5)
def mug(p,m='porcelain',coffee=True):
    x,y,z=p
    cyl((x,y,z+.006),.077,.01,m,16,.081)
    lathe((x,y,z),[(.012,.024),(.02,.031),(.043,.038),(.083,.041),(.084,.037),(.068,.036)],m,16)
    cyl((x,y,z+.070),.035,.004,'#492514' if coffee else '#b79263',16)
    torus((x+.044,y,z+.052),.018,.004,m,10,5,'y')
    box((x+.025,y-.061,z+.015),(.089,.008,.003),'chrome',.2)
def table(p,r=.324,m='sill',details=True,post='iron'):
    with local(p):
        lathe((0,0,0),[(.014,.197),(.027,.199),(.047,.132),(.068,.078),(.116,.059),(.16,.047),(.64,.038),(.688,.087),(.711,.215)],post,16)
        cyl((0,0,.733),r,.047,m,28)
        torus((0,0,.742),r,.011,'brass',32,6)
        if details:couvert()
def couvert():
    mug((.114,.12,.756));mug((-.154,-.082,.756))
    cyl((-.001,.061,.783),.022,.054,'steel',10)
    for x in [-.015,0,.015]:
        box((x,.065,.818),(.012,.029,.039),'paper',.15)
    box((.107,-.085,.76),(.127,.098,.006),'paper',-.18)
    ell((.104,-.091,.783),(.064,.037,.026),'croissant')
def soft_pad(center,size,m,k=.33,n=24,wrinkle=.024):
    # Rounded sewn envelope with a gathered seam. Z is the shortest axis
    # for a seat pad, local Y for a pillow propped against the seat back.
    x,y,z=center
    sx,sy,sz=[.5*q for q in size]
    def power(a):return (-1 if a<0 else 1)*abs(a)**k
    rings=[]
    for j in range(13):
        b=pi*(j/12-.5)
        h=power(sin(b))
        row=[]
        for i,(u,v) in enumerate(circle(n)):
            r=max(.031,abs(cos(b))**k)
            # At the two poles use a shallow flat patch where the fabric
            # compresses against a support.
            r*=1.+wrinkle*sin(pi*i*10/n+.13*x)*sin(2.1*b)**2
            row.append((x+sx*r*power(u),y+sy*r*power(v),z+sz*h))
        rings.append(row)
    loft(rings,m)
def sofa(x,y,z,w,m='drape5',wood='chene',back=True):
    for xx in (x-w/2+.088,x+w/2-.088):
        for yy in (y-.273,y+.24):
            cyl((xx,yy,z+.095),.032,.19,wood,8)
    box((x,y,z+.198),(w,.7,.185),wood)
    n=max(1,round(w/.54))
    for i in range(n):
        xx=x+(i+.5)*(w-.114)/n-(w-.114)/2
        soft_pad((xx,y-.055,z+.361),((w-.114)/n-.011,.622,.177),m,.237,16)
        if back:
            with local((xx,y+.28,z+.61),0,-.125):
                soft_pad((0,0,0),((w-.114)/n-.007,.17,.48),m,.29,16)
    for xx in (x-w/2+.039,x+w/2-.039):
        box((xx,y,z+.421),(.085,.699,.445),m)
def planter(p,r,h,m='clay',flat=False):
    x,y,z=p
    if flat:
        box((x,y,z+h*.5),(r*2,r*2,h),m)
        box((x,y,z+h+.004),(r*1.84,r*1.84,.016),'soil')
    else:
        lathe(p,[(.006,r*.68),(.038*h,r*.72),(.79*h,.946*r),(.83*h,r),(.97*h,r),(h,.972*r),(h,.90*r),(.923*h,.885*r)],m,14)
        cyl((x,y,z+.92*h),.888*r,h*.017,'soil',14)
def blade(p,theta,length,width,lift,m,bow=.02,roll=0):
    x,y,z=p;ct,st=cos(theta),sin(theta)
    ahead=length*.55
    ax=x+ct*ahead;ay=y+st*ahead;az=z+lift*.61+bow
    dx=-st*width*.5;dy=ct*width*.5
    vs=[p,(ax-dx,ay-dy,az+roll),(x+ct*length,y+st*length,z+lift),(ax+dx,ay+dy,az-roll),(ax,ay,az-.12*width)]
    mesh(vs,[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],m,True)
def posy(x,y,z,r,m,rng,n=6):
    for i in range(n):
        a=i*pi*2/n
        ell((x+r*.544*cos(a),y+r*.544*sin(a),z+rng.uniform(-.1,.19)*r),(r*.55,r*.57,r*.58),m,5,3)
    ell((x,y,z+.47*r),(.51*r,.52*r,.42*r),'#d9b560',5,3)
FLOWERS=('#e08579','#bc385b','#f2d8b7','#fee5c3','#ede6ba','#d97680','#e5b1d1','#f0b52c','#a789bd','#c52f29','#dfd4e5')
def herb(p,r,h,rng,n=36,flowers=None,leaves=(10,11,12,13,16),kind=0):
    x,y,z=p
    if kind==1:
        for i in range(n):
            a=rng.uniform(0,2*pi);t=rng.uniform(.14,1)
            blade((x,y,z),a,r*t,rng.uniform(.07,.22)*r,h*(1.12-.72*t),f'leaf{rng.choice(leaves)}',h*.24,rng.uniform(-.06,.06)*r)
    else:
        for j in range(max(2,round(n/6))):
            a=rng.uniform(-pi,pi);d=rng.uniform(.09,.79)*r
            tip=(x+cos(a)*d,y+sin(a)*d,z+h*rng.uniform(.64,1))
            rod((x+d*.1*cos(a),y+d*.1*sin(a),z),tip,.005 if h<.6 else .009,'leaf10',5,.002)
            for i in range(6):
                t=.39+.115*i
                p0=(x+t*d*cos(a),y+t*d*sin(a),z+t*(tip[2]-z))
                blade(p0,a+rng.uniform(-1.68,1.68),r*rng.uniform(.37,.84),r*rng.uniform(.12,.37),h*rng.uniform(-.087,.209),f'leaf{rng.choice(leaves)}',h*.04,rng.uniform(-.09,.09)*r)
            if flowers:
                col=rng.choice(flowers) if isinstance(flowers,(tuple,list)) else flowers
                posy(*tip,rng.uniform(.029,.053) if h<.7 else .064,col,rng,5)
def pot(p,size,rng,flowers=None,m='clay',kind=0):
    x,y,z=p
    planter(p,size*.46,size*.72,m)
    herb((x,y,z+.663*size),size*.75,size*rng.uniform(.95,1.72),rng,36,flowers,kind=kind)
def planterbox(x,y,z,w,h,rng,flowers=None,boxmat='gun',depth=.27):
    box((x,y,z+h*.41),(w,depth,h*.82),boxmat)
    box((x,y,z+h*.91),(w+.04,depth+.025,h*.18),boxmat)
    box((x,y,z+h),(w-.035,depth-.033,.019),'soil')
    n=ceil(w/.23)
    for i in range(n):
        herb((x-w/2+(i+.5)*w/n,y,z+h),depth*.58,rng.uniform(.2,.37),rng,23,flowers)

