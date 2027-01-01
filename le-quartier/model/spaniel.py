"""Walking companion, a chestnut and white spaniel.

Short guard hairs and pendant ear feathers are meshes, with continuous
coat markings painted on their parent surface before the armature is added.
"""
from atelier import *
from random import Random

def make_fur(d):
    tag=d.add('robe pie','9c532c',18,.786,swatch=15)
    p=mat(d['robe pie'])
    p['vertexPigment']=True
    nt=p.node_tree
    coat=nt.nodes.new('ShaderNodeVertexColor');coat.layer_name='Épiderme';coat.location=(-589,224)
    bsdf=nt.nodes.get('Principled BSDF')
    nt.links.new(coat.outputs['Color'],bsdf.inputs['Base Color'])
    bsdf.inputs['Sheen Weight'].default_value=.158
    geo=nt.nodes.new('ShaderNodeTexCoord');geo.location=(-1149,-256)
    noise=nt.nodes.new('ShaderNodeTexNoise');noise.location=(-839,-185)
    noise.inputs['Scale'].default_value=138.
    noise.inputs['Detail'].default_value=3.64
    noise.inputs['Roughness'].default_value=.722
    nt.links.new(geo.outputs['Object'],noise.inputs['Vector'])
    bump=nt.nodes.new('ShaderNodeBump');bump.location=(-277,-252)
    bump.inputs['Distance'].default_value=.00138
    bump.inputs['Strength'].default_value=.41
    nt.links.new(noise.outputs['Fac'],bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'],bsdf.inputs['Normal'])
    return d['robe pie']
def colour(x,y,z,ear=False):
    # A white breast, pale paws and an uneven blaze. A narrow, darker
    # edge alongside the patches keeps some variation in the chestnut.
    t=.62*sin(y*89+z*131)+.31*cos(x*217-y*128)+.09*sin(z*443)
    if ear:
        return np.asarray(linear('713216' if z>.53 else '7e361c'))*(1.025+.132*t)
    white=max(ramp(.164,.084,z),ramp(.155,.076,z+(.0 if x>0 else .024)),
              ramp(.164,.183,x+.016*t)*ramp(.486,.354,z)*ramp(.451,.38,z+abs(y)*.12),
              ramp(.334,.24,z+.026*t)*ramp(.067,.183,x+.04*t))
    head=ramp(.21,.341,x)*ramp(.425,.51,z)
    blaze=ramp(.025+.013*t,.006,abs(y-.004*sin(x*67))) * ramp(.256,.373,x+z*.073)
    muzzle=ramp(.356,.417,x+.019*t)*ramp(.574,.505,z-.017*t)
    chest=ramp(.235,.303,x+.039*t)*ramp(.538,.392,z+.023*t)
    amount=max(white,head*blaze,muzzle,chest,ramp(-.368,-.408,x+t*.014))
    russet=np.asarray(linear('8e4727'))*(.878+.125*t+.15*sin(32*x-27*y+41*z))
    shade=ramp(.336,.477,z+.012*t)*ramp(.024,-.193,x)
    russet*=1-.41*shade
    ivory=np.asarray(linear('e1cbb0'))*(.942+.093*t)
    return (1-amount)*russet+amount*ivory
def dog(path):
    d=Dye('Gaspard')
    pigment=make_fur(d)
    d.add('œil','48220e',18,.219)
    d.add('poil court','a4542b',18,.791)
    d.add('paupière','482817',18,.694)
    d.add('sourcil','c57635',18,.739)
    d.add('collier','41352f',19,.541,cloth=False)
    d.add('truffe','261b17',18,.361)
    d.add('lèvre','442119',18,.464)
    d.add('langue','b16560',19,.525,cloth=False)
    rng=Random(519724)
    with Atelier('dog','Gaspard · épagneul',path) as o:
        def surface(rows,cover=0,direction=(-1,0,-.8),length=.018,ear=False):
            # The path is sampled in the local component frame.
            n=len(rows[0]);last=len(rows)-1
            v=[];paint=[];polys=[]
            for j,row in enumerate(rows):
                for i,q in enumerate(row):
                    pt=Vector(q)
                    v.append(tuple(pt))
                    paint.append(colour(*pt,ear)*(rng.uniform(.947,1.05)))
                    if j:
                        k=(i+1)%n
                        polys.append(((j-1)*n+i,(j-1)*n+k,j*n+k,j*n+i))
            polys.extend([tuple(range(n-1,-1,-1)),tuple(range(n*last,n*last+n))])
            for i in range(round(cover*1.763)):
                t=rng.uniform(.077,last-.07);a=rng.random()*n
                j=int(t);k=int(a);m=(k+1)%n
                A=Vector(rows[j][k]);B=Vector(rows[j][m]);C=Vector(rows[j+1][k]);D=Vector(rows[j+1][m])
                s=a-k;w=t-j
                pt=A.lerp(B,s).lerp(C.lerp(D,s),w)
                normal=(B-A).cross(C-A).normalized()
                flow=Vector(direction)+.376*Vector((rng.uniform(-1,1),rng.uniform(-1,1),rng.uniform(-1,1)))
                fw=flow-normal*normal.dot(flow)
                side=normal.cross(fw).normalized()
                r=rng.uniform(.000477,.00179) if ear else rng.uniform(.000293,.001247)
                h=rng.uniform(.432,1.281)*length*(1.056 if ear else .689)
                mid=pt+normal*.00009
                end=mid+h*fw.normalized()+normal*rng.uniform(.00046,.00207)
                off=len(v)
                color=colour(*pt,ear)*rng.uniform(.865,1.194)
                v.extend([tuple(mid-r*side),tuple(end),tuple(mid+r*side)])
                paint.extend([color,color*1.083,color])
                polys.append((off,off+1,off+2))
            o.portraits.append((len(o.v),paint))
            mesh(v,polys,pigment,True)
        def contour(profile,n=16,**kw):
            rows=[[(x,w*a,z+h*b) for a,b in circle(n)] for x,z,w,h in profile]
            surface(rows,**kw)
        def bands(profile,n=14,**kw):
            rows=[[(x+a*w,y+b*d,z) for a,b in circle(n)] for z,x,y,w,d in profile]
            surface(rows,**kw)
        def lock(origin,direction,other,radius):
            # Tapered, asymmetric tufts. The small returns at the tips break
            # the large edge into uneven clumps, especially in side light.
            p=Vector(origin);flow=Vector(direction);swirl=Vector(other)
            up=swirl.normalized()
            out=up.cross(flow).normalized()
            v=[];paint=[];polys=[]
            for j,(t,s) in enumerate([(0,.36),(.151,1),(.48,.73),(.77,.37),(1,.024)]):
                mid=p+t*flow+swirl*(sin(pi*t)+t**4*.22)
                for a,b in circle(6):
                    q=mid+radius*s*(up*a*.65+out*b)
                    v.append(tuple(q));paint.append(colour(*p,origin[0]>0)*(.97+.109*t))
                    if j:
                        i=len(v)-1
                        k=i+1 if i%6!=5 else i-5
                        polys.append((i-6,k-6,k,i))
            o.portraits.append((len(o.v),paint))
            mesh(v,polys,pigment,True)
        with o.group('Root'):
            contour([(-.263,.328,.017,.024),(-.249,.339,.059,.074),(-.206,.356,.09,.095),
              (-.143,.357,.101,.1),(-.083,.362,.084,.085),(-.021,.336,.093,.108),
              (.05,.329,.105,.119),(.119,.331,.115,.132),(.171,.343,.11,.14),(.2,.347,.091,.121),
              (.24,.357,.054,.083),(.248,.364,.033,.039)],20,cover=548)
            bands([(.231,.151,0,.033,.048),(.276,.153,0,.081,.093),(.329,.18,0,.09,.099),
                 (.388,.191,0,.094,.1),(.428,.199,0,.089,.092),(.465,.213,0,.086,.081),
                 (.496,.228,0,.081,.074),(.542,.255,0,.067,.067),(.568,.263,0,.044,.036)],18,
                 cover=347,direction=(-.68,0,-1),length=.02)
            with local((.22,0,.471),0,0,.522):
                cyl((0,0,0),.089,.03,d['collier'],26,.088)
                for z in (-.012,.013):torus((0,0,z),.0886,.0017,'leather · chestnut',21)
                torus((-.091,.0,.007),.019,.003,'maillechort',16,6,'y')
                with local((.09,.0,-.019),0,0,.51):rod((-.003,0,0),(.003,0,0),.015,'cuivre jaune',16)
        with o.group('Muzzle'):
            contour([(.181,.554,.018,.052),(.206,.568,.063,.078),(.254,.571,.091,.09),
                (.29,.568,.098,.091),(.321,.567,.093,.083),(.352,.555,.077,.068),(.364,.538,.062,.047),
                (.403,.532,.053,.041),(.445,.536,.042,.03),(.459,.536,.033,.021)],22,
                cover=374,direction=(-.72,.07,-.325),length=.0121)
            contour([(.311,.485,.057,.024),(.353,.481,.059,.022),(.396,.484,.046,.023),
                    (.428,.488,.037,.014),(.438,.488,.021,.009)],15,cover=67,length=.011)
            oval((.46,0,.544),(.041,.062,.035),d['truffe'],.7,17,9)
            oval((.409,.0,.491),(.075,.052,.017),d['lèvre'],.71,12,6)
            oval((.439,.0,.485),(.046,.036,.009),d['langue'],.776,13,6)
            for s in (-1,1):
                ell((.475,.018*s,.546),(.0061,.0097,.0053),'pupil · charcoal',11,6)
                ell((.34,s*.063,.578),(.016,.016,.015),d['paupière'],12,7)
                ell((.348,s*.065,.579),(.011,.013,.011),d['œil'],13,7)
                ell((.353,s*.067,.579),(.0061,.0079,.0081),'pupil · charcoal',12,6)
                ell((.359,s*.066,.582),.00158,'highlight',7,4)
                round_trail([(.354,.058*s,.583),(.343,.07*s,.59),(.328,.082*s,.582)],.0024,d['paupière'],5)
                seam([(.447,.019*s,.506),(.427,.038*s,.501),(.388,.055*s,.497),(.362,.062*s,.509)],.0024,d['lèvre'],6)
                for j in range(13):
                    x=rng.uniform(.389,.445);z=.515+rng.random()*.027
                    y=s*(.054-(x-.386)*.239-(z-.527)**2*6)
                    ell((x,y,z),rng.uniform(.0011,.0024),d['poil court'],6,4)
                ear=[(.395,.198,.108*s,.019,.011),(.408,.183,.113*s,.047,.02),(.457,.191,.116*s,.061,.021),
                    (.516,.219,.114*s,.063,.022),(.565,.243,.104*s,.059,.026),(.612,.251,.084*s,.034,.022),
                    (.621,.248,.082*s,.019,.013)]
                bands(ear,15,cover=257,direction=(-.324,0,-1),length=.023,ear=True)
                for j in range(18):
                    x=.132+j*.0068
                    v=s*(.12+rng.uniform(-.005,.004))
                    z=.416+(.19-x)**2*10.1+rng.uniform(-.004,.003)
                    lock((x,v,z),(rng.uniform(-.027,-.004),-.006*s,-rng.uniform(.026,.057)),
                        (rng.uniform(.001,.008),.006*s,.001),rng.uniform(.005,.011))
        with o.group('Tail'):
            path=catmull([(-.191,0,.397),(-.267,.012,.421),(-.327,.016,.459),
                (-.379,.01,.502),(-.428,0,.52)],3)
            rows=[]
            for i,pt in enumerate(path):
                q=i/(len(path)-1);r=.032*(1-.879*q)
                rows.append([(pt[0]+b*r*.57,pt[1]+a*r*.737,pt[2]+b*r) for a,b in circle(12)])
            surface([row[::-1] for row in rows],168,(-.2,.0,-1),.024)
            for i,pt in enumerate(path[2:-1]):
                for s in (-1,1):
                    q=i/(len(path)-3)
                    lock((pt[0],pt[1]+s*.005,pt[2]-.004),
                         (-rng.uniform(.039,.072),s*rng.uniform(.003,.011),-(.03+sin(q*pi)*.044)*rng.uniform(.74,1.08)),
                         (-.006,.008*s,-.011),rng.uniform(.006,.013)*(1-.55*q))
        for i,x in enumerate((-.151,.151)):
            for s in (-1,1):
                y=s*.075
                suffix=('Hind' if i==0 else 'Front')+sign(s)
                t=.05 if i==0 else -.022
                with o.group(suffix):
                    bands([(.164,x+t,y,.026,.023),(.204,x+t*.81,y,.042,.031),(.242,x+t*.57,y,.055,.039),
                       (.288,x,y,.069,.0465),(.329,x-.013,y*.943,.071,.047),(.391,x-.011,y*.756,.049,.048),
                       (.411,x,y*.75,.032,.024)],14,cover=105,direction=(-.47,0,-1),length=.016)
                with o.group('Paw'+suffix):
                    off=-.053 if i==0 else .009
                    bands([(.027,x+.005,y,.032,.025),(.045,x+off*.388,y,.028,.022),(.065,x+off*.794,y,.025,.02),(.095,x+off,y,.021,.019),
                       (.117,x+off*.713,y,.024,.021),(.159,x+t*.789,y,.034,.025),(.188,x+t,y,.033,.03),
                       (.209,x+t,y,.023,.02)],12,cover=85,direction=(-.23,0,-1),length=.012)
                    bands([(.004,x+.006,y,.04,.027),(.012,x+.009,y,.047,.033),(.029,x+.006,y,.042,.031),
                        (.045,x,y,.026,.021)],13,cover=40,length=.008)
                    for k in (-1,0,1):
                        ell((x+.049,y+k*.016,.01),(.006,.0044,.0048),d['collier'],7,5)
    return o.obj

