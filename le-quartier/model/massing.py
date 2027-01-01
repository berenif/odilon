"""Phase 1 • neutral plaster, fixed projection, no surface textures."""
import os,sys
sys.path.insert(0,os.path.dirname(__file__))
from geom import *
import geom
from bpy_extras.object_utils import world_to_camera_view
import json
OUT=ROOT/'review/01-model'
OUT.mkdir(exist_ok=True,parents=True)
def masses(flush=False):
    geom.MAT.clear();geom.COL.clear()
    sc=setup()
    sc.view_settings.look="AgX - Medium High Contrast"
    for name,color in [('wall','e5e3dd'),('zinc','a6a8ad'),('glass','77797d'),('ground','cbc9c4'),('road','747578'),('mark','eeeae5'),('trees','bebcb4'),('iron','67686a')]:
        material(name,color)
    sun_vec((-0.15,-.74,1.),2.75,.10,(1,.968,.888))
    sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.78
    with Batch("01 · Tissu urbain","Chaussées & trottoirs"):
        slab(-60,60,-60,60,-.20,ROAD,"road")
        for p in walks():polygon(p,ROAD-.005,0,"ground")
        for x,y,z,w,d in [*stripes(),*road_dashes()]:
            box((x,y,z),(w,d,.005),"mark")
    for axis,a,b,h,d,t,e,i in buildings():
        with local(*orient(axis,a,b,h)),Batch('02 · Îlots',f'Îlot {i+1:02}',.014):
            slab(0,b-a,0,d,0,t,'wall')
            slab(-.06,b-a+.06,-.32,d,t-.22,t,'wall')
            polygon([(0,-.16),(b-a,-.16),(b-a,d),(0,d)],t,t+e*.81,'zinc',[(0,1.05),(b-a,1.05),(b-a,d-1),(0,d-1)])
            polygon([(0,1.05),(b-a,1.05),(b-a,d-1),(0,d-1)],t+e*.81,t+e,'zinc',[(0,d*.49),(b-a,d*.49),(b-a,d*.51),(0,d*.51)])
            bays=max(3,round((b-a)/2.52))
            for s in range(bays):
                x=(s+.5)*(b-a)/bays
                slab(x-.57,x+.57,-.15,1.02,t+.11,t+1.97,'wall')
                slab(x-.42,x+.42,-.18,-.13,t+.25,t+1.75,'glass')
                levels=2 if i==0 else 3
                for k in range(levels):
                    z=3.63+(t-3.63)*(k+.5)/levels
                    box((x,-.01,z),(1.2,.04,1.96),'glass')
            for j in [1.32,b-a-1.32]:
                slab(j-.64,j+.64,3,3.8,t+e-.75,t+e+1.07,'wall')
    with Batch("03 · Îlot central","Commerce d’angle"):
        polygon(MAIN,0,SHOP,"wall")
        for a,b in [(MAIN[4],MAIN[0]),(MAIN[0],MAIN[1]),(MAIN[1],MAIN[2])]:
            with faceframe(a,b):
                w=math.dist(a,b)
                slab(.13,w-.13,-.055,0,.13,3.18,'glass')
                if a==MAIN[4]:slab(w-4.1,w,-.58,0,3.14,3.73,'iron')
                else:slab(0,min(w,4.1),-.58,0,3.14,3.73,'iron')
    with Batch('02 · Îlots','Pavillon du café'):
        slab(WEST_HOUSE,CAFE,CAFE_START,10.45,0,3.34,"glass")
        slab(WEST_HOUSE,CAFE+.44,CAFE_START-.82,10.45,3.34,3.51,'zinc')
    for lvl in range(3+int(flush)):
        z=SHOP+lvl*STOREY
        with Batch('03 · Îlot central',f'Étage {lvl+1}',.009):
            polygon(MAIN,z,z+.24,'wall')
            polygon(MAIN,z+STOREY-.23,z+STOREY,'wall')
            polygon([(-CH+.41,CH+.08),(CH+.08,-CH+.41),(E_END-.2,-CH+.41),(E_END-.2,N_END-.2),(-CH+.41,N_END-.2)],z+.16,z+STOREY-.16,'glass')
            for a,b,bays in [(MAIN[4],MAIN[0],[(N_END-x,w) for x,w in BAYS_W[::-1]]),(MAIN[1],MAIN[2],[(x-CH,w) for x,w in BAYS_E]),(MAIN[0],MAIN[1],[(1.36,2.25)])]:
                with faceframe(a,b):
                    l=math.dist(a,b)
                    start=0
                    for x,w in bays:
                        slab(start,x-.5*w,0,.62,z+.22,z+STOREY-.22,'wall')
                        slab(x-.5*w,x+.5*w,.25,.32,z+.22,z+STOREY-.22,'glass')
                        slab(x-.5*w,x+.5*w,-.08,.22,z+.21,z+.28,'zinc')
                        slab(x-.5*w,x+.5*w,-.04,.04,z+1.23,z+1.29,'iron')
                        start=x+w*.5
                    slab(start,l,0,.62,z+.22,z+STOREY-.22,'wall')
    if not flush:
        with Batch('03 · Îlot central','Étage 4 · attique vitré'):
            polygon(PAV,TERRACE,TERRACE+2.55,'glass')
            polygon(PAV,TERRACE+2.55,TERRACE+2.82,'zinc')
            for a,b in PAV_FACES:
                with faceframe(a,b):
                    l=math.dist(a,b)
                    for x in np.linspace(.05,l-.05,round(l/1.35)+1):box((x,-.05,TERRACE+1.25),(.08,.105,2.52),'iron')
            for a,b in [(MAIN[4],MAIN[0]),(MAIN[0],MAIN[1]),(MAIN[1],MAIN[2])]:
                with faceframe(a,b):
                    l=math.dist(a,b)
                    slab(0,l,.06,.135,TERRACE+.99,TERRACE+1.05,'iron')
                    for x in np.linspace(.04,l-.04,round(l/1.18)):box((x,.1,TERRACE+.5),(.05,.06,1.),'iron')
    with Batch('04 · Gabarits','Arbres, bancs & réverbères'):
        for x,y,h in TREES:
            cyl((x,y,h*.33),.132,h*.66,"iron")
            ell((x,y,h*.755),(h*.211,h*.198,h*.27),'trees',12,9,False)
        for x,y in LAMPS:
            cyl((x,y,1.85),.071,3.7,'iron')
            cyl((x,y,3.91),.2,.41,'mark',6,.32,False)
            cyl((x,y,4.25),.34,.26,'iron',6,.035,False)
        for x,y in BENCHES:
            box((x,y,.4),(2.62,.55,.13),'iron');box((x,y-.27,.68),(2.62,.08,.56),'iron')
    bpy.context.view_layer.update()
    errors={}
    for s,p in [('bakery',(0,0,0)),('corner',(.65,-.65,TERRACE)),*room_sights()]:
        x,y,_=world_to_camera_view(sc,sc.camera,Vector(p))
        errors[s]=float(np.linalg.norm(project(p)-[1280*x,720-720*y]))
    assert max(errors.values())<.005,errors
    (OUT/'projection.json').write_text(json.dumps({'camera':camera(),'blenderCheckErrorPixels':errors},indent=2))
    suffix='flush' if flush else 'recessed'
    save(ROOT/f"build/Massing-{suffix}.blend")
    sc.render.resolution_x=1600;sc.render.resolution_y=900;sc.cycles.samples=6;sc.cycles.max_bounces=1
    sc.render.filepath=str(OUT/(suffix+'.png'))
    bpy.ops.render.render(write_still=True)
masses(False)
masses(True)
