"""Link the usable sides of the built furniture to each domestic circulation.
The counter, chair and window approach curves are authored in metres. Only
the final sit-to-stand transfer leaves the standing person's free floor.
"""
from window_access import *
from math import sin,cos,pi,hypot,atan2,radians
import collections
RAD=.21
class Floor:
    def __init__(self,home,dist,polygon,starts):
        self.home=home; self.dist=dist
        self.mask=sh.contains_xy(polygon,XX,YY)&(dist>=RAD+.008)
        pts=np.nonzero(self.mask)
        x=XX[pts];y=YY[pts];self.uv=np.column_stack([x,y])
        index=np.full(dist.shape,-1,dtype=np.int32)
        index[pts]=np.arange(len(x))
        self.distance=dist[pts]
        aa=[];bb=[];cc=[]
        for a,b in [(0,1),(1,1),(1,0),(1,-1)]:
            other=index[pts[0]+a,pts[1]+b]
            src=np.flatnonzero(other>=0)
            dst=other[src]
            aa.append(src);bb.append(dst)
            cc.append((1+.017/np.maximum(np.minimum(self.distance[src],self.distance[dst])-RAD,.015))*STEP*hypot(a,b))
        graph=coo_matrix((np.concatenate(cc),(np.concatenate(aa),np.concatenate(bb))),shape=(len(x),len(x))).tocsr()
        self.start=[(label,p,index[ij(p)]) for label,p in starts if index[ij(p)]>=0]
        if not self.start:raise ValueError((home['id'],'no clearance from circulation'))
        d,previous=dijkstra(graph,directed=False,indices=[q[2] for q in self.start],return_predecessors=True)
        self.previous=previous
        self.length=d.min(axis=0)
        self.source=d.argmin(axis=0)
    def gap(self,a,b):
        n=math.ceil(np.linalg.norm(b-a)/.008)+1
        p=np.linspace(a,b,n)
        yy=np.int32(np.round((p[:,1]-BOTTOM)/STEP));xx=np.int32(np.round((p[:,0]-LEFT)/STEP))
        if not np.all(self.mask[yy,xx]):return 0.
        return np.min(self.dist[yy,xx])
    def walk(self,j):
        i=self.source[j]
        name,p,origin=self.start[i]
        points=[j]
        while j!=origin:
            j=self.previous[i,j]
            if j<0:return
            points.append(j)
        route=self.uv[points[::-1]]
        route[0]=p[:2]
        result=[route[0]]
        at=0;gap=10.
        while at<len(route)-1:
            edge=len(route)-1
            while edge>at+1 and not self.gap(route[at],route[edge]):edge-=1
            gap=min(gap,self.gap(route[at],route[edge]))
            at=edge;result.append(route[at])
        if gap<RAD or len(result)<2:return
        return name,[[round(float(q[0]),4),round(float(q[1]),4),p[2]] for q in result],round(float(gap),4)
    def find(self,kind,center,yaw,seat=None,target=None,reach=.6,spread=.08,limit=.805):
        x,y=center;u=self.uv
        c,s=cos(yaw),sin(yaw)
        dx=u[:,0]-x;dy=u[:,1]-y
        side=dx*s-dy*c;front=dx*c+dy*s
        # yaw = facing direction of the person using the furniture.
        if seat is not None:
            pen=np.hypot(dx,dy)+np.maximum(.02-front,0)*2.5
            pen+=np.maximum(0.,np.abs(side)-.62)
            if kind in ('dining','desk','roofDinner'):
                pen+=np.maximum(front-.07,0.)*1.63
            if kind=='sofa':
                pen+=np.maximum(.488-front,0.)*5.7
        else:
            if kind in ('plant','roofWater','bed','easel'):
                pen=np.abs(np.hypot(dx,dy)-reach)
            else:
                pen=np.hypot(np.maximum(np.abs(side)-spread,0.),front+reach)
                pen+=np.abs(side)*.132
        score=pen+.052*self.length+np.maximum(0.,.29-self.distance)*.81
        score[self.length<.162]=np.inf
        j=np.argmin(score)
        if not np.isfinite(score[j]):return
        approach=self.walk(j)
        if not approach:return
        name,points,clearance=approach
        p=points[-1]
        d=math.dist(center,p[:2])
        if not seat and spread>.11:
            w=np.clip(side[j],-spread,spread)
            center=(x+s*w,y-c*w)
            d=math.dist(center,p[:2])
        if d>limit:return
        value=dict(parent=name,points=points,radius=RAD,clearance=clearance,
                   yaw=round(yaw if seat else atan2(center[1]-p[1],center[0]-p[0]),6),
                   gripDistance=round(d,4),target=[round(float(q),4) for q in (target or center)])
        if seat:value['seat']=[round(float(q),4) for q in seat]
        return value
def approach(grid,piece):
    kind,x,y,yaw,*params=piece
    half=params[0]*.5 if params else .76
    z=grid.home['floorZ']+.031
    a=radians(yaw);c=cos(a);s=sin(a)
    def tr(u=0,v=0):return x+u*c-v*s,y+u*s+v*c
    def seat(u,v,f,h=.476,ele=None):
        center=tr(u,v)
        return grid.find(kind,center,f+a,seat=(*center,z+h),target=tr() if ele is None else ele,limit=.734)
    if kind=='kitchen':return grid.find(kind,tr(),a+pi*.5,reach=.623,spread=half-.208,limit=.874)
    if kind=='plant':return grid.find(kind,tr(),0,reach=.536,limit=.755)
    if kind=='bed':return grid.find(kind,tr(),0,reach=half+.31,limit=1.536)
    if kind=='easel':return grid.find(kind,tr(),0,reach=.572,limit=.827)
    if kind=='books':return grid.find(kind,tr(),a+pi*.5,reach=.487,spread=half-.207,limit=.783)
    if kind=='piano':return grid.find(kind,tr(),a+pi*.5,reach=.718,limit=1.081)
    if kind=='desk':return seat(-.101,-.508,pi*.5)
    if kind=='chair':return seat(0,0,-pi*.5)
    if kind=='dining':
        return seat(-.573,0,0) or seat(.573,0,pi)
    if kind=='sofa':
        for u in (0,-half+.397,half-.397):
            q=seat(u,-.089,-pi*.5,.451)
            if q:return q
def solve_house():
    t,tag,_=source()
    near=(t[:,:,0].min(1)<16.41)&(t[:,:,0].max(1)>-1.6)&(t[:,:,1].min(1)<9.53)&(t[:,:,1].max(1)>-1.6)
    t=t[near];tag=tag[near]
    fitted=json.loads((ROOT/'model/furniture-plan.json').read_text())
    out={}
    for i,home in enumerate(rooms()):
        if i%4==0:dist=plane(t,tag,home['floorZ'])
        key=home['id'];rows=out[key]={}
        poly=sh.Polygon(home['outline']).buffer(-RAD-.076)
        starts=[('a',home['path'][0]),('b',home['path'][-1])]
        if key[-1]=='D' and key!='L4D':starts.append(('Alcove',home['entryPaths'][1][-1]))
        local=Floor(home,dist,poly,starts)
        for j,spec in enumerate(fitted[key]):
            kind=spec[0]
            if kind in rows:continue
            q=approach(local,spec)
            if not q:continue
            q.update(piece=j)
            rows[kind]=q
        if key=='L4D':
            ext=Floor(home,dist,sh.box(6.6,-1.053,13.68,.375),[('Terrace',home['entryPaths'][1][-1])])
            for name,q in [
                ('roofDinner',ext.find('roofDinner',(11.648,-.456),0,seat=(11.648,-.456,home['floorZ']+.522),target=(12.28,-.456))),
                ('roofWater',ext.find('roofWater',(8.641,-.933),0,reach=.557,limit=.813))]:
                print(name,q,flush=True)
                if q:rows[name]=q
        print(key,', '.join(k+' ('+str(r['gripDistance'])+')' for k,r in rows.items()),flush=True)
    (ROOT/'model/home-stops.json').write_text(json.dumps(out,indent=2)+'\n')
    print(collections.Counter(k for h in out.values() for k in h))
if __name__=='__main__':solve_house()

