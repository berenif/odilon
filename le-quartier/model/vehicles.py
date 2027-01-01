"""Hand-shaped saloon, cabriolet-roof hatch, estate and light panel van.

No marque or manufacturer geometry. All dimensions in metres from the
shared route envelopes. The origin is at the projected centre of the rear
axle. Every tyre, steering knuckle, door and driver has an editable group.
"""
from atelier import *
from lanes import FLEET
from portrait import makeup, face
from math import exp,acos,asin

def blend(a,b,t):return a+(b-a)*t
def flin(x,values):
    a=values[0]
    for b in values[1:]:
        if x<=b[0]:
            return blend(a[1],b[1],max(0.,(x-a[0])/(b[0]-a[0])))
        a=b
    return a[1]
def patch(f,m,nx,ny,reverse=False,closed=False,smooth=True):
    points=[f(i/nx,j/ny) for i in range(nx+1) for j in range(ny+1)]
    quads=[]
    for i in range(nx):
        for j in range(ny):
            k=i*(ny+1)+j
            q=(k,k+ny+1,k+ny+2,k+1)
            quads.append(q[::-1] if reverse else q)
    mesh(points,quads,m,smooth)
def trace(f,a,b,n=14):
    return [f(blend(a,b,i/n)) for i in range(n+1)]
def covers(colour,shade,trim,glass,tint):
    d=Dye('Automobile '+colour)
    d.add('peinture',colour,20,.224,.438,swatch=8)
    d.add('liseré',shade,20,.262,.527,swatch=9)
    d.add('assise',trim,19,.563,.01,swatch=10,cloth=False)
    d.add('pneu','212122',19,.74,.01,cloth=False)
    d.add('grain','2a2826',19,.745,.01,cloth=False)
    d.add('carter','1a1b1d',21,.432,.283)
    d.add('épaulement','444446',21,.621,.031)
    d.add('roue','a8a6a2',21,.267,.737)
    d.add('étrier','804530',21,.439,.621)
    d.add('bande','183073',21,.436,.142)
    d.add('cristal','c4ced0',22,.221,.43,glow=('ffedc9',.343))
    d.add('stop','b70c15',23,.212,.386,glow=('ce1b0c',.151))
    d.add('rouge','810b0e',21,.194,.36)
    d.add('indication gauche','e98b29',26,.24,.397)
    d.add('indication droite','e98b29',27,.24,.397)
    for layer,color,opacity in [('verre',glass,.224),('verre foncé',tint,.436)]:
        m=mat(d.add(layer,color,24,.114,.217))
        tree=m.node_tree
        bs=tree.nodes.get('Principled BSDF')
        bs.inputs['Specular IOR Level'].default_value=.791
        bs.inputs['Coat Weight'].default_value=1.
        bs.inputs['Coat Roughness'].default_value=.073
        tr=tree.nodes.new('ShaderNodeBsdfTransparent')
        tr.location=(-217,411)
        tr.inputs[0].default_value=(.778,.819,.863,1)
        mix=tree.nodes.new('ShaderNodeMixShader')
        mix.location=(373,132);mix.inputs[0].default_value=opacity
        tree.links.new(tr.outputs[0],mix.inputs[1]);tree.links.new(bs.outputs[0],mix.inputs[2])
        tree.links.new(mix.outputs[0],tree.nodes.get('Material Output').inputs[0])
    return d

FINISH={
    'saloon':('aba9a4','85837f','594438','465462','28323b'),
    'compact':('2e404e','24333e','35383c','475563','252b34'),
    'estate':('565d65','414850','7a6852','384753','1e252b'),
    'van':('cecac2','9e998c','363738','44515d','25303c')}

def tire(d,r,tread,s,kind):
    # Lathed shoulder and bead profiles and shallow, opposed tread cuts.
    z0=r;w=tread*.5
    rr=r*(.652 if kind=='saloon' else .606 if kind=='compact' else .631 if kind=='estate' else .557)
    dark='steel · old';metal='maillechort';rubber=d['pneu']
    profile=[(-.78,rr*.974),(-.935,rr),(-1.,rr+.026),(-1.025,(rr+r)*.5),(-1.012,r-.039),
        (-.971,r-.023),(-.883,r-.011),(-.805,r-.004),(-.727,r-.001),(-.634,r),(-.537,r),(-.504,r-.005),
        (-.473,r),(-.141,r),(-.103,r-.005),(-.071,r),(.192,r),(.226,r-.006),(.265,r),(.585,r),(.617,r-.004),
        (.647,r),(.725,r-.001),(.869,r-.008),(.942,r-.019),(.993,r-.031),(1.025,(rr+r)*.5),
        (1.,rr+.026),(.935,rr),(.78,rr*.974)]
    side=[[(u*rad,w*y,v*rad) for u,v in circle(43)] for y,rad in profile]
    loft(side[::-1],rubber,False)
    for k in range(33):
        a=pi*k*2/33
        for signum in (-1,1):
            t=a+signum*.116
            rod(((r-.0082)*cos(a),signum*.861*w,(r-.0082)*sin(a)),
                ((r-.0004)*cos(t),signum*.447*w,(r-.0004)*sin(t)),.00176,d['grain'],4)
    for signum in (-1,1):
        torus((0,signum*w*1.016,0),rr+.017,.0031,d['grain'],38,5,'y')
        torus((0,signum*w*1.018,0),r-.05,.0024,d['grain'],39,5,'y')
    # Dish with chromed rim, raised tyre shoulder, balanced hub and split spokes.
    rod((0,-w*.936,0),(0,w*.936,0),rr*.972,d['carter'],37)
    torus((0,s*w*.948,0),rr*.96,.0124,d['roue'],38,6,'y')
    torus((0,s*w*.97,0),rr*.989,.0035,metal,38,5,'y')
    def hub(a,b,radius,m,n=21):
        rod((0,w*s*a,0),(0,w*s*b,0),radius,m,n)
    hub(.937,.945,rr*.691,'arête de fer',31)
    hub(.945,1.005,rr*.345,d['roue'])
    hub(1.005,1.021,rr*.182,dark)
    hub(1.021,1.034,rr*.127,d['roue'])
    for k in range(5):
        a=k*2*pi/5
        u,v=rr*.249*cos(a),rr*.249*sin(a)
        rod((u,w*s*.985,v),(u,w*s*1.016,v),.011,dark,7)
        rod((u,w*s*1.015,v),(u,w*s*1.026,v),.0064,metal,6)
    count={'saloon':5,'estate':7,'compact':4,'van':8}[kind]
    spoke_width={'saloon':.046,'compact':.061,'estate':.031,'van':.027}[kind]
    for i in range(count):
        a=2*pi*(i+.381)/count
        arms=[-.116,.116] if kind!='van' else [0]
        for j,offset in enumerate(arms):
            rows=[]
            for l,y,b in [(.29,.978,.674),(.43,1.004,.502),(.74,.988,.337),(.954,.962,.286)]:
                t=a+offset*ramp(.28,.931,l)+(.16*l if kind=='compact' else .014)
                u,v=cos(t),sin(t)
                z=spoke_width*b
                rows.append([(u*rr*l-v*q*z,s*(w*y-.0043*abs(q)),v*rr*l+u*q*z) for q in (-1,0,1)])
            for j in range(2):panel([(row[j],row[j+1]) for row in rows],d['roue'])
            seam([row[2] for row in rows],.0029,metal,4)
        if kind!='van':
            a+=pi/count
            x=rr*.533*cos(a);z=rr*.533*sin(a)
            rod((x,s*w*.937,z),(x,s*w*.95,z),.0081,'steel · old',7)
    if kind=='van':
        hub(.961,1.037,rr*.468,d['roue'])
        hub(1.034,1.048,rr*.289,dark)

class Car:
    def __init__(self,key):
        row=FLEET[key]
        self.key=key;self.van=key=='van';self.hatch=key=='compact';self.estate=key=='estate'
        self.d=covers(*FINISH[key])
        self.L=row['wheelbase'];self.A=-row['back'];self.B=row['front']
        self.H=row['height'];self.W=row['width']*.5;self.R=row['radius']
        self.T=.211 if self.van else .196 if self.hatch else .214
        self.track=self.W-self.T*.5-.036
        self.bot=.186 if self.van else .154
        # The sloping side glass closes against shared cowl and roof edges.
        # xr0 and xf0 are the foot of the C and A posts, xr1/xf1 the upper ends.
        self.xr0,self.xr1,self.xf0,self.xf1={
            'saloon':(-.319,.428,2.447,1.67),'compact':(-.544,-.251,2.269,1.519),
            'estate':(-.758,-.513,2.504,1.732),'van':(-.843,-.82,2.908,2.33)}[key]
        self.trim='maillechort'
        self.paint=self.d['peinture'];self.black='lacquer · black'
        self.rear=.924 if self.van else .862 if self.hatch else .873
        self.front=self.L-.782 if self.van else self.L-1.
        self.split=1.148 if self.van else .846 if self.hatch else .941
        self.cargo=dict(count=12,pitch=.0965,base=.729,radius=.107,x=self.A+.023,
                        length=.192,top=1.198,parcel=[self.A+.241,.114,1.198],
                        wave=dict(joint='Roll.03',centre=[self.A+.00455,.123,.729+3*.0965+.004],
                                  size=[.00122,.220,.006],range=.049,trigger=.266),
                        sled=[self.A+.537,.014,.939]) if self.van else None
    def width(self,x):
        a=(x-self.A);b=(self.B-x)
        rear=.278 if self.van else .314
        taper=.147 if self.van else .211
        # Broad shoulders at the axles, narrower rocker below the doors.
        return self.W*(1.-taper*(max(0.,1-a/rear)**2.4)-.21*max(0.,1-b/.462)**2.4
            -.016*sin(pi*max(.0,min(x/self.L,1)))**2 -.023*ramp(self.L+.21,self.B,x))
    def belt(self,x):
        # Continuous deck profile from bumper to bumper.
        a,b=self.A,self.B
        if self.van:
            return 1.116-.064*ramp(1.77,2.788,x)-.238*ramp(2.84,b+.103,x)-.056*ramp(a+.16,a,x)
        bonus=.086 if self.estate else .061 if self.hatch else 0
        return (.944+bonus-.092*ramp(-.021,self.xf0,x)-.048*ramp(a+.26,a,x)
            -.128*ramp(self.xf0+.253,b+.092,x)-.017*ramp(self.xf0,b,x))
    def deck(self,x,u):
        # Camber over the bonnet and the subtle raised ribs over the fenders.
        z=self.belt(x);y=self.width(x)*u*.926
        t=abs(u)
        crown=.041*(1.-t*t)-.012*t**9
        if x>self.xf0:crown+=(.016*exp(-((t-.711)/.111)**2))*(1.-ramp(self.B-.238,self.B,x))
        return x,y,z+crown
    def side(self,x,z,s,out=0.):
        w=self.width(x)
        t=(z-self.bot)/max(.2,self.belt(x)-.012-self.bot)
        p=flin(t,[(0,.906),(.057,.941),(.118,.962),(.19,.984),(.288,.985),
            (.475,.991),(.721,1.),(.782,1.),(.794,.992),(.827,.991),(.874,.989),(.938,.973),(.974,.953),(1.,.926)])
        if s<0:y=-(w*p+out)
        else:y=w*p+out
        return (x,y,z)
    def roof(self,x,u):
        w=(.881 if self.van else .787 if self.estate else .764)*self.W
        a=self.xr1;b=self.xf1
        f=1-.072*max(0.,1.-(x-a)/.33)**1.9-.062*max(0.,1.-(b-x)/.304)**1.9
        height=self.H-(.029 if self.van else .055)*u*u-.017*u**8
        height-=.034*(1.-ramp(a,a+.316,x))+.023*ramp(b-.307,b,x)
        return x,u*f*w,height
    def pillar(self,t,front):
        base,top=(self.xf0,self.xf1) if front else (self.xr0,self.xr1)
        a=self.deck(base,1.)
        b=self.roof(top,1.)
        # Round into the roof panel and bow slightly out around the cabin.
        u=t+.041*sin(t*pi)
        xy=blend(base,top,t)+(.034 if front else -.031)*sin(pi*t)
        if not front and self.van:xy-=.014*sin(t*pi)
        return xy,blend(a[1],b[1],t)+.037*sin(pi*t),blend(a[2],b[2],u)
    def sidewin(self,t,h,s,out=0.):
        # A Coons patch matches all four edges without a splice at the post.
        x0=blend(self.xr0,self.xf0,t);x1=blend(self.xr1,self.xf1,t)
        p0=self.deck(x0,1.);p1=self.roof(x1,1.)
        p=[blend(p0[k],p1[k],h) for k in range(3)]
        for front in (False,True):
            a=self.pillar(h,front);b=self.pillar(0.,front);c=self.pillar(1.,front)
            for k in range(3):p[k]+=(a[k]-blend(b[k],c[k],h))*(t if front else 1.-t)
        p[1]=(p[1]+out)*s
        return tuple(p)
    def endglass(self,u,h,front,out=0.):
        d=1. if front else -1.
        r=1-u*u
        base=self.xf0 if front else self.xr0
        top=self.xf1 if front else self.xr1
        tail=.061 if self.van or (not front and self.estate) else .107
        foot=self.deck(base+d*tail*r,u)
        up=self.roof(top+d*.051*r,u)
        post=self.pillar(h,front)
        a,b=self.pillar(0.,front),self.pillar(1.,front)
        delta=[post[k]-blend(a[k],b[k],h) for k in range(3)]
        return (blend(foot[0],up[0],h)+delta[0]+d*(out+.035*sin(h*pi)*r),
            blend(foot[1],up[1],h)+delta[1]*u,blend(foot[2],up[2],h)+delta[2]+out*.6)
    def arch(self,x):
        r=self.R+.049
        d=min(abs(x),abs(x-self.L))
        if d>r+.001:return self.bot
        return max(self.bot,self.R+sqrt(max(0,r*r-d*d)))
    def side_shell(self,s,o):
        r=self.R+.049
        X=set(np.linspace(self.A,self.B,61))
        for x in (0,self.L):
            X.update(x+r*cos(pi*j/27) for j in range(28))
            X.update((x-r-.0017,x+r+.0017))
        X.update(self.A+x for x in (.023,.062,.105))
        X.update(self.B-x for x in (.021,.063,.133))
        jamb=min(self.xf0-.069,self.L-self.R-.124)
        if s>0:X.update([self.split,jamb])
        X=sorted(X)
        levels=[0,.057,.118,.19,.288,.475,.721,.782,.794,.827,.874,.938,.974,1.]
        vertices=[];faces=[];moving=[]
        for i,x in enumerate(X):
            d=self.arch(x);h=self.belt(x)-.012
            # Map side profile knots above the opening so the continuous
            # shoulder crease doesn't bend down toward the wheel.
            knots=levels[:]
            for j,k in enumerate(knots):
                z=blend(self.bot,h,k)
                if z<d+.031:z=d+(h-d)*.035*(j/len(knots))
                if j==0:z=d
                xx=x
                if s>0:
                    # Follow the shoulder at the top, then the wheel arch at
                    # the bottom, all the way to the driver sill.
                    t=(x-self.split)/(jamb-self.split) if x<=jamb else (self.L+r-x)/(self.L+r-jamb)
                    dFront=max(0,t)*ramp(.683,1,k)*(self.xf0-.069-jamb)
                    xx+=dFront
                    z+=(self.belt(xx)-self.belt(x))*k
                vertices.append(self.side(xx,z,s))
                if i*j:
                    n=len(vertices)-1;row=len(knots)
                    q=(n-row-1,n-1,n,n-row)
                    if s>0 and x>self.split and x<=jamb and j>2:moving.append(q[::-1])
                    else:faces.append(q if s<0 else q[::-1])
        def group(faces):
            sub=sorted(set(q for poly in faces for q in poly))
            table={q:j for j,q in enumerate(sub)}
            mesh([vertices[i] for i in sub],[tuple(table[q] for q in face) for face in faces],self.paint,True)
        group(faces)
        if moving:
            with o.group('DriverDoor'):
                group(moving)
                # The reveal follows the split in the pressed sheet. A
                # dark inner card, pocket, latch and grip are visible on exit.
                boundary={}
                for f in moving:
                    for e in zip(f,f[1:]+f[:1]):
                        if e[::-1] in boundary:del boundary[e[::-1]]
                        else:boundary[e]=True
                def inner(p):return (p[0],p[1]-.073,p[2])
                for i,j in boundary:
                    a,b=vertices[i],vertices[j]
                    quad(a,b,inner(b),inner(a),self.d['carter'])
                used=sorted(set(i for f in moving for i in f))
                nums={n:i for i,n in enumerate(used)}
                mesh([inner(vertices[i]) for i in used],[tuple(nums[i] for i in reversed(f)) for f in moving],self.d['épaulement'],True)
                with local(((jamb+self.split)*.5,self.W-.11,self.bot+.313)):
                    oval((0,-.013,.11),(.739,.071,.091),self.d['carter'],.523,19,6)
                    oval((-.024,-.045,.123),(.591,.047,.061),self.d['liseré'],.571,19,6)
                    oval((-.02,-.015,-.069),(.796,.038,.137),self.d['carter'],.497,18,6)
                    oval((.224,-.032,.251),(.183,.017,.068),self.d['carter'],.444,15,7)
                    oval((.213,-.047,.25),(.127,.017,.025),self.trim,.517,16,6)
        rim=[(x,self.arch(x)) for x in X]
        panel([(self.side(x,z,s),self.side(x,z,s,-.163)) for x,z in rim],self.d['carter'])
        for center in (0.,self.L):
            q=[(-r-.002,self.bot),(-r,self.R)]+[(-r*cos(j*pi/30),self.R+r*sin(j*pi/30))
                for j in range(1,30)]+[(r,self.R),(r+.002,self.bot)]
            pts=[self.side(x+center,z,s,.001) for x,z in q]
            seam(pts,.0128,self.paint if not self.van else self.d['épaulement'],7)
            seam([self.side(center+x,z,s,-.012) for x,z in q],.0091,self.d['carter'],6)
        rocker=trace(lambda x:self.side(x,self.bot+.048,s,.017),r+.004,self.L-r-.004)
        seam(rocker,.019,self.d['liseré'] if not self.van else self.d['carter'],7)
        seam([tuple(Vector(v)+Vector((0,.012*s,.016))) for v in rocker],.0067,self.trim,6)
        if self.van:
            l=trace(lambda x:self.side(x,.546,s,.011),r+.017,self.L-r-.017)
            if s<0:seam(l,.039,self.d['épaulement'],8)
            else:
                seam(trace(lambda x:self.side(x,.546,s,.011),r+.017,self.split,9),.039,self.d['épaulement'],8)
                with o.group('DriverDoor'):seam(trace(lambda x:self.side(x,.546,s,.011),self.split,jamb,14),.039,self.d['épaulement'],8)
    def enddeck(self,front):
        outer=self.B if front else self.A
        def deck(u,t):
            w=u*2.-1
            base=self.endglass(w,0,front)
            return self.deck(blend(base[0],outer,t),w)
        loading=self.van and not front
        if loading:
            for a,b in [(0,.082),(.918,1)]:
                patch(lambda u,t:deck(blend(a,b,u),t),self.paint,5,6,front)
        else:patch(deck,self.paint,34,21,front)
        # Width at the end follows the bumper skin. Die-cut window surrounds
        # and lamp pockets are mounted into this surface.
        def end(u,t):
            y=(u*2.-1)
            a=self.deck(outer,y)
            z=blend(self.bot,a[2],t)
            taper=self.side(outer,z,1)[1]
            return outer,y*taper,z
        if loading:
            # The central rear aperture opens directly onto the parcel shelf.
            # Only the pressed corners and the sill remain rigid.
            base=self.cargo['base']
            def low(u,t):
                x,y,z=end(u,t)
                return x,y,blend(self.bot,base,t)
            patch(low,self.paint,20,9,True)
            for s in (-1,1):
                def apron(u,t):
                    p=end(u*.08 if s<0 else 1.-u*.08,t)
                    return (p[0],p[1],blend(base,self.deck(outer,s*(1.-u*.16))[2],t))
                patch(apron,self.paint,5,9,s<0)
        else:patch(end,self.paint,20,19,not front)
        key=self.key;d=self.d
        dir=1 if front else -1
        if front:
            for s in (-1,1):
                ph=trace(lambda t:deck(.5+.41*s,t),0.,.989,20)
                seam(ph,.0049,d['carter'],5)
                edge=[(x,y,z+.004) for x,y,z in ph]
                seam(edge,.0029,d['liseré'],5)
        elif not loading:
            seam(trace(lambda a:deck(a,.852),.159,.841,14),.0041,d['carter'],6)

    def cabin(self,o):
        d=self.d
        paint=self.paint
        trim=self.trim
        black=self.black
        def lid(q,t):
            u=q*2-1
            return self.roof(blend(self.endglass(u,1,False)[0],self.endglass(u,1,True)[0],t),u)
        patch(lid,paint,26,27,True)
        if self.key in ('saloon','compact'):
            # Tinted panoramic roof, recessed weather strip and chrome lip.
            x0=self.xr1+.18;x1=self.xf1-.213
            def cloud(q,t,extra=.007):
                u=(q*2.-1)*.779
                x=blend(x0+.039*u*u,x1-.049*u*u,t)
                pt=self.roof(x,u)
                return (x,pt[1],pt[2]+extra)
            patch(cloud,d['carter'],15,15,True)
            patch(lambda q,t:cloud(q,t,.011),d['verre foncé'],16,16,True)
            for s in (0,1):
                seam(trace(lambda t:cloud(s,t,.012),0.,1.,14),.0064,black,5)
                seam(trace(lambda q:cloud(q,s,.012),0.,1.,16),.0064,black,5)
            if self.hatch:seam(trace(lambda q:cloud(q,.478,.013),0.,1.),.0091,d['carter'])
        if self.van:
            for i in range(-3,4):
                rib=trace(lambda t:lid(.5+i*.114,t),.088,.923,23)
                seam(rib,.0097,d['liseré'],7)
                seam([(x,y,z+.004) for x,y,z in rib],.0096,paint,7)
        for end in (False,True):
            window=d['verre'] if end else d['verre foncé']
            def windshield(v,h,tplus=0):
                return self.endglass(v*2.-1,h,end,tplus)
            bands=[(0,.044,black),(.044,.951,window),(.951,1.,black)]
            if self.van and not end:
                bands=[]
                for a,b in [(0,.083),(.917,1.)]:
                    patch(lambda u,h:windshield(blend(a,b,u),h),paint,5,12,True)
                patch(lambda u,h:windshield(u,blend(.922,1.,h)),paint,22,3,True)
            for lo,hi,m in bands:
                patch(lambda u,h:windshield(u,blend(lo,hi,h)),m,22,12 if hi-lo>.2 else 1,not end)
            for u in (0.,1.):
                post=trace(lambda t:windshield(u,t),0.,1.,14)
                seam(post,.038 if end else (.066 if self.hatch else .053),paint,9)
            for t in ((1.,) if self.van and not end else (0.,1.)):
                seam(trace(lambda u:windshield(u,t),0.,1.,18),.0137,paint if t==1. else d['carter'],7)
            if end:
                # The wiper arms hinge on the scuttle, below the line of sight.
                bd=windshield(.5,.947,.012)
                oval(bd,(.071,.153,.064),d['carter'],.534,13,5)
                for u,v in ((.538,.07),(.897,.428)):
                    seam([windshield(u,.029,.017),windshield(blend(u,v,.276),.068,.019),
                        windshield(blend(u,v,.531),.089,.018)],.0092,'steel · old')
                    seam(trace(lambda t:windshield(t,blend(.158,.069,(t-v)/(u-v)),.014),v,u-.04,12),.0093,black)
            elif not self.van:
                for j in range(9):seam(trace(lambda u:windshield(u,.191+.075*j,.0026),.055,.945,17),.00104,d['épaulement'],4)
                if self.hatch or self.estate:
                    seam(trace(lambda u:windshield(u,.181-.189*(u-.5),.016),.171,.525),.0082,d['carter'])
                    box(windshield(.504,.079,.011),(.047,.079,.032),black)
                # Rear lamp strip at the trailing roof edge.
                if self.hatch or self.estate:
                    seam(trace(lambda u:windshield(u,.946,.059),.304,.696,15),.0154,d['stop'],7)
                    seam(trace(lambda u:windshield(u,.984,.058),.034,.966),.0371,paint,8)
                else:
                    seam(trace(lambda u:windshield(u,.079,.002),.38,.62,11),.0141,d['stop'],7)
            else:self.cassette(o)
        for s in (-1,1):
            sill0=self.xr0;sill1=self.xf0
            left=(self.split-sill0)/(sill1-sill0)
            upper=(self.split-self.xr1)/(self.xf1-self.xr1)
            pillarBias=.022 if s>0 else .015
            # Lower and upper locations of each door pillar are independent.
            post=(left,upper)
            bands=[]
            def run(x,y,m):bands.append((x,y,m))
            def shift(a,dx):return (a[0]+dx,a[1]+dx)
            if self.van:
                run((0.,0.),shift(post,-.014),paint)
            else:
                q0=(.039,.021) if self.hatch or self.estate else (.089,.122)
                quarter=(.156,.128) if self.estate else (.207,.137)
                run((0.,0.),q0,paint)
                run(q0,quarter,d['verre foncé'])
                run(quarter,shift(quarter,.018),d['carter'])
                run(shift(quarter,.018),shift(post,-.021),d['verre'])
            run(shift(post,-.014 if self.van else -.021),shift(post,pillarBias),black if not self.van else paint)
            run(shift(post,pillarBias),(.966,.942),d['verre'])
            run((.966,.942),(1.,1.),paint)
            for start,end,m in bands:
                def line(t,h,lift=0):
                    q=blend(blend(start[0],start[1],h),blend(end[0],end[1],h),t)
                    return self.sidewin(q,h,s,lift)
                leaf=s>0 and start[0]>=left-.01 and end[0]<=.967
                with o.group('DriverDoor' if leaf else 'Root'):
                    patch(line,m,12 if abs(end[0]-start[0])>.043 else 2,12,s>0)
                    if m not in (paint,black):
                        for t in (0.,1.):
                            seal=trace(lambda h:line(t,h,.003),.011,.984)
                            seam(seal,.0096,black,6)
            # Window surrounds, door shut lines, painted shoulders and rails.
            for h in (0.,1.):
                for lo,hi,part in ([(0.,left,'Root'),(left,.966,'DriverDoor'),(.966,1.,'Root')] if s>0 and h<.5 else [(0.,1.,'Root')]):
                    with o.group(part):seam(trace(lambda t:self.sidewin(t,h,s,.0),lo,hi,max(3,int((hi-lo)*32))),.029,paint,9)
                if not (self.van and h==1.):
                    start=post[0] if self.van else .028
                    for lo,hi,part in ([(start,left,'Root'),(left,.966,'DriverDoor'),(.966,.981,'Root')] if s>0 else [(start,.981,'Root')]):
                        if hi-lo<.005:continue
                        with o.group(part):
                            dr=trace(lambda t:self.sidewin(t,h*.91+.044,s,.007),lo,hi,max(3,int(29*(hi-lo))))
                            seam(dr,.0142,black)
                            if not self.van:seam([(x,y+.011*s,z) for x,y,z in dr],.0068,trim,6)
            if self.estate:
                rail=[(x,y,z+.082) for x,y,z in trace(lambda t:lid(.5+.41*s,t),.054,.94,24)]
                seam(rail,.0216,trim,8)
                for j in (0,len(rail)-1,10):
                    x,y,z=rail[j]
                    oval((x,y,z-.038),(.119,.053,.098),d['carter'],.534,11,5)
            if self.van:
                for h in (.142,.872):
                    seam(trace(lambda t:self.sidewin(t,h,s,.01),.035,left-.064,16),.0075,d['liseré'])
                for t in (.035,left-.064):seam(trace(lambda h:self.sidewin(t,h,s,.007),.142,.872),.0065,d['liseré'])
                seam(trace(lambda t:self.sidewin(t,.061,s,.011),.033,left-.073,15),.0123,d['épaulement'])
            self.doors(s,left,o)
        # Roof aerial and soft rubber boot.
        at=lid(.5,.064)
        oval((at[0],at[1],at[2]+.012),(.136,.071,.036),d['carter'],.66,11,5)
        if self.key=='saloon':
            oval((at[0]+.018,at[1],at[2]+.026),(.086,.042,.053),paint,.615,12,6)
        else:
            rod((at[0],at[1],at[2]+.012),(at[0]-.149,at[1],at[2]+.141),.0042,d['carter'],7,.0022)
    def doors(self,s,left,o):
        d=self.d;black=d['carter'];m=self.paint
        rearline=blend(self.xr0,self.xf0,.156 if self.estate else .207)
        frontline=self.xf0-.069
        center=self.split
        for i,x in enumerate((rearline,center,frontline)):
            if self.van and i==0:continue
            base=max(self.arch(x),self.bot+.082)
            if i==0:
                x=max(x,.018)
                end=self.R+.117
                top=self.belt(x)-.02
                sh=[(x,top),(x+.012,top-.079),(x+.026,self.R+.461),
                    (max(.298,x+.057),self.R+.362),(.402,self.R+.187),(end,self.bot+.147),(end+.052,self.bot+.081)]
            else:
                end=center if i==1 else min(frontline-.058,self.L-self.R-.124)
                top=self.belt(x)-.012
                sh=[(x,top),(x,top-.19),(end+.028,.549),(end,.358),(end-.018,self.bot+.092)]
            pts=[self.side(x,z,s,.0051) for x,z in catmull(sh,3)]
            seam(pts,.0047,black,6)
        seam(trace(lambda x:self.side(x,self.bot+.092,s,.0051),self.R+.168,self.L-self.R-.119,21),.0043,black,5)
        # Handle cup, push switch, folding mirrors, repeater.
        for i in range(2):
            x=self.split+.204 if i else (.39 if self.estate else .449)
            if self.van and i==0:x=self.split-.149
            z=self.belt(x)-.157
            a=self.side(x,z,s)
            with o.group('DriverDoor' if s>0 and i==1 else 'Root'),local(a):
                oval((0,.003*s,0),(.181,.024,.059),d['liseré'],.652,12,6)
                oval((0,.018*s,.008),(.149,.026,.024),m if not self.van else black,.486,12,5)
                if not self.van:
                    rod((.052,s*.031,.008),(.052,s*.034,.008),.0067,self.trim,8)
        x=self.xf0-.229
        mount=self.sidewin(.921,.101,s,.006)
        a,b,c=mount
        side=.161 if self.van else .121
        with o.group('DriverDoor' if s>0 else 'Root'):
            seam([mount,(a+.016,b+.058*s,c+.013),(a+.039,b+.137*s,c+.066)],.027,d['carter'],8)
        with o.group('DriverDoor' if s>0 else 'Root'),local((a+.018,b+s*side,c+.084),-.159*s):
            if self.van:
                oval((0,0,0),(.119,.176,.263),black,.491,14,7)
                oval((-.058,0,.017),(.016,.148,.173),d['verre foncé'],.489,13,5)
                oval((-.059,0,-.099),(.016,.148,.041),d['verre'],.436,11,4)
            else:
                oval((0,0,0),(.134,.197,.119),black,.555,15,7)
                oval((.019,0,.012),(.116,.203,.107),m,.65,15,7)
                oval((-.062,0,0),(.022,.174,.095),d['verre foncé'],.62,13,7)
            seam([(.064,0,-.006),(.049,.074*s,-.006),(.008,.1*s,-.006)],
                 .0073,d['indication gauche' if s>0 else 'indication droite'])
        if s<0 and not self.van:
            x=self.A+.457
            z=self.belt(x)-.207
            seam([self.side(x+.071*a,z+.066*b,s,.004) for a,b in circle(17)],.0039,d['liseré'],5,True)

    def plates(self,pos,front):
        # Fictional plates, drawn as narrow embossed strokes. No fonts.
        letters={
            'A':'000811240421','B':'002002212200','C':'20000222','D':'000212211000',
            'E':'20000222990121','F':'200002990121','L':'000222','P':'020000202101',
            'S':'200001212202','H':'0002992022990121','M':'0200112022',
            '1':'011012','2':'002021010222','3':'00202202990121','4':'000121992022',
            '5':'200001212202','6':'200002222101','7':'002012','8':'0002222000990121',
            '9':'2120000199012199202202','0':'0002222000','-':'0121'}
        letters['A']='0201102122990121'
        letters['B']='000222210199002021'
        code={'compact':'EA-524-PL','saloon':'FL-037-DS','estate':'EC-419-PH','van':'EM-186-CC'}[self.key]
        d=self.d
        with local(pos,0 if front else pi):
            oval((0,0,0),(.022,.548,.129),d['carter'],.317,12,4)
            box((.012,0,0),(.009,.514,.108),'#edeae1')
            for s in (-1,1):
                box((.018,.233*s,0),(.004,.045,.107),d['bande'])
                box((.021,.233*s,-.022),(.002,.016,.018),'toile · écru')
                for i in range(6):
                    a=i*pi/3
                    ell((.021,.233*s+.011*cos(a),.024+.011*sin(a)),.0021,'cuivre jaune',4,3)
            for i,ch in enumerate(code):
                glyph=letters[ch]
                for seg in glyph.split('99'):
                    pts=[(.018,(i-4)*.0451+(int(seg[j])-1)*.014,.033-int(seg[j+1])*.033)
                         for j in range(0,len(seg)-1,2)]
                    if len(pts)>1:seam(pts,.0049,d['carter'],5)
    def fascia(self,front):
        x=self.B if front else self.A
        sgn=1 if front else -1
        H=self.belt(x);w=self.width(x)
        trim=self.trim;d=self.d;black=d['carter'];m=self.paint
        van=self.van
        def pos(a,b,c):return (x+a*sgn,b,c)
        # Elastomer rub strip and the narrow return toward each wheel.
        z=.31 if front else .352
        oval(pos(-.012,0,z),(.125,w*1.935,.139),black if van else m,.498,24,7)
        oval(pos(.004,0,.228),(.089,w*1.821,.084),d['épaulement'] if van else d['liseré'],.565,23,6)
        for s in (-1,1):
            line=trace(lambda xx:self.side(xx,z,s,.0),x,x-.311*sgn,11)
            seam(line,.032,black if van else m,8)
            seam([(a,b,c+.035) for a,b,c in line],.0057,d['liseré'],5)
        if front:
            # Fine louvers and inset fog lamps in the lower intake.
            h=.442 if van else .431
            W=.971 if van else .774 if self.hatch else .886
            oval(pos(.014,0,h),(.086,W,.263 if van else .234),black,.402,23,8)
            for i in range(5):
                oval(pos(.058,0,h-.078+.037*i),(.017,W*(.964-.016*(i-2)**2),.016),
                    d['épaulement'],.419,11,4)
            if self.hatch:
                oval(pos(.014,0,h+.183),(.066,.961,.126),black,.69,17,7)
                rod(pos(.053,-.46,h+.181),pos(.053,.46,h+.181),.013,trim,8)
            else:
                oval(pos(.006,0,h+.183),(.061,.843,.154),black,.531,21,6)
                for j in range(3):
                    rod(pos(.041,-.396,h+.132+j*.047),pos(.041,.396,h+.132+j*.047),.0087 if j!=2 else .011,trim,7)
                oval(pos(.048,0,h+.178),(.049,.091,.081),d['liseré'],.761,12,6)
            self.plates(pos(.062,0,h+.007),True)
            for s in (-1,1):
                u=.561 if van else .513
                oval(pos(.024,u*s,z+.021),(.077,.197,.133),black,.585,13,6)
                rod(pos(.047,u*s,z+.029),pos(.074,u*s,z+.029),.043,trim,14)
                rod(pos(.068,u*s,z+.029),pos(.079,u*s,z+.029),.036,d['cristal'],14)
        else:
            zp=.512 if van else .588 if self.estate else .556
            oval(pos(.003,0,zp),(.061,.721,.186),d['liseré'],.554,21,8)
            self.plates(pos(.034,0,zp),False)
            box(pos(.032,0,zp+.113),(.017,.43,.014),trim)
            seam([pos(.013,-.378,zp-.135),pos(.013,.378,zp-.135)],.0046,d['carter'],6)
            oval(pos(.019,0,zp+.182),(.032,.086,.057),trim,.594,11,6)
            if van:
                for s in (-1,1):box(pos(.02,s*.639,.752),(.067,.098,.064),m)
            else:
                z=H-.113
                line=trace(lambda u:pos(.005,u,z+.017*(u/.546)**2),-.486,.486,21)
                seam(line,.0064,d['liseré'])
                seam([(a-.004,b,c+.019) for a,b,c in line],.0078,trim)
            for s in (-1,1):
                oval(pos(.042,s*.512,.346),(.024,.146,.039),d['rouge'],.551,12,5)
            if not self.hatch:
                for s in ((-1,1) if self.key=='saloon' else (1,)):
                    rod(pos(-.141,s*.43,.182),pos(.029,s*.43,.182),.042,trim,14)
                    rod(pos(.028,s*.43,.182),pos(.034,s*.43,.182),.034,'lacquer · black',14)
        for s in (-1,1):
            signal=d['indication gauche' if s>0 else 'indication droite']
            if van and not front:
                with local((x-.017,.738*s,1.214)):
                    oval((0,0,0),(.127,.131,.743),d['rouge'],.408,14,8)
                    for i in (-1,0,1):
                        oval((-.051,0,.208*i),(.051,.114,.174),[signal,d['stop'],d['cristal']][i+1],.464,11,6)
                continue
            # Swept assemblies turn the corner onto the fender.
            z=.663 if front else .785
            if van:z=.728
            if not front and (self.estate or self.hatch):z+=.055
            height=.163 if van or self.hatch else .124
            lamp=d['cristal'] if front else d['stop']
            housing=black if front else d['rouge']
            edge=trim if front else d['rouge']
            width=self.side(x,z,s)[1]*s
            ys=np.linspace(.364,width-.002,8)
            opening=[pos(0,u*s,z-.027+.031*j/7) for j,u in enumerate(ys)]
            opening+= [self.side(x-sgn*b,z+.005+.063*b/.381,s) for b in [.011,.032,.066,.104,.167,.246,.32,.383,.442]]
            # Recessed wraparound optics. Only the convex lens is proud of the
            # bodywork. The LED strip follows the lens instead of the bumper.
            lens=[]
            for j,(px,y,c) in enumerate(opening):
                a=min(j+1,len(opening)-1);b=max(j-1,0)
                edge=(Vector(opening[a])-Vector(opening[b])).normalized()
                norm=Vector((sgn*s*edge.y,-sgn*s*edge.x,0)).normalized()
                rad=(.068 if van else .061 if self.hatch else .049)
                if front:rad*=1.067
                rad*=flin(j/16,[(0.,.333),(.064,.656),(.25,.934),(.46,1.),(.75,.876),(.92,.6),(1.,.017)])
                h=c-(.019 if front else .011)
                if j>=7:h-=.011
                lens.append((Vector((px,y,h)),norm,rad))
            def at(i,v,k):
                p,n,r=lens[i]
                d=(.004+(.009+.011*(1.-v*v)+k)*min(1,r/.022))
                return tuple(p+n*d+Vector((0.,0.,r*v)))
            for side in (-1,1):
                line=[at(i,side,.001) for i in range(len(lens))]
                seam(line,.0051,black,6)
            for low,high,material in [(-1.,-.894,black),(-.894,-.565,trim if front else d['stop']),
                   (-.565,-.412,black if front else d['rouge']),(-.414,.35,d['épaulement'] if front else d['rouge']),
                   (.35,.658,d['cristal'] if front else d['stop']),(.658,.96,housing),(.96,1.,black)]:
                panel([(at(j,low,0),at(j,high,0)) for j in range(len(lens))],material)
            seam([at(j,.083,.002) for j in range(10,15)],.0097,signal,6)
            if front:
                for j in (3,5):
                    a,b,c=at(j,.011,.003)
                    torus((a,b,c),.0259,.004,trim,14,5,'x')
                    ell((a,b,c),(.007,.023,.023),lamp,14,6)
            if not front:
                seam([at(j,.021,.003) for j in range(1,7)],.0073,trim,6)
                for j in range(8,14):
                    seam([at(j,v,.004) for v in (-.632,.57)],.0037,d['stop'],5)
    def cassette(self,o):
        """Refrigerated cargo bay, sprung aluminium shutter and parcel sled."""
        c=self.cargo;d=self.d;m=self.paint;e=d['épaulement']
        x=c['x'];z=c['base'];w=.574
        h=c['pitch'];n=c['count'];u=z+h*n
        # A boxed return seals the gap from the flat roller track to the
        # pressed corners, tail lamp and curved roof of the original van.
        for s in (-1,1):
            box((x+.073,s*.646,(z+u)*.5),(.171,.155,u-z+.012),m)
            box((x-.017,s*.58,(z+u)*.5),(.034,.031,u-z),d['carter'])
            box((x-.036,s*.598,(z+u)*.5),(.011,.013,u-z),self.trim)
            box((x+.881,s*.602,1.385),(1.603,.057,1.048),e)
            for k in range(5):
                oval((x-.024,s*.632,z+.113+k*.212),(.014,.019,.019),self.trim,.56,9,4)
        box((x+.089,0,u+.071),(.261,1.343,.142),m)
        box((x-.052,0,u+.078),(.032,.495,.046),d['stop'])
        box((x+.051,0,z-.023),(.161,1.161,.046),e)
        # A tray slides towards the courier only after the shutter is clear.
        box((x+.961,0,.812),(1.781,1.179,.081),d['carter'])
        for s in (-1,1):
            box((x+.831,s*.371,.914),(1.511,.063,.071),self.trim)
        with o.group('Cargo.Sled'):
            with local(c['sled']):
                box((0.,0.,0.),(.938,1.054,.031),e)
                for j in range(17):
                    y=.0595*(j-8)
                    box((0.,y,.017),(.933,.019,.004),self.trim)
                for s in (-1,1):
                    box((0.,s*.52,.056),(.938,.016,.083),d['liseré'])
                box((-.468,0.,-.027),(.026,1.048,.053),d['carter'])
                for s in (-1,1):box((-.484,s*.433,-.027),(.011,.107,.026),d['cristal'])
        for k in range(n):
            with o.group(f'Roll.{k:02}'),local((x,0,z+h*(k+.5))):
                box((.001,0,0),(.025,w*2,h-.002),m)
                box((-.012,0,-.5*h+.004),(.012,w*2,.008),d['liseré'])
                box((-.013,0,.013),(.003,w*2,.003),self.trim)
                if k==3:
                    # Three near-field receivers in smoked polycarbonate.
                    # The powered return is automatic once the tray is in.
                    pad=c['wave']
                    Z=-.5*h+.004
                    box((-.01845,.123,Z),pad['size'],d['carter'])
                    for Y in (.035,.123,.211):
                        box((-.01911,Y,Z),(.00043,.012,.0041),d['épaulement'])
                        box((-.01932,Y+.003,Z),(.0002,.0027,.0025),d['cristal'])
                    for r in (.009,.017,.025):
                        seam([(-.01185,.123+sin(a)*r,-.037+cos(a)*r)
                              for a in [-1.+k*.166667 for k in range(13)]],.00098,d['carter'],4)
                    oval((-.012,.123,-.034),(.0032,.0052,.0042),d['carter'],.9,8,4)
                if k==0:
                    box((-.016,0,0),(.017,.393,.045),d['carter'])
                    box((-.029,0,.003),(.019,.317,.011),self.trim)
        # Wrapped secondary crates remain secured against the forward wall.
        for j in range(2):
            for s in (-1,1):
                y=s*.268
                box((.525,y,1.102+.347*j),(.589,.482,.328),d['carter'])
                for i in range(4):
                    box((.228,y,.989+.073*i+.347*j),(.011,.492,.027),e)
                box((.216,y,1.081+.347*j),(.009,.151,.069),'toile · écru')
        for s in (-1,1):box((.174,s*.367,1.313),(.025,.034,.834),d['bande'])
    def interior(self,o):
        d=self.d;black=d['carter'];seat=d['assise']
        # A continuous opaque liner keeps light out of the wheel wells.
        # The pan sits below the driver's heels. The old styling insert had
        # no lower limbs, and its opaque base occupied the whole footwell.
        deck=.274 if self.van else .203
        box(((self.B+self.A)*.5,0,deck),(self.B-self.A-.293,self.W*1.392,.111),black)
        for x in (0,self.L):
            rod((x,-self.track,.319),(x,self.track,.319),.065,black,13)
            for s in (-1,1):
                y=s*self.track
                rod((x,.504*s,self.R),(x,y,.353),.035,black,11)
                radius=self.R+.04
                # A pressed liner follows the arch only as far as the
                # rocker. The chord also closes the sill from oblique views.
                limit=acos((self.bot+.009-self.R)/radius)
                lip=[(x+radius*sin(a),self.R+radius*cos(a)) for a in
                     (-limit+j*limit/14 for j in range(29))]
                n=len(lip)
                v=[(u,s*(self.track-w),h) for w in (.179,.117) for u,h in lip]
                fs=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
                fs+=[tuple(reversed(range(n))),tuple(range(n,2*n))]
                mesh(v,[f[::-1] if s<0 else f for f in fs],black,False)
        # Shelf, tunnel and dashboard with a softly rounded binnacle.
        cx=self.front
        y0=self.W*.431
        deck=.553 if self.van else .331
        rear_x=.24 if not self.van else .522
        if not self.van:
            oval((-.016,0,.83),(.998,1.446,.123),black,.282,21,6)
            oval((rear_x,0,.556),(.496,1.377,.168),seat,.429,19,6)
            with local((rear_x-.161,0,.769),0,0,-.214):
                oval((0,0,0),(.171,1.461,.491),seat,.454,21,7)
                for s in (-1,1):
                    oval((.0,y0*s,.287),(.158,.273,.171),seat,.546,14,7)
        else:
            box((.98,0,1.267),(.134,1.564,1.507),d['épaulement'])
            box((.126,0,.713),(1.54,1.34,.063),black)
            for s in (-1,1):box((0,s*.668,.801),(.984,.251,.196),black)
            for j in range(5):box((1.056,.29*(j-2),1.532),(.028,.116,.649),d['liseré'])
        dash=self.xf0-.146
        h=deck+.464
        oval((dash,0,h),(.493,self.W*1.662,.214),black,.398,24,8)
        oval((dash-.121,y0,h+.062),(.261,.541,.184),d['épaulement'],.569,14,7)
        oval((dash-.192,0,h+.083),(.108,.214,.153),black,.363,11,5)
        oval((dash-.244,0,h+.092),(.022,.196,.112),'#233439',.411,11,5)
        oval((cx+.137,0,deck+.264),(.665,.269,.253),d['épaulement'],.414,17,6)
        oval((cx+.125,0,deck+.396),(.174,.238,.051),seat,.489,13,6)
        for s in (-1,1):
            y=s*y0
            oval((cx+.153,y,deck+.086),(.537,.512,.171),seat,.487,16,6)
            with local((cx-.092,y,deck+.413),0,0,-.263):
                oval((0,0,0),(.153,.524,.614),seat,.512,17,8)
                for u in (-1,1):
                    oval((.062,u*.189,.0),(.129,.13,.456),seat,.651,12,6)
                    cyl((0,u*.068,.327),.008,.141,self.trim,8)
                oval((-.008,0,.419),(.153,.282,.206),seat,.547,14,7)
            oval((cx+.071,y,deck+.181),(.437,.382,.047),seat,.493,15,7)
        wc=(cx+.451,y0,deck+.498)
        with local(wc,0,0,-.314):
            torus((0,0,0),.166,.021,'silk · black',22,7,'x')
            rod((0,0,0),(.212,0,0),.041,black,11)
            oval((0,0,0),(.079,.139,.144),black,.548,11,6)
            for a in (0,pi,-pi*.5):rod((0,0,0),(0,.164*cos(a),.164*sin(a)),.026,'steel · old',8)
        # Seated driver in left-hand-drive position, with a separate neck joint.
        # The study head is shared under CC0, other geometry is shaped here.
        male=self.key!='compact'
        blue=d.add('manches','393f4b' if male else '783c2f',19,.77,cloth=True)
        makeup(d,'ba8564' if self.key in ('saloon','estate') else '855435','3e2d25' if male else '31201b')
        with o.group('DriverBody'),local((cx+.036,y0,deck+.267)):
            rings([(-.054,0,0,.123,.16),(.049,0,0,.147,.162),(.267,-.056,0,.141,.182),
                (.411,-.067,0,.127,.208),(.469,-.059,0,.096,.159),(.506,-.042,0,.081,.114)],blue,20,.872)
            cyl((-.042,0,.519),.065,.104,d['teint'],13)
            for s in (-1,1):
                shoulder=(-.039,s*.18,.396);elbow=(.141,s*.194,.188);wrist=(.372,s*.131,.267)
                seam([shoulder,elbow,wrist],[.081,.061,.041],blue,12)
                ell(shoulder,.072,blue,11,7)
                ell((.399,s*.131,.273),(.056,.041,.046),d['teint'],11,7)
            seam([(-.154,.27,.546),(.015,.191,.391),(.096,.048,.282),(.142,-.139,.086),(.047,-.2,.032)],.018,d['carter'],6)
        with o.group('Driver'):
            with local((cx-.017,y0,deck+1.031-1.773),-.07 if male else .046):
                face(d,'brosse' if male else 'chignon',not male,5,'stubble' if male else 'none',self.estate)
    def build(self,path):
        with Atelier(self.key,{'saloon':'Berline','compact':'Citadine','estate':'Break','van':'Fourgon'}[self.key],
            path,'vehicle') as o:
            with o.group('Root'):
                for s in (-1,1):self.side_shell(s,o)
                for end in (False,True):
                    self.enddeck(end)
                    self.fascia(end)
                self.cabin(o)
                self.interior(o)
            for i,x in enumerate((0,self.L)):
                for s in (-1,1):
                    with o.group(('Rear' if i==0 else 'Front')+sign(s)),local((x,s*self.track,self.R)):
                        tire(self.d,self.R,self.T,s,self.key)
        return o.obj

def vehicle_stage(scene):
    if scene=='automobiles':
        for k,pos,angle in [('saloon',(-1.533,-1.84,0),.51),('compact',(1.096,-1.02,0),2.603),
                            ('estate',(-1.964,3.728,0),-1.036),('van',(2.742,3.223,0),-1.892)]:
            with local(pos,angle):Car(k).build('08 · Mobilité')
        return (0.,.95,.476),(.0,-1.,.817),8.56
    if scene=='pair':
        for k,pos,angle in [('saloon',(-.48,-1.412,0),.654),('compact',(-.93,2.597,0),-.641)]:
            with local(pos,angle):Car(k).build('08 · Mobilité')
        return (.305,.136,.631),(0.,-1.,.772),6.922
    Car(scene).build('08 · Mobilité')
    rear=scene in ('saloon','estate')
    return (1.277,0,.604 if scene!='van' else .949),(-.91 if rear else .857,-1.,.743),5.093 if scene!='van' else 6.274

