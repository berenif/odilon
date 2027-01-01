"""Print a dimensioned full plan, central enlargement and stack section."""
from plan import *
import matplotlib as mpl
mpl.use('Agg')
from matplotlib import pyplot as plt
from matplotlib.patches import Polygon, Rectangle, Circle
from matplotlib.lines import Line2D
from matplotlib.gridspec import GridSpec
from matplotlib.transforms import Affine2D
from matplotlib.patheffects import withStroke
out=ROOT/'review/01-model'
bg='#f6f3eb'
ink='#24383c'
accent='#843526'
muted='#6b746c'
blue='#1e676e'
road='#aeb5b4'
def patch(ax,pts,fill,edge=ink,weight=.7,z=1):
    ax.add_patch(Polygon(pts,facecolor=fill,edgecolor=edge,linewidth=weight,zorder=z))
def label(ax,x,y,t,s=9,c=ink,rot=0,bbox=None,align='center',family='DejaVu Sans',weight='normal'):
    return ax.text(x,y,t,color=c,fontsize=s,ha=align,va='center',rotation=rot,zorder=22,fontfamily=family,fontweight=weight,bbox=bbox)
def dim(ax,a,b,t,offset=0,col=accent,small=False):
    a,b=np.array(a,dtype=float),np.array(b,dtype=float)
    u=b-a;u/=np.linalg.norm(u)
    v=np.array([-u[1],u[0]])
    a1=a+v*offset;b1=b+v*offset
    for p,q in [(a,a1),(b,b1)]:
        ar=np.array([p,q+v*.19*np.sign(offset)])
        ax.plot(*ar.T,color=col,lw=.6,zorder=8)
        ar=np.array([q-(v+u)*.145,q+(v+u)*.145])
        ax.plot(*ar.T,color=col,lw=1.1,zorder=9)
    ax.plot(*np.array([a1,b1]).T,color=col,lw=.85,zorder=9)
    label(ax,*((a1+b1)*.5),t,8.5 if small else 9.5,col,90 if abs(v[0])>.5 else 0,bbox={'fc':bg,'ec':'none','pad':1.4})
def prepare(ax,x,y):
    ax.set_aspect('equal');ax.set_xlim(*x);ax.set_ylim(*y)
    ax.set_xticks([]);ax.set_yticks([])
    ax.set_facecolor(bg)
    for sp in ax.spines.values():sp.set_visible(False)
def street(ax,detail=False):
    ax.add_patch(Rectangle((-60,-60),120,120,color=road))
    for walk in walks():patch(ax,walk,'#e1ddd2',muted,1)
    for x,y,z,w,d in [*stripes(),*road_dashes()]:
        ax.add_patch(Rectangle((x-w/2,y-d/2),w,d,color=bg,lw=.2,zorder=2))
    for axis,a,b,h,d,t,e,i in buildings():
        p,r=orient(axis,a,b,h)
        pts=np.array([(0,0),(b-a,0),(b-a,d),(0,d)])
        patch(ax,Affine2D().rotate(r).translate(p[0],p[1]).transform(pts),'#c4b8a4')
    patch(ax,[(WEST_HOUSE,CAFE_START),(CAFE,CAFE_START),(CAFE,10.45),(WEST_HOUSE,10.45)],'#d6c3a9')
    patch(ax,MAIN,'#f3dbc3',accent,1.3,3)
    patch(ax,PAV,'#f2cdaf',accent,.65,4)
    for x,y,h in TREES:
        ax.add_patch(Circle((x,y),.63 if detail else 1.15,fc='#91a27a',ec='#53604b',lw=.45,zorder=4))
        ax.add_patch(Circle((x,y),.14,fc=ink,ec='none',zorder=6))
    for x,y in LAMPS:ax.add_patch(Circle((x,y),.19,color=ink,zorder=6))
    for x,y in BENCHES:ax.add_patch(Rectangle((x-1.3,y-.3),2.6,.6,color='#975d36',zorder=4))
    if detail:
        ax.add_patch(Rectangle((EAST-2.08,BAY_Y-BAY_LENGTH*.5),2.08,BAY_LENGTH,lw=1.1,fc='none',ec=accent,ls='--',zorder=4))
        label(ax,BAY_X,BAY_Y,'8.50  LOADING',8,accent,90)
        label(ax,7.18,5.25,'4 homes per floor',10,accent)
        label(ax,7.18,4.35,'16 in total',9,accent)
        label(ax,7.18,3.05,'Recessed fourth floor',8.5,accent)
        label(ax,.68,.77,'Bakery',8,accent,-45)
        label(ax,7.45,-.57,'Entry',8)
        label(ax,12.74,-.57,'Florist',8)
        label(ax,19.7,-.57,'Market',8)
        label(ax,-15.60,6.04,'Café',10)
        label(ax,-17.84,-1.47,'Terrace',8)
        label(ax,8.15,-3.1,'Pavement',8,muted)
        for x,y,dx,dy in [(10,UP_LANE,3.7,0),(14,DOWN_LANE,-3.7,0),(TURN_X,7.5,0,-3.7),(-14,UP_LANE,3.7,0),(-11,DOWN_LANE,-3.7,0)]:
            ax.arrow(x,y,dx,dy,head_width=.32,head_length=.64,length_includes_head=True,width=.06,color=blue,zorder=4)
        label(ax,-3.2,-10.25,'TWO-WAY AVENUE',9,ink)
        label(ax,1.2,-20.3,'PROMENADE',9,muted)
        for p,q,t,o in [((WEST,11.4),(EAST,11.4),'5.40',6.3),((EAST,9.3),(-CH,9.3),'4.17',4.2),((-CH,N_END),(E_END,N_END),'17.20',2.4),((E_END,-CH),(E_END,N_END),'10.74',-1.22),((15,-6.10),(15,-CH),'4.72',.65),((19,NEAR),(19,FAR),'8.30',-.7),((18,NEAR),(18,-10.25),'4.15',.9),((18,-10.25),(18,FAR),'4.15',.9),((AV_X-CROSS_W/2,NEAR),(AV_X+CROSS_W/2,NEAR),'3.12',-1.8),((EAST,SIDE_Y-CROSS_W/2),(EAST,SIDE_Y+CROSS_W/2),'3.12',-1.4),((CAFE,4.0),(WEST,4.0),'2.19',.92)]:
            dim(ax,p,q,t,o)
        ax.plot([EAST+RADIUS,EAST+RADIUS*.29289],[FAR+RADIUS,FAR+RADIUS*.29289],lw=1,c=accent,zorder=8)
        label(ax,-2.83,-3.31,'R 4.25',8,accent,45)
        label(ax,-13.1,-20.4,'0',9)
        for i in range(5):ax.add_patch(Rectangle((-12.64+i,-20.53),1,.25,lw=.5,ec=ink,fc=ink if i%2==0 else bg,zorder=6))
        label(ax,-6.7,-20.4,'5 m',9)
    else:
        frame=[unproject(p)[:2] for p in [(0,0),(1280,0),(1280,720),(0,720)]]
        patch(ax,frame,'none',accent,1.3,7)
        dim(ax,(-60,60),(60,60),'120 m',7)
        dim(ax,(-60,-60),(-60,60),'120 m',7)
        ax.arrow(38,34,NORTH[0]*12,NORTH[1]*12,width=.35,head_width=2.8,head_length=4,fc=ink,ec=ink,zorder=8)
        label(ax,43.5,55,'N',10)
        label(ax,-1,-30,'Avenue promenade',8.5,muted)
        label(ax,-.7,31,'Y',8,ink)
fig=plt.figure(figsize=(16.6,11.8),facecolor=bg)
fig.text(.044,.938,'Le Quartier',color=ink,fontsize=33,fontfamily='DejaVu Serif')
fig.text(.254,.942,'PARIS IX    /    PLAN AND SECTION',color=accent,fontsize=12,weight='bold')
fig.text(.96,.942,'01      •      Dimensions in metres',color=ink,fontsize=11,ha='right')
fig.add_artist(Line2D([.045,.96],[.918,.918],transform=fig.transFigure,lw=1,c=ink))
ax=fig.add_axes([.036,.123,.601,.75]);prepare(ax,(-23,23),(-21.75,19.65));street(ax,True)
fig.text(.048,.89,'01    Junction and ground-floor uses',color=ink,fontsize=13,weight='bold')
b=fig.add_axes([.65,.498,.31,.375]);prepare(b,(-73,62),(-62,73));street(b)
fig.text(.656,.89,'02    Site and camera footprint',color=ink,fontsize=13,weight='bold')
fig.text(.665,.477,'Red outline shows the 16∶9 opening at pavement level.',color=accent,fontsize=9.4)
fig.text(.656,.422,'03    Section through the residence',color=ink,fontsize=13,weight='bold')
c=fig.add_axes([.635,.117,.336,.284]);prepare(c,(-12,16),(-1.6,16.75))
c.plot([-12,16],[0,0],c=ink,lw=.7)
patch(c,[(-CH,0),(12,0),(12,TERRACE),(-CH,TERRACE)],'#f3dbc3',ink)
patch(c,[(.5,TERRACE),(11.55,TERRACE),(11.55,TERRACE+2.82),(.5,TERRACE+2.82)],'#f2cdaf',ink)
for z in [SHOP,SHOP+STOREY,SHOP+2*STOREY,TERRACE]:
    c.plot([-CH,12],[z,z],c=ink,lw=.5)
for j,(lo,hi) in enumerate(zip([0,SHOP,SHOP+STOREY,SHOP+2*STOREY,TERRACE],[SHOP,SHOP+STOREY,SHOP+2*STOREY,TERRACE,TERRACE+2.82])):
    label(c,5.0,(lo+hi)/2,['Retail','L1','L2','L3','L4    /    Pavilion'][j],9,ink)
    dim(c,(-CH,lo),(-CH,hi),f'{hi-lo:.2f}',2.45,small=True)
dim(c,(-CH,0),(-CH,TERRACE),'12.50',6.35)
dim(c,(12,0),(12,TERRACE+2.82),'15.32',-2)
fig.text(.045,.077,'ORTHOGRAPHIC      45° to grid    /    35.26° depression    /    45.255 × 25.456 m image plane    /    1 Blender unit = 1 m    /    +X bearing 074°',color=blue,fontsize=10)
fig.text(.045,.045,'Interpretation from doorway, vehicle and storey proportions in the supplied fifth view. Ground level at the bakery threshold, carriageway 125 mm lower. No survey data.',color=muted,fontsize=10)
fig.savefig(out/'dimensioned-plan.png',dpi=180)
fig.savefig(out/'dimensioned-plan.svg')

