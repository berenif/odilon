"""Three hand-carried shop purchases. Local origin is the centre of the grip."""
from atelier import *

def textured(name,hex,scale,mottle,relief,rough=.689):
    key='Marché · '+name
    if key in MAT:return key
    asset_paint(key,hex,19,rough)
    m=MAT[key]
    nt=m.node_tree;link=nt.links.new
    def node(typ,x,y):
        a=nt.nodes.new(typ);a.location=(x,y);return a
    p=nt.nodes.get('Principled BSDF')
    tex=node('ShaderNodeAttribute',-1144,175)
    tex.attribute_name='Coupe à plat'
    def speck(s,y):
        noise=node('ShaderNodeTexNoise',-910,y)
        link(tex.outputs['Vector'],noise.inputs['Vector'])
        noise.inputs['Scale'].default_value=s
        noise.inputs['Roughness'].default_value=.743
        noise.inputs['Detail'].default_value=4.2
        return noise.outputs['Fac']
    grain=speck(scale,245)
    tint=node('ShaderNodeValToRGB',-616,432)
    link(grain,tint.inputs[0])
    for stop,pos,amount in zip(tint.color_ramp.elements,[.259,.703],[1-mottle,1+mottle]):
        stop.position=pos;stop.color=(*(i*amount for i in linear(hex)),1.)
    link(tint.outputs[0],p.inputs['Base Color'])
    normal=None
    for i,noise in enumerate([grain,speck(scale*5.61,-257)]):
        bump=node('ShaderNodeBump',-547+239*i,-31-i*114)
        bump.inputs['Strength'].default_value=.534
        bump.inputs['Distance'].default_value=relief/(1+i*3)
        link(noise,bump.inputs['Height'])
        if normal:link(normal,bump.inputs['Normal'])
        normal=bump.outputs[0]
    link(normal,p.inputs['Normal'])
    return key

def baguette():
    # Keep the scored cuts inside the crust envelope. The lip is part of
    # the loaf. Cutting with a loose tube made the slashes look attached.
    toast=textured('Côté four','a4501e',146,.655,.00153,.586)
    skin=textured('Croûte blonde','bd6923',141,.668,.00138,.579)
    crumb=textured('Grigne','e2af6c',288,.613,.00163,.8)
    ridge=textured('Pointe rôtie','773416',134,.646,.00089,.707)
    h=.2385
    def point(a,z):
        w=z/h
        r=(.0296+.0011*sin(41*z))*(.019+1-abs(w)**5.19)**.34
        r*=1+.017*sin(7*a+.81+w*7)+.028*sin(3*a+.76-w*6)+.012*sin(a*8+w*37)
        y=.0012*cos(23*z)
        return (.001*sin(w*7)+r*sin(a),y-r*.956*cos(a),z)
    zs=[-.2385,-.233,-.212,-.153,-.086,-.056]+[-.052+i*.005 for i in range(56)]+[.231,.236,h]
    sides=22
    # Bend the rings around each diagonal incision. Adjacent polygons meet
    # exactly even though each exposed crumb and each ear get their own shader.
    vertices=[];faces={k:[] for k in (toast,skin,crumb,ridge)}
    def surface(j,i):
        a=i*2*pi/sides
        if a>pi:a-=2*pi
        base=zs[j]
        cut=min((-.017,.049,.112,.174),key=lambda k:abs(k-base))
        d=(base-cut)/.015
        breadth=max(0.,1-(a/.828)**2)
        shift=.023*sin(a*1.976)*ramp(1.34,.72,abs(a))*ramp(.033,.011,abs(base-cut))
        z=min(h,base+shift)
        x,y,z=point(a,z)
        trough=ramp(breadth*.79+.07,0.,abs(d))*breadth
        lip=ramp(.471,0.,abs(d-.367))*breadth
        y+=.0058*trough-.0041*lip
        return (x,y,z),d,breadth
    for j in range(len(zs)):
        for i in range(sides):
            pt,d,breadth=surface(j,i)
            vertices.append(pt)
            if j==0:continue
            u=j*sides+i;v=j*sides+(i+1)%sides
            b=surface(j,i+1)[2];w=(breadth+b)*.5
            dc=d-(zs[j]-zs[j-1])/.03
            material=skin
            if (i>=5 and i<16) or zs[j]>.222:material=toast
            if abs(dc)<w*.618 and w>.055:material=crumb
            if .32<dc<.688 and w>.146:material=ridge
            faces[material].append((u-sides,v-sides,v,u))
    faces[toast].append(tuple(reversed(range(sides))))
    faces[toast].append(tuple(len(vertices)-sides+i for i in range(sides)))
    for m,group in faces.items():
        used=sorted({v for f in group for v in f});index={k:i for i,k in enumerate(used)}
        mesh([vertices[i] for i in used],[tuple(index[v] for v in f) for f in group],m,True)
    # Toasted blisters. Vary their size, shade and depth into the crust.
    rng=Random(17041)
    for i in range(106):
        z=rng.uniform(-.041,.212);a=rng.uniform(-1.75,2.1)
        if abs(a)<.89:continue
        x,y,z=point(a,z);r=rng.uniform(.00052,.00192)
        ell((x,y,z),(r,r*.699,r*1.13),rng.choice([skin,toast,ridge]),5,3)

def sack(d):
    paper=textured('Kraft','ae7e4c',394,.239,.00021)
    folded=textured('Pli','956338',391,.293,.00024)
    lining=textured('Dos du papier','bb9164',335,.254,.00018)
    ink=asset_paint('Marché · encre','6f4027',19,.88)
    # Six folded side faces, bottom gussets and open top with a turned hem.
    profile=[(-.367,.123,.059),(-.356,.126,.063),(-.294,.134,.067),
             (-.243,.141,.069),(-.166,.146,.071),(-.132,.144,.069),(-.123,.143,.068)]
    rings=[]
    for i,(z,w,r) in enumerate(profile):
        fold=[0,.006,.02,.025,.023,.02,.021][i]
        j=.001*sin(z*63)
        path=[]
        for s in (1,-1):
            path.extend([(s*w,-s*r,z),(s*(w-.004),-s*r*.611,z+j),
                (s*(w-fold),0,z),(s*(w-.004),s*r*.54,z-.0005),(s*w,s*r,z)])
            for k in (1,2,3,4,5,6,7):
                path.append((s*w*(1.-k*.25),s*(r+(.00074*sin(i+k) if k in (1,7) else 0)),z))
        rings.append(path)
    for a,b in zip(rings,rings[1:]):
        for j in range(len(a)):
            k=(j+1)%len(a)
            mat=folded if j%12 in (1,2) else paper
            quad(a[j],a[k],b[k],b[j],mat)
    top=rings[-1]
    inner=[(x*.976,y*.962,z-.001) for x,y,z in top]
    loft([top,inner,[(x*.996,y*.998,z-.024) for x,y,z in inner]],lining,False,False)
    box((0,0,-.365),(.245,.117,.002),folded)
    for s in [-1,1]:
        seam([(s*.118,s*.058,-.364),(s*.074,s*.061,-.356),(s*.023,s*.062,-.357)],.001,folded)
        for t in [-1,1]:
            box((.076*t,s*.067,-.155),(.035,.002,.048),lining)
            box((.076*t,s*.066,-.155),(.028,.004,.042),paper)
        # Flat ink follows the individual folds of the paper. Ridges of a
        # millimetre or more would push the baker's hand away from the bag.
        def glyph(x,h):
            z=-.293+h
            r=float(np.interp(z,[t[0] for t in profile],[t[2] for t in profile]))
            return x,s*(r+.000393),z
        def stroke(x,h,w):return glyph(x-w,h),glyph(x+w,h)
        for v in (-1,0,1):
            def leafmark(x,h,w):return stroke(x+v*(.012+h*.179),h,w)
            panel([leafmark(0,h,.00116) for h in (0,.05,.083,.109)],ink)
            for k in range(4):
                for t in [-1,1]:
                    j=.037+.014*k+.004*t
                    panel([leafmark(.0005*t,j,.00034),leafmark(.005*t,j+.0083,.0039),
                           leafmark(.009*t,j+.0155,.00031)],ink)
        panel([stroke(0,.017,.024),stroke(0,.019,.025)],ink)
    with local((-.12,0,-.087),.06,-.09,-.424):baguette()


def leaf(p,a,b,width,length,m):
    with local(p,a,0,b):
        rings=[]
        for k in range(6):
            w=k*.2
            f=sin(pi*w)**.8*width+.00036
            x=w*length;z=length*(.773*w-.896*w*w)
            rings.append([(x,-f,z+.0032),(x,0,z),(x,f,z+.0028)])
        for k in range(2):panel([(r[k],r[k+1]) for r in rings],m)

def wicker(d):
    reed=[textured('Osier clair','b77b38',218,.381,.00037),
          textured('Osier brun','94602f',201,.373,.00041),
          textured('Osier jaune','ca934f',216,.334,.0004)]
    apple=[textured('Chair rouge','a43822',295,.423,.00025,.478),
           textured('Poire de juin','9e983b',324,.481,.0003,.492),
           textured('Orange','d4741b',422,.382,.00028,.514)]
    # Uprights cross the horizontal willow splints at alternating depths.
    n=42
    def rim(t):
        return arc_profile(0,0,-.361+t*.238,
                           .151+.014*t+.0051*sin(3.2*t),.091+.007*t+.0037*sin(2.94*t),.739,n)
    for i in range(0,n,2):
        seam([rim(k/7)[i] for k in range(8)],.00363,reed[1],5)
    for i in range(16):
        lo,hi=rim(i/16),rim((i+1)/16)
        strip=[]
        for j,((x,y,z),(u,v,w)) in enumerate(zip(lo,hi)):
            g=.0015 if j%2 else (.003 if (j//2+i)%2 else -.0038)
            dx=g*x/.162;dy=g*y/.1
            strip.append(((x+dx,y+dy,z-.00033),(u+dx,v+dy,w-.00062)))
        panel(strip+[strip[0]],reed[(1,0,0,2,1,1,2,0)[i%8]])
    seam(rim(1),.0056,reed[1],6,True)
    seam(rim(.975),.0042,reed[0],6,True)
    seam(rim(.012),.0059,reed[0],6,True)
    loft([rim(0),rim(.705)],d['ombre'])
    top=[(.102,-.043,0),(.022,-.048,1),(-.084,-.041,2),(.102,.043,2),
         (.018,.04,0),(-.078,.041,1),(-.046,.003,0)]
    for j,(x,y,k) in enumerate(top):
        z=(-.118 if j in (1,4) else -.107) if j<6 else -.102
        with local((x,y,z),j*7.31,.2*cos(j),-.256*sin(j)):
            r=.0396+.002*sin(j*2.7)
            h=.043 if k!=1 else .051
            profile=[]
            for a,b in [(-.823,.41),(-.65,.727),(-.211,.97),(.15,1),(.589,.9),(.819,.562),(.847,.349),(.709,.051)]:
                profile.append((a*h,0,0,r*b,r*b*.967))
            rings(profile,apple[k],12,.968)
            twig=(.008,0,.98*h)
            rod((0,0,h*.685),twig,.00183,d['ombre'],5,.00157)
            if j in (0,2,3,5):leaf(twig,.618,-.145,.0122,.039,d['feuille'])

def posy(d):
    # A mix of cream, pale pink and wine ranunculus. Blades curve back
    # towards the centre and the outer ranks tilt away from the core.
    tones=[('f4e3bf','dfc89c','f9e9cf'),('ba5c55','962f3a','d87a61'),
           ('e1a497','cf7c6f','edb4a2'),('f4dfc8','d6a685','f7e5d6')]
    colours=[[asset_paint('Marché · pétale '+c,c,19,.638) for c in seq] for seq in tones]
    grass=[d['feuille'],asset_paint('Marché · pousse','76823a',19,.615),
           asset_paint('Marché · nervure','727943',19,.611)]
    stem=asset_paint('Marché · tige','5b6d2d',19,.716)
    kraft=textured('Papier de soie','b1895f',363,.183,.000274)
    cord=textured('Satin','8d4651',137,.177,.00022,.464)
    def petals(size,group,angle):
        for tier,(n,dz) in enumerate([(7,-.0056),(6,.001),(4,.005)]):
            reach=size*(1.-tier*.242)
            for i in range(n):
                base=angle+2*pi*i/n+tier*1.52
                colour=group[(0,1,2,0,2,0,2)[i]]
                q=dz+.0017*sin(i*8.15+tier*.27)
                r=reach*(1.+.118*cos(i+angle))
                points=[]
                for x,z,w in ((.194,-.006,.47),(.79,.005,.85),(1.,.017,.904),(.918,.023,.541)):
                    for t in [-1,0,1]:
                        a=base+t*w*pi/n+z*13
                        h=z+q-abs(t)*(.002+z*.091)
                        u=r*x*(1.-.093*abs(t))
                        points.append((cos(a)*u,sin(a)*u,h))
                mesh(points,[(l,l+1,l+4,l+3) for l in (0,1,3,4,6,7)],colour,True)
        ell((0.,0.,.019),(.007,.007,.006),group[1],7,4)
        for k in range(5):
            a=2*pi*k/5+angle
            ell((.0037*cos(a),.0037*sin(a),.023),.0019,d['ocre'],4,3)
    rng=Random(708)
    for i in range(17):
        theta=2.4*i
        r=.108*math.sqrt(i/17.)
        z=rng.uniform(.203,.257)-r*.21
        x=cos(theta)*r;y=sin(theta)*r
        p=(x,y,z)
        seam([(-.31*x,-.31*y,-.132),(.081*x,.081*y,0),p],.0031,stem,5)
        mat=colours[rng.choice([1,0,2,3])]
        with local(p,theta,0,.327*r/.108):
            petals(.025+.005*sin(theta+.31),mat,theta)
        if i>=6:
            for a in range(2):
                start=(x*.715,y*.715,z*.717)
                leaf(start,theta+.62*(a*2-1),-.842 if a else -.275,.013,.067,grass[(a+i)%3])
    # Stalks and the lower wrap retain the diameter tested against both hands.
    rings([(-.061,0,0,.026,.024),(.061,0,0,.047,.044),(.158,.0,0,.119,.106)],
        kraft,13,.941,open_ends=True)
    for j in range(6):
        strips=[]
        for i in range(7):
            a=j*pi/3+i*.217
            reach=(.183+.017*cos(i*.86+j*.37))
            w=.0095*cos(a*3.1)
            strips.append(((.061*cos(a),.057*sin(a),.079),
                           ((.126+w)*cos(a+.11),(.116+w)*sin(a+.11),reach)))
        panel(strips,kraft if j%2==0 else d['kraft'])
    cyl((0,0,.042),.047,.017,cord,11)
