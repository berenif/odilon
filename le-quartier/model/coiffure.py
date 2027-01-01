"""Hand-directed short cuts. Strand ribbons follow the tangent plane of the
hair, with softer, lifted waves on the ivory cut and flattened temples on
the short side part. Everything here is mesh geometry in metres.
"""
from atelier import *
from random import Random
from math import exp
def short_cut(d,ivory,variant):
    rng=Random(34491+variant)
    hair=d.colors[5]
    names=[]
    for i,k in enumerate([.781,.857,.899,.964,.983,1.037,1.093] if ivory else [.626,.732,.833,.955,1.062,1.185,1.326]):
        color=''.join('%02x'%min(255,round(int(hair[j:j+2],16)*k)) for j in (0,2,4))
        d.add('mèche '+str(i),color,18,.654+rng.uniform(-.064,.061))
        names.append(d['mèche '+str(i)])
    z0=1.668 if ivory else 1.664
    centre=Vector((.008,0,z0))
    def boundary(a):
        u=(cos(a)+1.)*.5
        side=sin(a)
        if ivory:
            e=1.148+1.131*(1.-u)**1.151+.239*abs(side)**2
            e+=.149*exp(-((cos(a)-.27)/.303)**2)
            e-=.038*cos(5*a+.59)*u
        else:
            e=1.036+1.103*(1.-u)**1.48+.384*abs(side)**3
            e-=.177*exp(-((cos(a)-.584)/.191)**2)
            e+=.294*exp(-((cos(a)-.201)/.104)**2)
            e-=.287*exp(-((cos(a)+.082)/.196)**2)
            e+=.027*sin(a*7+.25)+.029*cos(4*a+1.52)
        return e+.023*sin(a*14.37)+.012*sin(a*29.56)
    def crown(a,b,lift):
        u=cos(a);v=sin(a);s=sin(b);c=cos(b)
        w=exp(-((b-.831)/.83)**2)
        q=(sin(6*a+3.46*b)*.00146+.0017*cos(2*a-4*b))*s*s
        # The root layer nestles in the skin at the hairline, and the
        # loose hair turns inward again over the nape.
        hi=clamp_ramp(b/boundary(a))
        if ivory:
            q+=s*.00183*cos(11*a-3.1*b)+.00191*cos(7*b)*s
            lift+=.0081*w+(.00452+.0054*v)*s*w-.0088*hi
            X=.007
            rx=.111;ry=.088;rz=.121
        else:
            q+=.00134*sin(9*a-2.52*b)*s
            lift+=.0031*w+.0072*u**2*w*(1+u)*.5-.0117*hi+.00153*v*w
            X=.007-.003*c
            rx=.107;ry=.083;rz=.115
        return Vector((X+u*s*(rx+lift+q),v*s*(ry+lift+q),z0+(rz+lift+q)*c))
    count=72
    profile=[]
    for k in range(13,-1,-1):
        a=[]
        for i in range(count):
            angle=2*pi*i/count
            f=max(.0021,k/13)
            a.append(tuple(crown(angle,boundary(angle)*f,.0047-.0126*clamp_ramp(f))))
        profile.append(a)
    loft(profile,names[1])
    def lock(line,radii,height,mat,extra):
        v=[];faces=[]
        side=None
        n=len(line)
        last=None
        for j,(p,width) in enumerate(zip(line,radii)):
            t=j/(n-1)
            normal=(p-centre).normalized()
            direction=line[min(j+1,n-1)]-line[max(0,j-1)]
            widthAxis=normal.cross(direction).normalized()
            if side is not None:
                if widthAxis.dot(side)<0:widthAxis=-widthAxis
                widthAxis=(.69*widthAxis+.31*side).normalized()
            side=widthAxis
            # A shallow arch, turned under at the sides. The split in
            # reflection between adjacent locks remains sub-millimetric.
            ring=[p-width*side,p+height*width*normal,p+width*side] if extra else [p-width*side,p+width*side]
            idx=len(v);v.extend([tuple(q) for q in ring])
            if last is not None:
                for k in range(len(ring)-1):faces.append((last+k,idx+k,idx+k+1,last+k+1))
            last=idx
        # Record the brush direction on the same vertices as each wisp.
        # Spacing is proportional to the maximum width of this lock.
        stride=3 if extra else 2
        phase=(len(geom.ACTIVE.v)*.61803398875)%193.
        across=max(.38,1052*max(radii))
        coords=[(phase+across*r/(stride-1),.491*j/(n-1),.109*phase)
                for j in range(n) for r in range(stride)]
        geom.ACTIVE.hair_ribbons.append((len(geom.ACTIVE.v),coords))
        mesh(v,faces,mat,True)
    # Parting runs from the temple toward the crown. Individual locks
    # keep approximately parallel underneath the surface wisps.
    for layer,count in enumerate((191,159,165,184) if ivory else (149,105,143,159)):
        for j in range(count):
            a=2*pi*(j+rng.uniform(-.319,.423))/count
            u=max(0.,cos(a))
            v=sin(a)
            phase=2*pi*rng.random()
            wave=2*pi*rng.random()
            fore=u**3
            if layer==0:
                f0=rng.uniform(.016,.195);f1=rng.uniform(.923,1.075)
                width=rng.uniform(.0037,.0068);above=.00282
            elif layer==1:
                f0=rng.uniform(.082,.51);f1=rng.uniform(.81,1.092)
                width=rng.uniform(.0018,.00452);above=.0041
            else:
                f0=rng.uniform(.02,.646);f1=rng.uniform(.761,1.146)
                width=rng.uniform(.00012,.00049);above=rng.uniform(.0039,.0085)
            factor=(rng.uniform(.816,1.134) if ivory else rng.uniform(.759,1.232))
            if ivory:
                f1+=.06*abs(v)*(.62+.38*cos(3*a))
                width*=1.096
                f1-=.016*fore
            elif u>.8:
                f1-=.017
            line=[];sizes=[]
            n=13 if layer<2 else 8
            for k in range(n):
                t=k/(n-1)
                f=f0+t*(f1-f0)
                drift=(.082 if ivory else .052)*sin(6.7*t+phase)
                if ivory:
                    angle=a-.693*(1.-t)+drift+.064*sin(10.8*t+wave)
                    b=f*boundary(a)+.042*sin(7.4*t+wave)
                    swell=.0067*factor*sin(pi*t)**.77+.00246*sin(9.46*t+phase)
                    curl=.0013*cos(18.*t+wave)
                else:
                    part=1-2*exp(-((v+.633)/.251)**2)*u
                    angle=a-.827*factor*part*(1.-t)+drift+.151*sin(pi*t)
                    b=f*boundary(a)+.028*sin(6.9*t+phase)
                    swell=(.0045+.0061*fore)*factor*sin(pi*t)**.772
                    curl=.00163*sin(7.79*t+wave)
                if layer==3:
                    swell+=rng.uniform(-.00037,.00037)+.0011*sin(t*pi)
                lift=swell+above+curl-.00093*t**3
                p=crown(angle,b,lift)
                if ivory:p.z-=.0061*t**4*(1-fore)
                line.append(p)
                sizes.append(width*(.387+.601*sin(pi*(.176+.767*t)))*(.989-.985*t**2.95))
            idx=rng.choices(range(len(names)),[.103,.16,.212,.242,.162,.09,.031])[0]
            lock(line,sizes,.296 if layer==0 else .265,names[idx],layer<2)
def clamp_ramp(t):return ramp(.83,1.085,t)

