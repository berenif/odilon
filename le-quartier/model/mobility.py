"""Light street traffic. Metre models with +X forward, rear contact at origin."""
from atelier import *
from lanes import FLEET

AXLE=.34
CHAIN=(.43,0,.287)
SADDLE=(.233,0,.972)
# Rubber grip endpoints also define the palm centres and axes for the rigs.
BARS={'cycle':((.967,.196,1.016),(.963,.317,1.015),.0188),
      'scooter':((.968,.246,1.088),(.917,.365,1.073),.023)}
def handhold(kind,y):
    a,b,r=BARS[kind]
    t=(y-a[1])/(b[1]-a[1])
    return dict(grip=[u+(v-u)*t for u,v in zip(a,b)],
                handleDirection=[u-v for u,v in zip(a,b)],gripRadius=r)
def handlebar(kind,s,m):
    (x,y,z),(u,v,w),r=BARS[kind]
    rod((x,s*y,z),(u,s*v,w),r,m,12)
GRIP=handhold('cycle',.253)['grip']
STEER=(.846,0,.832)
PEDAL=.17
def bicycle(path='08 · Mobilité/Vélos'):
    d=Dye('Bicyclette')
    d.add('émail','354344',20,.241,.59,swatch=8,cloth=False)
    d.add('bande','b9904e',20,.28,.59,swatch=9,cloth=False)
    d.add('ambre','dd8327',21,.33,.23)
    d.add('verre','f5ede3',22,.18,.34,glow=('ffedc4',1.8))
    d.add('rouge','b31c09',23,.22,.28,glow=('e31401',.24))
    d.add('carbone','202025',21,.548,.172)
    d.add('flanc','383432',19,.726,.0,cloth=False)
    d.add('jante anodisée','555956',21,.486,.482)
    d.add('piste de freinage','83847d',21,.463,.611)
    d.add('fil tréfilé','60625f',21,.428,.534)
    metal='maillechort';dark='steel · old';rubber='îlot · caoutchouc';paint=d['émail']
    wheelbase=FLEET['cycle']['wheelbase']
    def tyre(x,front):
        z=AXLE
        # Hollow rims, clincher tyre, crossed steel spokes and valve.
        with local((x,0,z)):
            torus((0,0,0),.322,.018,rubber,64,10,'y')
            for side in (-1,1):
                torus((0,.0159*side,0),.321,.0031,d['flanc'],56,5,'y')
                torus((0,.0145*side,0),.312,.00136,d['jante anodisée'],56,4,'y')
                torus((0,.0083*side,0),.304,.0027,d['piste de freinage'],56,6,'y')
                rod((0,.028*side,0),(0,.037*side,0),.027,metal,14)
            torus((0,0,0),.302,.0096,d['jante anodisée'],56,8,'y')
            rod((0,-.061,0),(0,.061,0),.0148,dark,13)
            for i in range(32):
                phi=2*pi*i/32
                angle=phi+(1 if (i%4)<2 else -1)*.471
                side=1 if i%2 else -1
                rod((.023*cos(angle),side*.032,.023*sin(angle)),
                    (.298*cos(phi),side*.002,.298*sin(phi)),.00103,d['fil tréfilé'],5)
            rod((0,0,.289),(0,0,.27),.003,metal,7)
            torus((0,.032,0),.072,.0046,metal,26,6,'y')
            for i in range(7):
                a=pi*2*i/7
                rod((0,.032,0),(.071*cos(a),.032,.071*sin(a)),.0043,metal,5)
            if not front:
                for i in range(6):
                    rod((0,-.061+.0041*i,0),(0,-.059+.0041*i,0),.037+.0038*i,'arête de fer',23)
    with Atelier('cycle','Vélo de ville · cadre acier',path,'vehicle') as o:
        high=(.295,0,.774);head=(.856,0,.794);low=(.898,0,.666);rear=(0,0,AXLE);front=(wheelbase,0,AXLE)
        for group,x in [('Rear',0),('Front',wheelbase)]:
            with o.group(group):tyre(x,x>0)
        with o.group('Root'):
            # Slender double triangle, wrap-around lug and telescoping post.
            for a,b,r in [(high,head,.0158),(low,CHAIN,.0183),(high,CHAIN,.0167),
                (low,STEER,.0211),(CHAIN,(.284,0,.82),.0165)]:
                rod(a,b,r,paint,13)
            rod((.296,0,.774),(.24,0,.939),.0138,metal,12)
            rod((.283,0,.815),(.279,0,.83),.019,dark,12)
            for s in (-1,1):
                rod((.296,s*.009,.787),(0,s*.056,AXLE),.0093,paint,9)
                rod((.43,s*.036,.287),(0,s*.056,AXLE),.0123,paint,10)
                rod((-.023,s*.056,AXLE),(.026,s*.056,AXLE),.014,dark,9)
                seam([(.275,s*.019,.931),(.196,s*.028,.941),(.146,s*.033,.957)],.004,metal)
            for x in (.352,.373,.826):
                z=.774+(x-.295)*.020/.561
                rod((x-.005,0,z),(x+.005,0,z),.01634,d['bande'],12)
            oval((.207,0,.956),(.173,.147,.044),'leather · shade',.77,19,7)
            oval((.289,0,.949),(.191,.054,.034),'leather · shade',.83,16,6)
            oval((.193,0,.969),(.145,.132,.026),'leather · chestnut',.766,16,5)
            # Brake cable, bottle cage and rear reflector.
            round_trail([(.889,-.016,.711),(.837,-.019,.65),(.447,-.014,.303),
                         (.366,-.041,.286),(.028,-.057,.288)],.0025,'silk · black')
            round_trail([(.439,-.016,.336),(.474,-.039,.379),(.526,-.035,.432),(.49,.0,.453),
                         (.526,.035,.432),(.474,.039,.379),(.439,.016,.336)],.0031,metal)
            box((.24,0,.865),(.036,.054,.042),dark)
            oval((.218,0,.866),(.014,.044,.032),d['rouge'],.472,10,5)
            rod((.43,-.069,.287),(.43,.069,.287),.028,paint,15)
            # Continuous chain and a spring tensioner.
            round_trail([(.434,-.063,.377),(-.003,-.063,.382),(-.039,-.062,.351),
                 (-.021,-.064,.308),(-.036,-.064,.285),(-.017,-.064,.25),(.019,-.064,.226),
                 (.426,-.063,.197),(.493,-.063,.223),(.518,-.063,.287),(.494,-.063,.349),(.434,-.063,.377)],.0045,dark,6)
            rod((0,-.064,.333),(-.009,-.064,.248),.013,'arête de fer',9)
            rod((0,-.069,.244),(0,-.059,.244),.021,dark,12)
            oval((.074,.039,.389),(.046,.029,.064),d['carbone'],.448,10,5)
        with o.group('Crank'):
            x=.43;z=.287
            for r in (.069,.081,.09):
                torus((x,-.062,z),r,.0037,'arête de fer' if r!=.081 else metal,28,5,'y')
            for i in range(5):
                phi=pi*2*i/5
                rod((x,-.062,z),(x+.074*cos(phi),-.062,z+.074*sin(phi)),.0084,metal,7)
            for s in (-1,1):
                rod((x,.069*s,z),(x+s*PEDAL,.078*s,z),.0134,dark,10,.0095)
                rod((x+s*PEDAL,.077*s,z),(x+s*PEDAL,.145*s,z),.0068,metal,8)
        for s in (-1,1):
            with o.group('Pedal'+sign(s)):
                p=(.43+s*PEDAL,.129*s,.287)
                with local(p):
                    oval((0,0,0),(.091,.077,.023),rubber,.342,11,5)
                    for signum in (-1,1):
                        box((signum*.046,0,0),(.003,.051,.011),d['ambre'])
                    for j in range(6):box((-.033+j*.013,0,.01),(.005,.074,.006),dark)
        with o.group('Steer'):
            rod((.86,0,.779),(.803,0,.991),.014,metal,12)
            rod((.802,0,.982),(.967,0,1.017),.013,dark,12)
            rod((.816,0,.931),(.798,0,.994),.0162,dark,11)
            oval((.807,0,.966),(.046,.041,.016),paint,.46,10,4)
            seam([(.96,-.307,1.012),(.968,-.209,1.017),(.973,-.108,1.019),(.971,0,1.016),
                  (.973,.108,1.019),(.968,.209,1.017),(.96,.307,1.012)],.0119,metal,10)
            for s in (-1,1):
                round_trail([(.89,s*.008,.702),(.902,s*.036,.644),(.921,s*.053,.546),
                    (.978,s*.052,.397),(wheelbase,s*.05,AXLE)],.0121,paint,9)
                handlebar('cycle',s,rubber)
                rod((.966,.186*s,1.016),(.966,.192*s,1.016),.021,metal,11)
                seam([(.974,.181*s,1.015),(1.024,.199*s,.992),(1.017,.278*s,.992)],.0059,'arête de fer')
                round_trail([(.98,.186*s,1.),(1.,.112*s,.918),(.981,.035*s,.783),(.898,.022*s,.678)],.0028,dark,5)
                rod((.945,.061*s,.498),(.992,.056*s,.401),.0091,d['carbone'],7)
            seam([(.848,0,.812),(.887,0,.798),(.91,0,.801),(.921,0,.818)],.0073,metal,7)
            oval((.935,0,.831),(.086,.042,.049),dark,.491,12,6)
            ell((.976,0,.831),(.009,.021,.022),d['verre'],11,5)
            ell((.965,-.137,1.043),(.022,.021,.015),metal,12,7)
    return o.obj
def cycle_stage():
    with local((0.,0.,0.),-.081):bicycle()
    return (.53,0,.513),(.338,-1.,.284),2.021


def scooter(path='08 · Mobilité/Deux roues'):
    d=Dye('Scooter')
    d.add('tôle','6f302d',20,.226,.627,swatch=8,cloth=False)
    d.add('bord','562523',20,.262,.63,swatch=9,cloth=False)
    d.add('flanc','292827',19,.658,.01,cloth=False)
    d.add('selle','362621',19,.522,.0,swatch=10,cloth=False)
    d.add('ambre','dd8327',21,.33,.23)
    d.add('phare','efe6d3',22,.18,.34,glow=('ffedc4',1.8))
    d.add('feu','90220f',23,.22,.28,glow=('e31401',.24))
    d.add('indication gauche','d37a13',26,.316,.25)
    d.add('indication droite','d37a13',27,.316,.25)
    dark='steel · old';rubber='îlot · caoutchouc';trim='maillechort';paint=d['tôle']
    x0=FLEET['scooter']['wheelbase'];R=FLEET['scooter']['radius']
    with Atelier('scooter','Scooter · monocylindre',path,'vehicle') as o:
        for group,x in [('Rear',0),('Front',x0)]:
            with o.group(group),local((x,0,R)):
                torus((0,0,0),R-.053,.053,rubber,39,12,'y')
                torus((0,0,0),.206,.028,dark,34,8,'y')
                rod((0,-.026,0),(0,.026,0),.172,dark,23)
                for s in (-1,1):
                    torus((0,s*.044,0),.219,.0031,d['flanc'],37,5,'y')
                    torus((0,s*.037,0),.193,.0093,trim,37,5,'y')
                    for j in range(9):
                        a=j*2*pi/9
                        rod((.048*cos(a+.19),s*.041,.048*sin(a+.19)),
                            (.186*cos(a),s*.034,.186*sin(a)),.013,trim,6,.007)
                    rod((0,.027*s,0),(0,.062*s,0),.056,'arête de fer',15)
                    rod((0,.041*s,0),(0,.073*s,0),.019,trim,11)
                    # grooves on each shoulder of the tyre
                    for j in range(23):
                        a=pi*2*(j+s*.17)/23
                        seam([((R-.018)*cos(a),.039*s,(R-.018)*sin(a)),
                              ((R-.005)*cos(a+.084),.022*s,(R-.005)*sin(a+.084))],.0023,d['flanc'],4)
        with o.group('Root'):
            # Pressed steel side cowls run over the rear wheel.
            body=rings([(.267,.409,0,.112,.128),(.341,.326,0,.209,.154),(.476,.224,0,.32,.174),
                (.558,.13,0,.434,.199),(.618,.118,0,.474,.211),(.683,.129,0,.449,.219),
                (.709,.152,0,.392,.198),(.737,.171,0,.328,.169)],paint,29,.784)
            seam(body[4],.0096,trim,8,True)
            oval((.187,0,.736),(.788,.423,.114),d['selle'],.591,28,10,.013)
            oval((.014,0,.779),(.448,.41,.094),d['selle'],.673,20,7)
            oval((.416,0,.763),(.338,.343,.066),d['selle'],.658,17,6)
            oval((.746,0,.249),(.732,.469,.074),paint,.474,24,7)
            oval((.769,0,.275),(.693,.442,.032),rubber,.442,23,6)
            oval((.13,0,.45),(.159,.321,.123),'arête de fer',.364,15,7)
            for s in (-1,1):
                y=s*.169
                oval((.081,y,.483),(.733,.197,.378),paint,.694,22,10)
                oval((.061,y+s*.044,.497),(.556,.11,.203),d['bord'],.712,17,7)
                for j in range(4):
                    oval((.006,y+s*.094,.443+j*.029),(.253,.012,.014),dark,.38,11,4)
                round_trail([(-.218,s*.21,.516),(-.116,s*.254,.59),(.139,s*.25,.601),(.361,s*.226,.561)],
                    .0062,trim)
                rod((-.046,y,.257),(.329,y,.334),.054,dark,13)
                rod((0,.064*s,.266),(.019,s*.174,.267),.038,'arête de fer',10)
                rod((.147,s*.169,.39),(.083,.17*s,.546),.038,trim,9)
                rod((.62,y,.294),(.971,y,.294),.0077,trim,7)
                for j in range(3):rod((.65,s*(.092+.021*j),.293),(.933,s*(.092+.021*j),.293),.0032,'arête de fer',6)
            oval((.049,-.224,.232),(.516,.118,.123),dark,.482,18,8)
            rod((-.178,-.224,.236),(-.241,-.224,.246),.031,'arête de fer',12)
            rod((-.24,-.224,.246),(-.249,-.224,.247),.021,'lacquer · black',10)
            # Wraparound apron, deep rolled edges and running board joint.
            apron=rings([(.241,.984,0,.071,.18),(.284,1.,0,.078,.228),
                (.337,1.027,0,.081,.235),(.453,1.049,0,.067,.222),
                (.692,1.088,0,.077,.249),(.829,1.074,0,.086,.264),
                (.923,1.051,0,.074,.23),(.956,1.048,0,.063,.133),(.972,1.044,0,.044,.057)],paint,20,.464)
            for s in (-1,1):
                seam([row[5 if s>0 else 15] for row in apron],.0082,trim,7)
                oval((1.129,s*.166,.808),(.047,.054,.129),trim,.467,13,7)
                m=d['indication gauche' if s>0 else 'indication droite']
                oval((1.147,s*.166,.807),(.031,.041,.107),m,.565,13,6)
                oval((-.314,.136*s,.591),(.057,.062,.047),m,.638,11,6)
            oval((1.156,0,.734),(.094,.094,.341),d['bord'],.604,12,7)
            for j in range(4):box((1.202,0,.673+j*.021),(.009,.058,.0047),trim)
            oval((-.351,0,.61),(.092,.166,.101),trim,.46,15,7)
            oval((-.396,0,.612),(.032,.15,.084),d['feu'],.52,15,7)
            round_trail([(-.047,-.176,.763),(-.194,-.167,.807),(-.309,-.139,.814),(-.326,0,.81),
                (-.309,.145,.814),(-.194,.164,.807),(-.047,.18,.763)],.013,trim,7)
            with local((-.334,0,.462),0,0,-.211):
                box((0.,0.,0.),(.027,.222,.17),dark)
                box((-.016,0,0),(.007,.201,.147),'sole · pale')
                for i in range(5):box((-.02,-.057+.026*i,.014),(.003,.012,.037),'lacquer · black')
        with o.group('Steer'):
            rod((1.228,0,.566),(1.028,0,1.118),.036,dark,15)
            for s in (-1,1):
                rod((1.225,s*.074,.617),(x0,s*.076,.267),.03,trim,13)
                rod((1.263,s*.074,.49),(x0,s*.076,.267),.037,dark,13)
                rod((1.288,s*.066,.271),(x0,s*.069,.262),.029,dark,13)
            arch=[]
            for j in range(18):
                a=.571+2.493*j/17
                row=[(x0+(.32-.044*t*t)*cos(a),t*.079,R+(.32-.044*t*t)*sin(a)) for t in [k/6 for k in range(-6,7)]]
                arch.append(row)
            for row,other in zip(arch,arch[1:]):panel(list(zip(row,other)),paint)
            for side in (-1,0):seam([row[side] for row in arch],.0064,trim)
            oval((1.017,0,1.099),(.213,.467,.116),paint,.681,19,7)
            oval((1.056,0,1.119),(.225,.227,.221),paint,.817,21,9)
            rod((1.12,0,1.114),(1.159,0,1.114),.096,trim,24)
            ell((1.165,0,1.114),(.029,.086,.086),d['phare'],20,11)
            with local((.955,0,1.152),0,0,-.516):
                cyl((0,0,0),.065,.024,trim,18)
                cyl((0,0,.014),.058,.01,dark,18)
                rod((0,0,.022),(.031,.024,.022),.0025,'toile · écru',5)
            for s in (-1,1):
                rod((.993,.172*s,1.098),(.966,.25*s,1.087),.028,trim,12,.019)
                handlebar('scooter',s,rubber)
                seam([(.987,s*.223,1.089),(1.03,s*.258,1.063),(.973,s*.359,1.052)],.0078,trim)
                round_trail([(1.005,s*.194,1.112),(1.012,s*.213,1.189),(1.024,s*.298,1.308)],.0087,trim,7)
                oval((1.026,s*.312,1.342),(.034,.12,.099),trim,.891,14,7)
                oval((1.008,s*.312,1.342),(.009,.112,.092),'arête de fer',.89,14,7)
    return o.obj

