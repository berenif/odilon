"""Sixteen dwellings, each with a plan, colour scheme and furniture coordinates.
The local front of a sofa/desk unit is -Y. Dimensions and pitches remain metric.
"""
from craft import *
from random import Random
# Furniture programme in plan. Each tuple is type, x, y, rotation and optional width.
LAYOUT={
'L1A':[('art',.37,7.29,90),('sofa',.951,8.802,0,1.64),('coffee',.528,8.011,0),('easel',2.331,6.37,25),('bath',3.626,8.369,0),('kitchen',1.52,4.765,180,1.965),('plant',-.38,8.666,0),('lamp',1.9,8.955,0),('bed',2.52,7.91,-90,1.09)],
'L1B':[('kitchen',2.593,3.737,0,1.876),('bed',1.081,3.72,0,1.32),('chair',2.061,.618,52),('desk',3.686,.26,90,1.974),('books',-.483,2.526,90,1.23),('lamp',2.722,-.123,0),('plant',.049,1.033,0),('bath',3.632,2.668,90)],
'L1C':[('desk',5.493,-.472,0,1.51),('sofa',8.893,2.604,-90,1.738),('coffee',8.115,2.479,0),('tv',6.875,3.713,0),('kitchen',4.669,2.541,90,1.977),('bed',8.36,3.728,0,1.304),('plant',7.443,-.417,0),('lamp',9.358,.075,0),('bath',5.793,3.201,0)],
'L1D':[('sofa',11.811,-.178,180,1.887),('coffee',11.761,.796,0),('lamp',10.462,.061,0),('tv',11.821,2.686,0),('dining',14.25,-.032,0),('kitchen',15.356,2.505,-90,2.339),('bed',12.747,7.933,0,1.662),('bath',14.613,8.044,90),('books',14.284,5.852,180,1.736),('plant',14.888,.247,0)],
'L2A':[('sofa',.171,5.57,90,1.316),('books',1.97,4.504,180,2.096),('lamp',-.236,6.60,0),('dining',.069,8.058,0),('plant',-.481,8.782,0),('kitchen',1.704,9.03,0,1.836),('bed',3.503,7.109,-90,1.446),('bath',3.626,8.638,0),('art',3.199,5.853,0)],
'L2B':[('sofa',2.18,-.178,180,1.473),('coffee',1.951,.794,0),('chair',.238,1.771,86),('lamp',-.113,3.674,0),('easel',.393,2.28,56),('kitchen',1.206,3.894,0,2.079),('plant',3.636,-.405,0),('bed',3.618,2.25,-90,1.363),('bath',3.183,3.727,90)],
'L2C':[('kitchen',5.54,-.523,180,2.09),('dining',6.33,2.475,0),('piano',9.263,.552,-90),('lamp',8.102,-.306,0),('chair',8.348,.416,0),('bed',8.76,3.591,0,1.434),('plant',7.497,-.288,0),('bath',5.083,3.216,0)],
'L2D':[('desk',11.219,-.453,0,1.895),('kitchen',10.241,2.287,90,2.108),('dining',14.176,-.081,0),('lamp',13.311,-.568,0),('books',15.512,2.37,-90,2.33),('plant',15.072,-.456,0),('sofa',13.347,5.17,0,2.088),('tv',13.957,3.279,180),('bath',10.978,8.29,0),('bed',13.717,8.006,0,1.678)],
'L3A':[('desk',.023,5.606,90,1.807),('lamp',.36,6.839,0),('chair',1.617,5.387,0),('plant',-.28,4.746,0),('kitchen',.055,8.016,90,1.599),('bath',3.584,8.198,0),('bed',2.061,8.625,0,1.357),('sofa',3.328,6.313,0,1.502)],
'L3B':[('dining',2.74,.321,0),('sofa',.221,2.369,90,1.712),('lamp',.047,3.772,0),('books',3.69,1.556,-90,2.147),('plant',.725,1.041,0),('kitchen',1.433,3.894,0,1.965),('bath',3.303,3.527,90),('bed',3.701,2.772,-90,1.111)],
'L3C':[('books',4.554,1.192,90,2.886),('chair',5.475,-.033,38),('lamp',4.976,-.599,0),('coffee',6.348,.352,0),('desk',8.449,-.297,0,1.691),('bed',8.902,3.603,0,1.363),('kitchen',6.044,3.922,0,1.715),('bath',5.093,3.081,0),('plant',7.199,-.368,0)],
'L3D':[('piano',10.353,1.32,90),('chair',11.13,1.40,90),('lamp',10.65,-.27,0),('sofa',14.524,-.186,180,1.76),('coffee',14.01,.971,0),('tv',15.447,2.683,-90),('dining',12.971,3.097,0),('bed',14.147,8.067,0,1.617),('bath',11.125,8.289,0),('plant',12.399,-.352,0),('kitchen',12.163,5.929,180,2.686)],
'L4A':[('sofa',1.432,8.403,0,1.542),('coffee',1.465,7.823,0),('tv',1.841,6.204,180),('lamp',.872,6.238,0),('desk',3.219,6.329,180,1.263),('plant',.965,8.294,0),('kitchen',4.176,8.572,0,1.36),('bed',5.627,8.263,0,1.025),('bath',5.458,6.498,90)],
'L4B':[('chair',1.213,4.713,55),('lamp',2.123,4.898,0),('books',2.401,5.649,0,2.423),('dining',4.538,1.409,0),('plant',2.586,2.892,0),('kitchen',5.302,3.437,-90,1.838),('bed',3.928,4.026,35,1.064),('bath',2.815,4.9,90)],
'L4C':[('desk',6.646,1.103,0,1.375),('lamp',7.753,.972,0),('plant',8.557,.997,0),('kitchen',8.538,3.26,-90,1.438),('bed',6.347,3.91,0,.92),('books',5.956,2.03,90,1.081),('bath',7.589,4.03,90)],
'L4D':[('dining',10.031,1.369,0),('easel',12.102,1.073,.0),('desk',12.775,2.517,-90,1.585),('sofa',11.144,3.507,0,1.665),('lamp',9.455,3.113,0),('plant',12.936,.91,0),('kitchen',12.869,5.321,-90,1.967),('bed',11.109,8.065,0,1.565),('bath',12.826,7.914,0)]}
import json
FITTED=json.loads((ROOT/'model/furniture-plan.json').read_text())
def painting(rng,w=.683,h=.789):
    box((0,0,0),(w,.064,h),'linen')
    frame(0,-.043,0,w,h,.032,.039,'brun')
    for i in range(10):
        box((rng.uniform(-.24,.24)*w,-.035-i*.0013,rng.uniform(-.29,.29)*h),(rng.uniform(.09,.383)*w,.002,rng.uniform(.064,.27)*h),rng.choice(['#ad5d4b','#e2c47c','#464c59','#c99875','#9ea391','#3c5a5d','#b0a9a0']))
def bookshelves(w,rng):
    for x in [-w*.5,w*.5]:box((x,0,1.033),(.049,.329,2.044),'brun')
    for i in range(7):
        z=.132+i*.311
        box((0,0,z),(w,.332,.033),'cedar')
        x=-w/2+.028
        while x<w/2-.115 and i<6:
            b=rng.uniform(.023,.078)
            h=rng.uniform(.163,.264)
            box((x+b/2,-.06,z+h*.5+.019),(b-.004,.187,h),rng.choice(['#3f5d6e','#93725a','#78665d','#472931','brun','paper','sage','blue','wine','menthe','#9c5035']))
            if rng.random()<.54:box((x+b/2,-.155,z+h-.042),(.813*b,.004,.015),'cream')
            x+=b
            if rng.random()<.03:x+=.236
def reading_lamp(x,y,z,stem,shade):
    cyl((x,y,z+.016),.171,.032,stem,16)
    cyl((x,y,z+.755),.014,1.477,stem,8)
    cyl((x,y,z+1.494),.232,.328,shade,16,.146)
    torus((x,y,z+1.332),.229,.009,'oldgold',16,5)
    ell((x,y,z+1.324),(.089,.089,.056),'read',9,4)
def furnishing(kind,w,rng,cloth,tone,wood):
    if kind=='bistro':table((0,0,0),.314,wood,True)
    elif kind=='bureau':
        box((0,0,.739),(w,.401,.067),wood)
        for dx in (-.413,.413):
            box((dx,0,.373),(.046,.354,.741),wood)
        box((-.09,0,.782),(.39,.212,.018),'gun')
        box((-.09,.102,.909),(.39,.02,.224),'black')
        mug((.311,-.047,.778))
    elif kind=='sofa':
        sofa(0,0,.0,w,cloth,wood)
        for i in range(2):
            small=w<1.24
            margin=.198 if small else .247
            with local(((1-2*i)*(w/2-margin),.105 if small else .077,.591),rng.uniform(-.21,.21),-.206,rng.uniform(-.122,.096)):
                soft_pad((0,0,0),(.216 if small else .33,.139 if small else .171,.299 if small else .352),rng.choice(['linen','drape6',tone,'drape2']),.48,20)
    elif kind=='chair':chair((0,0,0),0,wood,cloth)
    elif kind=='dining':
        table((0,0,0),.385,wood,True)
        for side in (-1,1):chair((side*.573,0,0),-side*pi/2,wood,cloth,0)
    elif kind=='desk':
        box((0,0,.731),(w,.578,.063),wood)
        for x in (-w*.43,w*.43):
            for y in (-.22,.22):box((x,y,.357),(.057,.048,.719),'gun')
        box((-.161,.011,.769),(.44,.263,.024),'gun')
        with local((-.163,.126,.897),0,-.209):
            box((0,0,0),(.452,.029,.274),'black');box((0,-.017,0),(.423,.011,.247),'tv')
        for j in range(3):box((.347,-.085,.769+.024*j),(.23,.18,.021),'paper' if j==2 else cloth,.058*j)
        mug((w*.38,.116,.762))
        chair((-.101,-.508,0),pi,wood,tone,0)
        cyl((-w*.412,0,.799),.057,.069,'brass',10)
        rod((-w*.415,.0,.818),(-w*.442,.084,1.203),.016,'brass')
        rod((-w*.442,.084,1.203),(-w*.28,-.056,1.33),.017,'brass')
        cyl((-w*.28,-.056,1.312),.103,.118,cloth,12,.042)
    elif kind=='coffee':
        cyl((0,0,.337),.367,.041,wood,18)
        for ca,sa in circle(3):rod((ca*.275,sa*.275,.0),(ca*.137,sa*.137,.317),.019,'brun')
        box((-.103,.019,.37),(.252,.195,.02),'cream',.18)
        mug((.123,-.026,.359))
    elif kind=='kitchen':
        n=max(2,round(w/.56))
        box((0,0,.446),(w,.572,.868),tone)
        box((0,0,.915),(w+.041,.646,.077),'sill')
        box((0,.246,1.351),(w,.067,.803),'cream')
        for j in range(n):
            x=-w*.5+(j+.5)*w/n
            panel(x,-.282,.5,w/n-.018,.714,tone)
            box((x,-.334,.727),(.159,.019,.016),'brass')
            box((x,.114,1.934),(w/n-.012,.317,.583),wood)
        box((-w*.207,-.047,.965),(.48,.327,.023),'steel')
        box((-w*.207,-.056,.976),(.418,.285,.017),'gun')
        tube([(-w*.216,.073,.948),(-w*.216,.073,1.137),(-w*.216,.025,1.204),(-w*.216,-.064,1.205),(-w*.216,-.075,1.151)],.014,'chrome',8)
        box((w*.242,-.014,.958),(.465,.439,.018),'black')
        for x in (-.107,.097):
            cyl((w*.242+x,-.031,1.049),.091,.161,'steel',13)
            cyl((w*.242+x,-.031,1.138),.104,.021,'gun',12)
        mug((-.064,-.185,.952))
    elif kind=='books':bookshelves(w,rng)
    elif kind=='art':
        with local((0,0,1.658)):painting(rng)
    elif kind=='plant':pot((0,0,0),.406,rng,None,rng.choice(['cream','gun','clay']),kind=rng.choice([0,1]))
    elif kind=='lamp':reading_lamp(.0,.0,0,rng.choice(['brass','black']),tone)
    elif kind=='tv':
        box((0,0,.318),(1.286,.377,.467),wood)
        box((0,0,.76),(.078,.132,.409),'iron')
        box((0,0,.965),(1.184,.069,.669),'black')
        box((0,-.042,.965),(1.143,.029,.621),'tv')
    elif kind=='bed':
        # Wide upholstered daybeds and narrower built-in single beds.
        box((0,-.296,.196),(w,1.744,.343),wood)
        box((0,.536,.515),(w+.091,.092,.929),cloth)
        box((0,-.296,.444),(w-.041,1.712,.213),'ivory')
        box((0,-.558,.569),(w+.037,1.252,.097),tone)
        box((0,-.966,.631),(w+.046,.241,.052),cloth)
        for x in [-w*.246,w*.246]:ell((x,.228,.592),(w*.203,.177,.083),'paper',10,5)
    elif kind=='piano':
        box((0,.096,.732),(1.343,.376,1.379),'black')
        box((0,-.212,.724),(1.372,.346,.134),'darkoak')
        for i in range(45):
            x=-.617+.028*i
            box((x,-.269,.798),(.026,.197,.018),'cream')
            if i%7 not in (2,6):box((x+.014,-.226,.819),(.014,.104,.026),'black')
        box((0,-.104,1.091),(.48,.056,.326),'paper')
    elif kind=='easel':
        for s in (-1,1):rod((s*.399,-.134,.0),(s*.039,.043,1.796),.021,'chene')
        rod((0,.418,0),(0,0,1.576),.022,'chene')
        with local((0,-.053,1.082),0,-.122):painting(rng,.767,.941)
    elif kind=='bath':
        # Compact wet-room pod, enclosure faces into the flat
        u=w if w<=1 else 1.
        box((0,.481,1.103),(1.213*u,.093,2.202),'ivory')
        for side in (-1,1):box((side*.585*u,-.174,1.102),(.067*u,1.285,2.193),'ivory')
        box((.09*u,-.821,1.046),(.966*u,.055,2.095),'vieil')
        box((.222*u,-.853,1.607),(.516*u,.043,.661),'steel')
        ell((-.02,-.496,.358),(.211,.247,.172),'porcelain')
def furniture(path,home,i):
    ident=home['id'];z=home['floorZ']+.031
    rng=Random(4773+i)
    colors=['#8c7966','#c19c6e','#7c8576','#345268','#94848a','#82948b','#886547','#c4b197','#708159','#9a6756','#cdbfa9','#925b61','#606877','#bcb299','#78856e','#607b87']
    tone=['#a99882','#c8b095','#9b6b48','#93aab3','#c1a8a9','#897765','#caa67e','#a6a391','#9e9e71','#b7ac8e','#8d909b','#bc8a7b','#b6aa99','#9a947a','#c0956d','#9c8b7b'][i]
    cloth=colors[i]
    wood=['oak','brun','cedar','walnut','chene','parquet'][i%6]
    with local((0,0,z)),Batch(path,'Sol / '+ident,homeID=ident):
        polygon(home['outline'],-.037,-.007,'parquet' if i%3 else 'cedar')
        a=home['path'][1]
        box((a[0],a[1],0),(1.158,1.732,.017),tone,rng.choice([0,pi/2]))
    for j,item in enumerate(FITTED[ident]):
        kind,x,y,yaw,*params=item
        with local((x,y,z),radians(yaw)),Batch(path+'/Mobilier · '+ident,f'{ident} · {kind} {j+1}',.015 if kind in ('sofa','bed') else .0035,2,homeID=ident,roomID=min(home['rooms'],key=lambda room:(room['anchor'][0]-x)**2+(room['anchor'][1]-y)**2)['id']):
            furnishing(kind,params[0] if params else 1.53,rng,cloth,tone,wood)
    for k,room in enumerate(home['rooms']):
        x,y,_=room['anchor']
        color=('#ffcc93','#f1ddbd','#ffe0b0','#ffbe82','#e3e3d8')[(i+2*k)%5]
        ob=light(room['id']+' · '+room['use'],(x,y,z+2.318),color,62 if k==1 else 81,1.16,'AREA',(x,y,z+.187),'Foyers',collection_name=path+'/Lumière · '+ident)
        ob['homeID']=ident;ob['roomID']=room['id']
        with Batch(path+'/Lumière · '+ident,room['id']+' · Suspension',homeID=ident,roomID=room['id']):
            cyl((x,y,z+2.483),.008,.296,'iron',6)
            cyl((x,y,z+2.36),.176,.14,cloth,14,.11)
            cyl((x,y,z+2.29),.151,.017,'read',14)

