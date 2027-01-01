"""Additional tailoring, hats and hand-props for the original cast."""
from atelier import *

def headwear(d,ward):
    style=ward['style']
    hat=d['hem']
    if style=='casquette':
        with local((0,0,1.688),.056,0,.089):
            base=rings([(-.006,.002,0,.122,.098),(.008,.002,0,.122,.098),
                (.02,.002,0,.124,.099),(.052,-.001,0,.109,.091),(.077,-.003,0,.083,.073),
                (.092,-.005,0,.051,.041),(.099,-.005,0,.011,.01)],hat,24,.858)
            ell((-.006,0,.102),(.009,.009,.006),d['edge'],9,5)
            for i in range(0,24,4):
                seam([a[i] for a in base],.00134,d['edge'])
            front=[]
            for j in range(15):
                a=(j-7)/7
                front.append(((.096*(1-.241*a*a),.081*a,.013-.023*a*a),
                              (.196*(1-.438*a*a),.081*a,-.009-.021*a*a)))
            panel(front,hat);seam([v for u,v in front],.0042,d['hem'])
            seam(base[0],.0032,d['hem'],5,True)
            oval((.124,.0,.033),(.008,.046,.017),d['accent'],.75,8,4)
    elif style=='chef':
        with local((-.012,0,1.686),.0,.049,-.038):
            rad=[(-.008,.003,0,.123,.092),(.022,.003,0,.123,.098),(.074,.006,0,.121,.092),
                (.082,.004,0,.121,.098),(.086,-.013,0,.129,.114),(.103,-.012,0,.144,.129),
                (.119,-.011,0,.137,.127),(.135,-.015,0,.083,.081),(.138,-.012,0,.026,.021)]
            def ripple(p,i,a,z,row):
                x,y,h=p
                d=ramp(.077,.102,z)*(.0082*cos(16*a)+.0023*cos(4*a))
                return (x+d*cos(a),y+d*sin(a),h+.006*sin(2*a)*ramp(.071,.117,z))
            cloth=rings(rad,'toile · écru',48,.89,ripple)
            seam(cloth[1],.00176,'tailor · fil',5,True)
    elif style=='casque':
        m=d['hem']
        dome=rings([(1.581,-.043,0,.091,.092),(1.598,-.033,0,.108,.103),
            (1.643,-.014,0,.128,.116),(1.697,-.012,0,.142,.118),(1.73,-.012,0,.137,.109),
            (1.764,-.016,0,.114,.098),(1.793,-.021,0,.082,.077),(1.817,-.018,0,.035,.034),
            (1.819,-.018,0,.012,.014)],m,29,.91,
            lambda p,i,a,z,row:(p[0],p[1],z+.114*ramp(1.776,1.581,z)*ramp(.022,.075,p[0])))
        seam(dome[0],.0047,'lacquer · black',6,True)
        for s in (-1,1):
            ell((0,.109*s,1.683),(.023,.011,.023),'steel · old',12,6)
            ell((0,.119*s,1.683),(.009,.003,.009),'maillechort',10,5)
            seam([(.0,.081*s,1.629),(.063,s*.065,1.566),(.075,.019*s,1.548)],.0072,'silk · black')
        with local((.106,0,1.711),0,0,.15):
            oval((.011,0,0),(.106,.214,.027),'lacquer · black',.729,20,7)
    if ward.get('beanie'):
        ring=rings([(1.664,-.008,0,.128,.105),(1.689,-.007,0,.132,.107),
            (1.716,-.009,0,.132,.111),(1.768,-.009,0,.12,.099),(1.798,-.018,0,.089,.073),
            (1.812,-.031,0,.044,.036),(1.817,-.029,0,.023,.019)],d['accent'],24,.899)
        seam(ring[0],.0043,d['hem'],6,True)
        seam(ring[2],.0048,d['accent'],6,True)
        for i in range(24):seam([row[i] for row in ring[:3]],.0022,d['accent'])
def crossbody(d,ward):
    # The bag sits to the rear of the left hip. Keep the strap clear of
    # the arm silhouette as it swings past.
    m=d['sac'];dark=d['sangle'];bright=d['grosgrain']
    pts=catmull([(-.155,.146,.982),(-.082,.175,1.133),(.041,.176,1.179),(.13,.129,1.256),
        (.171,.043,1.342),(.143,-.035,1.406),(.078,-.075,1.479),
        (.009,-.092,1.535),(-.086,-.094,1.519),(-.157,-.063,1.402),
        (-.162,.017,1.278),(-.17,.094,1.137),(-.184,.157,.992)],3)
    ribbon(pts,.027,(0,1,0),dark)
    for s in (-1,1):
        seam([(x,y+s*.012,z) for x,y,z in pts],.0031,m)
    with local((-.155,.144,.954),-.569,-.066,.093):
        oval((0,0,0),(.105,.259,.198),m,.453,17,7,.035)
        oval((-.036,0,.033),(.044,.246,.116),dark,.51,17,6)
        oval((-.058,0,.009),(.011,.052,.027),'bronze usé',.324,9,5)
        for s in (-1,1):
            torus((0,.105*s,.095),.014,.003,'cuivre jaune',11,5,'x')

def umbrella(path):
    d=Dye('Parapluie')
    d.add('tissu','425565',19,.418,.04,swatch=8)
    d.add('bord','33404c',19,.401,.0,swatch=9)
    with Atelier('canopy','Parapluie • toile enduite',path) as o:
        with o.group('Root'):
            rod((0,0,-.077),(0,0,.927),.0068,'arête de fer',7)
            rod((0,0,-.109),(0,0,.072),.0154,'leather · chestnut',9)
            round_trail([(0,0,-.103),(.014,0,-.134),(.049,0,-.142),(.069,0,-.121),(.068,0,-.091)],.013,'leather · chestnut')
            cyl((0,0,.669),.021,.067,'lacquer · black',10)
            for i in range(8):
                a=pi*.25*i
                sheet=[]
                for j in range(7):
                    k=j/6
                    theta=a+pi*.25*k
                    line=[]
                    for t,z in [(0.,.917),(.22,.909),(.51,.87),(.761,.805),(.96,.724),(1.,.693)]:
                        r=(.547-.048*(sin(k*pi))**2*t*t)*t
                        line.append((r*cos(theta),r*sin(theta),z+.026*t**3*sin(pi*k)))
                    sheet.append(line)
                for q,v in zip(sheet,sheet[1:]):panel(list(zip(q,v)),d['tissu'])
                edge=[p[-1] for p in sheet]
                seam(edge,.0031,d['bord'])
                seam(sheet[0],.0042,d['bord'])
                seam([(0,0,.664),sheet[0][2],sheet[0][3]],.0033,'arête de fer')
                seam([(x,y,z-.003) for x,y,z in sheet[0]],.0034,'arête de fer')
                ell(edge[0],.0068,'bronze usé',7,4)
            oval((0,0,.931),(.043,.043,.039),'lacquer · black',.661,10,5)
    return o.obj

def carried(key,path):
    # All origins sit under the fingers. A separate mesh can stay
    # on the counter when its owner leaves the shop.
    name={'paper':'Sac à pain','marketBag':'Panier en osier','flowers':'Bouquet de saison',
        'journal':'Le journal','watering':'Arrosoir','tray':'Plateau','box':'Caisse de livraison','book':'Livre ouvert','phone':'Téléphone',
        'cup':'Café serré','loaf':'Pain au levain','fruit':'Orange','stems':'Renoncules','bottle':'Eau fraîche',
        'teaTowel':'Torchon','brush':'Pinceau','knife':'Couteau à pain','pour':'Filet d’eau'}[key]
    d=Dye('En main')
    for s,c in [('kraft','b48355'),('ombre','7d5636'),('croûte','bc712d'),('mie','e6ae55'),('feuille','465336'),
        ('rose','ad504b'),('lys','e6d9cd'),('ocre','e0a351'),('ruban','71565c'),('couverture','694535'),
        ('tranche','e6decb'),('vert','405851'),('laiton','ac8649'),('noir','222328')]:
        d.add(s,c,19,.673,.0,cloth=False)
    with Atelier(key,name,path) as o:
        with o.group('Root'):
            if key in ('paper','marketBag'):
                dark=d['ombre'];m=d['kraft']
                woven=key=='marketBag'
                prof=[(-.367,0,0,.126,.061),(-.359,0,0,.129,.065),
                    (-.238,0,0,.143,.072),(-.164,0,0,.148,.073),(-.122,0,0,.145,.07)]
                if woven:prof=[(z,x,y,w+.026,r+.032) for z,x,y,w,r in prof]
                bag=rings(prof,m,19,.711 if woven else .218)
                if woven:
                    for idx in range(0,len(bag[2]),2):seam([a[idx] for a in bag],.0034,dark)
                    for i in range(13):
                        w=.157+.017*i/13
                        q=arc_profile(0,0,-.343+i*.017,w,.1,.76,22)
                        seam(q,.0031,m,5,True)
                else:
                    for s in (-1,1):
                        seam([(s*.123,.061,-.352),(s*.14,.072,-.261),(s*.14,.067,-.124)],.00182,dark)
                seam(bag[-1],.0053,dark,5,True)
                for s in (-1,1):
                    round_trail([(-.072,.061*s,-.141),(-.066,.018*s,-.021),(.0,.008*s,0.),
                        (.061,.018*s,-.021),(.072,.061*s,-.141)],.0065,dark)
                if key=='paper':
                    with local((-.12,0,-.087),.06,-.09,-.424):
                        oval((0,0,0),(.066,.061,.477),d['croûte'],.69,13,9,.042)
                        for j in range(4):
                            with local((.0,-.027,-.02+j*.059),.0,.0,.451):
                                oval((0,0,0),(.052,.012,.015),d['mie'],.883,10,4)
                else:
                    for j in range(7):
                        a=j*2.39
                        ell((.114*cos(a),.061*sin(a),-.111),.046,[d['rose'],d['feuille'],d['ocre']][j%3],12,7)
            elif key=='flowers':
                rng=Random(708)
                for i in range(17):
                    theta=2.4*i
                    r=.108*math.sqrt(i/17.)
                    z=rng.uniform(.203,.257)-r*.21
                    p=(cos(theta)*r,sin(theta)*r,z)
                    seam([(-.31*p[0],-.31*p[1],-.132),(.081*p[0],.081*p[1],0),p],.0031,d['feuille'])
                    m=d[rng.choice(['rose','lys','ocre','lys'])]
                    ell(p,.024,m,9,5)
                    for j in range(4):
                        t=pi*.5*j
                        ell((p[0]+.018*cos(t),p[1]+.018*sin(t),p[2]+.006),(.016,.016,.019),m,6,4)
                rings([(-.061,.0,0,.026,.024),(.061,0,0,.047,.044),(.158,.0,0,.119,.106)],
                    d['kraft'],13,.941,open_ends=True)
                cyl((0,0,.042),.047,.017,d['ruban'],11)
            elif key in ('journal','book'):
                for s in (-1,1):
                    with local((.0,.072*s,.014),.0,s*.276,.0):
                        oval((0,0,-.006),(.207,.151,.007),d['couverture'] if key=='book' else d['tranche'],.21,12,4)
                        oval((0,0,.002),(.199,.143,.012),d['tranche'],.216,12,4)
                        for j in range(9):box((-.079+j*.016,0,.01),(.003,.084+.017*sin(13.71*j),.001),d['ombre'])
            elif key=='watering':
                m=d['vert']
                cyl((0,0,-.231),.122,.249,m,19,.107)
                torus((0,0,-.114),.109,.007,'arête de fer',19)
                round_trail([(-.086,0,-.126),(-.063,0,-.023),(0,0,0),(.061,0,-.022),(.092,0,-.123)],.0128,m)
                rod((.079,0,-.261),(.334,0,-.057),.029,m,10,.016)
                rod((.31,0,-.073),(.361,0,-.037),.018,'bronze usé',11,.042)
                round_trail([(-.107,0,-.142),(-.198,0,-.104),(-.219,0,-.172),(-.174,0,-.241),(-.112,0,-.249)],.013,m,7)
            elif key=='tray':
                cyl((0,0,.024),.186,.018,'arête de fer',24)
                torus((0,0,.035),.18,.007,'maillechort',24)
                for s in (-1,1):
                    cyl((0,s*.083,.042),.071,.009,'toile · écru',15)
                    cyl((0,s*.083,.081),.036,.068,'toile · écru',15,.042)
                    cyl((0,s*.083,.116),.039,.002,'leather · shade',13)
                    torus((.043,s*.083,.081),.018,.004,'toile · écru',9,4,'y')
            elif key=='box':
                box((0.,0.,-.116),(.369,.508,.248),d['kraft'])
                box((0.,0.,.009),(.365,.044,.003),d['ombre'])
                for s in (-1,1):
                    box((s*.186,0,-.1),(.006,.039,.232),d['ombre'])
                    box((s*.186,.141,-.123),(.005,.108,.079),d['tranche'])
                box((-.043,.141,.009),(.128,.104,.003),d['tranche'])
            elif key=='cup':
                with local((0.,.052,-.007)):
                    rings([(-.031,0,0,.026,.026),(-.029,0,0,.033,.033),(.022,0,0,.042,.042),(.038,0,0,.042,.042),
                           (.038,0,0,.039,.039),(.026,0,0,.039,.039)],'toile · écru',20,1.)
                    cyl((0,0,.027),.039,.002,'leather · chestnut',20)
                    torus((0,0,.028),.036,.0019,d['kraft'],27)
                    torus((0,-.045,.002),.0176,.00492,'toile · écru',18,6,'x')
                    torus((0,0,.032),.042,.0022,d['vert'],20)
            elif key=='loaf':
                oval((0.,0.,.044),(.166,.397,.102),d['croûte'],.756,22,10,.039)
                for j in range(5):
                    oval((0.,-.133+j*.063,.092-abs(j-2)*.0042),(.091,.027,.014),d['mie'],.792,11,5)
            elif key=='fruit':
                ell((0,0,.017),(.043,.043,.045),d['ocre'],13,9)
                rod((0,0,.057),(.006,0,.072),.0025,d['feuille'],7)
                ell((.014,.004,.065),(.017,.01,.003),d['feuille'],8,6)
            elif key=='stems':
                for i in range(4):
                    t=i*2.39
                    a,b=.043*cos(t),.037*sin(t)
                    p=(a,b,.219-.023*i)
                    rod((-.45*a,-.45*b,-.113),p,.0034,d['feuille'],6)
                    for j in range(6):
                        ell((a+.017*cos(j),b+.017*sin(j),p[2]),(.016,.017,.024),
                            d['lys' if i%2 else 'rose'],7,6)
            elif key=='bottle':
                rings([(-.077,0,0,.029,.029),(-.009,0,0,.036,.036),(.101,0,0,.036,.036),
                       (.155,0,0,.014,.014),(.213,0,0,.014,.014)],d['vert'],15,1.)
                cyl((0,0,.039),.037,.066,d['tranche'],15)
                torus((0,0,.213),.0144,.00252,d['laiton'],15)
            elif key=='teaTowel':
                rng=Random(344)
                prev=None
                for j in range(15):
                    x=-.121+j*.017
                    q=[(x,-.075+i*.015,.004*cos(x*117)+.0032*sin(12.32*i+x*53)) for i in range(11)]
                    if prev:panel(list(zip(prev,q)),d['rose'] if j in (2,4,13) else d['tranche'])
                    prev=q
            elif key=='brush':
                rod((-.126,0,0),(.163,0,0),.0056,d['ombre'],7,.0039)
                rod((.138,0,0),(.168,0,0),.0064,'maillechort',8)
                rod((.162,0,0),(.191,0,0),.0051,d['vert'],7,.001)
            elif key=='knife':
                oval((0,0,0),(.124,.018,.024),d['ombre'],.61,12,6)
                oval((.14,0,.007),(.17,.002,.036),d['tranche'],.583,12,5)
            elif key=='pour':
                for i in range(12):
                    # Unit-distance centres for a later ballistic transform.
                    with o.group('Drop'+str(i)):
                        ell((0,0,0),(.0023,.0026,.0091),'maillechort',7,4)
            elif key=='phone':
                oval((0,.009,.003),(.079,.012,.152),d['noir'],.247,13,5)
                box((0,.016,.002),(.069,.003,.139),d['vert'])
                ell((.026,-.002,.058),.009,'lacquer · black',6,5)
    return o.obj

