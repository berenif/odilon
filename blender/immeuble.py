"""Immeubles parisiens, en mètres. Un objet par empreinte cadastrale.
L'origine XY désigne le point de vue pour le choix des façades détaillées.
Les pentes, lucarnes, solins et souches partagent le même profil de toiture.
"""
import math
from random import Random
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
import bpy

FALLBACKS = {
    'plaster_light': 'plaster', 'stone': 'plaster', 'zinc_light': 'zinc',
    'zinc_dark': 'zinc', 'glass_dark': 'glass', 'glass_warm': 'glass',
    'wood': 'stone', 'shutter': 'wood', 'iron': 'zinc_dark', 'soot': 'iron',
    'terracotta': 'brick', 'brick': 'plaster', 'park': 'shutter'
}
Z = (0., 0., 1.)
X = (1., 0., 0.)
Y = (0., 1., 0.)


def sub(a, b):
    return tuple(x-y for x, y in zip(a, b))


def plus(a, b, d=1.):
    return (a[0]+b[0]*d, a[1]+b[1]*d, a[2]+b[2]*d)


def cross(a, b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])


def unit(a):
    s = max(1e-8, math.hypot(*a))
    return (a[0]/s, a[1]/s, a[2]/s)


class Batch:
    def __init__(self):
        self.vertices, self.faces, self.ids, self.variations = [], [], [], []
        self.slots = {}

    def add(self, pts, mat, shade=.92):
        i = len(self.vertices)
        self.vertices.extend(pts)
        self.faces.append(tuple(range(i, i+len(pts))))
        self.ids.append(self.slots.setdefault(mat, len(self.slots)))
        self.variations.append(shade)

    def box(self, o, dx, dy, dz, mat, shade=.92):
        i = len(self.vertices)
        a, b = plus(o, dx), plus(o, dy)
        c = plus(a, dy)
        self.vertices.extend((o, a, c, b, plus(o,dz), plus(a,dz), plus(c,dz), plus(b,dz)))
        self.faces.extend(((i+3,i+2,i+1,i), (i+4,i+5,i+6,i+7),
                           (i,i+1,i+5,i+4), (i+1,i+2,i+6,i+5),
                           (i+2,i+3,i+7,i+6), (i+3,i,i+4,i+7)))
        self.ids.extend([self.slots.setdefault(mat,len(self.slots))]*6)
        self.variations.extend([shade]*6)

    def rect(self,x,y,z,w,d,h,mat,shade=.92):
        self.box((x,y,z),(w,0,0),(0,d,0),(0,0,h),mat,shade)

    def beam(self, a, b, w, mat, shade=.92, depth=None):
        d = sub(b,a)
        if math.hypot(*d) < .001:
            return
        u = unit(cross(d,Z if abs(d[2]) < .99*math.hypot(*d) else X))
        v = unit(cross(d,u))
        h = depth or w
        o = plus(plus(a,u,-w*.5),v,-h*.5)
        self.box(o,tuple(t*w for t in u),tuple(t*h for t in v),d,mat,shade)

    def finish(self,name,materials,collection):
        m = bpy.data.meshes.new(name)
        m.from_pydata(self.vertices, [], self.faces)
        first = next((v for v in materials.values() if isinstance(v,bpy.types.Material)),None)
        for key in self.slots:
            while key not in materials and key in FALLBACKS:
                key = FALLBACKS[key]
            m.materials.append(materials.get(key,first))
        m.polygons.foreach_set('material_index',self.ids)
        # Scalaire par face, lisible par le nœud Attribute dans Cycles.
        v = m.attributes.new('variation','FLOAT','FACE')
        v.data.foreach_set('value',self.variations)
        m.update()
        obj = bpy.data.objects.new(name,m)
        collection.objects.link(obj)
        return obj


def clip(loop, y, keep_high):
    result = []
    if not loop:
        return result
    a = loop[-1]
    for b in loop:
        if (a[1] < y) != (b[1] < y):
            f = (y-a[1])/(b[1]-a[1])
            result.append((a[0]+f*(b[0]-a[0]),y))
        if (b[1] >= y) == keep_high:
            result.append(b)
        a = b
    return result


def area(p):
    return sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(p,p[1:]+p[:1]))*.5


def cut(poly, q, axis=0):
    """Intervalles de la toiture, y compris les ailes de part et d'autre d'une cour."""
    points=[]
    for a,b in zip(poly,poly[1:]+poly[:1]):
        if (a[axis] < q) != (b[axis] < q):
            t=(q-a[axis])/(b[axis]-a[axis])
            points.append(a[1-axis]+t*(b[1-axis]-a[1-axis]))
    points.sort()
    return list(zip(points[::2],points[1::2]))


def pot(g,x,y,z,r,h,detail,rng):
    # Petit évasement de la lèvre, fût légèrement conique et intérieur noirci.
    n=10 if detail==2 else 6
    ring=[(math.cos(i*math.tau/n),math.sin(i*math.tau/n)) for i in range(n)]
    def row(height,radius):
        return [(x+u*r*radius,y+v*r*radius,z+h*height) for u,v in ring]
    rings=[row(0,1.08),row(.86,.87),row(.89,1.06),row(1,1.05),row(1,.75),row(.79,.74)] if detail==2 else [row(0,1.08),row(1,.92)]
    color = rng.choice(['terracotta']*6+['brick','soot'])
    tint=rng.uniform(.76,1)
    for k,(a,b) in enumerate(zip(rings,rings[1:])):
        for j in range(n):
            g.add([a[j-1],a[j],b[j],b[j-1]],color if k<4 else 'soot',tint)
    g.add(rings[-1],'soot',.75)


def chimney(g, x,y,z, length,top,detail,rng):
    width=rng.uniform(.46,.71)
    u,v=x-width*.5,y-length*.5
    mat=rng.choice(['plaster','plaster_light','stone','plaster','brick'])
    g.rect(u,v,z,width,length,top-z-.09,mat,rng.uniform(.75,.91))
    g.rect(u-.065,v-.055,top-.12,width+.13,length+.11,.12,'zinc_dark')
    if detail==2:
        g.rect(u-.025,v-.03,top-.21,width+.05,length+.06,.09,'stone',.76)
        g.rect(u-.03,v-.035,z+.04,width+.06,length+.07,.52,'zinc')
        g.rect(u-.044,v-.045,z+.529,width+.088,length+.09,.047,'zinc_dark')
        # Larmier et tiges de maintien de la souche.
        for off in (.08,length-.08):
            g.beam((u-.021,v+off,z+.55),(u-.021,v+off,top-.201),.026,'iron')
        g.rect(u-.068,v-.06,top-.027,width+.136,length+.12,.036,'stone',.81)
    n=max(1,int(length/.335))
    for j in range(n):
        xx=x+rng.uniform(-.055,.055)
        yy=v+(j+.5)*length/n
        height=rng.uniform(.23,.58)
        if detail==0:
            g.rect(xx-.105,yy-.105,top,.21,.21,height,'terracotta')
        elif rng.random()>.13:
            pot(g,xx,yy,top,rng.uniform(.102,.133),height,detail,rng)
            if detail==2 and height>.48 and j==0:
                # Petit chapeau de pluie en tôle, ouvert sur les côtés.
                for s in (-1,1):
                    g.rect(xx-.018,yy+s*.103,top+height-.02,.036,.027,.118,'soot')
                g.rect(xx-.148,yy-.148,top+height+.091,.296,.296,.041,'zinc_dark')
        else:
            g.rect(xx-.13,yy-.13,top,.26,.26,.075,'iron')


def antenna(g,x,y,z,rng,detail):
    mast=z+rng.uniform(2.1,3.9)
    g.beam((x,y,z-.12),(x,y,mast+.1),.026,'iron')
    a=math.atan2(y,x)+math.pi*.5+rng.uniform(-.63,.63)
    u=(math.cos(a),math.sin(a),0)
    v=(-u[1]*.83,u[0]*.83,.56)
    p=(x,y,mast-.13)
    g.beam(plus(p,u,-.46),plus(p,u,1.11),.023,'iron')
    for i in range(8):
        q=plus(p,u,-.42+i*.211)
        w=.42-i*.032
        g.beam(plus(q,v,-w),plus(q,v,w),.014,'iron')
    if detail==2 and mast-z>3.41:
        for i in range(3):
            a=math.tau*i/3
            g.beam((x,y,mast-1.6),(x+1.9*math.cos(a),y+1.9*math.sin(a),z-.58),.007,'iron')


def facade(g,a,b,eave,roof,storeys,depth,wall,level,rng,style):
    # Le repère tangent est direct, avec Y local vers l'intérieur.
    x,y=a
    dx,dy=b[0]-x,b[1]-y
    length=math.hypot(dx,dy)
    if length<.015:
        return
    ux,uy=dx/length,dy/length
    def p(u,v,h):
        return (x+u*ux+v*uy,y+u*uy-v*ux,h)
    def panel(u,v,h,w,t,mat,shade=.92):
        if min(w,t)>.001:
            g.add((p(u,v,h),p(u+w,v,h),p(u+w,v,h+t),p(u,v,h+t)),mat,shade)
    def block(u,v,h,w,d,t,mat,shade=.92):
        g.box(p(u,v,h),(ux*w,uy*w,0),(-uy*d,ux*d,0),(0,0,t),mat,shade)
    # Pignons découpés suivant le brisis et le terrasson.
    stops=[0,length]
    if abs(uy)>.001:
        stops+= [(k-y)/uy for k in depth if .001<(k-y)/uy<length-.001]
    stops.sort()
    for l,r in zip(stops,stops[1:]):
        z1,z2=roof(y+uy*l),roof(y+uy*r)
        path=[p(l,0,eave),p(r,0,eave)]
        if z2>eave+.001:path.append(p(r,0,z2))
        if z1>eave+.001:path.append(p(l,0,z1))
        if len(path)>2:g.add(path,wall)
    if level>0 and length>3.64:
        # Descentes pluviales sous les chéneaux, avec brides et coude.
        drain=Random(int(37*x-13*y+length*321))
        if length>6.1:
            for u in ([.22,length-.218] if length>13 else [.217]):
                pipe=style.get('pipe','zinc_dark')
                block(u-.046,.144,.12,.092,.087,eave-.23,pipe)
                block(u-.07,.182,eave-.34,.142,.144,.19,'zinc')
                for i in range(1,round(eave/2.1)):
                    block(u-.066,.167,eave-i*2.1,.132,.137,.065,
                          'iron' if pipe=='zinc_dark' else 'flashing')
        # Souches adossées au mur coupe-feu, distinctes des conduits
        # qui sortent directement du terrasson.
        if style['stacks'] and abs(uy)>.35 and length>5.6 and drain.random()<.66:
            along=length*drain.uniform(.24,.68)
            cap=roof(y+uy*along)
            if cap>eave+.36:
                w=min(2.4,.16*length)
                z=max(cap,roof(y+uy*(along+.5*w)),roof(y+uy*(along-.5*w)))+drain.uniform(.92,1.9)
                block(along-w*.5,.087,eave,w,.61,z-eave,'plaster_light',.89)
                block(along-w*.5-.062,.159,z-.10,w+.124,.724,.139,'zinc_dark')
                for j in range(int(w/.36)):
                    if drain.random()<.18:continue
                    xx,yy,_=p(along-w*.5+.186+.36*j,-.23,0)
                    pot(g,xx,yy,z+.034,drain.uniform(.101,.144),drain.uniform(.32,.68),level,drain)
                if level==2 and length>9 and drain.random()<.29:
                    xx,yy,_=p(along,-.49,0)
                    antenna(g,xx,yy,z,drain,level)
        # Sur les pignons, l'ouverture de ventilation est prise dans un
        # encadrement de pierre. Les retours parallèles au faîtage ont
        # plutôt de petites baies verticales sous la couvertine.
        straight=abs(uy)<.28
        count=max(1,int(length/3.2)) if straight else 1
        for n in range(count):
            xmid=(n+.5)*length/count
            if not straight:
                # Choisir la partie la plus haute, sans couper les rives.
                xmid=max((length*k/9 for k in range(2,8)),key=lambda t:roof(y+uy*t))
            span=min(roof(y+uy*(xmid+u)) for u in (-.68,0,.68))-eave
            if span<1.38:
                continue
            if straight:
                h=min(1.39,span-.59)
                w=min(.92,length/count*.443)
                z=eave+.276
                panel(xmid-w/2,.017,z,w,h,'glass_dark')
                for u in (xmid-w/2-.063,xmid+w/2):
                    block(u,.097,z,.063,.113,h,'stone')
                panel(xmid-.021,.032,z,.042,h,'wood')
                panel(xmid-w/2,.037,z+h*.673,w,.044,'wood')
                block(xmid-w/2-.079,.113,z+h,w+.158,.147,.072,'stone')
                block(xmid-w/2-.109,.163,z-.08,w+.218,.196,.083,'zinc_dark')
            elif level==2 or span>3.9:
                radius=min(.421,.242*span)
                z=eave+span*.49
                def circle(i,ratio,v):
                    a=i*math.tau/16
                    return p(xmid+ratio*radius*math.cos(a),v,z+ratio*radius*math.sin(a))
                g.add([circle(i,1,.019) for i in range(16)],'glass_dark')
                for i in range(16):
                    g.add([circle(i,1.25,.134),circle(i+1,1.25,.134),
                           circle(i+1,1,.134),circle(i,1,.134)],'stone',.98 if i%2 else .86)
                    for r in (1,1.25):
                        g.add([circle(i,r,.002),circle(i+1,r,.002),circle(i+1,r,.134),
                               circle(i,r,.134)],'stone')
                for i in (-2,-1,0,1,2):
                    width=radius*math.sqrt(1-(i*.32)**2)
                    block(xmid-width,.079,z+radius*i*.32,2*width,.046,.036,'iron')
    bays=min(17,int(length/style['pitch']+.33))
    if bays<1 or length<2.1 or level<0:
        panel(0,0,0,length,eave,wall)
        return
    pitch=length/bays
    storey=eave/storeys
    w=min(style['width'],pitch*.61)
    h=min(2.04,storey*.65)
    hero=level==2
    details=Random(round(3191*x+4529*y+length*137))
    ornate=style['ornament'] and length>4.5
    doorway=bays//2 if hero and bays>=3 and storey>2.56 else -1
    door_centre=(doorway+.5)*pitch
    door_width=min(1.71,pitch*.714)
    if not hero:
        panel(0,0,0,length,eave,wall)
    if level:
        block(-.04,.18,eave-.18,length+.08,.23,.18,'stone')
        block(-.05,.235,eave-.025,length+.1,.285,.063,'zinc_dark')
        if hero:
            block(-.02,.108,eave-.35,length+.04,.14,.17,'stone',.86)
            pieces=[(.01,length-.01)] if doorway<0 else [
                (.01,door_centre-door_width*.5),(door_centre+door_width*.5,length-.01)]
            for l,r in pieces:
                block(l,.08,0,r-l,.13,min(.68,eave*.2),'stone',.79)
            if ornate:
                block(-.035,.199,eave-.197,length+.07,.206,.051,'plaster_light')
                block(-.019,.138,eave-.347,length+.038,.148,.037,'stone')
                teeth=max(3,round(length/.322))
                for n in range(teeth):
                    block((n+.5)*length/teeth-.053,.176,eave-.302,.106,.129,.114,'stone')
                # Chaînes d'angle, assises à joints creux.
                courses=max(6,round((eave-.359)/.489))
                rise=(eave-.359)/courses
                for n in range(courses):
                    q=min((pitch-w)*.37,.327 if n%2 else .241)
                    for side in (.007,length-.007-q):
                        block(side,.058,rise*n,q,.068,rise-.017,'stone',.88+.046*(n%2))
        if abs(uy)<.15:
            g.beam(p(0,.251,eave+.026),p(length,.251,eave+.026),.115,'zinc')
            for n in range(1+int(length/20)):
                j=(n+.23)*length/(1+int(length/20))
                j=min(length-.16,(round(j/pitch))*pitch+.13)
                g.beam(p(j,.095,.15),p(j,.095,eave-.27),.091,style.get('pipe','zinc_dark'))
                g.beam(p(j,.095,eave-.27),p(j,.247,eave+.04),.091,'zinc_dark')
    balconies=style.get('balconies')
    if balconies is None:
        balconies=(-1,2) if storeys>4 and style['balcony'] else (-1,)
    for floor in range(storeys):
        z=floor*storey
        balcony=level and length>4.8 and floor>0 and (
            floor in balconies or floor-storeys in balconies)
        sill=z+(.21 if balcony else min(.78,storey*.21))
        win_h=h+(.31 if balcony else 0)
        if hero:
            if floor==0 and doorway>=0:
                panel(0,0,z,door_centre-door_width*.5,sill-z,wall)
                panel(door_centre+door_width*.5,0,z,length-door_centre-door_width*.5,sill-z,wall)
            else:
                panel(0,0,z,length,sill-z,wall)
            panel(0,0,sill+win_h,length,z+storey-sill-win_h,wall)
        if balcony:
            block(.07,.59,sill-.16,length-.14,.62,.155,'stone')
            block(.065,.566,sill+.855,length-.13,.041,.045,'iron')
            block(.065,.553,sill+.084,length-.13,.03,.032,'iron')
            count=int(length/(.15 if hero else .72))
            for n in range(count+1):
                k=.08+(length-.16)*n/count
                block(k,.55,sill,.024,.024,.88,'iron')
            if hero:
                if ornate:
                    block(.07,.601,sill-.153,length-.14,.152,.036,'plaster_light')
                    block(.064,.548,sill+.703,length-.128,.025,.023,'iron')
                for k in range(bays):
                    j=(k+.5)*pitch
                    g.beam(p(j,.025,sill-.59),p(j,.464,sill-.146),.078,'stone')
                    block(k*pitch,.567,sill,.049,.048,.899,'iron')
                    if ornate:
                        # Médaillons en fer plat, entre lisses et barreaux.
                        for side in (-1,1):
                            cx=j+side*pitch*.244
                            def bend(i,w):
                                t=math.pi*i/6
                                return p(cx+(.181+w)*math.cos(t),.559,sill+.408+(.261+w)*math.sin(t))
                            for n in range(12):
                                g.add([bend(n,0),bend(n,.027),bend(n+1,.027),bend(n+1,0)],'iron')
                            block(cx-.052,.576,sill+.358,.104,.038,.104,'iron')
                    if details.random()<.196:
                        # Jardinière en terre cuite sur la face intérieure.
                        block(j-.334,.53,sill+.54,.668,.184,.198,'terracotta')
                        for stem in range(17):
                            xx=j+details.uniform(-.305,.305)
                            yy=details.uniform(.395,.495)
                            p1=p(xx,yy,sill+.711)
                            p2=p(xx+details.uniform(-.12,.12),yy+.054,sill+details.uniform(.772,1.027))
                            g.add([p1,p(xx+.066,yy+.075,sill+.791),p2],'park',details.uniform(.75,1))
                for u in (.075,length-.075):
                    block(u,.564,sill+.855,.035,.56,.045,'iron')
        elif level and floor in (1,storeys-1):
            block(-.028,.084,z,length+.056,.11,.095,'stone')
        for k in range(bays):
            u=(k+.5)*pitch-w*.5
            v=-.136 if hero else .026
            glass=rng.choices(['glass','glass_dark','glass_warm'],[.47,.47,.06])[0]
            pane_tone=rng.uniform(.76,1)
            if not floor and k==doorway:
                edge=door_centre-door_width*.5
                lintel=sill+win_h
                panel(k*pitch,0,sill,edge-k*pitch,win_h,wall)
                panel(edge+door_width,0,sill,(k+1)*pitch-edge-door_width,win_h,wall)
                panel(edge,-.154,0,door_width,lintel,'glass_dark')
                for hand in (-1,1):
                    block(door_centre+hand*(door_width*.5+.068)-.068,.097,0,.136,.26,lintel,'stone')
                    left=door_centre+hand*door_width*.25-door_width*.244
                    block(left,-.076,0,door_width*.488,.08,lintel*.821,'shutter',.77)
                    for u0 in (left+.037,left+door_width*.488-.075):
                        block(u0,-.045,.085,.038,.046,lintel*.78,'iron')
                    block(door_centre+hand*.08-.026,-.036,1.04,.052,.065,.114,'iron')
                block(edge-.15,.165,lintel,door_width+.30,.348,.144,'stone')
                block(edge-.04,.227,.006,door_width+.08,.389,.072,'stone')
                continue
            panel(u,v,sill,w,win_h,glass,pane_tone)
            if hero:
                panel(k*pitch,0,sill,u-k*pitch,win_h,wall)
                panel(u+w,0,sill,(k+1)*pitch-u-w,win_h,wall)
                for side in (u-.079,u+w):
                    block(side,.042,sill,.079,.185,win_h,'stone')
                block(u-.111,.085,sill+win_h,w+.222,.231,.105,'stone')
                block(u-.139,.156,sill-.08,w+.278,.309,.084,'stone')
                if ornate and floor<storeys-1:
                    block(u-.139,.126,sill+win_h+.077,w+.278,.146,.052,'plaster_light')
                    if floor in (1,2):
                        # Clé saillante et petit larmier sur l'étage noble.
                        block(u+w*.5-.093,.162,sill+win_h-.018,.186,.184,.198,'stone')
                        block(u-.176,.196,sill+win_h+.166,w+.352,.212,.056,'stone')
                    block(u-.124,.058,sill-.169,w+.248,.071,.089,'plaster_light')
            if level:
                panel(u+w*.48,v+.009,sill,.053,win_h,'wood')
                panel(u,v+.012,sill+win_h*.69,w,.061,'wood')
                if hero:
                    for side in (u,u+w-.048):
                        panel(side,v+.016,sill,.048,win_h,'wood')
                    shade=details.random()
                    if shade<.24:
                        pull=details.uniform(.12,.6)*win_h
                        panel(u,-.055,sill+win_h-pull,w,pull,'shutter',details.uniform(.76,1))
                        block(u,-.037,sill+win_h-pull,w,.031,.034,'wood')
                    elif shade<.49:
                        q=u+(.07 if details.random()<.5 else w*.71)
                        panel(q,v+.005,sill,w*.202,win_h,'stone',.77)
                        panel(q+w*.074,v+.007,sill,w*.032,win_h,'wood')
                    if not balcony and floor>0:
                        # Appuis sur consoles et garde-corps de croisée, avec
                        # des trumeaux libres entre les fenêtres successives.
                        console=style.get('corbels') and floor>1
                        projection=.214 if console else .112
                        if console:
                            block(u-.132,.237,sill-.067,w+.264,.252,.071,'limestone')
                            for left in (u+.087,u+w-.205):
                                block(left,.169,sill-.21,.118,.181,.143,'limestone')
                                block(left-.02,.222,sill-.136,.158,.232,.069,'stone')
                        block(u,projection,sill+.382,w,.026,.032,'iron')
                        for n in range(7):
                            block(u+(n+.5)*w/7,projection-.001,sill,.021,.024,.401,'iron')
                        if console:
                            block(u,projection,sill+.098,w,.024,.03,'iron')
                            for edge in (u,u+w-.028):
                                block(edge,projection,sill+.382,.028,projection,.032,'iron')
                if style['shutters'] and pitch>1.86*w and rng.random()<.78:
                    closed=rng.random()<.17
                    paint='wood' if style['shutters']=='ivory' else 'shutter'
                    for side in (u,u+w*.5) if closed else (u-w*.455-.086,u+w+.086):
                        slat=w*(.5 if closed else .45)
                        panel(side,.057,sill,slat,win_h,paint,rng.uniform(.76,1))
                        if hero:
                            for line in range(1,11):
                                panel(side,.063,sill+win_h*line/11,slat,.014,'shutter',.751)
                            block(side,.076,sill,.035,.037,win_h,paint)
                            for offset in (.16,.81):
                                panel(side,.078,sill+offset*win_h,slat,.04,'iron')


def dormer(g,x,side,d,roof,rise,detail,rng,front=0):
    # Lucarne à fronton ou à capucine avec jouées en zinc. Le dos
    # disparaît là où le rampant retrouve le niveau de la couverture.
    w=rng.uniform(.92,1.17)*min(1,rise*.668)
    margin=min(.149,.069*rise)
    y=margin+front if side==1 else d-margin
    z=roof(y)+.033
    h=min(rise*.614,1.66)
    if h<.624:return
    yes=side
    def p(u,v,dz):
        return (x+u*yes,y+v*yes,z+dz)
    def panel(u,v,dz,a,b,material):
        g.add((p(u,v,dz),p(u+a,v,dz),p(u+a,v,dz+b),p(u,v,dz+b)),material)
    def block(u,v,dz,a,b,c,material):
        g.box(p(u,v,dz),(a*yes,0,0),(0,b*yes,0),(0,0,c),material)
    a=-w*.5
    panel(a,0,-.17,w,h+.27,'zinc_dark')
    pane=rng.choice(['glass_dark','glass','glass_dark'])
    if (int(x*153.6+d*67)+side)%7==1:pane='glass_warm'
    panel(a+.071,-.014,.055,w-.142,h-.13,pane)
    for u in (a-.012,-.027,-a-.077):
        block(u,-.055,0,.071,.089,h,'wood')
    panel(a,-.06,h*.695,w,.054,'wood')
    block(a-.055,-.119,-.048,w+.11,.298,.092,'stone')
    block(a-.038,-.086,h-.045,w+.076,.142,.093,'wood')
    stop=.1
    while stop<d*.36 and roof(y+yes*stop)<z+h+.067:
        stop+=.095
    for u in (a,-a):
        g.add([p(u,0,-.23),p(u,stop,-.23),p(u,stop,h),p(u,0,h)],'zinc')
        if detail==2:
            g.beam(p(u,-.02,h+.014),p(u,stop,h+.014),.044,'iron')
    crest=rng.choice([.08,.14,.22])*min(1,rise/2.)
    for s in (-1,1):
        u=(w*.5+.126)*s
        g.add([p(0,-.15,h+crest),p(u,-.15,h),p(u,stop,h),p(0,stop,h+crest-.07)],'zinc')
        g.beam(p(0,-.151,h+crest),p(u,-.151,h),.077,'zinc_light')
    g.add([p(a-.105,-.077,h),p(-a+.105,-.077,h),p(0,-.077,h+crest)],'stone')


def skylight(g,x,y,w,l,roof,detail,rng):
    a,b=y-l*.5,y+l*.5
    def quad(wide,u,v,material,dz):
        left,right=x-wide*.5,x+wide*.5
        g.add([(left,u,roof(u)+dz),(right,u,roof(u)+dz),
               (right,v,roof(v)+dz),(left,v,roof(v)+dz)],material)
    quad(w+.12,a-.052,b+.052,'zinc_dark',.088)
    quad(w,a,b,rng.choice(['glass','glass_dark','glass']),.117)
    if detail:
        # Cadre sur costière, ancré au-dessus du joint debout.
        ll,rr=x-w*.5-.06,x+w*.5+.06
        ab,bb=a-.052,b+.052
        frame=[(ll,ab),(rr,ab),(rr,bb),(ll,bb)]
        for (u,v),(s,t) in zip(frame,frame[1:]+frame[:1]):
            g.add([(u,v,roof(v)-.018),(s,t,roof(t)-.018),(s,t,roof(t)+.09),(u,v,roof(v)+.09)],'zinc_dark')
    if detail==2:
        for xx in (x-w*.5,x,x+w*.5):
            g.beam((xx,a-.035,roof(a-.035)+.135),(xx,b+.035,roof(b+.035)+.135),.038,'zinc_light')
        for yy in (a,b):
            g.beam((x-w*.5-.035,yy,roof(yy)+.131),(x+w*.5+.035,yy,roof(yy)+.131),.043,'zinc_light')


def building(name, poly, base, height, detail, seed, materials, collection, eave=None,
             *, stacks=True, covering=None, ridge_angle=None, elevation=None):
    """Ajoute un seul maillage. Base et égout sont des altitudes absolues,
    height est la hauteur jusqu'au faîtage sans les cheminées ni l'antenne.
    Les bâtiments irréguliers sont triangulés avant découpe par le profil.
    """
    poly=[(float(p[0]),float(p[1])) for p in poly]
    if len(poly)>1 and math.dist(poly[0],poly[-1])<.001:
        poly.pop()
    poly=[p for k,p in enumerate(poly) if math.dist(p,poly[k-1])>.001]
    if len(poly)<3 or abs(area(poly))<.2 or height<.45:
        return None
    if area(poly)<0:
        poly.reverse()
    rng=Random(seed)
    # Repère du plus petit rectangle englobant sur les principales
    # directions de façade, en gardant les décrochements du cadastre.
    edges=sorted([(math.dist(a,b),math.atan2(b[1]-a[1],b[0]-a[0]))
                  for a,b in zip(poly,poly[1:]+poly[:1])],reverse=True)
    def bounds(angle):
        c,s=math.cos(angle),math.sin(angle)
        ps=[(x*c+y*s,-x*s+y*c) for x,y in poly]
        X,Y=zip(*ps)
        return ps,min(X),min(Y),max(X)-min(X),max(Y)-min(Y)
    best=float('inf')
    for length,angle in edges[:8]:
        _,x0,y0,L,D=bounds(angle)
        if L*D<best-.011:
            best=L*D
            theta=angle if L>=D else angle+math.pi*.5
    # Une aile en retour sur une cour possède souvent un mur mitoyen en
    # biais. Les couvertures suivent alors la longue façade exposée. Un
    # ressaut en avant de celle-ci reçoit une petite terrasse en zinc.
    front,span=0.,.14
    if detail==2:
        for a,b in zip(poly,poly[1:]+poly[:1]):
            width=math.dist(a,b)
            if width<5.:continue
            arc=math.atan2(b[0]*a[1]-a[0]*b[1],a[0]*b[0]+a[1]*b[1])
            if arc<=span:continue
            t=math.atan2(b[1]-a[1],b[0]-a[0])
            _,_,lo,L,D=bounds(t)
            cutback=-math.sin(t)*a[0]+math.cos(t)*a[1]-lo
            if L>.96*D and L*D<best*1.36 and cutback<min(.16*D,1.85):
                front,theta,span=max(0,cutback),t,arc
    if ridge_angle is not None:
        front,theta=0.,ridge_angle
    points,x0,y0,L,D=bounds(theta)
    P=[(x-x0,y-y0) for x,y in points]
    if min(L,D)<.14:
        return None
    cam=(-x0,-y0)
    detail=max(0,min(int(detail),2))
    if eave is None:
        rise=min(height*.27,rng.uniform(3.54,4.68),D*rng.uniform(.266,.389))
    else:
        rise=max(0,min(height*.54,height+base-eave,D*.69,3.8+1.05*(seed%11)/10))
    if rise<.42:
        rise=0.
    H=height-rise
    mansard=rise>(1.12 if detail==2 else 1.92) and D>5.16 and rng.random()<(.94 if detail==2 else .73)
    peak=front+(D-front)*rng.uniform(.447,.549)
    if mansard:
        hip=min(rise*rng.uniform(.345,.457),D*.167)
        brisis=H+rise*rng.uniform(.666,.779)
        profile=[(front,H),(hip+front,brisis),(peak,height),(D-hip,brisis),(D,H)]
    elif rise:
        profile=[(front,H),(peak,height),(D,H)]
    else:
        profile=[(0,H),(D,H)]
    if profile[0][0]>.005:
        profile.insert(0,(0,H))
    else:
        profile[0]=(0,H)
    edges_y=[y for y,_ in profile]
    sections=list(zip(profile,profile[1:]))
    def roof(y):
        for (u,h),(v,t) in sections:
            if y<=v+.00001:
                return h+(t-h)*(y-u)/(v-u)
        return H

    batch=Batch()
    wall=rng.choice(['plaster','plaster_light','plaster','plaster','stone'])
    zinc=rng.choices(['zinc','zinc_light','zinc_dark'],weights=[.64,.15,.21])[0]
    if covering:
        zinc=covering
    floors=max(1,min(11,round(H/rng.uniform(2.84,3.38))))
    style={'pitch':rng.uniform(2.34,3.16),'width':rng.uniform(1.05,1.4),
           'ornament':seed%5<3, 'stacks':stacks,
           'balcony':rng.random()<.76,'shutters':rng.random()<.49}
    if elevation:
        style.update(elevation)
        wall=style.get('wall',wall)
    for a,b in zip(P,P[1:]+P[:1]):
        d=(b[0]-a[0])*(cam[1]-a[1])-(b[1]-a[1])*(cam[0]-a[0])
        level=detail if d<0 and H>2.85 else -1
        if d>=0 and detail==2 and H>2.85:
            level=0
        facade(batch,a,b,H,roof,floors,edges_y,wall,level,rng,style)
        # Relevé du zinc sur le mur mitoyen et couvertines.
        if detail>0 and abs(b[1]-a[1])>.7*math.dist(a,b):
            ts=[0.,1.]+[(y-a[1])/(b[1]-a[1]) for y in edges_y
                       if min(a[1],b[1])<y<max(a[1],b[1])]
            ts.sort()
            for u,v in zip(ts,ts[1:]):
                def bound(t):
                    y=a[1]+(b[1]-a[1])*t
                    return (a[0]+(b[0]-a[0])*t,y,roof(y)+.068)
                batch.beam(bound(u),bound(v),.115,'stone',.88,.159)
    batch.add([(x,y,0) for x,y in reversed(P)],wall)
    # L'intersection de chaque triangle avec une tranche de hauteur reste
    # convexe, même si le bâtiment d'origine est en U ou en équerre.
    triangles=tessellate_polygon([[Vector((x,y,0)) for x,y in P]])
    for ids in triangles:
        tri=[P[i] for i in ids]
        if area(tri)<0:tri.reverse()
        for (u,_),(v,_) in sections:
            f=clip(clip(tri,u,True),v,False)
            f=[a for i,a in enumerate(f) if math.dist(a,f[i-1])>.0001]
            if len(f)>2 and area(f)>.00001:
                batch.add([(x,y,roof(y)) for x,y in f],zinc,.94)
    if rise:
        for a,b in cut(P,peak,1):
            batch.beam((a,peak,height),(b,peak,height),.106,'zinc_light',.85)
        if mansard and detail:
            for fold in (front+hip,D-hip):
                for l,r in cut(P,fold,1):
                    batch.beam((l,fold,brisis+.016),(r,fold,brisis+.016),.058,'zinc')
    if detail>0 and rise:
        pitch=rng.uniform(.488,.674)
        x=rng.uniform(.1,.49)
        while x<L:
            seam=rng.uniform(.785,1)
            for a,b in cut(P,x):
                for (u,_),(v,_) in sections:
                    l,r=max(a,u),min(b,v)
                    if r-l>.081:
                        batch.beam((x,l,roof(l)+.015),(x,r,roof(r)+.015),
                                   .022,'zinc_light',seam,.038)
                        if detail==2 and r-l>2.91 and x+pitch<L:
                            # Les agrafes transversales sont décalées d'un bac à l'autre.
                            line=l+1.53+.66*math.sin(11.9*x)
                            while line<r-.15:
                                if any(left<=x and right>=x+pitch for left,right in cut(P,line,1)):
                                    batch.beam((x,line,roof(line)+.006),(x+pitch,line,roof(line)+.006),
                                               .013,'zinc',seam)
                                line+=2.61
            x+=pitch
    # Repartir les percements sur les intervalles disponibles de chaque
    # versant et réserver les deux pignons pour les souches.
    if detail>0 and rise>.95:
        use_dormers=mansard and style.get('dormers',True) and rng.random()<(.99 if detail==2 else .94)
        for sign in (-1,1):
            facing=(cam[1]-D*.5)*sign<0
            if not facing and detail==1:
                continue
            if use_dormers:
                y=.19+front if sign==1 else D-.19
                for a,b in cut(P,y,1):
                    count=int((b-a-.37)/style['pitch'])
                    for k in range(count):
                        x=a+(k+.5)*(b-a)/count
                        if rng.random()<.11:continue
                        if any(u<x-.64 and x+.64<v for u,v in cut(P,y+sign*hip*.8,1)):
                            dormer(batch,x,sign,D,roof,rise,detail,rng,front)
            y=front+(D-front)*(.311 if sign==1 else .691)
            for a,b in cut(P,y,1):
                for j in range(int((b-a)/5.2)):
                    x=a+2.6+5.2*j+rng.uniform(-.75,.75)
                    l=min(.98,D*.145)
                    if rng.random()>.48 and all(any(l0<x-.53 and x+.53<r0
                             for l0,r0 in cut(P,q,1)) for q in (y-l*.63,y+l*.63)):
                        skylight(batch,x,y,rng.uniform(.64,.89),l,roof,detail,rng)
    if not rise and detail:
        for a,b in zip(P,P[1:]+P[:1]):
            batch.beam((*a,height-.036),(*b,height-.036),.154,'zinc_dark',.81,.106)
        if min(D,L)>4.8:
            for l,r in cut(P,peak,1):
                if r-l<4:continue
                x=l+.6*(r-l)
                batch.rect(x-.59,peak-.43,height-.18,1.18,.86,.73,'zinc')
                batch.rect(x-.615,peak-.465,height+.55,1.23,.93,.062,'zinc_dark')
                for vent in range(4):
                    batch.rect(x-.39,peak-.455,height+.133+.075*vent,.78,.038,.043,'iron')
    if stacks and L>4 and D>2.8 and height>4:
        # Les souches sont des regroupements de conduits sous une dalle commune.
        used=[]
        for end in (-1,1):
            if rng.random()<(.35 if detail else .57):
                continue
            y=D*rng.uniform(.26,.705)
            spans=cut(P,y,1)
            if not spans:continue
            u,v=max(spans,key=lambda ab:ab[1]-ab[0])
            x=u+.468 if end<0 else v-.468
            if v-u<1.46:continue
            for a,b in cut(P,x):
                if a<y<b:
                    length=min(rng.uniform(1.05,2.4),1.85*min(y-a,b-y))
                    if length<.56:break
                    place=[roof(q) for q in (y,y-length*.5,y+length*.5)]
                    chimney(batch,x,y,min(place)-.17,length,max(place)+rng.uniform(.76,1.77),detail,rng)
                    used.append(x)
                    break
        extra=Random(seed+33)
        feature=extra.random()
        if detail>=1 and height>10 and (not used or (L>14 and feature<.69)):
            # Un ancien refend entre deux cages d'escalier regroupe les
            # conduits principaux au milieu d'une longue couverture.
            spans=cut(P,peak,1)
            if spans:
                l,r=max(spans,key=lambda ab:ab[1]-ab[0])
                x=l+(r-l)*extra.uniform(.318,.63)
                for a,b in cut(P,x):
                    if a+.71<peak<b-.71 and all(abs(x-j)>1.87 for j in used):
                        length=min(2.07,1.71*min(peak-a,b-peak))
                        chimney(batch,x,peak,height-.54,length,height+extra.uniform(1.30,2.01),detail,extra)
                        break
        if detail>0 and L>11 and feature>.78:
            spans=cut(P,peak,1)
            if spans:
                u,v=max(spans,key=lambda ab:ab[1]-ab[0])
                antenna(batch,u+(v-u)*rng.uniform(.14,.86),peak,height,rng,detail)
    obj=batch.finish(name,materials,collection)
    obj.rotation_euler.z=theta
    obj.location=(x0*math.cos(theta)-y0*math.sin(theta),
                  x0*math.sin(theta)+y0*math.cos(theta),base)
    return obj
