"""Character portrait details. The CC0 study head and hand are reshaped in
local anatomy space. Hair, eyes, brows, clothes and props are built here.
"""
from atelier import *
import numpy as np
from random import Random
anatomy=np.load(ROOT/'model/anatomy.npz')
def toned(color,gain):
    return ''.join(f'{max(0,min(255,round(int(color[k:k+2],16)*gain))):02x}' for k in (0,2,4))
def makeup(dye,skin,hair,older=False):
    dye.add('teint',skin,17,.514,swatch=1)
    dye.add('pommette',toned(skin,.93),17,.534,swatch=2)
    dye.add('lèvres',('a66559' if int(skin[:2],16)>=164 else '6b3c35'),17,.483,swatch=3)
    dye.add('racine',toned(hair,.764),18,.701,swatch=4)
    dye.add('cheveux',hair,18,.623,swatch=5)
    dye.add('éclat',toned(hair,1.123 if older else 1.24),18,.526,swatch=6)
    dye.add('barbe',toned(hair,.64 if older else .94),18,.784,swatch=7)
def front_height(x,z,points):
    idx=(points[:,0]-x)**2+(points[:,2]-z)**2
    field=idx+(np.float32(points[:,1])+.15)**2*.022
    return float(-points[field.argmin(),1])
def face(d,style='café',female=False,variant=1,facial='none',glasses=False):
    p=anatomy['headV'].astype(float);faces=anatomy['headF']
    rng=Random(4012+variant)
    sx=.907*(.947 if female else 1)*rng.uniform(.977,1.018)
    sy=.921*(.965 if female else 1)*rng.uniform(.985,1.017)
    sz=.911*(.962 if female else 1)
    offset=-.0214 if not female else -.0211
    top=1.773
    def loc(x,y,z):
        x1=x
        if z<.284:
            t=ramp(.282,.17,z)
            x1*=1+t*(-.12 if female else .021+.05*sin(variant))
            y+=t*(.004 if female else -.001)
        y+=.0052*cos(variant*3.1)*ramp(.022,0.,abs(x))*ramp(.033,.0,abs(z-.265))
        y+=.004*sin(variant*2.7)*ramp(.048,.011,abs(x))*ramp(.062,0,abs(z-.21))
        if facial in ('full','ginger') and z<.241 and y<-.028:
            t=ramp(.25,.187,z)
            x1*=1+.044*t
            y-=.0061*t
            z-=.0104*t
        if z<.16 and abs(x)>.059:x1*=1-.14*ramp(.16,.127,z)
        X=-y*sy+offset
        Y=x1*sx
        Z=top+(z-.436273)*sz
        # The lower edge of the study passes inside the moving neck.
        blend=ramp(.191,.132,z)*ramp(-.107,-.027,y)
        d=hypot((X+.003)/.065,Y/.06)
        if d>.79:
            f=1-blend*(1-.79/d)
            X=(X+.003)*f-.003
            Y*=f
        if style in ('argent','brume'):
            Z+=.00464*ramp(.002,.026,abs(x))*ramp(.052,.031,abs(x))*ramp(.024,.002,abs(z-.225))*ramp(-.107,-.133,y)
            Z-=.00135*ramp(.016,.0,abs(z-.318))*ramp(-.098,-.115,y)
            X+=.00129*ramp(.014,.001,abs(z-.292))*ramp(.036,.012,abs(x-.038))*ramp(-.097,-.112,y)
            Z-=.0038*ramp(.231,.197,z)*ramp(.018,.064,abs(x))*ramp(-.01,-.104,y)
            X+=.0013*sin(146*z+54*x)*ramp(.215,.284,z)*ramp(.077,.037,abs(x))*ramp(-.105,-.134,y)
        return (X,Y,Z)
    vtx=[loc(*v) for v in p]
    # Blend make-up, beard and warmth continuously across the study head.
    # Mesh boundaries at cheeks would make a stair-stepped hairline and
    # invalid surface normals even if viewed at only a few pixels.
    polygons=[tuple(int(u) for u in row if u>=0) for row in faces if min(p[row[row>=0],2])>=.128]
    subset=sorted({k for f in polygons for k in f})
    table={k:i for i,k in enumerate(subset)}
    colors=[]
    S=np.asarray(linear(d.colors[1]))
    L=np.asarray(linear(d.colors[3]))
    H=np.asarray(linear(d.colors[7]))
    older=style in ('argent','brume','poivre')
    for i in subset:
        x,y,z=p[i]
        x=abs(x)
        def fade(a,b,width):return math.exp(-((a-b)/width)**2)
        warmth=fade(z,.277,.021)*fade(x,.049,.021)*ramp(-.077,-.129,y)
        lip=(ramp(.218,.223,z)*ramp(.2398-.009*(x/.032)**2,.2334-.009*(x/.032)**2,z)
             *ramp(.034,.024,x)*ramp(-.117,-.134,y))
        if z<.225 and z>.212:lip=max(lip,ramp(.034,.022,x)*ramp(.213+.007*(x/.03)**2,.217+.007*(x/.03)**2,z)*ramp(-.122,-.138,y))
        corner=fade(z,.226,.003)*fade(x,.028,.009)*ramp(-.123,-.134,y)
        nose=fade(z,.26,.009)*fade(x,.012,.007)*ramp(-.132,-.145,y)
        eye=fade(z,.301,.009 if not older else .013)*fade(x,.036,.018)*ramp(-.098,-.128,y)
        c=S*np.array([1.019,.79,.788])**(warmth*1.14+nose*.62+eye*.88)
        c*=1.-.264*corner-.217*eye
        c*=1.-.193*fade(z,.191,.043)*ramp(-.103,-.022,y)
        if x>.074 and -.045<y<.014 and z<.327:c*=np.array([.946,.763,.716])
        if older:
            c*=np.array([1.019,.887,.835])**(warmth*1.42+.73*eye)
            # Fine folds and an uneven skin value rather than a dark line
            # around the whole socket. Subtle nasolabial and eye shadows.
            fold=fade(x,.019+.313*(.257-z),.0033)*fade(z,.234,.026)
            crow=fade(z,.302-.164*(x-.033),.0023)*fade(x,.049,.015)
            c*=1.-ramp(-.108,-.127,y)*(.147*fold+.093*crow+.081*eye)
            c*=.976+.039*math.cos(292*x+114*z)*math.sin(105*x+251*z)
        c+=lip*(L-c)*(.82 if female else .621)
        if facial!='none':
            # Stubble breaks gently over the jaw and into the sideburn.
            jaw=.218+.041*ramp(.008,.066,x)+.015*ramp(-.119,-.075,y)
            close=facial=='full' and style=='café'
            if close:
                # The root line is defined by angle around the curved jaw.
                # Match the bristles instead of extending colour up the cheek.
                angle=math.atan2(abs(vtx[i][1]),max(.01,vtx[i][0]-.003))
                lo,hi=0.,1.
                for _ in range(8):
                    mid=(lo+hi)*.5
                    if .677*mid+.811*mid**2.79<angle:lo=mid
                    else:hi=mid
                a=.077*(lo+hi)*.5
                jaw=.215+.041*ramp(.022,.076,a)+.016*ramp(.064,.074,a)
                jaw+=.0031*sin(79*x+27*y)+.0019*cos(517*x-42*y)
            v=ramp(jaw+.017,jaw-.013,z)*ramp(.149,.177,z)*ramp(-.04,-.089,y)
            t=ramp(.055,.078,x)*ramp(-.038,-.052,y)*ramp(-.109,-.072,y)*ramp(.337,.305,z)*ramp(.209,.249,z)
            m=ramp(.253,.243,z)*ramp(.223,.237,z)*ramp(.031,.018,x)*ramp(-.121,-.139,y)
            q=1.-ramp(.141,.18,z)
            if close:
                v*=.83+.17*ramp(.243,.209,z)
                t*=.345
            mask=max(v,t,m)*(1-lip)*(1.-q)
            gain=.418 if facial=='stubble' else .913 if style=='café' else .986
            c+=min(1.,mask*gain*rng.uniform(.957,1.057))*(H-c)
        colors.append(c*rng.uniform(.983,1.016))
    geom.ACTIVE.portraits.append((len(geom.ACTIVE.v),colors))
    mesh([vtx[i] for i in subset],[tuple(table[k] for k in row) for row in polygons],d['teint'],True)
    if style in ('argent','café'):
        from expression import detail
        detail(d,vtx,polygons,loc,style=='argent')
    # Separate corneas sit in the sockets, with an iris, pupil and catch light.
    for side in (-1,1):
        cx,cy,cz=loc(.03588*side,-.11538,.31004)
        ell((cx,cy,cz),(.01337*sy,.01335*sx,.01336*sz),'sclera',16,9)
        ell((cx+.01273*sy,cy,cz-.00061),(.00091,.00576,.00578),'iris · slate' if variant%3==2 else 'iris · walnut',12,6)
        ell((cx+.01316*sy,cy,cz-.00064),(.00069,.00305,.00336),'pupil · charcoal',9,5)
        ell((cx+.01374*sy,cy+.00134,cz+.00123),.00079,'highlight',6,3)
        if d.key.lower().split(' · ')[0] in ('thomas','yvette'):
            from expression import eye_detail
            eye_detail(d,(cx,cy,cz),side,older,variant%3==2)
        brow=[]
        for a,b,c in [(.013,.139,.3245),(.024,.139,.329),(.041,.135,.3335),(.052,.13,.331),(.062,.12,.3255)]:
            brow.append(loc(side*a,-b-.0022,c+(0 if not female else .0027)))
        seam(catmull(brow),[.00037,.00094,.00135,.00163,.00172,.00184,.00191,.00176,.00157,.00124,.00094,.00061,.00019],d['barbe'] if not female else d['racine'],6)
        # Thin vermilion eyelid and warm lower lash line. A visible helix
        # and antihelix break the temple silhouette in the oblique view.
        rim=[(cx+.0113,cy+.011*side,cz-.0017),(cx+.0116,cy+.007*side,cz+.0027),
             (cx+.0124,cy,cz+.0034),(cx+.012,cy-.005*side,cz+.0028),(cx+.01,cy-.011*side,cz-.0004)]
        seam(rim,[.00028,.00081,.00092,.00068,.00021],d['racine'] if not older else 'leather · chestnut',5)
        # The study already includes the antihelix, lobe and ear canal.
        if glasses:
            frame=[]
            for u,v in circle(20):
                frame.append((cx+.0315-.0014*u,cy+.0256*u,cz+.019*v))
            seam(frame,.00146,'bronze usé',7,True)
            # Polished lens on three successively curved rings. The thin
            # glass pass retains the pupil and the reflected edge of the sky.
            glass=[(cx+.0343,cy,cz)]
            fs=[]
            for j,t in enumerate((.361,.713,.991)):
                for i,(u,v) in enumerate(circle(20)):
                    glass.append((cx+.0315-.0014*u*t+.0028*(1-t*t),cy+.0256*u*t,cz+.019*v*t))
                    a=1+j*20+i;b=1+j*20+(i+1)%20
                    fs.append((0,a,b) if j==0 else (a-20,a,b,b-20))
            mesh(glass,fs,'optique · organique',True)
            ell((cx+.0304,cy-side*.024,cz-.0024),(.0024,.0018,.0038),'bronze usé',8,5)
            seam([(cx+.0315,cy+side*.0255,cz+.003),(cx+.021,cy+side*.041,cz+.003),
                  (-.003,side*.075,cz-.005),(-.019,side*.069,cz-.019)],.00161,'bronze usé',6)
        if female and style not in ('mèche','casque'):
            q=loc(.084*side,-.027,.255)
            ell(q,.0041,'cuivre jaune',8,5)
    if glasses:
        round_trail([(cx+.0314,-.01,cz+.004),(cx+.035,0,cz+.008),(cx+.0314,.01,cz+.004)],.00177,'bronze usé',6)
    if facial=='full' and style=='café':
        from expression import barber
        barber(d,vtx,polygons,loc)
    elif facial in ('full','ginger'):
        for side in [-1,1]:
            moustache=[loc(x*side,-y,z) for x,y,z in [(0,.154,.242),(.014,.153,.241),(.026,.143,.234),(.034,.138,.222)]]
            seam(catmull(moustache),[.00227,.00291,.00328,.00359,.00385,.00367,.00402,.00356,.00212,.00059],d['cheveux'],8)
        # Fine, tapered stubble follows the painted surface.
        for j in range(353):
            a=pi*(rng.random()-.5)*.8
            x=.062*sin(a)
            z=rng.uniform(.181,.204)+.028*(abs(sin(a)))**2
            y=front_height(x,z,p)
            if y<.074:continue
            q=loc(x,-y,z)
            h=rng.uniform(.0015,.0047)
            seam([(q[0]-.002,q[1],q[2]),(q[0]+.00026,q[1],q[2]-h*.55),
                  (q[0]+.00022,q[1]-.001*sin(a),q[2]-h)],[.00061,.000417,.000071],
                  rng.choice([d['cheveux'],d['barbe']]),4)
    if style in ('argent','café'):
        from coiffure import short_cut
        short_cut(d,style=='argent',variant)
    else:hair(d,style,rng,female,variant,vtx,polygons)
def hair(d,style,rng,female,variant,head,faces):
    bouffant=style in ('argent','brume','boucles','boucle','velours')
    short=style in ('café','brosse','poivre','casquette','casque','mèche')
    bob=style in ('carré','velours','brume')
    tight=style in ('casquette','casque','chef')
    padding=.001 if tight else .014 if bouffant else .009 if bob else .003
    z0=1.664 if not female else 1.669
    rx=.108+padding-(.003 if female else 0)
    ry=.084+padding-(.006 if female else 0)
    rz=.115+padding
    def boundary(a):
        u=(cos(a)+1.)*.5
        end=1.123+.961*(1.-u)**1.37+.328*abs(sin(a))**3
        # Slight receding part on each temple with small sideburns.
        end-=.194*math.exp(-((abs(cos(a))-.552)/.227)**2)*u
        end+=.197*math.exp(-((cos(a)-.228)/.126)**2)
        if short:end-=.306*math.exp(-((cos(a)+.045)/.191)**2)
        if bob:end+=.39*(1.-u)
        if style=='poivre':end-=.145*u
        if short:end-=.086*u
        if style=='argent':end+=.039+.05*abs(sin(a))
        if style=='boucles':end+=.097
        if style=='chignon':end-=.041*u
        return end+.057*sin(3*a+.76)+.041*cos(4*a+variant)+.012*sin(18*a)
    def line(a,f,lift=0):
        # The swept fringe needs room over the parietal curve even where
        # two lifted strands part. Preserve the close temple line.
        if style=='mèche':lift+=.0068*ramp(1.024,.667,f)
        b=boundary(a)*f
        co,si=cos(b),sin(b)
        s=.0028*sin(5*a+2.6*f+.39*variant)*si+.002*cos(3*a-f*3.1)*si
        wave=.0067*cos(2*a+.68*variant)*si*sin(pi*f)
        X=.007+(.002 if female else 0)+(.005 if style=='mèche' else -.004)*co
        return (X+si*cos(a)*(rx+s+lift),si*sin(a)*(ry+s*.79+lift),z0+(rz+s+lift)*co+wave)
    # Fit the dense undercoat to this head shape. Limit the lift around the
    # helix and the last part of the hairline, so the roots can tuck in.
    from mathutils.bvhtree import BVHTree
    shell=BVHTree.FromPolygons(head,faces,all_triangles=False)
    A,B=60,16
    conform=np.zeros((B+1,A))
    C=Vector((.008,0,z0))
    for j in range(1,B+1):
        f=j/B
        for i in range(A):
            q=Vector(line(2*pi*i/A,f))
            back=(C-q).normalized()
            p,n,_,t=shell.ray_cast(q-back*.025,back,.033)
            if p is None:continue
            w=ramp(1.636,1.67,q.z)*ramp(1.028,.914,f)
            conform[j,i]=max(0.,min(.0107,.0276-t))*w
    # The root surface is chordal, so include the adjacent high points.
    for axis in (1,0):
        adj=np.maximum(np.roll(conform,1,axis),np.roll(conform,-1,axis))
        conform=np.maximum(conform,.73*adj)
    def scalp(a,f,h=0):
        i=a*A/(2*pi)
        j=min(B-.0001,max(0.,f*B))
        l=math.floor(i)%A;r=(l+1)%A
        u=i-math.floor(i);t=j-int(j)
        x=conform[int(j)];y=conform[int(j)+1]
        height=(1-t)*((1-u)*x[l]+u*x[r])+t*((1-u)*y[l]+u*y[r])
        return line(a,f,h+height)
    poly=[]
    for j in range(B,0,-1):
        poly.append([scalp(a*2*pi/A,j/B) for a in range(A)])
    poly.append([scalp(a*2*pi/A,.009) for a in range(A)])
    poly.insert(0,[scalp(a*2*pi/A,1.,-.021) for a in range(A)])
    loft(poly,d['racine'])
    if tight:return
    shine=d['éclat'];mid=d['cheveux'];root=d['racine']
    # Curved ribbon-like locks lie against an asymmetric swept surface.
    # A full round tube at every longitude reads as a ribbed hat at 3×.
    count=78 if short else 86
    for i in range(count):
        a=2*pi*(i+.58*rng.random())/count
        f0=rng.uniform(.012,.413)
        f1=rng.uniform(.936,1.079)
        frontal=max(0.,cos(a))
        if bob and cos(a)<.427:f1+=.104
        if style=='argent':f1+=.082*(1.-frontal)
        phase=rng.random()*pi*2;flow=.73+.282*sin(a)+rng.uniform(-.135,.139)
        bunch=.149 if bouffant else .066
        rise=rng.uniform(.0028,.0068)+frontal**3*.004
        if bouffant:rise+=rng.uniform(.001,.007)
        width=rng.uniform(.0047,.0117) if short else rng.uniform(.0061,.0147)
        depth=width*.309
        sides=[[],[],[]]
        sections=[]
        for k in range(10):
            t=k/9
            f=f0+(f1-f0)*t
            angle=a-(1-t)*flow+.073*sin(4*t+a)+bunch*sin(6.3*t+phase)*t
            f+=bunch*.241*sin(7.*t+phase*1.41)
            wh=(.86+.194*sin(4*t))*(.984-.927*t**7)
            w=width*wh
            r=depth*wh
            lift=rise*(sin(t*pi)**.75)+.0023*sin(t*pi*3+phase)
            if short:lift+=.0098*frontal**4*math.exp(-((t-.771)/.253)**2)
            if bouffant:lift+=.0023*cos(4*pi*t+phase)
            center=Vector(scalp(angle,f,lift))
            if bob and cos(a)<.45:
                center.z-=.054*t**4
            side=(Vector(scalp(angle+.011,f,lift))-Vector(scalp(angle-.011,f,lift))).normalized()
            n=(center-Vector((.008,0,z0))).normalized()
            section=[tuple(center+r*n*x+w*side*y) for x,y in circle(6)]
            sections.append(section)
            for s,l in enumerate((-.479,0,.634)):
                sides[s].append(tuple(center+r*n*(1.-.33*abs(l))+w*l*side))
        color=rng.choices([shine,mid,root],weights=[.132,.781,.087])[0]
        loft(sections,color)
        if i%2==0:
            strand=rng.randrange(3)
            seam(sides[strand],[.00021,.00061,.00085,.00094,.0011,.0011,.00085,.00056,.00042,.00013],
                 shine if strand else root,4)
        if i%7==0:
            strand=sides[2]
            seam(strand,[.00028,.00039,.00078,.00076,.00081,.00072,.00049,.00041,.00021,.00006],mid,4)
    if bouffant:
        # Loose, curling ends at temples and nape.
        for j in range(53 if style!='boucles' else 119):
            a=j*2.39996;f=rng.uniform(.471,.981)
            if cos(a)>.74:f*=.826
            curve=[]
            k=rng.uniform(.143,.212) if style!='boucles' else rng.uniform(.198,.3)
            start=rng.uniform(0,2*pi)
            for s in range(11):
                t=s*.1;phase=start+5.1*t
                point=scalp(a+k*.75*sin(phase),f+.073*cos(phase),
                        .001+.0081*sin(t*pi)+.0026*sin(phase))
                curve.append(point)
            r=rng.uniform(.0024,.0068)
            seam(curve,[max(.00012,r*sin(pi*(.01+.98*u*.1))**.561) for u in range(11)],rng.choice([shine,mid,mid]),5)
    if style in ('chignon','queue','tresse'):
        p=(-.086,0,1.719 if style!='tresse' else 1.638)
        ell(p,(.045,.055,.048),mid,16,10)
        torus((p[0]-.028,0,p[2]-.003),.032,.006,'silk · black',14,6,'x')
        for j in range(9):
            a=j*pi*2/9
            point=(p[0]-.037,.025*cos(a),p[2]+.025*sin(a))
            if style=='chignon':
                ell(point,(.022,.026,.026),root if j%3==0 else mid,9,6)
            else:
                x,y,z=point
                tail=[point,(x-.03,.033*sin(a),z-.029),(x-.039,.031*sin(a+.43),z-.114),
                       (x-.019,.018*cos(a),z-.201),(x+.007,.016*sin(a+.21),z-.246)]
                seam(tail,[.013,.018,.016,.012,.003],rng.choice([shine,mid,mid,root]),7)
def hand(where,side,d,curl=.29,scale=.894,bar=0,palm=1.,rolled=False):
    # The source has a thumb on +X and a palm facing +Y. Bend the fingers
    # towards the palm around a smooth, variable-radius arc to hold objects.
    p=anatomy['handV']
    vi=p.copy()
    x,y,z=p.T
    # The tip of the index finger reaches x=.060 whereas the base of
    # the thumb is already outside .063 below z=-.081. The smooth blend
    # above the web keeps adjacent edges attached even in a tight grip.
    t=np.maximum(.0,-z-.096)
    def smooth(k):
        a=np.clip(k,0.,1.);return a*a*(3.-2.*a)
    thumb=smooth((x-.0607)/.0025)*smooth((-z-.026)/.053)
    c=6.9+27.1*curl
    angle=t*c
    mid=.003+.0094*smooth(t/.106)
    thick=(y-mid)
    vi[:,1]=mid+(1-np.cos(angle))/c+thick*np.cos(angle)
    vi[:,2]=z+t-np.sin(angle)/c+thick*np.sin(angle)
    vi[:,1]+=(y+np.maximum(0,-z-.04)*.492*curl-vi[:,1])*thumb
    vi[:,2]+=(z-np.maximum(0,-z-.042)*.091*curl-vi[:,2])*thumb
    vi[:,0]-=np.maximum(0,-z-.04)*.597*curl*thumb
    if bar:
        # Oppose the thumb across the handle from the other fingers. The
        # inner web stays attached at the first metacarpal. Cross-sections
        # wrap the actual rubber sleeve rather than crossing its centreline.
        centre=np.array([.0322,-.0868])*palm/scale
        blend=smooth((-z-.031)/.062)*smooth((x-.0573)/.0055)
        arc=1.98-2.28*np.clip((-z-.046)/.074,0.,1.)
        thickness=.0135*scale+.852*(y-.021)*scale
        radius=(bar+thickness)/scale
        post=centre[0]+radius*np.cos(arc)
        below=centre[1]+radius*np.sin(arc)
        vi[:,1]+=(post-vi[:,1])*blend
        vi[:,2]+=(below-vi[:,2])*blend
        # Local compression in the finger pads preserves the slight
        # imprint of the bar. Blend into the untouched back of the hand.
        direction=vi[:,1:]-centre
        r=np.maximum(1e-8,np.linalg.norm(direction,axis=1))*scale
        rest=bar-.00078
        softness=.0011
        delta=.5*(np.sqrt((r-rest)**2+softness**2)-(r-rest))
        vi[:,1:]+=direction*(delta/r)[:,None]
    vi*=np.array([scale,-side*scale,scale])
    vi+=np.asarray(where)
    if rolled:
        # Keep the original edge loops continuous from the palm to the
        # shirt. Reshape the last five wrist rings instead of intersecting
        # an independent cylinder with the back of the hand.
        bands=[(.018,.035,.028,.031),(.035,.056,.0318,.0322),
               (.052,.107,.0415,.041),(.068,.165,.049,.044),(.074,.224,.046,.039)]
        cap=next(q for q in anatomy['handF'] if len(q)==22 and min(q)>=0)
        ring=np.searchsorted([.018,.035,.052,.068],z,side='right')
        ring[cap]=5
        for j,(_,h,w,b) in enumerate(bands,1):
            ids=np.flatnonzero(ring==j)
            assert len(ids)==22
            section=p[ids,:2]
            extent=np.ptp(section,axis=0)*.5
            shape=(section-section.min(0))/extent-1.
            ratio=min(1.,h/.224)
            # Radiocarpal joint with a broader distal radius. Carry the
            # twist into the forearm and let the tendons taper up the ulna.
            x=shape[:,0]*w*palm
            y=shape[:,1]*b*palm
            back=np.clip(y/b,-1,1)
            vi[ids,0]=where[0]+x-.0034*ratio+.0021*back*ratio
            vi[ids,1]=where[1]-side*(y+.005*ratio)
            vi[ids,2]=where[2]+h+.369*(z[ids]-z[ids].mean())
    f=[tuple(int(i) for i in q if i>=0) for q in anatomy['handF']]
    if side==1:f=[tuple(reversed(q)) for q in f]
    mesh(vi.tolist(),f,d['teint'],True)
