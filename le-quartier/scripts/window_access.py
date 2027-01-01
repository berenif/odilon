"""Additional walkable stops near windows, measured in Blender coordinates.

Rasterize evaluated physical furniture and partition triangles on a 2 cm grid
per floor. A path from one existing room anchor to the new stop must fit a
0.21 m radius pedestrian. Score potential stops by projecting head and body
samples through each home's actual glazing, in the unmodified reset camera.
"""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as ndi
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
import shapely as sh
import json,sys,math
from atlas import load,source
from plan import *
STEP=.02
LEFT=-2.
BOTTOM=-2.
N=921;M=590
XX,YY=np.meshgrid(np.arange(N)*STEP+LEFT,np.arange(M)*STEP+BOTTOM)
def ij(p):
    return round((p[1]-BOTTOM)/STEP),round((p[0]-LEFT)/STEP)
def plane(t,tag,z):
    # Limit to human height. Loose branches of house plants can brush clothing.
    image=Image.new('L',(N,M),0)
    brush=ImageDraw.Draw(image)
    inside=(t[:,:,2].max(1)>z+.084)&(t[:,:,2].min(1)<z+1.904)&(tag[:,0]!=6)
    points=np.int32(np.rint((t[inside,:,:2]-np.array([LEFT,BOTTOM]))/STEP))
    for coords in points.reshape(-1,6).tolist():brush.polygon(coords,fill=1)
    return ndi.distance_transform_edt(np.asarray(image)==0)*STEP
def score(home,idx,X,Y,Z,glass,depth,region):
    # Project an upright human stencil from this wall. Include a small moving
    # centre sample at the eyes to avoid choosing a stop behind a mullion.
    level=home['floor']
    vals=np.zeros_like(X); count=0.
    center=np.zeros_like(X)
    for h,weight,r in [(1.638,2,.079),(1.552,3.8,.076),(1.449,1.3,.141),(1.286,1.8,.165),(1.073,.8,.123),(.79,.6,.126),(.471,.4,.081)]:
        for j in (-1,0,1):
            d=r*j*R
            x=X+d[0]-EYE[0];y=Y+d[1]-EYE[1];z=Z+h-EYE[2]
            u=2400+(x*R[0]+y*R[1])*4800/(1.25*WIDTH)
            v=1350-(x*U[0]+y*U[1]+z*U[2])*4800/(1.25*WIDTH)
            l=-(x*B[0]+y*B[1]+z*B[2])
            a=np.int32(np.clip(v,0,2699));b=np.int32(np.clip(u,0,4799))
            framed=(v>270)&(v<2430)&(u>480)&(u<4320)
            pane=(glass[a,b]<l-.11)&(region[a,b]==idx*2+1)
            if home['id']=='L4D':
                # The moving terrace pane is exported separately. Test its
                # opening on the same line of sight as the held-out glass.
                dy=Y-.515
                px=X+d[0]-dy
                pz=Z+h+dy*B[2]/-B[1]
                pane|=(px>10.183)&(px<11.199)&(pz<TERRACE+2.357)&(pz>TERRACE+.162)&(dy>.14)
            good=framed&(l<=depth[a,b]+.04)&pane
            worth=weight*(1 if j else 1.32)
            vals+=good*worth
            count+=worth
            if h==1.552 and j==0:center=good
    return vals/count,center
def sweep(home,index,dist,glass,depth,reg,r=.21):
    poly=sh.Polygon(home['outline']).buffer(-r-.083)
    mask=sh.contains_xy(poly,XX,YY)&(dist>=r+.008)
    pts=np.nonzero(mask)
    if not len(pts[0]):return
    x=XX[pts];y=YY[pts];z=home['path'][0][2]
    allidx=np.full(mask.shape,-1,dtype=np.int32)
    allidx[pts]=np.arange(len(x))
    uv=np.column_stack([x,y])
    aa=[];bb=[];cc=[]
    for a,b in [(0,1),(1,1),(1,0),(1,-1)]:
        dest=allidx[pts[0]+a,pts[1]+b]
        src=np.flatnonzero(dest>=0);dst=dest[src]
        dd0=dist[pts][src]
        aa.append(src);bb.append(dst)
        cc.append((1+.043/np.maximum(dd0-r,.014))*STEP*math.hypot(a,b))
    graph=coo_matrix((np.concatenate(cc),(np.concatenate(aa),np.concatenate(bb))),shape=(len(x),len(x))).tocsr()
    starts=[allidx[ij(q)] for q in (home['path'][0],home['path'][-1])]
    good=[k for k in (0,1) if starts[k]!=-1]
    if not good:return
    distance,prev=dijkstra(graph,directed=False,indices=[starts[k] for k in good],return_predecessors=True)
    visible,centre=score(home,index,x,y,z,glass,depth,reg)
    grade=visible+.226*centre+.095*np.minimum(1.,(dist[pts]-r)*5.)
    if home['id']=='L3A' and visible[distance.min(axis=0)<100].max()<.025:
        # The kitchen on this return blocks a standing figure. Keep a real
        # counter stop in the usable aisle and explicitly retain visibility=0.
        grade=.4-((x-.51)**2+(y-6.243)**2)
    best=grade-distance*.018
    # Encourage at least one natural step toward the glass.
    best[distance<.28]-=.147
    if home['id']=='L4A':
        best+=(1.2-x)*.219
    g,j=np.unravel_index(best.argmax(),best.shape)
    k=good[g]
    if not np.isfinite(best[g,j]):return
    samples=[j];last=j
    while prev[g,last]>=0:
        last=prev[g,last];samples.append(last)
    coords=uv[samples[::-1]]
    if len(coords)<2:return
    coords[0]=home['path'][-1 if k else 0][:2]
    # Shortcut the grid path only where the full line stays clear.
    def permitted(a,b):
        n=math.ceil(np.linalg.norm(b-a)/.008)+1
        p=np.linspace(a,b,n)
        yy=np.int32(np.round((p[:,1]-BOTTOM)/STEP));xx=np.int32(np.round((p[:,0]-LEFT)/STEP))
        return np.min(dist[yy,xx]),np.all(mask[yy,xx])
    result=[coords[0]]
    first=0
    while first<len(coords)-1:
        target=len(coords)-1
        while target>first+1 and not permitted(coords[first],coords[target])[1]:target-=1
        first=target;result.append(coords[first])
    gap=min(permitted(a,b)[0] for a,b in zip(result,result[1:]))
    if gap<r:return
    toward=-3*pi/4
    if home['id'][-1]=='A':toward=pi
    elif home['id'][-1] in 'CD':toward=-pi/2
    pts=[[round(float(q[0]),4),round(float(q[1]),4),z] for q in result]
    return dict(parent='ab'[k],points=pts,radius=r,clearance=round(float(gap),4),
        visibility=round(float(visible[j]),4),eyeVisible=bool(centre[j]),yaw=toward)
def solve():
    t,tag,_=source()
    near=(t[:,:,0].min(1)<16.41)&(t[:,:,0].max(1)>-1.6)&(t[:,:,1].min(1)<9.53)&(t[:,:,1].max(1)>-1.6)
    t=t[near];tag=tag[near]
    d=load('depth');glass=load('glass');region=load('semantic')[:,:,3]
    target=ROOT/'model/window-routes.json'
    update=sys.argv[1:]
    results=json.loads(target.read_text()) if update else {}
    for i,home in enumerate(rooms()):
        if i%4==0:
            floor=home['id'][:2]
            if not update or any(k.startswith(floor) for k in update):dist=plane(t,tag,home['floorZ'])
        key=home['id']
        if update and key not in update:continue
        record=sweep(home,i,dist,glass,d,region)
        if record:
            print(key,'radius',record['clearance'],'visible',record['visibility'],record['eyeVisible'],record['points'],flush=True)
            results[key]=record
        else:print(key,'no path',flush=True)
    assert len(results)==16
    target.write_text(json.dumps(results,indent=2))
if __name__=='__main__':solve()
