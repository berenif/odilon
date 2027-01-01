"""Retail architecture. Clear thresholds correspond to plan.DOORS.
An individual leaf is a first-class object with its origin on the hinge.
"""
from craft import *
from random import Random
from math import floor
BASE='03 · Commerces'
BREAD=BASE+'/01 · Au coin du fournil'
HOUSE=BASE+'/02 · Passage du 18'
FLEUR=BASE+'/03 · Aux lilas'
FRUIT=BASE+'/04 · Primeurs'
CAFE_COL=BASE+'/05 · Café des Ormes'
ATELIER=BASE+'/06 · Atelier'
def pendant(p,r,metal='bronze',drop=.56):
    x,y,z=p
    cyl((x,y,z+drop/2),.007,drop,'iron',6)
    lathe(p,[(0,r),(.018,r*.996),(.04,r*.8),(.11,r*.371),(.111,r*.31),(.157,r*.245)],metal,14)
    ell((x,y,z-.007),(r*.73,r*.73,r*.296),'shoplamp',12,6)
def interior_light(path,key,p,power,width,target,depth=None,c='ffbe74'):
    ob=light(key,p,c,power,width,'AREA',target,'Boutiques',depth,collection_name=path+'/Luminaires')
    ob['shop']={BREAD:'bakery',FLEUR:'florist',FRUIT:'market',CAFE_COL:'cafe'}[path]
    return ob
def shopfront_post(x,base,cap,w=.15,h=3.64):
    box((x,.054,h*.5),(w,.297,h),base)
    for zh,d,m in [(.063,.126,'plinth'),(.21,.158,base),(.306,.034,cap),(h-.15,.088,cap),(h-.052,.094,base)]:
        box((x,-.011,zh),(w+.056,.333,d),m)
    for dx in (-.35,.35):
        box((x+dx*w,-.102,h*.49),(.017,.029,h-.7),cap)
def door(path,key,base='walnut',trim='bronze',double=False,solid=False):
    data=DOORS[key]
    w,h=data['width'],data['leaf']
    with local(data['p'],data['yaw'],absolute=True):
        with Batch(path+'/Menuiseries',key+' · seuil et dormant',.005):
            box((0,.073,.014),(w+.187,.423,.028),'sill')
            # Shallow weathered transition from paving, 12 mm exposed edge.
            v=[(u,v,z) for z,v in ((.002,-.464),(.002,-.129),(.028,-.129),(.012,-.464)) for u in (-w*.502,w*.502)]
            mesh(v,[(0,1,7,6),(6,7,5,4),(2,4,5,3),(0,6,4,2),(1,3,5,7),(0,2,3,1)],'curb')
            frame(0,.092,h*.5+.039,w+.169,h+.08,.075,.16,base,False)
            box((0,.044,h+.078),(w+.242,.202,.045),trim)
            for x in [-w*.5-.045,w*.5+.045]:
                box((x,-.007,h*.53),(.02,.018,h-.16),trim)
        for side in ([1,-1] if double else [1]):
            u=w*(.5 if double else 1)
            # Retain clearance above the café's higher terrazzo floor.
            with local((-side*w*.5,.125,data.get('pivotZ',.022))),Batch(path+'/Menuiseries',key+' · vantail '+('gauche' if side>0 else 'droit'),.004,2,dynamic='door' if data['shop'] or key=='home' else 'fixed',doorID=key,swing=side,glass=not solid),local((0,-.038,0)):
                xc=side*u*.5
                frame(xc,0,h*.5-.002,u-.006,h-.054,.082,.074,base)
                if solid:
                    box((xc,0,h*.5-.02),(u-.13,.053,h-.138),base)
                    for i,(z,ht) in enumerate([(.411,.57),(1.72,1.81),(2.87,.418)]):
                        panel(xc,-.016,z,u-.193,ht,'chene' if i==1 else 'oak',base)
                    box((xc,-.049,.095),(u-.048,.014,.134),'bronze')
                else:
                    pane(xc-u*.5+.069,xc+u*.5-.069,.0,.135,h-.076,'Porte · verre clair' if key=='bakery' else 'vitrine')
                    box((xc,-.024,.121),(u-.035,.039,.159),base)
                    box((xc,-.049,.057),(u-.031,.021,.062),trim)
                    box((xc,-.045,.216),(u-.138,.02,.018),trim)
                    box((xc,-.041,h-.105),(u-.153,.014,.022),trim)
                if key!='bakery':knob(side*(u-.092),-.018,1.09,'brass',.396 if not solid else .309)
                if key=='bakery':
                    ax=side*(u-.145)
                    for zz in [.963,1.619]:
                        rod((ax,-.014,zz),(ax,-.151,zz),.031,'gold',12)
                        rod((ax,-.019,zz),(ax,-.066,zz),.061,'oldgold',14)
                    rod((ax,-.15,.924),(ax,-.15,1.655),.029,'Laiton · tirant poli',18)
                    # Brass kick rail and fine acid-etched border
                    box((xc,-.051,.174),(u-.07,.031,.023),'brass')
                    frame(xc,-.016,1.367,u-.181,2.218,.007,.004,'#d7c6ae')
                    # The gilding is at eye level. From the upper window it
                    # sits clear of the two inlaid counter panels behind it.
                    for zz in [1.284,1.312]:
                        box((xc,-.026,zz),(.383,.008,.007),'#c4b38c')
                    # Gilded wheat sheaf in the signwriter's double rule.
                    # Open glass remains between the ears and the oval line.
                    with local((xc,-.021,1.506)):
                        m='Feuille · or mat'
                        hoop=[(.102*cos(pi*k/18),0,.124*sin(pi*k/18)) for k in range(36)]
                        for a,b in zip(hoop,hoop[1:]+hoop[:1]):
                            rod(a,b,.0037,m,5)
                        for branch in (-1,0,1):
                            with local((0,-.002,-.075),0,0,.382*branch):
                                top=.146 if branch else .16
                                rod((0,0,0),(0,0,top),.0035,m,6)
                                for k in range(3):
                                    for d in (-1,1):
                                        with local((d*.0093,0,top-.061+.021*k),0,0,d*.64):
                                            ell((0,0,0),(.0061,.002,.0146),m,6,3)
                                ell((0,0,top),(.0061,.0021,.0167),m,6,3)
                    for z in (.963,1.619):
                        for d in (-1,1):
                            cyl((ax,-.069,z+d*.043),.006,.013,'oldgold',6)
                    # Brass end caps and a short patinated stop.
                    for z in (.931,1.649):cyl((ax,-.15,z),.029,.025,'oldgold',12)
                if solid:
                    ell((side*(u-.107),-.07,1.33),(.042,.039,.042),'oldgold')
                    box((xc,-.06,.893),(.319,.021,.066),'black')
                    box((xc,-.073,.911),(.346,.026,.057),'brass')
                for zz in [.171,1.219,h-.156]:
                    cyl((0,.038,zz),.006,.144,trim,10)
                    box((.012*side,.036,zz),(.021,.004,.052),trim)
def plate(path,x,y,z,text,w=.54,h=.304,street=False):
    box((x,y,z),(w,.037,h),'verdure' if street else 'paris')
    box((x,y-.025,z),(w-.034,.019,h-.031),'paris')
    frame(x,y-.038,z,w-.058,h-.051,.008,.007,'milk')
    if street:
        inscription(path,'RUE', (x,y-.047,z+h*.201),w*.184,h*.14,'milk','Sans-Bold')
        inscription(path,text,(x,y-.047,z-h*.086),w*.765,h*.174,'milk','Sans-Bold')
    else:inscription(path,text,(x,y-.045,z),w*.612,h*.513,'milk','Serif-Bold')
def canopy(path,w,z,depth,drop,valance,cloth,base,lettering='',trim='brass',fringe=False,miter=(0,0)):
    # x=0 on the centre of the glazing, projected cheek extensions match the adjacent face
    l=-w*.5;r=w*.5
    a=l-miter[0];b=r+miter[1]
    across=(a+b)*.5
    lt=z-drop
    for side in (-1,1):
        p=side*(w*.5-.14)
        rod((p,-.021,z-.58),(p,-depth+.01,lt-.055),.016,base,7)
        rod((p,-.034,z-.47),(p,-depth*.51,lt+.038),.012,trim,7)
        rod((p,-depth+.01,lt-.07),(p,-.021,z-.036),.014,'black',7)
        for y,zz in [(-depth*.51,lt+.038),(-.024,z-.581)]:
            ell((p,y,zz),.031,trim,7,5)
    box((0,-.038,z),(w+.041,.132,.122),base)
    quad((l,-.047,z+.024),(a,-depth,lt),(b,-depth,lt),(r,-.047,z+.024),cloth)
    n=ceil(w/.526)
    for i in range(n+1):
        x1=l+i*w/n;x2=a+i*(b-a)/n
        rod((x1,-.05,z+.025),(x2,-depth-.001,lt+.001),.004,cloth,6)
    # folded edge, stitched welt
    box((across,-depth,lt-valance*.5),(b-a,.029,valance),cloth)
    for zz,rr,cc in [(lt,.019,base),(lt-valance,.013,base),(lt-valance+.026,.0046,trim)]:
        rod((a,-depth-.014,zz),(b,-depth-.014,zz),rr,cc,8)
    if fringe:
        for i in range(n*2):
            x=a+(i+.5)*(b-a)/(n*2)
            ell((x,-depth,lt-valance),((b-a)/(n*4),.012,.045),cloth,9,5)
    if lettering:
        inscription(path,lettering,(across,-depth-.023,lt-valance*.486),min(3.21,(w-.13)*.86),.32,'lettres','Serif-Bold',spacing=1.08)
def loaf(p,l,b,rng,kind=0):
    x,y,z=p
    k=rng.uniform(-.135,.135)
    with local((x,y,z+b*.57),k):
        if kind==2:
            # laminated croissant
            for j in range(7):
                t=(j-3)/3
                r=b*(1.06-.7*abs(t))
                with local((t*l*.42,-t*t*l*.18,-.21*r),0,.0,pi/2):
                    cyl((0,0,0),r,l*.145,'croissant' if j%2==0 else 'baked',8,r*.8)
        else:
            c='baked' if kind==1 else 'crust'
            rings=[]
            for j in range(9):
                t=(j-4)*.25
                s=(1-t*t+.002)**(.34 if l<.41 else .26)
                rings.append([(t*l*.5,b*ca*s,b*sa*.82*s) for ca,sa in circle(9)])
            loft(rings,c)
            n=3 if l<.47 else 5
            for j in range(n):
                xx=(j-(n-1)*.5)*l*.67/n
                tube([(xx+u*l*.175/n,u*b*.66,b*(.889-.46*u*u-.22*(xx*2/l)**2)) for u in (-1,-.5,0,.5,1)],.009 if l>.2 else .005,'#e1a557',5)
def bakery():
    rng=Random(17096)
    with Batch(BREAD+'/Laboratoire','Salle, plinthe et cloison',.008):
        polygon([(-CH+.049,CH),(CH,-CH+.049),(5.16,-CH+.049),(5.16,5.23),(-CH+.049,5.23)],-.04,.022,'parquet')
        slab(-CH,5.23,5.14,5.3,0,SHOP,'ivory')
        slab(5.078,5.214,-CH+.12,5.23,0,SHOP,'ivory')
        for side in (0,1):
            with local((0,5.122,0) if not side else (5.065,5.122,0),0 if not side else -pi/2):
                box((2,-.067,.602),(5.82,.095,1.214),'mahogany')
                box((2,-.133,1.241),(5.82,.193,.071),'brass')
                for j in range(4):
                    z=1.35+.328*j
                    box((2.12,-.216,z),(5.6,.429,.038),'cedar')
                    for i in range(10):
                        loaf((-.34+i*.536,-.32,z+.061),rng.uniform(.32,.49),rng.uniform(.09,.132),rng,i%3==0)
        box((1.41,3.717,.579),(4.34,.83,1.157),'walnut')
        box((1.41,3.717,1.182),(4.45,.935,.076),'sill')
        box((2.17,3.80,1.284),(.478,.362,.151),'gun')
        panel(.34,3.291,.57,.99,.827,'chene','brun')
        for i in range(3):
            pendant((.145+i*1.35,2.966,2.983),.156,'bronze',.733)
        box((2.18,4.69,2.412),(2.016,.031,.75),'iron')
        frame(2.18,4.653,2.412,2.045,.779,.032,.03,'brass')
        inscription(BREAD,'LE PAIN DU JOUR',(2.18,4.618,2.51),1.25,.134,'cream')
        for j in range(4):box((2.18,4.614,2.33-.061*j),(rng.uniform(.74,1.33),.012,.01),'cream')
    # Three projecting folded canvas panels over the corner
    with local((0,0,0),-pi/4):
        with Batch(BREAD+'/Façade','Portail à pan coupé',.004,2):
            w=2*sqrt(2)*CH
            for s in (-1,1):
                shopfront_post(s*(w/2-.117),'mahogany','brun',.222,3.83)
                panel(s*1.421,.048,1.77,.758,3.47,'walnut','mahogany')
                panel(s*1.416,-.028,1.97,.584,2.476,'chene','brun')
                panel(s*1.416,-.029,.405,.545,.462,'darkoak','brun')
                for xx in [1.124,1.695]:
                    box((s*xx,-.095,1.965),(.024,.022,2.662),'brass')
                for t in (1.13,1.572,1.824):
                    box((s*t,-.101,.102),(.178,.069,.175),'plinth')
                ell((s*1.411,-.073,1.972),(.075,.035,.075),'brass')
            slab(-w*.5,w*.5,.018,.232,3.393,SHOP,'darkoak')
            frame(0,.084,3.022,1.998,.693,.069,.093,'walnut')
            pane(-.984,.984,.089,2.692,3.363,'vitrine')
            for x in (-.612,0,.612):
                box((x,.06,3.017),(.036,.054,.662),'bronze')
            box((0,-.085,3.946),(w+.053,.226,.183),'oxblood')
            for side in (-1,1):
                box((side*w*.493,-.153,3.553),(.147,.234,.786),'mahogany')
                rod((side*w*.486,-.216,3.361),(side*w*.486,-.216,3.941),.021,'oldgold',8)
            box((0,-.045,3.817),(w+.076,.231,.105),'brun')
            box((0,-.161,3.854),(w+.088,.046,.048),'brass')
            canopy(BREAD,w,4.027,.307,.041,.469,'burgundy','oxblood','BOULANGERIE',miter=(.137,.137))
        with Batch(BREAD+'/Laboratoire','Mosaïque du seuil'):
            for j in range(6):
                for i in range(11):
                    box((-.9+i*.18,.28+j*.18,.0237),(.176,.176,.007),'#caba9e' if (i+j)%2==0 else '#694935')
    door(BREAD,'bakery','walnut','bronze',True)
    for i,(pos,angle,w) in enumerate([((CH,-CH,0),0,3.81),((-CH,5.17,0),-pi/2,5.17-CH)]):
        with local(pos,angle):
            with Batch(BREAD+'/Façade','Vitrine '+str(i+1),.006):
                for xx in [.111,w-.111]:shopfront_post(xx,'mahogany','walnut',.199)
                for x in [.269,w-.269]:
                    box((x,.009,1.773),(.11,.119,3.461),'walnut')
                    box((x,-.059,1.789),(.023,.037,3.482),'bronze')
                slab(0,w,-.035,.172,.022,.56,'plinth')
                slab(0,w,-.118,.21,.068,.142,'grit')
                slab(.161,w-.161,-.084,.18,.185,.506,'darkoak')
                for j in range(3):panel(.726+j*(w-.315)/3,-.08,.352,(w-.411)/3,.315,'walnut','mahogany')
                slab(.08,w-.08,-.13,.14,.552,.638,'brun')
                slab(.08,w-.08,-.14,.152,.633,.672,'brass')
                slab(.056,w-.056,.067,.267,3.32,SHOP,'mahogany')
                frame(w*.5,.066,2.017,w-.47,2.833,.059,.128,'brun')
                box((w*.5,.035,2.045),(.036,.087,2.74),'bronze')
                box((w*.5,.026,2.92),(w-.44,.091,.052),'walnut')
                box((w*.5,-.05,3.744),(w+.106,.22,.187),'brun')
                pane(.234,w-.234,.074,.617,3.338,'vitrine')
                with local((w/2,0,0)):
                    canopy(BREAD,w,3.858,.713,.333,.244,'burgundy','oxblood',miter=(.189,.028) if i==0 else (.028,.189))
                for side in [0,w-.048]:
                    box((side,-.11,3.54),(.074,.141,.32),'darkoak')
            from fournil import vitrine
            vitrine(BREAD,i,w,loaf)
            for j in range(2):
                interior_light(BREAD,f'Pain · {i}.{j}',(w*.5,.252,1.091+.41*j),10 if i==0 else 8.1,2.881,(w*.5,.477,.833+.41*j),.111,'ffd18a')
            interior_light(BREAD,'Vitrine · '+str(i),(w*.527,.388,2.832),43 if i==0 else 35,2.9,(w*.526,.452,1.741),.306,'ffcb87' if i==0 else 'ffd59d')
    interior_light(BREAD,'Hall du fournil',(1.9,1.1,3.45),71,2.26,(.8,.72,.24),1.33)
    interior_light(BREAD,'Cuisson',(1.62,3.598,3.43),192,2.95,(1.93,4.977,.991),.87)
    interior_light(BREAD,'Entre deux vitrines',bydoor('bakery',0,-.18,3.13),12,1.23,bydoor('bakery',0,.31,0),.173,'ffc478')

def build():
    with Batch(BASE+'/Structure','Entresol'):
        polygon([MAIN[0],MAIN[1],MAIN[2],(E_END,6.105),(-CH,6.105)],SHOP-.151,SHOP,'lutece2')
        slab(-CH,6.465,6.105,N_END,SHOP-.151,SHOP,'sill')
        slab(9.235,E_END,6.105,N_END,SHOP-.151,SHOP,'sill')
        slab(6.465,9.235,8.79,N_END,SHOP-.151,SHOP,'sill')
        slab(-CH,E_END,N_END-.22,N_END,0,SHOP-.151,'lutece0')
        slab(E_END-.235,E_END,-CH,N_END,0,SHOP-.151,'lutece0')
        slab(-CH,E_END,6.185,N_END,-.015,.009,'paver4')
        slab(5.15,10.15,2.184,6.191,-.015,.009,'sill')
    bakery()
    for name in ['case','hall','florist','market','cafe']:
        if name in globals():globals()[name]()

def hall():
    rng=Random(469)
    with local((0,-CH,0)),Batch(HOUSE,'Porche en pierre',.007):
        for a,b in [(5.19,5.63),(6.86,7.17),(9.13,10.17)]:
            slab(a,b,.052,.449,0,SHOP,'lutece8')
            stone_skin(a,b,-.023,0,SHOP,rng)
            box(((a+b)/2,-.038,.147),(b-a,.118,.296),'eve')
            box(((a+b)/2,-.071,.317),(b-a+.021,.094,.047),'sill')
        slab(5.58,7.066,.04,.45,0,.461,'sill')
        slab(5.55,9.21,.04,.51,3.407,SHOP,'lutece2')
        slab(5.23,9.27,.05,4.84,-.032,.04,'sill')
        slab(5.224,7.218,4.7,4.94,0,SHOP,'ivory')
        slab(8.998,10.22,4.7,4.94,0,SHOP,'ivory')
        frame(6.224,.199,1.947,1.333,3.142,.092,.146,'brun')
        pane(5.62,6.83,.214,.511,3.441,'ancien')
        for x in [5.712,6.213,6.717]:
            box((x,.137,1.973),(.042,.07,2.978),'iron')
        for z in [1.124,2.925]:box((6.22,.136,z),(1.2,.07,.051),'bronze')
        for j in range(10):
            box((5.761+j*.101,.092,1.572),(.011,.013,2.202),'iron')
        box((6.226,.075,.493),(1.436,.41,.068),'sill')
        frame(8.15,.011,1.7,2.15,3.469,.113,.154,'chene',False)
        for i in range(4):box((8.15,-.035-.023*i,3.36+.044*i),(2.136+i*.039,.139,.058),'brun')
        plate(HOUSE,8.15,-.134,3.62,'18',.337,.236)
        box((9.38,-.045,1.309),(.146,.051,.445),'bronze')
        box((9.38,-.073,1.343),(.118,.014,.286),'gun')
        for j in range(7):
            box((9.36,-.086,1.24+j*.036),(.073,.008,.021),'cream')
            ell((9.425,-.085,1.242+j*.036),.012,'oldgold',7,4)
        for i in range(5):
            for j in range(3):
                box((5.723+.339*i,1.775,.853+j*.26),(.321,.204,.243),'brun')
                box((5.723+.339*i,1.659,.872+j*.26),(.21,.024,.036),'brass')
        for j in range(14):box((8.115,2.166+j*.264,.042),(1.396,.265,.026),'eve')
        for s in [-1,1]:
            rod((8.24+s*.657,2.06,1.026),(8.24+s*.657,4.69,1.026),.029,'brass',8)
        pendant((6.921,1.264,3.021),.112,'brass',.687)
        for x in [9.6,9.816]:
            box((x,.031,2.03),(.108,.177,3.45),'lutece1')
    door(HOUSE,'home','walnut','brass',True,True)
    with local((-CH,N_END,0),-pi/2),Batch(ATELIER,'Boiseries du retour',.006):
        w=N_END-5.17
        for x in [.12,w-.123,.783,2.109]:shopfront_post(x,'charcoal','mercerie',.167)
        slab(0,w,.079,.264,2.967,3.92,'mercerie')
        slab(0,w,-.07,.232,3.17,3.57,'charcoal')
        slab(.058,w-.058,-.118,.23,3.13,3.188,'bronze')
        slab(.058,w-.058,-.128,.29,3.548,3.629,'brun')
        slab(0,.852,0,.242,.01,3.206,'mercerie')
        slab(2.07,w,-.013,.387,0,.589,'mercerie')
        frame(1.448,.065,2.79,1.307,.433,.051,.19,'brun')
        pane(.853,1.99,.137,2.625,3.14,'ancien')
        pane(2.17,w-.188,.118,.546,3.101,'atelier')
        for x in [2.993,3.812]:
            box((x,.059,1.804),(.037,.135,2.51),'bronze')
        slab(.0,w,.045,4.191,-.033,.026,'parquet')
        slab(0,w,4.11,4.264,.0,SHOP,'salon')
        slab(.0,.13,.0,4.13,.0,SHOP,'salon')
        for j in range(4):
            box((3.109,.598,.64+.338*j),(1.74,.417,.044),'oak')
            for k in range(5):
                box((2.46+k*.309,.523,.725+.338*j),(.243,.25,.112),rng.choice(['ivory','brun','bronze','paper']))
        curtain(2.981,.721,1.947,1.96,1.13,'drape2')
        inscription(ATELIER,'ATELIER',(w*.5,-.076,3.373),1.565,.163,'gold','Serif-Bold')
    door(ATELIER,'atelier','mercerie','brass')
def bucket(x,y,z,r,h,rng,color,k):
    lathe((x,y,z),[(0,r*.66),(.022,r*.72),(.055,r*.716),(.92*h,r),(.97*h,r*1.04),(h,r*1.04),(h,r*.938),(.68*h,r*.83)],'gun' if k%3 else 'lead',14)
    for zz,rr in [(.047,.734),(.771*h,.97),(.93*h,1.02)]:torus((x,y,z+zz),r*rr,.006,'steel',13,5)
    for j in range(9):
        a=j*2.39+k*2.12
        dist=r*(.333+.912*sqrt(j/9))
        p=(x+cos(a)*dist,y+sin(a)*dist,z+h*(1.71-rng.uniform(-.05,.14)-.39*j/9))
        rod((x,y,z+h*.595),p,.0047,'leaf10',5)
        for t in (0,1):
            blade((x+.611*dist*cos(a),y+.611*dist*sin(a),p[2]-.16),a+(t-.5)*1.26,rng.uniform(.069,.17),.062,rng.uniform(.016,.143),f'leaf{rng.choice([10,11,12,16,15])}',.048)
        posy(*p,rng.uniform(.053,.081),rng.choice(color),rng,5)
def caster(x,y,yaw,diameter=.064):
    # Swivelling solid rubber roller, steel fork and mounting plate.
    with local((x,y,0),yaw):
        r=diameter*.5
        rod((0,-.013,r),(0,.013,r),r,'rubber',14)
        rod((0,-.022,r),(0,.022,r),r*.481,'steel',10)
        for s in (-1,1):
            box((.001,s*.016,r+.019),(.028,.004,.046),'iron')
        box((0,0,.076),(.071,.061,.014),'steel')
def handle(x,base,top=.964):
    for sign in (-1,1):
        rod((x,sign*.166,base),(x,sign*.166,top),.013,'steel',10)
    rod((x,-.179,top),(x,.179,top),.017,'iron',10)
def florist():
    rng=Random(819)
    with local((0,-CH,0)):
        with Batch(FLEUR+'/Façade','Devanture vert sauge',.006):
            slab(10.169,10.307,.0,5.694,.018,SHOP,'sage')
            slab(15.65,E_END,.018,5.694,0,SHOP,'sage')
            slab(10.214,E_END,.045,5.77,-.018,.027,'paver5')
            slab(10.28,E_END,5.69,5.85,.02,SHOP,'salon')
            for x in [10.33,11.02,12.46,14.064,15.612]:
                shopfront_post(x,'sage','laurel',.148)
                box((x,-.127,1.722),(.039,.035,2.759),'menthe')
            for a,b in [(10.29,11.044),(12.47,14.031),(14.079,15.59)]:
                w=b-a;xc=(a+b)/2
                panel(xc,.021,.411,w-.03,.635,'sage','laurel')
                slab(a,b,-.109,.32,.052,.157,'laurel')
                slab(a,b,-.139,.41,.708,.789,'sage')
                frame(xc,.05,1.934,w-.052,2.319,.046,.069,'menthe')
                pane(a+.074,b-.074,.1,.753,3.14,'verre')
                box((xc,.013,2.652),(w-.06,.082,.048),'sage')
            frame(11.74,.052,2.849,1.42,.605,.057,.12,'laurel')
            pane(11.067,12.407,.121,2.538,3.129,'vitrine')
            slab(10.141,E_END,-.049,.521,3.071,SHOP,'sage')
            box((12.98,-.079,3.392),(5.618,.182,.49),'sage')
            frame(12.98,-.186,3.393,5.504,.417,.038,.057,'laurel')
            for z,m in [(3.067,'laurel'),(3.124,'menthe'),(3.65,'menthe'),(3.743,'sage')]:
                box((12.977,-.118,z),(5.734,.26,.094),m)
            inscription(FLEUR,'F L E U R S',(13.002,-.181,3.376),2.135,.19,'lettres','Serif-Bold')
            plate(FLEUR,15.599,-.183,2.819,'20',.27,.194)
        with Batch(FLEUR+'/Bouquets','Étal sous verre'):
            for j in range(4):
                box((14.048,.796,.762+.474*j),(3.035,.565,.066),'chene')
                for i in range(5):
                    pot((12.853+.589*i,.76,.799+.474*j),rng.uniform(.19,.317),rng,[(FLOWERS[(i+j*3)%11])]*2 if j==1 else None,'clay' if j%2==0 else 'milk',kind=j%2)
            for i in range(5):pot((10.707,1.224+.843*i,.043),.472,rng,None,'gun')
            box((12.501,3.462,.596),(2.55,.686,1.01),'laurel')
            box((12.501,3.462,1.123),(2.67,.77,.081),'cedar')
            for j in range(3):pendant((11.62+j*1.495,1.294,2.961),.157,'laurel',.803)
            curtain(14.468,4.137,.034,1.815,3.51,'drape3')
        interior_light(FLEUR,'Serre',(13.156,1.87,3.428),228,3.3,(13.041,2.23,.1),1.58,'ffdfa6')
        interior_light(FLEUR,'Fleurs fraîches',(14.3,.292,2.935),81,2.78,(14.148,.816,1.101),.21,'ffddad')
        with Batch(FLEUR+'/Bouquets','Pots devant les vitrines'):
            pot((10.74,-.45,.002),.41,rng,None,'gun',1)
            pot((15.557,-.387,.002),.515,rng,None,'terra')
        for j in range(2):
            # Two portable groups. Their anchors and home positions are used by the shop schedule.
            with local((FLOWER_TRAYS[j][0],FLOWER_TRAYS[j][1]+CH,FLOWER_TRAYS[j][2])),Batch(FLEUR+'/Bouquets','Fleurs à sortir '+str(j+1),dynamic='movable',shop='florist',slot=j,carry=[11.74,-CH,0.0]):
                box((0,-.108,.088),(1.064,.792,.016),'iron')
                for ix in (-1,1):
                    for iy in (-1,1):caster(ix*.461,-.11+iy*.308,.087*ix,.059)
                for side in (-1,1):box((0,-.108+side*.393,.111),(1.059,.011,.036),'steel')
                box((0,.086,.135),(1.079,.407,.078),'walnut')
                handle(-.529,.089)
                for k in range(3):
                    a=FLOWERS[(j*6+k*2)%len(FLOWERS)]
                    b=FLOWERS[(j*6+k*2+1)%len(FLOWERS)]
                    bucket(-.351+k*.351-(.016 if j==0 and k==2 else 0),.062,.174,.165,rng.uniform(.445,.66),rng,[a,b,a],j*2+k)
                for k in range(2):
                    bucket(-.231+k*.469,-.307,.096,.192,.481,rng,[(FLOWERS[3+j*2+k]),'#f5e1c8'],j+k)
    door(FLEUR,'florist','sage','brass')

def case():
    # The low pastry case and till are within the entrance cone at the mandated depression.
    rng=Random(76)
    from fournil import ferronnerie
    mat,tress,ash,edge,ceramic=ferronnerie()
    with local((0,0,0),-pi/4),Batch(BREAD+'/Laboratoire','Comptoir des gâteaux',.003):
        for j in range(8):
            for i in range(-4,5):
                box((i*.31,1.408+j*.31,.029),(.305,.305,.012),'#b39471' if (i+j)%2==0 else '#ae8664')
        box((-.026,1.382,.036),(1.717,.951,.011),mat)
        for i in range(-10,11):
            box((i*.076,1.397,.042),(.019,.869,.004),tress)
        for xx in [-.839,.826]:
            box((xx,1.369,.042),(.035,.951,.004),'brass')
        frame(-.024,2.244,.436,2.295,.692,.054,.096,'brun')
        box((0,2.651,.424),(2.52,.767,.811),'charcoal')
        for x in (-.87,-.432,0,.432,.87):
            # Keep the envelope, material IDs and the five existing mouldings.
            box((x,2.238,.432),(.43,.066,.607),ash)
            frame(x,2.198,.432,.43-.058,.607-.058,.029,.035,edge)
            box((x,2.195,.432),(.43-.155,.028,.607-.155),ceramic)
        interior_light(BREAD,'Comptoir · lèvre basse',(-.17,2.099,.768),5.6,1.637,(.08,1.95,.069),.043,'ffd197')
        box((0,2.626,.849),(2.605,.846,.076),'sill')
        box((0,2.207,.822),(2.584,.03,.024),'brass')
        for xx in [-1.23,1.23,-.241]:
            for y in [2.223,2.861]:
                box((xx,y,1.167),(.029,.032,.554),'brass')
        box((0,2.535,1.429),(2.526,.734,.038),'brass')
        pane(-1.229,1.229,2.225,.904,1.425,'deco')
        box((0,2.243,1.387),(2.418,.043,.027),'shoplamp')
        for j in range(2):
            box((.44,2.544,.91+.231*j),(1.238,.565,.024),'brun')
            for i in range(6):
                x=-.067+i*.198
                cyl((x,2.36,.96+.23*j),.082,.072,'baked',10)
                cyl((x,2.36,1.005+.23*j),.078,.027,'cream',10)
                ell((x,2.36,1.035+.23*j),(.037,.042,.034),'#a11d29',8,5)
        for k in range(4):
            loaf((-.995+k*.205,2.393,.913),.146,.047,rng,2)
        box((-.631,2.596,1.482),(.393,.281,.111),'iron')
        with local((-.641,2.602,1.624),0,.237):
            box((0,0,0),(.391,.103,.188),'black')
            box((0,-.061,.012),(.296,.016,.076),'tv')
            for i in range(4):box((-.085+.04*i,-.069,.016),(.017,.004,.014),'cream')
        for i in [-1,1]:
            inset=.2 if i==1 else 0
            box((.97*i,1.622+inset,.725),(.245,.327,1.391),'darkoak')
            planter((.971*i,1.606+inset,1.421),.121,.265,'brass')
            for j in range(4):
                with local((.975*i+rng.uniform(-.041,.039),1.606+inset,1.833),0,0,rng.uniform(1.197,1.84)):
                    loaf((0,0,0),.709,.052,rng)
def fruit_bin(p,w,d,rng,var=0,full=True):
    x,y,z=p
    colors=['#dd8626','#aa3621','#729336','#e2ae2d','#743645','#98a649','#cc5720','#b6965f']
    with local(p):
        box((0,0,.014),(w,d,.028),'walnut')
        for s in (-1,1):
            for t in (0,1):
                box((0,s*(d/2-.012),.06+t*.077),(w,.024,.062),'crate')
                box((s*(w*.5-.013),0,.06+t*.078),(.026,d-.047,.064),'cedar')
            for f in (-1,1):
                box((s*(w*.5-.036),f*(d*.5-.043),.09),(.042,.041,.178),'beech')
                ell((s*(w*.5-.035),f*(d*.5+.002),.145),.006,'iron',5,3)
        if full:
            r=[.054,.052,.061,.048,.045,.053,.051,.056][var%8]
            n=max(3,round((w-.054)/(2.1*r)));k=max(2,round((d-.05)/(2.1*r)))
            spacing=min((w-.062)/(2*n),(d-.052)/(2*k))
            def apple(a,b,layer):
                x=(a-(n-1)*.5)*spacing*2+rng.uniform(-.006,.006)
                y=(b-(k-1)*.5)*spacing*2+rng.uniform(-.007,.007)
                z=.074+layer*spacing*1.537+rng.uniform(-.004,.008)
                radius=spacing*rng.uniform(.842,.993)
                variation=rng.choice([.788,.885,.931,1.036,1.071])
                hue=colors[var%8]
                shade='#'+''.join(f'{min(255,int(int(hue[q:q+2],16)*variation)):02x}' for q in (1,3,5))
                with local((x,y,z),rng.uniform(0,6.27),rng.uniform(-.649,.611),rng.uniform(-.412,.371)):
                    height=radius*rng.uniform(.889,1.24)
                    ell((0,0,0),(radius,.946*radius,height),shade,10,6)
                    rod((0,0,height*.91),(.01,0,height+.019),.0027,'tar',5)
                    if rng.random()<.33:blade((0,0,height),rng.random()*2*pi,.054,.021,.017,'leaf16',.006)
            for a in range(n):
                for b in range(k):apple(a,b,0)
            for a in range(n-1):
                for b in range(k-1):
                    if var==1 and a==0 or rng.random()<( .39 if var%3 else .157):continue
                    apple(a+.5,b+.5,1)
def market():
    rng=Random(6234)
    door(FRUIT,'market','walnut','brass')
    with local((0,-CH,0)):
        with Batch(FRUIT+'/Local','Épicerie au détail',.005):
            slab(E_END,21.986,.046,4.776,.0,.044,'eve')
            slab(E_END,21.986,4.761,5.074,.0,3.54,'grit')
            slab(21.853,22.043,-.021,5.074,.0,3.54,'lutece1')
            slab(E_END,21.986,.0,.392,2.874,3.576,'brun')
            for xx in [16.055,18.159,20.414,21.942]:
                shopfront_post(xx,'brun','walnut',.146,3.18)
            for x in [17.139,19.293]:
                box((x,.156,.357),(2.14,.344,.654),'mahogany')
                frame(x,.054,1.773,2.132,2.339,.066,.136,'walnut')
                pane(x-1.024,x+1.026,.163,.645,2.845,'atelier')
                for i in range(3):box((x,.687,.706+i*.48),(2.037,.61,.076),'cedar')
            pane(20.556,21.781,.129,2.56,2.984,'ancien')
            box((18.953,-.094,3.151),(5.878,.251,.387),'mahogany')
            box((18.951,-.121,3.395),(6.036,.281,.087),'brun')
            for i in range(4):pendant((16.915+1.216*i,1.64,2.637),.162,'iron',.676)
            with local((18.299,-.161,0)):
                canopy(FRUIT,4.48,3.25,1.294,.554,.165,'canvas','walnut',fringe=True)
                for x in (-2.176,2.176):
                    rod((x,-.011,2.318),(x,-1.236,2.683),.029,'iron')
            box((19.97,3.422,.676),(2.669,.686,1.312),'oak')
        with Batch(FRUIT+'/Local','Cagettes sous verre'):
            for j in range(3):
                for i in range(6):
                    fruit_bin((16.573+i*.635,.606,.757+j*.48),.599,.448,rng,(i+2*j)%7)
        for j in range(2):
            with local((FRUIT_CARTS[j][0],FRUIT_CARTS[j][1]+CH,FRUIT_CARTS[j][2])),Batch(FRUIT+'/Étal','Étal '+str(j+1),dynamic='movable',shop='market',slot=j,carry=[21.18,-CH,0.0]):
                box((0,0,.274),(1.784,.794,.384),'walnut')
                handle(.918,.153)
                for y in [-.377,.377]:
                    for x in [-.796,.796]:
                        box((x,y,.448),(.068,.066,.733),'iron')
                        caster(x,y,.147*sin(x*y*21.5))
                for z in [.132,.224,.316,.41]:box((0,-.413,z),(1.819,.035,.077),'crate')
                with local((0,0,.731),0,.395):
                    box((0,0,0),(1.861,.909,.087),'brun')
                    for b in range(2):
                        for i in range(3):
                            fruit_bin((-.614+i*.614,-.211+b*.421,.062),.609,.42,rng,(i+3*j+b*2)%7)
                            if b==1:
                                box((-.614+i*.614,.074,.342),(.14,.016,.094),'black')
                                box((-.614+i*.614,.061,.353),(.095,.005,.01),'cream')
        interior_light(FRUIT,'Comptoir',(18.367,.58,2.737),140,3.21,(18.432,.948,.431),.37)
def cafe():
    rng=Random(782)
    x0=WEST_HOUSE;x1=CAFE;y0=CAFE_START;y1=10.45
    with Batch(CAFE_COL+'/Salle','Toit et dallage',.012):
        slab(x0,x1,y0,y1,-.027,.049,'grit')
        slab(x0,x1,y0,y1,3.061,3.248,'charcoal')
        slab(x0-.13,x1+.266,y0-.306,y1,3.233,3.308,'zinc2')
        slab(x0-.021,x0+.073,y0,y1,.016,3.092,'brun')
        slab(x0,x1,y1-.119,y1,.0,3.168,'brun')
        for k in range(9):box((x0+.491+.57*k,6.707,3.318),(.031,7.618,.051),'zinc0')
        for j in range(2):
            for i in range(4):table((x0+1.025+1.93*j,y0+1.18+1.457*i,.042),.368,'cedar',False)
        box((x0+.358,7.292,1.297),(.721,4.315,2.481),'brun')
        box((x0+1.536,7.291,.602),(.725,4.194,1.12),'walnut')
        box((x0+1.536,7.291,1.184),(.774,4.34,.067),'cream')
    for axis,origin,rot,w in [(0,(x0,y0,0),0,x1-x0),(1,(x1,y0,0),pi*.5,y1-y0)]:
        with local(origin,rot),Batch(CAFE_COL+'/Salle','Galerie '+str(axis+1),.005):
            box((w/2,-.048,2.93),(w+.11,.226,.459),'brun')
            box((w/2,-.123,3.171),(w+.208,.177,.083),'bronze')
            box((w/2,-.14,2.712),(w+.044,.098,.067),'brass')
            n=5 if axis==1 else 3
            width=w if axis==1 else 3.512
            for i in range(n):
                a=i*width/n;b=a+width/n
                frame((a+b)/2,.022,1.573,b-a,2.267,.046,.09,'iron')
                pane(a+.037,b-.037,.04,.45,2.684,'vitrine')
                shopfront_post(a,'charcoal','bronze',.097,2.925)
                box(((a+b)/2,.097,.241),(b-a,.267,.465),'brun')
                box(((a+b)*.5,-.016,2.244),(b-a,.078,.042),'bronze')
                pendant(((a+b)/2,.702,2.541),.136,'bronze',.513)
            shopfront_post(w-.096,'charcoal','bronze',.113,2.925)
            if axis==0:
                shopfront_post(3.505,'charcoal','bronze',.099,2.925)
                with local((w*.5,0,0)):
                    canopy(CAFE_COL,w-.06,3.174,1.17,.515,.179,'canvas','brun',fringe=True)
                    inscription(CAFE_COL,'CAFÉ DES ORMES',(0,-1.192,2.561),1.825,.099,'brun','Serif-Bold')
            else:inscription(CAFE_COL,'CAFÉ DES ORMES',(w/2,-.173,2.94),2.846,.216,'lettres','Serif-Bold')
    door(CAFE_COL,'cafe','brun','brass')
    for i,(x,y,angle) in enumerate(TABLES):
        with local((x,y,0)),Batch(CAFE_COL+'/Terrasse',f'Table et couverts {i+1}',.002,1,tableID=i):
            table((0,0,0),.364,'sill',False)
            for k in (0,1):
                a=angle+pi*k
                chair((.616*cos(a),.616*sin(a),0),a-pi/2,'cedar','laurel' if i!=1 else 'wine')
        with local((x,y,0)),Batch(CAFE_COL+'/Terrasse',f'Petit-déjeuner {i+1}',.002,1,dynamic='furniture',shop='cafe',slot=i,tableID=i):
            couvert()
            if i==0:
                cyl((-.079,.201,.839),.027,.154,'brass',11)
                for k in range(3):
                    a=k*2.095
                    rod((-.078,.197,.91),(-.079+.036*cos(a),.194+.041*sin(a),1.032+.035*k),.003,'leaf12',5)
                    posy(-.079+.036*cos(a),.194+.041*sin(a),1.032+.035*k,.038,'#e88d72',rng,5)
    with Batch(CAFE_COL+'/Terrasse','Bacs de terrasse'):
        pot((-19.68,2.165,.0),.618,rng,None,'lead')
        pot((-13.368,2.623,0),.394,rng,None,'clay',1)
        planterbox(-16.466,2.825,.0,2.219,.358,rng,['#ca3545','#ede5ca'],'laurel')
    interior_light(CAFE_COL,'Café · comptoir',(-16.191,5.434,2.785),206,3.1,(-15.348,3.617,.23),1.03)
    interior_light(CAFE_COL,'Café · galerie',(-13.71,7.196,2.756),128,2.485,(-13.893,6.847,.637),.73)

