"""Snap interior furniture to free floor area. Keep space at the glazed fronts.
 Uses planned footprints in metres. Not a collision solver for flexible cushions/foliage.
"""
import ast, itertools, math, json, random
import shapely as s
import numpy as np
from plan import *
from shapely import affinity as af
p=ROOT/'model/interiors.py'
LAYOUT=ast.literal_eval(next(k.value for k in ast.parse(p.read_text()).body if isinstance(k,ast.Assign) and getattr(k.targets[0],'id',None)=='LAYOUT'))
LAYOUT['L1C'].append(('coffee',6.692,-.15,0))
LAYOUT['L4D'].append(('plant',9.412,1.139,0))
def item(kind,w=1.5):
    wh={'bistro':(.682,.678),'bureau':(w,.421),'art':(.683,.06),'sofa':(w,.74),'coffee':(.732,.732),'easel':(.822,.567),'bath':(1.21,1.357),'kitchen':(w+.04,.65),'plant':(.426,.426),'lamp':(.426,.426),'bed':(w+.065,1.816),'chair':(.483,.476),'desk':(w,1.054),'books':(w+.046,.336),'tv':(1.288,.388),'dining':(1.62,.789),'piano':(1.38,.615)}[kind]
    a,b=wh;dy={'bed':-.285,'bath':-.183,'desk':-.237,'piano':-.099,'easel':.139}.get(kind,0.)
    return (a*.5,b*.5,dy)
def assign(home):
    ident=home['id'];order=LAYOUT[ident]
    wall=s.Polygon(home['outline']).buffer(-.103,join_style='mitre')
    entry=s.Point(*home['entry'][:2]).buffer(.504)
    path=s.LineString([p[:2] for p in home['path']])
    if home['floor']<4:
        wall=wall.intersection(s.box(-.55,-.58,15.53,9.116))
        wall=wall.difference(s.Polygon([(-2,-2),(3.24,-2),(-2,3.24)]))
        if ident=='L2B':wall=wall.difference(s.box(1.45,-1.38,4.35,-.19))
        if ident.endswith('D'):wall=wall.difference(s.box(9.7,5.57,E_END,5.808))
    else:
        wall=wall.intersection(s.box(.826,.838,13.336,8.634)).difference(s.Polygon([(0,0),(5.281,0),(0,5.281)]))
    x0,y0,x1,y1=wall.bounds
    # Greedy packing, honouring the preferred positions and orientations.
    occupied=entry.union(path.buffer(.243))
    for segment in home['entryPaths']:
        occupied=occupied.union(s.LineString([p[:2] for p in segment]).buffer(.229))
    order_id=sorted(range(len(order)),key=lambda i: (['bath','bed','kitchen','desk','sofa','dining','piano','books','tv','easel','coffee','chair','plant','lamp','art'].index(order[i][0]),i))
    final=[None]*len(order);misses=[]
    for j in order_id:
        kind,x,y,yaw,*params=order[j]
        compact={
          'B':{'bed':(1.326,3.425,-90,1.17),'bath':(2.952,3.445,0),'kitchen':(3.765,1.442,-90,1.788)},
          'L4A':{'bath':(5.502,8.016,0),'bed':(4.128,8.10,-90,.936),'kitchen':(3.405,6.365,180,1.563)},
          'L4B':{'bath':(3.145,5.114,0),'bed':(4.889,3.74,0,1.0),'kitchen':(1.169,5.318,0,1.428)},
          'L4C':{'bath':(6.549,3.659,0),'bed':(8.234,3.466,0,.941),'kitchen':(7.655,1.212,180,1.391)}}.get(ident if ident[1]=='4' else ident[2],{})
        if kind in compact:x,y,yaw,*params=compact[kind]
        if ident in ['L3B','L4B'] and kind=='dining':kind='bistro'
        if ident=='L4B' and kind=='books':params=[1.077]
        if ident in ['L3B','L3C'] and kind=='books':params=[.879]
        if ident=='L1B' and kind=='desk':kind='bureau';params=[.926]
        if ident.endswith('B') and kind=='sofa':params=[1.11]
        if ident=='L4C' and kind=='desk':kind='bureau';params=[.99]
        a,b,off=item(kind,*params)
        best=None;cost=1e7
        free=wall.difference(occupied)
        s.prepare(free)
        for k,r in enumerate(dict.fromkeys([yaw,0,90,-90,180])):
            theta=math.radians(r)
            co=math.cos(theta);si=math.sin(theta)
            if kind in ['plant','lamp','coffee']:foot=s.Point(0,0).buffer(a,quad_segs=5)
            else:foot=af.rotate(s.box(-a,-b,a,b),r)
            xc=x-off*si;yc=y+off*co
            p=af.translate(foot,xc,yc)
            if s.covers(free,p):
                score=0 if k==0 else .19
                if score<cost:best=[x,y,r,p];cost=score
                if cost==0:break
            X,Y=np.meshgrid(np.arange(x0+.021,x1,.105),np.arange(y0+.019,y1,.105))
            good=s.contains_xy(free,X,Y)
            xs=X[good];ys=Y[good]
            ds=(xs-xc)**2+(ys-yc)**2+(.18 if k>0 else 0)
            sel=np.argsort(ds)
            if len(sel)==0:continue
            sel=sel[ds[sel]<cost]
            if len(sel)==0:continue
            xx=xs[sel];yy=ys[sel]
            coords=s.get_coordinates(foot)
            test=np.ones(len(sel),bool)
            for u,v in coords[:-1]:
                test&=s.contains_xy(free,xx+u,yy+v)
                if not test.any():break
            for i in np.flatnonzero(test):
                p=af.translate(foot,xx[i],yy[i])
                if s.covers(free,p):
                    best=[xx[i]+off*si,yy[i]-off*co,r,p];cost=ds[sel[i]];break
        if best:
            xx,yy,r,p=best
            occupied=occupied.union(p.buffer(.022,quad_segs=2))
            final[j]=[kind,round(float(xx),4),round(float(yy),4),r,*params]
        else:misses.append(kind)
    return [v for v in final if v],misses
if __name__=='__main__':
    data={}
    for home in rooms():
        ident=home['id']
        layout,miss=assign(home)
        print(ident,'placed',len(layout),'omitted',miss,flush=True)
        # Last, line up the wet rooms against the surveyed door sweeps.
        # This small offset preserves the circulation reserved for bed access.
        fits={'L1B':[2.867,3.078,0],'L2B':[2.880,3.080,0],
              'L3B':[2.867,3.078,0],'L4C':[6.352,3.659,0,.8]}
        if ident in fits:next(t for t in layout if t[0]=='bath')[1:]=fits[ident]
        if ident=='L2B':next(t for t in layout if t[0]=='sofa')[1]=1.676
        data[ident]=layout
    (ROOT/'model/furniture-plan.json').write_text(json.dumps(data,indent=2))

