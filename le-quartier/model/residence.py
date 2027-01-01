"""Limestone street façades, circulation, apartments and roof garden."""
from craft import *
from interiors import furniture
from random import Random
from shops import plate
import geom
from connections import risers, flight, AXIS, RUN, START, apartment_doors
ROOT_PATH='04 · Résidence du 18'
HOMES=list(rooms())
HMAP={h['id']:h for h in HOMES}
RPATH={h['id']:ROOT_PATH+f'/Niveau {h["floor"]}/'+h['id']+' · '+h['theme'] for h in HOMES}
INNER=dict(apartment_doors())
def part(path,a,b,z,h=2.697,cut=None,ident='',extra=None):
    w=math.dist(a,b)
    with faceframe(a,b,z),Batch(path,'Distribution '+ident,.002,1,homeID=ident):
        if cut is not None:
            x=math.dist(a,cut)
            slab(0,x-.441,-.077,.077,.0,h,'salon')
            slab(x+.441,w,-.077,.077,.0,h,'salon')
            slab(x-.449,x+.449,-.077,.077,2.18,h,'salon')
            frame(x,0,1.108,.983,2.216,.061,.174,'brun',False)
            tag=extra or ident+'Entry'
            definition=INNER[tag]
            sign=definition['hinge']
            pin=-sign*definition['swing']*.033
            with local((x+sign*.416,pin,.0)),Batch(path+'/Portes','Menuiserie · '+tag,.002,1,
                      homeID=definition['home'],doorID=tag,swing=definition['swing'],dynamic='door'):
                # The hinge pin is on the swing-side face. Its opposite
                # corner then clears the timber jamb through a quarter turn.
                with local((0,-pin,0)):
                    box((-.416*sign,0,1.092),(.832,.065,2.086),'chene')
                    for flip in [0,pi]:
                        with local((-.701*sign,0,.0),flip):
                            # Low-profile mortised brass pulls clear wet-room corners.
                            box((0,-.035,.984),(.045,.009,.158),'brass')
                            box((0,-.041,.984),(.027,.005,.128),'walnut')
                            for hh in (.934,1.034):
                                rod((0,-.034,hh),(0,-.057,hh),.007,'brass',10)
                            rod((0,-.057,.932),(0,-.057,1.036),.008,'brass',10)
                    box((-.416*sign,.033,1.445),(.036,.012,.042),'brass')
                    for h in (.248,1.078,1.914):
                        cyl((0,pin,h),.006,.112,'brass',10)
            for x1,x2 in [(0,x-.468),(x+.468,w)]:
                slab(x1,x2,-.091,.091,.013,.126,'walnut')
        else:
            slab(0,w,-.066,.066,.0,h,'ivory')
            slab(0,w,-.091,.091,.013,.109,'brun')
def partitions(level):
    path=ROOT_PATH+f'/Niveau {level}/Parties communes · {level}'
    z=SHOP+(level-1)*STOREY
    # The split stair and landing serve every floor, including the pavilion.
    if level<4:
        edges=[((-CH,4.27),(3.14,4.27),None),((3.14,4.27),(3.14,5.71),'A'),((3.14,4.27),(4.28,4.27),'B'),((4.28,4.27),(9.82,4.27),'C'),((9.82,-CH),(9.82,4.27),None),((9.82,4.27),(9.82,9.36),'D'),((4.28,-CH),(4.28,4.27),None),((3.14,5.71),(4.36,5.71),None),((4.36,5.71),(4.36,9.36),None),((9.82,5.69),(E_END,5.69),None)]
    else:
        edges=[((6.29,5.88),(6.29,8.94),None),((.5,5.88),(6.29,5.88),'A'),((4.12,4.7),(4.12,5.88),'B'),((5.73,.5),(5.73,4.7),None),((4.12,4.7),(10.17,4.7),'C'),((8.945,.5),(8.945,4.7),None),((10.17,4.7),(10.17,8.94),'D')]
    for j,(a,b,unit) in enumerate(edges):
        identity=f'L{level}'+unit if unit else ''
        cut=HMAP[identity]['entry'][:2] if unit else None
        if level<4 and j==9:cut=(12.875,5.69)
        part(path,a,b,z,2.694 if level!=4 else 2.507,cut,identity,extra='L'+str(level)+'DInner' if level<4 and j==9 else None)
    with Batch(path,'Paliers et escalier · '+str(level),.007):
        slab(6.323,9.495,5.38,6.171,z-.014,z+.036,'sill')
        rise=STOREY if level>1 else SHOP
        n=risers(level)
        run=RUN
        for flight_no in [0,1]:
            x=AXIS[flight_no]
            for j in range(n):
                x,y,h=flight(level,flight_no,j)
                box((x,y,h-.108),(1.198,run/n+.013,.217),'eve')
                box((x,y,h+.012),(1.206,run/n+.017,.032),'parquet')
            a,b=(6.142,8.204) if not flight_no else (8.204,6.142)
            for dx in [-.552,.556]:
                rod((x+dx,a,z-rise+flight_no*rise*.5+1),(x+dx,b,z-rise+(flight_no+1)*rise*.5+1),.024,'oak')
        slab(6.516,9.166,8.23,8.83,z-rise*.5-.129,z-rise*.5+.023,'sill')
        slab(6.33,6.45,6.032,8.871,z-rise,z+.12,'ivory')
        slab(9.269,9.382,6.04,8.871,z-rise,z+.12,'ivory')
        if level==4:railing((6.436,6.12),(7.941,6.12),z)
def window(n,ident,idx,w,d,seed,special=False):
    """Shell of a recessed loggia. Local origin is the centre of its opening."""
    rng=Random(seed);path=RPATH[ident]+'/Baies · '+ident
    high=STOREY-.202
    bottom=.125
    name=ident+' · '+idx
    finish=rng.choice(['mercerie','black','gun','slate','iron'])
    deep=d>.5
    with Batch(path,name+' · embrasure',.004,2,homeID=ident,windowID=idx):
        for s in (-1,1):
            box((s*(w*.5-.03),d*.511,(high+bottom)/2),(.063,d+.035,high-bottom+.13),'lutece5')
            box((s*(w*.5-.059),d-.068,(high+bottom)*.5),(.011,.044,high-bottom),'putty')
        box((0,d*.5,high+.022),(w,d+.04,.081),'lutece3')
        box((0,-.031,high+.026),(w+.058,.13,.063),'eve')
        box((0,-.067,high-.009),(w+.039,.032,.016),'putty')
        box((0,d*.5,bottom-.044),(w+.045,d+.219,.104),'sill')
        box((0,-.116,bottom-.026),(w+.064,.056,.075),'zinc2')
        box((0,-.149,bottom-.069),(w,.009,.017),'stain')
        if deep:
            for j in range(1,5):
                box((0,d*j/5,.139),(w-.072,.008,.005),'putty')
        frame(0,d,(high+bottom)/2,w-.066,high-bottom,.069,.092,finish)
        span=w-.14
        count=3 if w>2.047 else 2
        for j in range(count):
            x=-span/2+(j+.5)*span/count
            frame(x,d-.018,(high+bottom)*.5,span/count-.009,high-bottom-.111,.028,.076,finish)
            if j==0:
                rod((x+span/count/2-.078,d-.076,1.14),(x+span/count/2-.078,d-.076,1.424),.009,'brass',6)
        for z in [bottom+.057,high-.065]:
            box((0,d-.046,z),(span,.042,.032),'bronze')
        if seed%3==0:box((0,d-.044,2.301),(w-.112,.061,.027),finish)
        # Lower splash, drip edges and localized deposits
        for side in (-1,1):
            box((side*(w*.5-.045),.024,.148),(.032,.071,.036),'stain')
        if rng.random()<.57:
            x=rng.choice([-1,1])*(w*.5-.066)
            for k in range(3):
                box((x+rng.uniform(-.044,.049),-.037,.081),(rng.uniform(.008,.025),.002,rng.uniform(.041,.122)),'repair')
    with Batch(path,name+' · vitrage',homeID=ident,windowID=idx,paneID=ident+'-'+idx,aperture=w,lightRegion=ident):
        # Individual units terminate inside their aluminium rebates.
        for j in range(count):
            x0=-span/2+span*j/count
            x1=-span/2+span*(j+1)/count
            skew=.0032*sin(seed*2.7+j*3.108)
            y=d+.016;z0=bottom+.036;z1=high-.031
            quad((x0,y-skew,z0),(x1,y+skew,z0),(x1,y+skew,z1),(x0,y-skew,z1),'baie'+str((seed+j*3)%4))
    with Batch(path,name+' · garde-corps',.001,1,homeID=ident):
        railing((-w*.5+.023,-.067),(w*.5-.023,-.067),bottom+.016,1.04,0,spacing=.133)
        box((0,-.059,1.189),(w,.054,.014),'iron')
    color='drape'+str(rng.choice([0,1,2,3,4,5,6,9,10]))
    # Side panels remain static. The inner fold and roller are separate meshes.
    with Batch(path,name+' · rideau',homeID=ident,windowID=idx):
        for s in (-1,1):
            cw=rng.uniform(.134,.29)*w if not special else w*.14
            if idx in ['W2','W3','E2','E4']:cw=min(.335,cw)
            curtain(s*(w*.49-cw*.5),d+.152,.105,cw,2.524,color,fold=.111,pull=.026*s,seed=seed+s)
        rod((-w*.508,d+.216,2.654),(w*.508,d+.216,2.654),.022,'gun')
        if ident+'-'+idx in ['L1B-C0','L2D-E4','L3C-E2','L2C-E3','L1D-E5','L2B-E1','L3B-C0','L3B-W3','L1C-E3']:
            curtain(.27*w if idx!='C0' else -.248*w,d+.297,.134,w*.398,2.442,'drape1' if n%2 else 'drape3',.113,pull=-.133)
    # The second layer of gathered voile slides on two tracks. Keep its origin
    # at the jamb so the same local transform can be used in the interactive view.
    if idx in ['C0','E2','E4','W2','W3']:
        for side in (-1,1):
            with local((side*(w*.5-.057),d+.086,.1)),Batch(path,name+' · voilage '+('G' if side<0 else 'D'),dynamic='wind',homeID=ident,windowID=idx,side=side,restingFraction=.043) as dr:
                curtain(-side*w*.242,0,.0,w*.51,2.456,color,.085,pull=.025*side,seed=seed+side)
            dr.obj.scale.x=.043
    with local((0,d-.125,2.617)),Batch(path,name+' · store',.001,1,dynamic='shutter',homeID=ident,windowID=idx,aperture=w,drop=2.387):
        blind(0,0,0,w-.147,2.384,'vieil' if rng.random()<.72 else 'drape0',.047)
    last=bpy.data.objects.get(name+' · store')
    if last:
        amt={'L2B-C0':.198,'L1D-E4':.207,'L3B-E1':.273,'L2D-E5':.136,'L2A-W2':.173,'L1A-W2':.47,'L3A-W1':.41,'L3D-E4':.41,'L1D-E5':.37,'L2C-E3':.325,'L1B-E1':.247,'L2A-W1':.16,'L2B-W3':.113}.get(ident+'-'+idx,.021+((seed%4)*.009))
        last.scale.z=amt
        last['restingFraction']=amt
    plant={'L1A-W1':1,'L1C-E3':2,'L2B-W3':3,'L3A-W2':1,'L2C-E2':2,'L3C-E3':2,'L2D-E5':1,'L3B-C0':1,'L3D-E4':2,'L1B-C0':2}.get(ident+'-'+idx,0)
    if plant:
        with Batch(path,name+' · plantation',homeID=ident):
            if plant==1:
                for j in range(3):
                    pot((-.378+.367*j,.093,.162),rng.uniform(.231,.381),rng,None,'terra' if j%2 else 'lead',kind=j%2)
            if plant==2:
                for j in range(2):
                    pot(((w*.5-.297)*(1-2*j),.127,.162),.344 if j==0 else .22,rng,None,'clay' if j%2 else 'gun')
            if plant==3:
                planterbox(-.232,-.097,.911,1.392,.188,rng,None,'gun')
    if d>.784:
        with Batch(path,name+' · mobilier extérieur',.009,2,homeID=ident):
            sofa(.12,.404,.146,.792,'drape2','chene')
            pot((-.711,.331,.156),.423,rng,None,'clay')
def face(level,label,a,b,bays):
    z=SHOP+(level-1)*STOREY
    seed=level*2081+ord(label[0])
    path=ROOT_PATH+f'/Niveau {level}/Pierre · {level}'
    rng=Random(seed)
    with faceframe(a,b,z):
        w=math.dist(a,b)
        with Batch(path,'Linteau et bandeau '+str(level)+label,.005):
            for lo,hi in [(-.127,.125),(STOREY-.212,STOREY-.125)]:
                slab(0,w,.018,.221,lo,hi,'eve')
                stone_skin(0,w,-.025,lo,hi,rng,row=.47,w=1.242)
            box((w/2,.016,-.126),(w,.115,.032),'sill')
            if level==1:
                box((w/2,.012,-.149),(w,.16,.031),'zinc1')
                box((w/2,.015,-.163),(w,.12,.02),'repair')
        start=0
        for j,(xc,width,u,depth) in enumerate([*bays,(w,0,None,0)]):
            end=xc-width*.5
            if end>start+.009:
                with Batch(path,'Porteur '+label+str(j)+f' · R+{level}',.003):
                    slab(start,end,.019,.283,.108,STOREY-.205,'repair')
                    stone_skin(start,end,-.024,.104,STOREY-.203,rng,mix=(0,2,2,3,5,5,6,6,7),depth=.072,joint=.0102,row=.437)
            start=xc+width*.5
            if u:
                with local((xc,0,0)):
                    window(level,f'L{level}'+u,label+str(j+1 if label!='C' else 0),width,depth,seed*17+j,label=='C')
def plate_slab(z,path,roof=False):
    with Batch(path,'Dalle · '+str(z),.006):
        # Real stairwell through the slab. The façade edge is continuous.
        lo,hi=z-.168,z
        polygon([MAIN[0],MAIN[1],MAIN[2],(E_END,6.105),(-CH,6.105)],lo,hi,'sill')
        slab(-CH,6.465,6.105,N_END,lo,hi,'sill')
        slab(9.235,E_END,6.105,N_END,lo,hi,'sill')
        slab(6.465,9.235,8.79,N_END,lo,hi,'sill')
def floors():
    for level in range(1,4):
        z=SHOP+(level-1)*STOREY
        path=ROOT_PATH+f'/Niveau {level}/Pierre · {level}'
        if level>1:plate_slab(z,path)
        with Batch(path,'Refends et murs arrière',.009):
            slab(-CH,E_END,N_END-.195,N_END,z,z+STOREY-.07,'lutece0')
            slab(E_END-.215,E_END,-CH,N_END,z,z+STOREY-.072,'lutece7')
        ww=[(N_END-x,w,'A' if x>4.32 else 'B',.373 if x>4.32 else .603) for x,w in BAYS_W[::-1]]
        east=[(x-CH,w,'BCCDD'[j],[(.422,.851,.362)[level-1],.367,.619,.438,.382][j]) for j,(x,w) in enumerate(BAYS_E)]
        face(level,'W',MAIN[4],MAIN[0],ww)
        face(level,'E',MAIN[1],MAIN[2],east)
        face(level,'C',MAIN[0],MAIN[1],[(1.365,2.371,'B',.481)])
        partitions(level)
    plate_slab(TERRACE,ROOT_PATH+'/Niveau 4/Terrasse',True)
    with Batch(ROOT_PATH+'/Réseaux','Descentes et boîtes à eau',.002,1):
        for x,y in [(-CH-.116,9.231),(15.682,-CH-.113)]:
            cyl((x,y,6.329),.054,12.436,'gutterpipe',12)
            cyl((x,y,.641),.068,1.159,'iron',12)
            for z in np.arange(.71,12.496,1.21):cyl((x,y,z),.067,.046,'lead')
            cyl((x,y,12.389),.093,.218,'lead',10,.11)
    from shops import plate
    with Batch(ROOT_PATH+'/Réseaux','Plaques de rue',.002):
        with local((0,0,0),-pi/4):
            plate(ROOT_PATH,1.381,-.045,4.513,'DES ORMES',.72,.414,True)
def penthouse():
    path=ROOT_PATH+'/Niveau 4/Attique'
    z=TERRACE
    # Continuous glazing, divided into four distinct apartment frontages.
    faces=[((.50,8.94),(.50,5.88),'A'),((.50,5.88),(.50,4.24),'B'),((.50,4.24),(4.24,.50),'B'),((4.24,.50),(5.73,.50),'B'),((5.73,.50),(8.945,.50),'C'),((8.945,.50),(13.6,.50),'D')]
    for j,(a,b,u) in enumerate(faces):
        w=math.dist(a,b);n=round(w/1.316);ident='L4'+u
        pp=RPATH[ident]+'/Baies · '+ident
        with faceframe(a,b,z):
            with Batch(pp,'Attique '+str(j)+' · montants',.004,2,homeID=ident):
                slab(0,w,.02,.213,.03,.146,'slate')
                slab(0,w,.02,.206,2.359,2.549,'slate')
                for i in range(n+1):
                    box((w*i/n,.041,1.293),(.074,.141,2.511),'iron')
                    box((w*i/n,-.037,1.263),(.029,.013,2.507),'bronze')
                for k in range(n):
                    if j==5 and k==1:continue
                    frame((k+.5)*w/n,.089,1.256,w/n-.036,2.344,.036,.066,'black')
                curtain(.123,.243,.071,.213,2.31,'drape0',.079)
                if j%2:curtain(w-.166,.224,.069,.286,2.368,'drape7',.085)
            with Batch(pp,'Attique '+str(j)+' · verre',homeID=ident,windowID='R'+str(j),paneID=ident+'-R'+str(j),aperture=w,lightRegion=ident):
                if j==5:
                    pane(.014,w/n-.013,.113,.087,2.431,'atelier')
                    pane(2*w/n+.013,w-.014,.113,.087,2.431,'atelier')
                else:pane(.014,w-.014,.113,.087,2.431,'atelier')
            if j==5:
                with local((w/n,-.09,.166)),Batch(pp,'Porte-fenêtre · coulissant sur rail',.002,1,homeID='L4D',doorID='terrace',slideMetres=1.091,dynamic='door'):
                    frame(w/n*.5,0,1.092,w/n-.061,2.184,.044,.059,'iron')
                    pane(.039,w/n-.039,.008,.043,2.14,'atelier')
                    knob(.137,-.025,1.045,'brass',.366)
                    # A flush interior grip passes beneath the overlapping fixed light.
                    box((.137,.023,1.045),(.062,.014,.235),'brass')
                    box((.137,.031,1.045),(.046,.005,.21),'walnut')
                    box((.151,.034,1.045),(.012,.008,.189),'brass')
                with Batch(pp,'Rail et seuil terrasse'):
                    box((1.5*w/n,-.017,.063),(w/n,.244,.056),'zinc1')
                    rod((w/n,-.09,.157),(3*w/n,-.09,.157),.006,'steel')
            with local((w*.5,.007,2.346)),Batch(pp,'Attique '+str(j)+' · store',.001,1,dynamic='shutter',homeID=ident,windowID='R'+str(j),aperture=w,drop=2.213,restingFraction=.045) as sg:
                blind(0,0,0,w-.09,2.215,'drape2',.053)
            sg.obj.scale.z=.045
    with Batch(path,'Refends du pavillon',.01):
        slab(.50,13.6,8.73,8.94,z,z+2.55,'slate')
        slab(13.45,13.6,.525,8.94,z,z+2.55,'slate')
        polygon(PAV,z+2.469,z+2.787,'zinc3')
        for a,b in zip(PAV,PAV[1:]+[PAV[0]]):
            w=math.dist(a,b)
            with faceframe(a,b,z):
                box((w/2,-.072,2.555),(w+.164,.216,.142),'iron')
                box((w/2,-.087,2.735),(w+.213,.206,.066),'zinc2')
                box((w/2,-.127,2.704),(w+.186,.129,.027),'steel')
    partitions(4)
    with Batch(path,'Étanchéité du pavillon et châssis',.012):
        for x in np.arange(.79,13.53,.61):
            y=max(.5,4.74-x)
            slab(x-.011,x+.011,y,8.942,z+2.786,z+2.819,'zinc1')
        for x,y,d in [(3.295,4.639,1.479),(6.818,2.226,1.835),(10.916,6.729,1.342)]:
            box((x,y,z+2.853),(d,1.193,.197),'gun')
            box((x,y,z+2.976),(d+.133,1.274,.093),'zinc1')
            box((x,y,z+3.038),(d-.11,1.13,.052),'slate')
            for k in (-1,1):box((x+.25*k,y,z+3.065),(.029,1.092,.014),'steel')
        for x,y in [(2.381,6.844),(9.479,2.694),(12.348,4.679)]:
            box((x,y,z+3.01),(.924,.795,.52),'lead')
            for j in range(11):box((x,y-.415,z+2.831+.031*j),(.78,.032,.011),'gun')
            cyl((x,y,z+3.288),.287,.033,'iron',20)
            for i in range(-4,5):box((x+i*.052,y,z+3.311),(.017,.441,.025),'gun')
    for s in [-1,1]:
        pivot=(6.12+3.81*s,7.36,z)
        with Batch(path,'Extraction '+str(s),.005):
            cyl((pivot[0],pivot[1],z+3.07),.136,.604,'zinc3')
            cyl((pivot[0],pivot[1],z+3.397),.211,.113,'steel')
def build():
    floors()
    penthouse()
    for i,home in enumerate(HOMES):furniture(RPATH[home['id']],home,i)
    if 'garden' in globals():garden()

def olive(x,y,z,rng):
    planter((x,y,z),.435,.592,'gun')
    tube([(x,y,z+.467),(x+.017,y-.036,z+.784),(x-.062,y+.016,z+1.267),(x+.031,y+.06,z+1.667)],[.079,.066,.059,.041],'bark',9)
    for i in range(10):
        a=i*2.39
        stem=(x-.025,y,z+1.112+i*.055)
        end=(x+cos(a)*rng.uniform(.359,.774),y+sin(a)*rng.uniform(.429,.738),z+rng.uniform(1.691,2.369))
        rod(stem,end,.032,'bark',6,.012)
        for k in range(8):
            b=a+rng.uniform(-1.821,1.821)
            t=(end[0]+cos(b)*rng.uniform(.082,.299),end[1]+sin(b)*rng.uniform(.082,.276),end[2]+rng.uniform(-.135,.391))
            rod(end,t,.009,'bark',5,.003)
            for j in range(16):
                q=rng.random()
                p=tuple(q*m+(1-q)*n for m,n in zip(t,end))
                blade(p,b+rng.uniform(-1.969,1.969),rng.uniform(.109,.277),rng.uniform(.025,.069),rng.uniform(-.118,.123),f'leaf{rng.choice([9,11,12,13,14,16])}',.042,rng.uniform(-.023,.022))
def garden():
    path=ROOT_PATH+'/Niveau 4/Terrasse'
    rng=Random(81)
    z=TERRACE
    # Deck strips cover the triangular sitting area and the two side returns.
    with local((0,0,z)):
        with Batch(path,'Caillebotis',.003,1):
            for j in range(74):
                y=-1.372+j*.143
                x0=max(-CH+.036,-y+.066)
                end=E_END-.076
                if y>.475:end=max(4.723-y,.484)
                if end>x0:slab(x0,end,y,y+.139,.007,.048,rng.choice(['cedar','parquet','cedar','beech']))
                if y>.475:slab(13.594,E_END-.071,y,y+.139,.007,.048,'cedar')
        for side,(a,b) in enumerate(zip(MAIN,MAIN[1:]+[MAIN[0]])):
            w=math.dist(a,b)
            with faceframe(a,b):
                with Batch(path,'Corniche et garde-corps '+str(side+1),.002,1):
                    box((w/2,.006,-.025),(w+.03,.173,.077),'sill')
                    box((w/2,.039,.037),(w+.025,.154,.071),'zinc0')
                    box((w/2,.026,.097),(w+.035,.143,.056),'zinc4')
                    rod((0,-.076,.042),(w,-.076,.042),.012,'steel')
                    railing((.031,.076),(w-.041,.076),.084,1.03,0,'iron',.138)
                with Batch(path+'/Plantations','Massif de rive '+str(side+1)):
                    ranges=[[(.126,1.3),(2.739,3.719)],[(.211,1.668),(3.709,5.89),(6.16,7.486),(8.22,10.45),(11.682,13.946)],[(.33,3.26),(4.108,6.463),(7.22,9.006)],[(1.37,2.44)],[(.32,1.81),(3.19,4.914),(5.16,7.437)]][side]
                    for j,(l,r) in enumerate(ranges):
                        w0=r-l
                        planterbox((l+r)*.5,.384,.054,w0,.333,rng,None,'slate',.425)
                        for t in range(round(w0/.279)):
                            x=l+.157+t*.279
                            if j==0 or (side+j)%3==0:
                                herb((x,.379,.349),.31,rng.uniform(.277,.653),rng,41,['#ecdfcb','#e7baac'] if j==0 else ['#c5b4db','#a48eba'])
                            else:
                                herb((x,.313,.381),.38,rng.uniform(.349,.701),rng,44,None,(1,2,3,7,9),kind=1)
        with Batch(path+'/Plantations','Lavande, sauge et pivoines'):
            for j,(x,y) in enumerate([(-.93,6.99),(-.794,6.42),(-.616,5.651),(-.766,5.27),(-.876,3.719),(-.91,2.799),(-.417,1.963),(.53,.239),(.792,-.147),(2.645,-.884),(4.122,-.944),(6.376,-.916),(7.246,-.916),(8.641,-.933),(12.391,-.82)]):
                planter((x,y,.054),.298,.415,'gun' if j%2 else 'lead')
                herb((x,y,.42),.465,rng.uniform(.518,.929),rng,112,[['#d97881','#e28391','#cc6b66'],['#e7d59e','#fbefdb'],['#9976ad','#b595c6'],None,None][j%5],(0,1,3,7,9,12,16),int(j%5==4))
                if j%4==0:herb((x,y,.408),.621,1.058,rng,85,None,(0,1,3,7,9,12,16),1)
        with Batch(path,'Olivier et grands pots'):
            olive(5.045,-.363,.062,rng)
            for x,y,s in [(-.586,2.309,.616),(-.203,1.866,.442),(-.423,4.991,.43),(.917,.163,.576),(1.392,.18,.61),(7.317,-.592,.529),(14.428,3.316,.614)]:
                pot((x,y,.046),s,rng,None,'gun',1)
        with Batch(path,'Salon sur terrasse',.012):
            with local((1.848,1.976,.058),-pi/4):
                sofa(-.23,.192,0,1.862,'drape2','chene')
                with local((-.29,.279,.612),-.082,-.259,-.114):
                    soft_pad((0,0,0),(.392,.183,.377),'drape3',.52,32,.043)
                with local((.359,.283,.601),.113,-.273,.15):
                    soft_pad((0,0,0),(.357,.16,.339),'sage',.48,32,.032)
                for x in [-.717,.39]:
                    for y in [-.961,-.502]:box((x,y,.218),(.056,.05,.398),'gun')
                for k in range(7):
                    box((-.179,-1.022+k*.096,.414),(1.443,.092,.042),'cedar')
                mug((-.393,-.704,.438));box((-.014,-.72,.451),(.32,.213,.028),'paper',.22)
                chair((1.179,-.725,.004),-pi*.58,'cedar','drape0',0)
            table((12.28,-.456,.058),.376,'cedar',False)
            with local((12.28,-.456,.058)),Batch(path,'Dîner sur le toit',.002,1,dynamic='furniture',homeID='L4D',slot=0):
                couvert()
            for s in [-1,1]:chair((12.28+.632*s,-.456,.046),-s*pi*.5,'cedar','menthe')
            sofa(14.55,3.96,.07,1.45,'drape8')
        with Batch(path,'Accès terrasse · dalles et seuils',.004):
            for x in [10.693]:
                box((x,.38,.123),(1.06,.334,.055),'zinc2')

            # Heat pumps have raised skids, slotted intake, fan and service conduit
            for i in range(3):
                x,y=14.516,6.362+i*.866
                box((x,y,.427),(1.089,.719,.671),'lead')
                box((x,y-.369,.432),(.902,.045,.505),'iron')
                for j in range(13):box((x,y-.405,.219+j*.036),(.924,.044,.014),'steel')
                for dx in [-.337,.337]:box((x+dx,y,.112),(.102,.764,.101),'rubber')
                cyl((x,y,.769),.291,.031,'gun',21)
                for k in range(7):torus((x,y,.791),.046+.036*k,.006,'steel',22,4)
                rod((x-.531,y,.55),(13.599,y,.55),.046,'gun')

