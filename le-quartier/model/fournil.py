"""The two shop windows. Each loaf has a crust, a foot and scores.
Shelf dimensions and item spacing are in metres. The lower display is
backed by oak, the upper rack stays open to the light and interior.
"""
from craft import *
from random import Random

def miche(p,w,d,h,kind,rng):
    # A hand-shaped loaf sits flat until its shoulder curves into a dome.
    with local(p,rng.uniform(-.234,.234)):
        n=20
        crown=rng.uniform(.077,.271)
        phase=rng.random()*6.28
        def pos(a,r,z):
            c=cos(a);s=sin(a)
            irregular=1+.016*sin(3*a+phase)+.014*sin(7*a+.4*z)+.011*cos(9*a+phase)
            return (.5*w*r*c*irregular,.5*d*r*s*irregular,h*z*(1+.029*s*cos(4*a+phase)))
        ring=[]
        for r,z in [(.75,.0),(.923,.083),(1.,.31),(.986,.493),(.901,.638),(.752,.793),(.493,.924),(.23,.99),(.05,1)]:
            ring.append([pos(i*2*pi/n,r,z) for i in range(n)])
        loft(ring,kind)
        seam_m='mie' if kind!='farine' else 'malt'
        def cut(u,v,angle,length):
            pts=[]
            for j in range(13):
                t=(j-6)/6
                x=u+length*t*cos(angle)
                y=v+length*t*sin(angle)
                z=min(1.,.322+.686*sqrt(max(.001,1.-x*x-y*y)))
                pts.append((.5*w*x,.5*d*y,h*z))
            tube(pts,.0078,seam_m,6)
            tube([(u+.006,v,z+.003) for u,v,z in pts],.0042,'croute',5)
        if kind in ('malt','farine'):
            for t in (0,pi/2):
                for a in (-.258,.258):cut(a*sin(t),a*cos(t),t+crown*.21,.727)
        else:
            for a in (-1,0,1):cut(a*.499,0,1.083,.538)
        if kind=='malt':
            for j in range(14):
                a=rng.uniform(-pi,pi);r=rng.uniform(.29,.855)
                x,y,z=pos(a,r,.319+.676*sqrt(1-r*r))
                ell((x,y,z),(.004,.0064,.004),'mie',5,3)

def tradition(x,y,z,length,tilt,twist,rng,dark=False):
    # Rest the heel against the base of the basket.
    h=length*.5
    with local((x,y,z),pi/2+twist,0,-tilt),local((h,0,.006)):
        d=rng.uniform(.038,.044)
        arc=rng.uniform(-.007,.005)
        rings=[]
        for k in range(19):
            u=(k-9)/9
            r=d*(1.015-.134*u*u)*(.0001+1-abs(u)**5)**.371
            rings.append([(u*h,r*a+u*u*arc,r*b*.963+.004*cos(6*u)) for a,b in circle(12)])
        loft(rings,'croute' if dark else 'crust')
        for k in range(5):
            pts=[]
            x=(k-2)*.3196*h
            for j in range(9):
                f=(j-4)*.25
                a=x+f*h*.163
                r=d*(.995-.146*(a/h)**2)
                pts.append((a,r*.552*f+arc*(a/h)**2,r*sqrt(1-.305*f*f)+.004*cos(a/h*6)))
            tube(pts,.0056,'mie',6)
            tube([(a,b+.005,c+.001) for a,b,c in pts],.0035,'baked',5)

def basket(x,y,z,w):
    # Oak splint retaining baskets, crossed staples and a curved brass rail.
    box((x,y,z+.024),(w,.401,.048),'brun')
    for s in (-1,1):
        for j in range(3):
            box((x,y+s*(.197+j*.009),z+.059+j*.043),(w+.011*j,.022,.035),'cedar')
            box((x+s*(.5*w+j*.006),y,z+.059+j*.043),(.022,.399,.034),'cedar')
    for xx in [x-w*.461,x,x+w*.461]:
        rod((xx,y-.209,z+.008),(xx,y-.24,z+.167),.012,'walnut',6)
    rod((x-.5*w-.028,y-.233,z+.169),(x+w*.5+.028,y-.233,z+.169),.011,'brass',9)
    for s in (-1,1):
        rod((x+s*w*.462,y+.191,z+.021),(x+s*w*.462,y+.211,z+.527),.009,'brass')
    rod((x-w*.462,y+.211,z+.527),(x+w*.462,y+.211,z+.527),.013,'brass')

def corbeille(x,y,z,w,rng):
    basket(x,y,z,w)
    n=int(w/.117)
    for i in range(n):
        xx=x+w*((i+.5)/n-.5)
        for k in (0,1):
            if k and i%7 not in (0,3,5):continue
            u=xx+(.025 if k else 0)+rng.uniform(-.009,.008)
            v=y-.104+k*.114
            length=rng.uniform(.602,.745)
            tradition(u,v,z+.048,length,1.068+k*.225+rng.uniform(-.055,.046),
                      .144*sin(xx*2.7)+rng.uniform(-.13,.14),rng,i%3==1)

def tarte(p,r,rng):
    lathe(p,[(0,r*.86),(.019,r),(.028,r),(.03,.93*r),(.021,.91*r)],'crust',19)
    x,y,z=p
    cyl((x,y,z+.028),.926*r,.014,'mie',19)
    fruit=rng.choice(['#982522','#91261a','#431721'])
    for j in range(12):
        ox,oy=circle(9)[(j if j<9 else (j-9)*3)]
        d=(.689 if j<9 else .263)*r
        ell((x+d*ox,y+d*oy,z+.045),(.191*r,.191*r,rng.uniform(.013,.021)),fruit,7,4)

def brioche(p,rng):
    x,y,z=p
    for j in range(3):
        a=.064*(j-1)
        ell((x+a,y,z+.048),(.057,.071,.062),'croute',11,7)
        for k in range(4):
            ell((x+a+rng.uniform(-.024,.027),y+rng.uniform(-.033,.031),z+.106),(.004,.004,.0042),'farine',4,3)

def vitrine(path,side,w,loaf):
    path+='/Pains et viennoiseries'
    rng=Random(11343+side)
    labels=[]
    # Different stock on either side of the door. Gaps along the shelves
    # keep the profiles visible from an upstairs window.
    layout=[
        [('Campagne','Levain','Seigle'),('Croissant','Brioche','Tarte'),('Tradition','Meule')],
        [('Seigle','Campagne','Noix'),('Tarte','Croissant','Brioche'),('Levain','Ficelle')]
    ][side]
    with Batch(path,'Ébénisterie · '+str(side+1),.0035):
        slab(.24,w-.24,.13,.913,.023,.738,'walnut')
        slab(.24,w-.24,.864,.914,.607,1.773,'darkoak')
        for x in [.337,w-.336,w*.5]:
            rod((x,.782,.712),(x,.782,2.025),.021,'brass',10)
            for z in [1.209,1.653]:
                rod((x,.781,z-.264),(x,.357,z-.023),.013,'brass')
        for j,z in enumerate([.768,1.185,1.595]):
            y=.421+.065*j
            box((w*.5,y,z),(w-.51,.537,.042),'chene')
            box((w*.5,y-.257,z+.017),(w-.489,.039,.061),'brass')
            if j:box((w*.5,y-.221,z-.028),(w-.518,.031,.013),'shoplamp')
            for x in (.348,w-.338):
                rod((x,y-.224,z-.006),(x,y+.239,z-.025),.015,'brass')
        for x in (.324,w-.321):
            rod((x,.172,.698),(x,.323,1.646),.016,'brass',9)
    for j,z in enumerate([.789,1.206,1.616]):
        y=.421+.065*j
        names=layout[j]
        widths=[(w-.644)*q for q in ([.363,.294,.343] if j==0 else [.337,.284,.379] if j==1 else ([.523,.477] if not side else [.391,.609]))]
        x=.322
        for t,(name,length) in enumerate(zip(names,widths)):
            centre=x+length*.5
            labels.append((x+.439*length,y-.259,z+.04,name))
            with Batch(path,'Vitrine '+str(side+1)+' · '+name):
                if name in ['Tradition','Ficelle']:corbeille(centre,y,z,length-.054,rng)
                else:
                    box((centre,y,z+.018),(length-.017,.461,.031),'darkoak')
                    box((centre,y,z+.035),(length-.042,.415,.008),'papier')
                    if name in ['Tarte','Croissant','Brioche']:
                        n=max(1,int(length/({'Brioche':.256,'Tarte':.173,'Croissant':.209}[name])))
                        for k in range(n):
                            xx=x+(k+.5)*length/n
                            for row in (0,1):
                                if row==0 and k==1 and t!=1:continue
                                v=y+(row-.5)*.181
                                p=(xx,v+rng.uniform(-.017,.014),z+.045)
                                if name=='Croissant':loaf(p,.185,.049,rng,2)
                                elif name=='Tarte':tarte(p,.077,rng)
                                else:brioche(p,rng)
                    else:
                        crust={'Seigle':'malt','Levain':'croute','Campagne':'farine','Noix':'malt','Meule':'crust'}[name]
                        n=max(2,int(length/(.258 if name=='Noix' else .324)))
                        for k in range(n):
                            xx=x+(k+.5)*length/n
                            for row in (1,0):
                                if row==0 and k==1 and name in ('Levain','Campagne'):continue
                                p=(xx+rng.uniform(-.008,.009),y+.203*(row-.5),z+.041)
                                miche(p,length/n*rng.uniform(.829,.931),rng.uniform(.158,.191),rng.uniform(.117,.157),crust,rng)
                        if j==2:
                            for k in range(n-1):
                                miche((x+(k+1)*length/n,y+.027,z+.146),.279,.207,rng.uniform(.138,.16),'farine' if k%2 else 'baked',rng)
            x+=length
    with Batch(path,'Ardoises · '+str(side+1),.001,1):
        for x,y,z,text in labels:
            with local((x,y-.006,z+.008),rng.uniform(-.072,.059),-.226):
                box((0,0,0),(.281,.019,.098),'walnut')
                box((0,-.011,0),(.266,.005,.086),'#231e1a')
                inscription(path,text,(0,-.015,.002),.229,.042,'cream','Serif-Italic',extrude=.0006)


def ferronnerie():
    """Quarter-cut ash and glazed stone inlay below the service counter.
    Grains and the fine vertical reeding follow the joinery at the diagonal.
    Mat loops have their own dense variation and retain the raised treads.
    """
    from finish import noise_paint
    from math import tau
    pad=noise_paint('Paillasson · chanvre','775334','482e1a',179,.86,.0021,idx=1,stretch=(1,1,.721))
    rope=noise_paint('Paillasson · tresses','aa8358','805e37',196,.8,.0027,idx=1)
    for m in (pad,rope):
        m.node_tree.nodes.get('Principled BSDF').inputs['Sheen Weight'].default_value=.124
    c=noise_paint('Frêne · bois de fil','b3814d','925726',8.4,.344,.00038,idx=7,stretch=(3.91,3.91,.198))
    c.node_tree.nodes.get('Principled BSDF').inputs['Coat Weight'].default_value=.19
    ash=noise_paint('Frêne · moulure','946339','64381e',22.4,.367,.00025,idx=7,stretch=(2.91,2.91,.241))
    veining=noise_paint('Faïence · crème','e7d8ba','c1b090',4.26,.32,.000125,idx=7,stretch=(1,1,1.66))
    t=veining.node_tree;link=t.links.new
    def put(key,x,y):
        ob=t.nodes.new(key);ob.location=(x,y);return ob
    bs=t.nodes['Principled BSDF']
    bs.inputs['Coat Weight'].default_value=.257
    bs.inputs['Coat Roughness'].default_value=.163
    # Sawn at 27.1 mm centres in object space. Centre the troughs on the
    # panel and superpose the grain already in the ceramic.
    coord=put('ShaderNodeTexCoord',-879,-214)
    x=put('ShaderNodeSeparateXYZ',-644,-305)
    link(coord.outputs['Object'],x.inputs[0])
    f=put('ShaderNodeMath',-453,-315);f.operation='MULTIPLY'
    f.inputs[1].default_value=tau/.0271;link(x.outputs[0],f.inputs[0])
    sine=put('ShaderNodeMath',-261,-324);sine.operation='COSINE';link(f.outputs[0],sine.inputs[0])
    bend=put('ShaderNodeBump',-53,-325)
    bend.inputs['Distance'].default_value=.0026;bend.inputs['Strength'].default_value=.93
    link(sine.outputs[0],bend.inputs['Height'])
    link(bs.inputs['Normal'].links[0].from_socket,bend.inputs['Normal'])
    link(bend.outputs['Normal'],bs.inputs['Normal'])
    return pad,rope,c,ash,veining

