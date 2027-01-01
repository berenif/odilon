"""Walking companions. Child in a pram is dressed and tucked under the hood."""
from atelier import *

def stroller(path):
    d=Dye('Poussette')
    d.add('canopy','253141',swatch=8)
    d.add('piping','46526b',swatch=9)
    d.add('plaid','d8c8af',swatch=10)
    d.add('boot','332e2e',r=.451)
    m=d['canopy'];edge=d['piping']
    dark='steel · old';rubber='îlot · caoutchouc';trim='maillechort'
    # Rear horizontal handrail through (-.346,0,1.016).
    with Atelier('stroller','Poussette · promenade',path) as o:
        for i,x in enumerate((0,.63)):
            r=.139 if i==0 else .094
            for s in (-1,1):
                y=s*.273
                with o.group(('Rear' if i==0 else 'Front')+sign(s)),local((x,y,r)):
                    torus((0,0,0),r-.023,.023,rubber,23,7,'y')
                    torus((0,s*.01,0),r-.046,.007,trim,19,6,'y')
                    rod((0,-.021,0),(0,.021,0),.029,dark,12)
                    rod((0,-.026,0),(0,.026,0),.014,trim,10)
                    for j in range(7):
                        a=pi*j/3.5
                        rod((0,0,0),((r-.032)*cos(a),0,(r-.032)*sin(a)),.0097,dark,6)
        with o.group('Root'):
            for s in (-1,1):
                y=s*.239
                rod((0,0,.139),(0,y*1.151,.139),.017,dark,11)
                rod((.63,0,.094),(.63,y*1.151,.094),.014,trim,10)
                rod((.606,y,.139),(.629,y,.094),.021,dark,11)
                seam([(-.346,s*.171,1.016),(-.326,y,1.008),(-.148,y,.793),(.268,y,.459),(.561,y,.214),(.613,y,.139)],.0167,trim,9)
                rod((0,y,.139),(.517,y,.507),.0163,'arête de fer',9)
                rod((.467,y,.496),(.321,y,.351),.022,trim,10)
                rod((.26,y,.465),(.24,y,.24),.0123,dark,8)
                for x,z in [(.261,.471),(.482,.493),(.014,.152)]:
                    rod((x,s*.196,z),(x,s*.258,z),.035,'lacquer · black',11)
                    rod((x,s*.25,z),(x,s*.267,z),.021,trim,10)
                seam([(-.038,y,.804),(.024,y,.646),(.227,y,.544)],.0118,dark)
                rod((-.331,s*.214,1.019),(-.283,s*.243,.961),.024,d['boot'],11)
            rod((-.346,.211,1.016),(-.346,-.211,1.016),.021,d['boot'],11)
            oval((.246,0,.257),(.586,.421,.139),m,.581,17,7,.034)
            with local((.276,0,.609),0,0,.093):
                body=rings([(-.143,0,0,.316,.172),(-.127,0,0,.388,.197),
                    (-.04,0,0,.406,.22),(.077,0,0,.423,.227),
                    (.103,0,0,.418,.222),(.127,0,0,.416,.218)],m,29,.472,open_ends=True)
                seam(body[1],.0053,edge,5,True)
                seam(body[-1],.012,edge,7,True)
                oval((.005,0,-.003),(.754,.394,.155),'toile · écru',.489,22,10)
                oval((.128,0,.092),(.429,.389,.132),d['plaid'],.469,22,8,.071)
                oval((-.159,0,.094),(.267,.312,.106),'pale · lacet',.491,15,7)
                ell((-.196,0,.164),(.079,.082,.073),'toile · écru',12,7)
                # Raised canopy with fan hinges and piped bows.
                rows=[]
                for i in range(10):
                    a=-.179+(i/9)*2.258
                    row=[]
                    for j in range(17):
                        b=pi*j/16
                        w=.237*cos(b)
                        f=.037+.26*sin(b)**.7
                        q=.016*cos(a*8.)
                        row.append((-.178-f*cos(a)+q,w,.136+f*sin(a)))
                    rows.append(row)
                for a,b in zip(rows,rows[1:]):panel(list(zip(a,b)),m)
                for row in rows[::3]:seam(row,.0052,edge,6)
                for s in (-1,1):
                    ell((-.176,.229*s,.144),(.046,.018,.048),dark,10,7)
                    ell((-.176,.246*s,.144),(.025,.01,.025),trim,10,7)
    return o.obj

from spaniel import dog

def leash(path):
    with Atelier('leash','Laisse en cuir',path) as o:
        # Meter-length centreline, skinned progressively from handle to clasp.
        def binding(p):
            x=max(0.,min(1.,p[0]))*8
            i=min(7,int(x))
            return ('K'+str(i),'K'+str(i+1),x-i)
        with o.group(binding):
            seam([(i/24,0,0) for i in range(25)],.0051,'leather · chestnut',6)
        with o.group('K0'):
            torus((.018,0,.024),.042,.006,'leather · shade',13,5,'y')
        with o.group('K8'):
            rod((.976,0,0),(1.004,0,0),.0081,'maillechort',8)
    return o.obj

