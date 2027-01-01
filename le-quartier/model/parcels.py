"""Old parcels. Zinc brisis and terrasson, returned flashings, wood sash and iron."""
from craft import *
from random import Random
from shops import plate
import geom
PATH='05 · Îlots et toits'
def modillion(x,y,z,m):
    # shaped stone console, shelf at z
    yz=[(y,z-.374),(y-.097,z-.324),(y-.127,z-.243),(y-.171,z-.188),(y-.244,z-.161),(y-.263,z-.075),(y-.281,z),(y,z)]
    v=[(x+dx,b,c) for dx in [-.094,.094] for b,c in yz]
    faces=[tuple(range(8)),tuple(range(15,7,-1))]+[(i,i+8,8+(i+1)%8,(i+1)%8) for i in range(8)]
    mesh(v,faces,m)
    rod((x-.093,y-.197,z-.104),(x+.093,y-.197,z-.104),.066,'eve',9)
def moulding(w,z,steps,m='sill',mitre=0):
    for dz,depth,ht in steps:
        box((w*.5,.029-depth*.5,z+dz),(w+mitre*depth,depth,ht),m)
def double_leaf(w,h,rng,finish='brun'):
    # Traditional porte cochère including recessed mouldings and a transom fan.
    for sign in (-1,1):
        x=sign*w*.25
        box((x,.181,h*.45),(w*.493,.129,.888*h),finish)
        for k,(a,b) in enumerate([(.143,.211),(.416,.286),(.714,.236)]):
            panel(x,.064,a*h,w*.422,h*b,finish,'mercerie' if finish=='charcoal' else finish)
        box((x,.064,.136),(.461*w,.064,.174),'bronze')
        knob(sign*.089,.014,1.128,'brass',.291)
        box((x,.0,1.539),(.32,.021,.063),'oldgold')
        ell((sign*.144,.042,1.057),.043,'brass',8,5)
    frame(0,.068,.51*h,w+.152,h+.143,.098,.218,'eve',False)
    box((0,.091,.867*h),(w+.087,.116,.077),'brun')
    box((0,.154,.939*h),(w,.18,.112*h),'#232625')
    for s in range(-4,5):rod((0,.039,h*.877),(.11*w*s,.039,h*.986),.012,'forge',6)
    box((0,-.013,.028),(w+.191,.374,.051),'sill')
def boutique(w,h,idx,rng,detail):
    col=['brun','charcoal','laurel','mercerie','walnut'][idx%5]
    slab(.0,w,.972,1.128,.0,h,'grit')
    slab(.0,w,.08,1.103,.0,.311,'plinth')
    slab(.0,w,.08,1.109,h-.394,h,'lutece5')
    box((w/2,-.041,.211),(w+.02,.173,.416),'plinth')
    moulding(w,h-.44,[(0,.279,.073),(.237,.264,.337),(.415,.335,.072)],'eve')
    q=max(2,round(w/2.551))
    for j in range(q):
        u=(j+.5)*w/q;span=w/q
        with local((u,0,0)):
            if (j==1 if q>2 else j==0):
                double_leaf(min(1.86,span-.49),h-.54,rng,col)
                if detail:
                    for side in (-1,1):
                        box((side*(span*.5-.124),.028,1.477),(.187,.291,2.976),'lutece1')
                        for k in range(6):box((side*(span*.5-.124),-.129,.366+.438*k),(.206,.035,.01),'putty')
            else:
                ww=span-.464
                frame(0,.113,h*.476,ww,h-.821,.096,.137,col)
                for k in (-1,1):
                    box((k*span*.434,.062,h*.471),(.217,.303,h-.285),'lutece3')
                box((0,.916,h*.49),(ww-.114,.032,h-.897),rng.choice(['windowblack','mercerie','grit','vieil']))
                for s in (-1,1):
                    box((s*ww*.51,.485,1.532),(.146,.97,2.911),col)
                if detail:
                    for side in (-1,1):
                        curtain(side*(ww*.356),.456,.361,rng.uniform(.277,.471),h-.813,'drape'+str(rng.choice([1,3,7,9,10])),.132)
                    typ=(idx+2*j)%5
                    for sz in [.694,1.171] if typ in [0,1] else [.714]:
                        box((0,.506,sz),(ww-.056,.659,.037),'cedar' if idx%2 else 'brun')
                        for k in range(5):
                            xc=ww*((k+.5)/5-.5)
                            if typ==0:
                                for l in range(4):
                                    box((xc,.479,sz+.05+l*.041),(.208,.185,.035),rng.choice(['paris','cream','vermilion','sage','bluegrey']),rng.uniform(-.13,.14))
                            elif typ in [1,3]:
                                lathe((xc,.512,sz+.014),[(0,.068),(.124,.107),(.208,.087),(.302,.034),(.35,.036)],rng.choice(['milk','oldgold','sage','clay','paris']),10)
                            elif k%2:pot((xc,.584,sz+.046),.277,rng,None,'terra')
                    if typ==4:
                        for i in np.arange(.6,h-.783,.179):box((0,.441,i),(ww-.113,.119,.043),'vieil')
                    box((0,.269,h-.722),(ww-.278,.029,.084),'brass')
                    box((0,.235,h-.66),(ww-.148,.04,.034),'brun')
                    if idx%2==0:
                        box((0,.567,h-.769),(.049,.059,.479),'gun')
                        cyl((0,.557,h-1.026),.164,.131,'oldgold',11,.046)
                        ell((0,.557,h-1.104),(.11,.095,.041),'cream',9,4)
                box((0,.085,1.498),(.049,.084,h-.659),'iron')
                box((0,.018,h-.94),(ww,.02,.062),'bronze')
                pane(-ww*.5+.061,ww*.5-.061,.084,.514,h-.495,'ancien')
                box((0,.036,.651),(ww,.031,.053),'brun')
                box((0,-.087,.46),(ww+.133,.302,.13),'sill')
                if idx%3==0:
                    blind(0,.018,h-.526,ww-.091,rng.uniform(.49,.919),'vieil',.073)
def shutter_half(x,y,z,w,h,m,kind):
    with local((x,y,z),-.064 if kind else .044):
        box((0,0,h*.5),(w,.043,h),m)
        frame(0,-.033,h*.5,w,h,.032,.018,m)
        for i in range(27):
            box((0,-.024,.055+i*(h-.096)/27),(w-.053,.024,.016),m)
        for zz in (.211,h-.211):
            box((0,-.041,zz),(w,.017,.041),'gun')
def window(x,z,w,h,story,j,idx,detail,rng,m,projecting,look):
    with local((x,.0,z)):
        col=['cream','milk','cream','vieil','cream','grit'][idx%6]
        # An actual void ahead of a dark rear wall; glazing is a surface distinct from the wood.
        slab(-w*.5,w*.5,.864,.959,-.074,h+.08,'windowblack')
        for s in [-1,1]:
            box((s*(w*.5-.019),.428,h*.489),(.045,.903,h+.025),'eve')
            if detail:
                box((s*(w*.5+.092),-.034,h*.507),(.142,.129,h+.237),m)
                box((s*(w*.5+.022),-.076,h*.51),(.047,.063,h+.201),'sill')
        box((0,.413,-.01),(w+.018,.984,.102),'repair')
        box((0,.387,h-.009),(w+.041,.922,.067),'lutece1')
        frame(0,.165,h*.5,w-.047,h-.046,.063,.078,col)
        pane(-w/2+.061,w/2-.061,.19,.04,h-.053,'ancien')
        box((0,.106,h*.5),(.068,.086,h-.109),col)
        box((0,.104,h*.757),(w-.065,.094,.059),col)
        if detail:
            for i in [-1,1]:
                frame(w*.228*i,.144,h*.39,w*.443,h*.724,.027,.039,col)
            box((0,.09,h*.387),(w-.154,.062,.025),col)
            box((0,-.042,h+.078),(w+.371,.208,.136),'sill')
            if (story+idx)%2==0:
                box((0,-.066,h+.155),(w+.444,.291,.051),'sill')
                box((0,-.084,h+.2),(w+.511,.284,.048),'lutece2')
                box((0,-.144,h+.239),(w+.568,.211,.026),'sill')
            if idx%2==0:
                box((0,-.097,h+.081),(.193,.125,.18),'eve')
                modillion(0,-.039,h+.252,'sill')
            if rng.random()<.54:
                for s in [-1,1]:
                    cw=rng.uniform(.136,.483)
                    curtain(s*(w*.47-cw*.5),.274,.072,cw,h-.121,'drape'+str(rng.choice((0,1,2,3,7,9))),.089,.027*s)
            else:
                box((0,.482,h*.594),(w-.091,.016,.79*h),rng.choice(['drape0','drape2','drape3','drape6','drape8','drape11','brun','salon']))
            if rng.random()<.18:
                xq=.219*rng.choice([-1,1])
                cyl((xq,.34,.452),.021,.76,'brass',6)
                cyl((xq,.34,.841),.151,.189,'ivory',9,.096)
            if (idx*5+story*4+j*7)%11 in (2,4,8):
                blind(0,.061,h-.03,w-.031,h*rng.uniform(.32,.978),'drape2' if j%2 else 'vieil',.053)
            elif (j+story+idx)%3==1:
                for s in [-1,1]:
                    shutter_half(s*(w/2+.252),-.016,.028,.341,h-.013,'drape2' if idx%2 else 'vieil',s>0)
        else:
            box((0,.427,h*.51),(w,.033,h-.141),rng.choice(['drape2','windowblack','mercerie','putty']))
        box((0,-.095,-.027),(w+.392,.437,.128),'sill')
        box((0,-.062,-.14),(w+.244,.278,.078),'eve')
        box((0,-.259,.038),(w+.421,.154,.029),'zinc2')
        if not projecting:
            d=.21 if detail else .169
            railing((-w*.493,-d),(w*.493,-d),.059,.889,look if detail else 0,'iron',.138)
            for s in [-1,1]:
                rod((s*w/2,-d,.939),(s*w/2,.016,.94),.021,'iron')
                box((s*(w*.5-.097),-.077,-.211),(.131,.219,.166),'eve')
        if detail:
            for s in [-1,1]:
                xx=s*w*.42
                for k in range(3):
                    box((xx+rng.uniform(-.041,.035),-.206,-.138),(.008+.015*rng.random(),.008,.026+.064*rng.random()),'repair')
            if (idx+story+j*2)%7 in [1,3]:
                y=-.485 if projecting else -.223
                planterbox(rng.choice([-.108,.101]),y,.786,.747,.145,rng,[rng.choice(('#c02f24','#feeee4','#a41f22','#dfb5ba'))],'gun',.173)
def elevation(path,w,t,idx,rng,detail,skip_retail=0):
    count=round(w/(2.584 if idx!=4 else 2.343))
    pitch=w/count
    # In a deeper tenement only the front two metres are modelled in detail.
    levels=2 if t<10 else 4 if t>=13.3 else 3
    floor0=3.445 if t<12 else 3.642
    rise=(t-floor0)/levels
    mix=[(0,1,2,3,5),(3,4,5,8,7),(5,0,3,2,6),(2,5,3,5,6),(3,0,4,5,1)][idx%5]
    wframe=min(pitch*.532,1.396)
    with Batch(path,'Pied et corniche',.006 if detail else 0):
        with local((skip_retail,0,0)):boutique(w-skip_retail,floor0,idx,rng,detail)
        if skip_retail:
            slab(.0,skip_retail,.07,5.641,3.349,3.531,'ivory')
            box((skip_retail/2,.031,3.52),(skip_retail+.02,.684,.107),'lutece5')
        slab(0,w,.0,1.64,floor0-.051,floor0+.216,'lutece4')
        moulding(w,floor0,[(.012,.332,.143),(.104,.293,.051),(.159,.216,.047)],'sill')
        moulding(w,t,[(-.437,.181,.045),(-.319,.276,.091),(-.229,.394,.071),(-.125,.477,.094),(-.042,.53,.066)],'sill')
        if detail:
            for x in np.arange(.281,w,.489):
                box((x,-.179,t-.345),(.159,.229,.154),'eve')
        box((w/2,-.279,t+.008),(w+.074,.587,.067),'zinc1')
        rod((0,-.538,t+.016),(w,-.538,t+.016),.058,'lead',10)
    for k in range(levels):
        z=floor0+k*rise
        sill=.281 if k!=levels-1 else .371
        h=rise-(.741 if k!=levels-1 else .96)
        projecting=bool((k==1 and idx%4 in (0,1,2)) or (k==levels-1 and idx%2==1 and levels>2))
        m='lutece'+str(mix[0])
        with local((0,0,z)),Batch(path,'Pierre taillée · R+'+str(k+1),.003 if detail else 0,1):
            # true recessed openings
            for z0,z1 in [(0,sill),(sill+h,rise)]:
                slab(0,w,.0,.968,z0,z1,m)
                stone_skin(0,w,-.031,z0,z1,rng,mix,depth=.056,row=.384,w=1.279)
            for i in range(count+1):
                a=max(0,(i-.5)*pitch+wframe/2);b=min(w,(i+.5)*pitch-wframe/2)
                slab(a,b,.006,.919,sill,sill+h,m)
                stone_skin(a,b,-.035,sill,sill+h,rng,mix,depth=.06,joint=.009,row=.394)
            for x in [.093,w-.093]:
                box((x,-.062,rise*.492),(.181,.153,rise-.023),'lutece3')
            moulding(w,sill,[(-.265,.168,.044),(-.196,.128,.061)],'eve')
            moulding(w,sill,[(-.166,.177,.031)],'sill')
            if projecting:
                box((w/2,-.243,.147),(w-.162,.711,.189),'eve')
                box((w/2,-.48,.232),(w-.108,.322,.088),'sill')
                for j in range(count):
                    for s in [-1,1]:
                        with local(((j+.5)*pitch+s*.561,-.224,0)):
                            modillion(0,.041,.107,'sill')
                railing((.121,-.567),(w-.121,-.567),.278,1.036,2 if detail else 0,'iron',.15)
                for s in [.15,w-.15]:railing((s,-.557),(s,.02),.272,1.04,1)
        for j in range(count):
            x=(j+.5)*pitch
            with local((x,0,z)),Batch(path,f'Baie R+{k+1} · {j+1}',.002 if detail else 0,1,parcel=idx,lightRegion='ancien-'+str(idx)+'-'+str(k)+'-'+str(j)):
                window(0,sill,wframe,h,k,j,idx,detail,rng,m,projecting,1+(idx+j+k)%3)
    with Batch(path,'Chute EP',.002 if detail else 0):
        x=w-.209 if idx!=8 else .233
        cyl((x,-.192,.5*t),.057,t,'gutterpipe',10)
        cyl((x,-.192,.596),.075,1.19,'iron',10)
        tube([(x,-.192,t-.41),(x,-.21,t-.321),(x,-.447,t-.221),(x,-.508,t-.011)],.057,'gutterpipe',9)
        for zz in np.arange(.131,t,1.28):
            cyl((x,-.192,zz),.077,.063,'lead',9)
            box((x,-.087,zz),(.058,.271,.029),'gun')
def chimney(x,y,z,w,rng,detail=True):
    # Unequal fireclay stacks, cowl on an occasional disused flue.
    box((x,y,z-.32),(w,.735,1.969),'lutece3')
    box((x,y,z+.538),(w+.102,.851,.108),'eve')
    box((x,y,z+.648),(w+.141,.889,.095),'zinc3')
    box((x,y,z+.704),(w+.084,.855,.043),'repair')
    for i in range(max(2,round(w/.328))):
        xx=x-w*.5+.191+i*(w-.384)/(max(2,round(w/.328))-1)
        n=1 if rng.random()<.54 else 2
        for j in range(n):
            yy=y+(.151 if j else -.137)
            h=rng.uniform(.28,.61);c=rng.choice(['terra','clay','grit','clay'])
            lathe((xx,yy,z+.712),[(0,.149),(.05,.148),(.107,.103),(h-.075,.095),(h-.045,.113),(h,.113),(h+.007,.076),(h-.087,.072)],c,12)
            cyl((xx,yy,z+.712+h-.018),.072,.013,'black',10)
            if detail and rng.random()<.118:
                for side in [-.075,.075]:cyl((xx+side,yy,z+.761+h),.009,.12,'gun',6)
                cyl((xx,yy,z+.824+h),.149,.093,'zinc2',10,.023)
def dormer(x,t,w,h,m,rng,detail):
    with local((x,0,t)):
        # white return blocks, cap and cheeks, metal apron
        for s in [-1,1]:
            x0=s*(w/2-.071)
            box((x0,.286,h*.5),(.146,.943,h),m)
            box((x0,-.243,h*.51),(.173,.15,h*.96),'sill')
            box((x0+s*.081,.25,h*.5),(.029,.904,h),'zinc2')
            box((x0,-.179,.283),(.181,.243,.279),'zinc1')
        box((0,.24,h+.014),(w+.144,1.284,.152),'sill')
        box((0,.265,h+.122),(w+.211,1.432,.064),'zinc0')
        box((0,.269,h+.147),(w+.123,1.456,.034),'zinc2')
        box((0,-.225,.17),(w+.244,.486,.195),'zinc2')
        box((0,-.29,.306),(w+.091,.376,.114),m)
        box((0,-.136,h*.573),(w-.217,.057,h-.329),'#353432')
        pane(-w*.5+.114,w*.5-.114,-.179,.335,h-.087,'ancien')
        frame(0,-.222,h*.5+.122,w-.211,h-.389,.057,.063,'cream')
        box((0,-.268,h*.5+.114),(.046,.036,h-.429),'cream')
        box((0,-.271,h*.647),(w-.224,.042,.041),'cream')
        if detail:
            railing((-w*.391,-.409),(w*.391,-.409),.35,.517,0,spacing=.141)
            for k in range(3):box((rng.choice([-1,1])*(w*.5-.083),-.321,.417+k*.075),(.043,.008,.102),'repair')

def roof(path,w,d,t,e,idx,rng,detail,hip=False):
    a=-.352;b=d+.163;q=.913
    z=t+e*.779;zt=t+e
    corners=[(0,a),(w,a),(w,b),(0,b)]
    insetX=min(1.,w*.12) if hip else 0
    inner=[(insetX,q),(w-insetX,q),(w-insetX,d-q),(insetX,d-q)]
    ridge=[(insetX,d*.50-.083),(w-insetX,d*.50-.083),(w-insetX,d*.50+.083),(insetX,d*.50+.083)]
    with Batch(path,'Brisis et terrasson',.002 if detail else 0,1):
        polygon(corners,t+.014,z,'zinc3',inner)
        polygon(inner,z,zt,'zinc0',ridge)
        # Alternate sheets, cover rolls 40 mm high. No bands cross the dormer faces.
        widths=max(2,round(w/rng.choice([.484,.608,.62])))
        for l in range(2 if not hip else 4):
            i=(0,2,1,3)[l];j=(i+1)%4
            if l>=2:widths=max(2,round(d/.61))
            for stage,(lo,hi,z0,z1) in enumerate([(corners,inner,t+.02,z),(inner,ridge,z,zt)]):
                if l>=2 and stage==1:continue
                for k in range(widths):
                    def it(pts,f,h):
                        return tuple(pts[i][m]*(1-f)+pts[j][m]*f for m in (0,1))+(h,)
                    f0=k/widths;f1=(k+1)/widths
                    p=it(lo,f0,z0+.005);q1=it(lo,f1,z0+.005);r=it(hi,f1,z1+.005);s=it(hi,f0,z1+.005)
                    quad(p,q1,r,s,'zinc'+str(rng.choice([0,1,2,3,1,0,1,0,2])))
                    rod(p,s,.024,'zinc5' if k%4 else 'zinc0',6,smooth=False)
                    if detail:
                        rod((p[0],p[1],p[2]+.025),(s[0],s[1],s[2]+.025),.012,'steel',5)
                rod(it(lo,0,z0+.042),it(lo,1,z0+.042),.044,'zinc2',8)
        rod((0,d*.5,zt+.036),(w,d*.5,zt+.036),.083,'zinc4',9)
        for i in range(4):
            j=(i+1)%4
            rod((*inner[i],z+.017),(*inner[j],z+.017),.051,'zinc2',8)
            rod((*corners[i],t+.023),(*inner[i],z+.03),.038,'steel',8)
        n=max(2,round(w/2.63))
        for k in range(n):
            x=(k+.5)*w/n
            dormer(x,t,1.176,e*.596,'lutece2',rng,detail)
            if k%2==0 and detail:
                with local((x,d,0),pi):
                    dormer(0,t,1.061,e*.593,'lutece3',rng,True)
        if hip:
            with local((0,d,0),-pi/2):
                for x in np.arange(1.626,d-.603,2.739):dormer(x,t,1.154,e*.607,'lutece3',rng,detail)
        for x in [w*.164,w*.798]:
            y=rng.choice([2.57,3.87,d-3.27])
            if idx==15 and x>w/2:
                x,y=11.486,5.673
                chimney(x,y,zt+.036,2.269,rng,True)
            else:chimney(x,y,zt+rng.uniform(-.041,.371),rng.uniform(1.427,2.305),rng,detail)
            box((x,y,zt-.299),(2.21,.885,.107),'zinc0')
        for x in [w*.348,w*.666]:
            with local((x,2.273,zt-.327),0,.157):
                box((0,0,0),(1.142,1.121,.122),'zinc4')
                box((0,0,.062),(.965,.986,.047),'atelier')
                box((0,0,.086),(.045,1.065,.047),'lead')
def build():
    for axis,a,b,h,d,t,e,i in buildings():
        w=b-a;rng=Random(471+i*126)
        path=PATH+f'/{i+1:02d} · '+{'x':'Avenue','s':'Mail','y':'Rue des Ormes','w':'Café et cour'}[axis]
        hero=i in (0,1,4,5,8,9,15,16)
        with local(*orient(axis,a,b,h)):
            with Batch(path,'Refends et murs mitoyens'):
                # Keep the first 0.96 m for actual windows & voids.
                z0=3.478 if i==0 else .0
                slab(1.216 if i==8 else .029,w-.029,1.174,d-.035,z0,t-.021,'lutece4')
                if i!=8:slab(0,.142,.017,d,z0,t,'eve')
                slab(w-.142,w,0,d,z0,t,'eve')
                if i==0:slab(6.219,w,.75,d,0,3.493,'lutece7')
                if i==0:slab(.12,w,5.91,d,0,3.49,'lutece8')
            if i==8:
                # The south-facing return spans the corner overlooking the café.
                with local((0,d,0),-pi/2):
                    elevation(path+'/Retour vers le café',d,t,i,rng,True)
            if i not in (15,16) or hero:
                elevation(path,w,t,i,rng,hero,6.17 if i==0 else 0)
            roof(path,w,d,t,e,i,rng,hero,i in (8,15,16))
            if i in (0,4,8,1):
                with Batch(path,'N° de rue'):
                    plate(path,(6.39 if i==0 else 2.218),-.196,2.889,str({0:22,4:15,8:14,1:24}[i]),.271,.192)

