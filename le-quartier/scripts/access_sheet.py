"""Plot measured routes, swept van body, occupied pavement furniture and sight rays."""
from lanes import *
from clearance import props,polyline,turn_shapes
import shapely as s, json
from matplotlib import use
use('Agg')
from matplotlib import pyplot as plt
from matplotlib.patches import Polygon,Circle
from matplotlib.lines import Line2D
out=ROOT/'review/02-architecture'
bg='#F5F1E8';ink='#283434';green='#1D7169';oxide='#9a3d2c';gold='#be8b31'
walk=json.loads((out/'clearance.json').read_text())
sight=json.loads((out/'visibility.json').read_text())
paths=routes()
fig=plt.figure(figsize=(16.64,10.64),facecolor=bg)
ax=fig.add_axes([.036,.075,.685,.79]);ax.set_aspect('equal')
ax.set_xlim(-24.4,24.4);ax.set_ylim(-20.85,16.75)
ax.set_xticks([]);ax.set_yticks([]);ax.set_facecolor('#c5c6c0')
for a in ax.spines.values():a.set_visible(False)
def mark(p,c,z,alpha=1,ec='none'):
    if hasattr(p,'geoms'):
        for part in p.geoms:mark(part,c,z,alpha,ec)
        return
    if hasattr(p,'exterior'):p=list(p.exterior.coords)
    ax.add_patch(Polygon(p,facecolor=c,edgecolor=ec,lw=.6,zorder=z,alpha=alpha))
def line(points,c,z=12,width=1,style='-',alpha=1):
    p=np.asarray(points)
    ax.plot(p[:,0],p[:,1],linestyle=style,color=c,lw=width,zorder=z,alpha=alpha)
def note(x,y,label,color=ink,size=9):
    ax.text(x,y,label,ha='center',va='center',fontsize=size,c=color,zorder=22)
for k in walks():mark(k,'#e7e1d4',1,ec='#8e8e87')
for x,y,z,w,d in [*stripes(),*road_dashes()]:mark(s.box(x-w*.5,y-d*.5,x+w*.5,y+d*.5),'#fbfaf4',2)
for k in [MAIN,s.box(15.82,-CH,26.8,12),s.box(-CH,N_END,11.44,23),s.box(WEST_HOUSE,CAFE_START,CAFE,10.45),s.box(-35,WEST_START,WEST_HOUSE,10.45),s.box(-33,10.45,-15.10,21.8)]:mark(k,'#c7bca9',3,ec='#8f7f6a')
for id,d in DOORS.items():
    line([bydoor(id,sign*d['width']/2,-.048) for sign in (-1,1)],oxide,width=2.7)
for name,k in props():mark(k,'#88765c' if not name.startswith('Grille') else '#8b986f',3)
for t in cafe_tables():ax.add_patch(Circle(t['p'][:2],t['radius'],color=ink,zorder=5))
for x,y in LAMPS:ax.add_patch(Circle((x,y),.296,color='#372f28',zorder=6))
for x,y in BOLLARDS:ax.add_patch(Circle((x,y),.084,color=ink,zorder=6))
for x,y,h in TREES:ax.add_patch(Circle((x,y),.19,color=ink,zorder=6))
for x,y in BENCHES:mark(s.box(x-1.32,y-.39,x+1.32,y+.38),'#795731',6)
for x in RACKS:line([(x,-5.27),(x,-4.56)],ink,width=1.6)
for r in paths:
    if r['kind'] in ['walk','crossing']:
        mark(polyline(r).buffer(.70),green,6,.22)
        line(r['points'],green,7,1.35)
    if r['kind'] in ['threshold','inside','queue']:line(r['points'],green,7,1.2,':')
    if r['id'] in ['turnWest','turnEast','deliveryReverse']:
        shapes,_=turn_shapes(r,FLEET['van'])
        mark(s.union_all(shapes),oxide,5,.23)
        line(r['points'],oxide,6,1.1,'--')
for data in sight['results']:
    if data['approach']=='inbound' and data['lineIfVanParked']:continue
    a,b=data['eye'],data['target']
    c=gold if not data['lineIfVanParked'] else '#3f5277'
    line([a,b],c,10,1.25,'--' if c==gold else '-')
    for x,y,z in [a,b]:ax.add_patch(Circle((x,y),.109,color=c,zorder=14))
v=FLEET['van'];x=BAY_TARGET_X;y=BAY_Y+1.481
mark(s.box(x-v['width']/2,y-v['front'],x+v['width']/2,y+v['back']),'#504641',8,.88)
note(-15.52,6.52,'Café');note(-16.99,-1.62,'Terrace',size=8);note(2.42,1.07,'Bakery');note(8.15,.88,'No 18');note(12.88,.97,'Florist');note(19.2,.92,'Market')
note(11.02,-11.19,'Two-way avenue');note(11.59,-19.49,'Promenade')
note(-5.258,14.61,'Loading',color=oxide,size=8)
note(-21.42,11.9,'0             5 m',size=8)
line([(-23.56,11.02),(-18.56,11.02)],ink,width=2)
for x in np.arange(-23.56,-18.54,1.):line([(x,10.86),(x,11.18)],ink,width=1.5)
fig.text(.045,.924,'Le Quartier',fontsize=33,fontfamily='DejaVu Serif',color=ink)
fig.text(.256,.93,'CLEAR PATHS AND SIGHTLINES',fontsize=13,weight='bold',color=oxide)
fig.text(.96,.93,'02     •     Dimensions in metres',fontsize=11,ha='right',color=ink)
fig.add_artist(Line2D([.045,.96],[.90,.90],color=ink,lw=.96,transform=fig.transFigure))
def para(y,title,content,c):
    fig.text(.738,y,title,fontsize=12,weight='bold',color=c)
    fig.text(.738,y-.023,content,fontsize=10.6,linespacing=1.52,color=ink,va='top')
para(.831,'01    Walking space','The green band is 1.40 m wide.\nMinimum clear width is 1.51 m\nbeside the café. Displays and the\nfive-person queue are in place.',green)
para(.657,'02    Turning and loading','Each red band shows the path of a\n4.81 m van including its overhangs.\nCurb clearance ranges from 0.27 to\n0.83 m while turning and reaches\n0.10 m during reverse parking.',oxide)
para(.458,'03    Crossing visibility','Blue rays run from the driver’s eye to\na person on each ramp. The van blocks\nthe ochre line. Limit side-street traffic\nto 3.2 m/s while loading. This restores\nboth sightlines before braking.','#3f5277')
para(.255,'04    Assumptions','Use a one-second reaction time and\n3.2 m/s² braking. The clearance\ncheck includes street furniture and\ntree grates. Vehicle outlines exclude\nmirrors. This is a fictional junction.',ink)
fig.text(.047,.036,'Plan based on evaluated Blender geometry     /     See clearance.json and visibility.json for the routes and individual limiting points.',fontsize=10,color=green)
fig.savefig(out/'junction.png',dpi=166)
