"""Fine, attached skin and brow detail on the two foreground portraits.

Trace the local surface of the fitted skull. The smile folds are tapered
strokes on that surface, joined by a lighter roll on the cheek side.
"""
from atelier import *
from mathutils.bvhtree import BVHTree
from random import Random
def detail(d,vertices,polygons,loc,grey=False):
    rng=Random(4711 if grey else 4262)
    bvh=BVHTree.FromPolygons(vertices,polygons,all_triangles=False)
    skin=np.asarray(linear(d.colors[1]))
    def curve(points,radius,factor,hue=(1,.945,.907),left=True,noise=.00016):
        walk=[Vector(pt) for pt in catmull([(x,0,z) for x,z in points],6)]
        k0=len(geom.ACTIVE.v)
        v=[];tint=[];fs=[]
        for j,q in enumerate(walk):
            u=j/(len(walk)-1)
            t=sin(pi*(u*.995+.0025))**.578
            dx,_,dz=walk[min(j+1,len(walk)-1)]-walk[max(j-1,0)]
            r=radius*t/max(1e-8,hypot(dx,dz))
            s=rng.uniform(-noise,noise)
            for i,a in enumerate((-.96,-.21,.12,1.26)):
                x=q.x+dz*(r*a)+s
                z=q.z-dx*(r*a)
                p=loc(x if left else -x,-.145,z)
                pt,n,_,_=bvh.ray_cast(Vector((.33,p[1],p[2])),Vector((-1,0,0)),.302)
                if pt is None:return
                pt.x+=.000049+.000039*t
                v.append(tuple(pt))
                amount=[.966,.22+.78*factor,.212+.78*min(1.0,factor*1.176),1.032][i]
                tint.append(skin*(1.+t*(amount*np.asarray(hue)-1.)))
                if i and j:
                    k=len(v)-1
                    fs.append((k-5,k-1,k,k-4))
        if left:fs=[tuple(reversed(f)) for f in fs]
        if fs:
            mesh(v,fs,d['teint'],True)
            geom.ACTIVE.portraits.append((k0,tint))
    for side in [False,True]:
        def trace(points,width,gain):
            curve(points,width,gain,left=side)
        # Lower eyelid, nose wing and philtrum.
        trace([(.019,.303),(.033,.297),(.045,.298),(.053,.302)],.00082,.578 if grey else .678)
        trace([(.014,.251),(.018,.254),(.017,.263)],.00078,.42)
        if grey:trace([(.003,.248),(.0038,.243),(.005,.238)],.00062,.668)
        if grey:
            trace([(.013,.263),(.021,.254),(.029,.239),(.033,.224),(.033,.215)],.00161,.343)
            trace([(.026,.226),(.030,.217),(.029,.207)],.00087,.437)
            trace([(.02,.295),(.033,.29),(.046,.292),(.056,.297)],.00122,.512)
            trace([(.051,.303),(.059,.298),(.067,.297)],.00067,.389)
            trace([(.051,.307),(.059,.305),(.067,.308)],.00079,.513)
            trace([(.049,.303),(.054,.295),(.058,.289)],.00054,.502)
            trace([(.004,.327),(.007,.338),(.010,.344)],.00059,.526)
            trace([(.003,.356),(.023,.353),(.042,.355)],.00075,.541)
            trace([(.005,.349),(.022,.347),(.039,.349)],.00063,.632)
            trace([(.008,.209),(.017,.206),(.025,.206)],.00077,.583)
        else:
            trace([(.016,.265),(.022,.25),(.031,.236)],.00098,.687)
        # Broken, layered eyebrow hairs with a tapered outer end.
        for j in range(34):
            x=.015+j*.00125
            z=.324+.0092*sin(pi*(j+.8)/34)+(.0035 if grey else -.00076)+rng.uniform(-.0014,.0016)
            a=1 if side else -1
            q=loc(x*a,-.14,z)
            origin=Vector((.29,q[1],q[2]))
            p,n,_,_=bvh.ray_cast(origin,Vector((-1,0,0)),.28)
            if p is None:continue
            u=rng.uniform(.0006,.0023)
            point=[tuple(p),tuple(p+Vector((.00043,.0014*a,u))),tuple(p+Vector((-.0006,.00372*a,u+.00057)))]
            seam(point,[.00028,.00039,.00007],d['barbe'] if j%4 else d['racine'],4)
        # Tiny tonal marks break the waxen cheek in a close shot.
        for j in range(27 if grey else 15):
            x=rng.uniform(.019,.064);z=rng.uniform(.255,.293)
            r=rng.uniform(.000231,.000936)
            trace([(x-r,z),(x,z+.00015),(x+r,z)],r,rng.uniform(.339,.753))


def barber(d,vtx,faces,loc):
    """Comb tapered bundles along the actual cheek and the upper lip.

    The root of every bundle lies on the current character's skull. The
    bristles break the silhouette below the jaw. Finer ones at the cheeks
    turn towards the chin and show more skin between hairs.
    """
    rng=Random(5195)
    bvh=BVHTree.FromPolygons(vtx,faces,all_triangles=False)
    vertex=[[],[],[],[]]
    index=[[],[],[],[]]
    def lock(x,z,length,width,splay,tilt,shades=(.31,.51,.147,.033)):
        q=loc(x,-.14,z)
        # Sample azimuth about the centre of the jaw. Parallel front rays
        # converge into an artificial vertical streak on rounded cheeks.
        side=1 if x>0 else -1
        a=min(1.,abs(x)/.077)
        ang=.677*a+.811*a**2.79
        view=Vector((cos(ang),sin(ang)*side,0))
        start=Vector((.003,0.,q[2]))+view*.196
        p,n,_,_=bvh.ray_cast(start,-view,.203)
        if p is None or p.x<.017 or (z>.244 and p.x<.024) or (z>.267 and p.x>.059):return
        if n.dot(view)<0:n=-n
        nx=Vector((0,splay,-1))
        grain=nx-n*nx.dot(n)
        if grain.length<.05:return
        grain.normalize()
        cross=grain.cross(n).normalized()
        j=rng.choices(range(4),weights=shades)[0]
        vert=vertex[j];face=index[j];a=len(vert)
        bend=rng.uniform(-.041,.097)
        for pos,rad,h in ((-.043,.391,-.00019),(.204,1.,.00031),(.694,.628,.00072)):
            centre=p+length*pos*(grain+(n*tilt+cross*bend)*pos)+n*h
            for sign in (-1,1):
                vert.append(tuple(centre+width*rad*sign*(cross+n*.191)))
        vert.append(tuple(p+length*(grain+n*tilt+cross*(bend+.073))+n*.00037))
        face.extend([(a,a+1,a+3,a+2),(a+2,a+3,a+5,a+4),(a+4,a+5,a+6)])
    for side in (-1,1):
        for j in range(920):
            a=rng.uniform(.00015,.076)
            # Growth line slopes down towards the lip. The chin is fuller.
            high=.215+.041*ramp(.022,.076,a)+.016*ramp(.064,.074,a)
            low=.178+.022*ramp(.026,.077,a)
            z=rng.uniform(low,high)
            if a<.029 and z>.214-.005*ramp(0,.026,a):continue
            if abs(a-.035)<.007 and abs(z-.218)<.008:continue
            strength=(.63+.37*ramp(high,high-.016,z))*ramp(.076,.070,a)
            length=(.0123+.0065*ramp(.213,.193,z))*rng.uniform(.584,1.1)*strength
            if length<.002:continue
            lock(side*a,z,length,rng.uniform(.00018,.00073)*strength,
                -side*rng.uniform(.117,.447)+rng.uniform(-.228,.191),rng.uniform(.071,.274))
        # Shorter, thinner stubble softens the transition above the beard.
        for j in range(285):
            a=rng.uniform(.034,.071)
            top=.215+.041*ramp(.022,.076,a)+.016*ramp(.064,.074,a)
            z=top+rng.uniform(-.011,.0103)
            fade=ramp(top+.012,top-.004,z)
            lock(side*a,z,rng.uniform(.0015,.0074)*fade,rng.uniform(.000105,.000359)*fade,
                 -side*rng.uniform(.08,.38),rng.uniform(.083,.218))
        for j in range(185):
            a=rng.uniform(.0004,.032)
            z=.2472-.012*(a/.034)**1.39+rng.uniform(-.0061,.001242)
            strength=ramp(.034,.025,a)
            lock(side*a,z,rng.uniform(.0049,.0107)*(.517+.49*strength),
                 rng.uniform(.00023,.00062),side*rng.uniform(.387,1.46),rng.uniform(.17,.469))
        for j in range(94):
            x=rng.uniform(.067,.077)
            lock(side*x,rng.uniform(.234,.292),rng.uniform(.0034,.0099),rng.uniform(.00023,.00054),
                 -side*rng.uniform(.04,.44),rng.uniform(.056,.311))
    for v,f,key in zip(vertex,index,['racine','barbe','cheveux','éclat']):
        mesh(v,f,d[key],True)

def eye_detail(d,c,side,grey,bright):
    """Radial iris, limbus, tear duct, lashes and lower line of wet skin."""
    cx,cy,cz=c
    sign=side
    rng=Random(19845+side)
    copper='6e452b' if not bright else '657574'
    d.add('ambre',copper,18,.315)
    d.add('larme','a9645d',17,.37)
    d.add('paupière','b87962' if grey else 'a76247',17,.65)
    # Limbus at the edge of the cup. Exposed fibres stop at the pupil.
    centre=(cx+.0126,cy,cz-.00061)
    frame=[(centre[0]-.00036,cy+.00523*x,centre[2]+.00539*y) for x,y in circle(26)]
    seam(frame,.00042,'pupil · charcoal',4,True)
    for k in range(19):
        theta=2*pi*(k+rng.uniform(-.23,.23))/19
        pts=[]
        for r in (.00241,.0036,.00492):
            angle=theta+rng.uniform(-.045,.045)
            pts.append((centre[0]-.00068*(r/.005)**2,cy+r*cos(angle),centre[2]+r*sin(angle)))
        seam(pts,[.000052,.00022,.000062],d['ambre'],3)
    ell((cx+.012,cy-.0108*sign,cz-.00046),(.0013,.00163,.00103),d['larme'],8,4)
    line=[]
    for i in range(16):
        t=i/15
        y=(t-.5)*.021*sign
        line.append((cx+.0106+.00184*sin(t*pi),cy+y,cz-.0014-.00225*sin(t*pi)))
        h=sin(t*pi)**.69
        if i not in (0,15):
            base=(cx+.0105+.00174*h,cy+y,cz+.00351*h-.00042)
            length=(.0023+.0011*t)*rng.uniform(.82,1.17)
            seam([base,(base[0]+length*.59,base[1]+sign*.00057,base[2]+.00026),
                (base[0]+length,base[1]+sign*.00107,base[2]+.00133)],
                [.00017,.00024,.000076],d['barbe'] if not grey else 'leather · chestnut',3)
    seam(line,.00036,d['paupière'],4)

