"""Generates the metric Rue Turgot scene. Run in Blender 4.5 in background mode."""
import bpy, sys, os, math, gzip, json, random, argparse
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi,radians
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from matieres import materials,light
from immeuble import building,Batch
from arbres import tree
from montmartre import basilica,IDS

def options():
    p=argparse.ArgumentParser()
    p.add_argument('--out',type=Path,default=HERE.parent/'dist'/'anvers')
    p.add_argument('--width',type=int,default=1672)
    p.add_argument('--samples',type=int,default=12)
    p.add_argument('--sky',default='jour')
    p.add_argument('--elevation',type=float,default=79.85)
    p.add_argument('--heading',type=float,default=341.4)
    p.add_argument('--east',type=float,default=-2.2)
    p.add_argument('--north',type=float,default=2.8)
    p.add_argument('--radius',type=int,default=1460)
    p.add_argument('--save',action='store_true')
    p.add_argument('--rail',action='store_true')
    return p.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])

args=options()
args.out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name='Rue Turgot   •   Paris 9e'
sc.unit_settings.system='METRIC'
def group(name):
    c=bpy.data.collections.new(name)
    sc.collection.children.link(c)
    return c
rig=group('01   |   Chambre · 40 mm')
near=group('02   |   Rue Turgot · premier plan')
medium=group('03   |   Montmartre · toitures')
distance=group('04   |   Paris · lointains')
green=group('05   |   Arbres')
ground=group('06   |   Relief IGN')
def obj(name,data,col):
    ob=bpy.data.objects.new(name,data)
    col.objects.link(ob)
    return ob
with gzip.open(HERE/'geo'/'anvers.json.gz','rt',encoding='utf-8') as fp:
    data=json.load(fp)
sc['latitude']=data['origin'][1]
sc['longitude']=data['origin'][0]
sc['azimut']=args.heading
sc['sources']='IGN · BD TOPO, RGE ALTI et LiDAR HD · Licence Ouverte 2.0'
angle=radians(args.heading)
fwd=Vector((sin(angle),cos(angle),0))
right=Vector((cos(angle),-sin(angle),0))
centre=Vector((args.east,args.north,args.elevation))
cam=obj('Fenêtre · 40 mm',bpy.data.cameras.new('Plein format'),rig)
cam.data.lens=40;cam.data.sensor_width=36;cam.data.sensor_fit='HORIZONTAL'
cam.data.shift_y=.042*941/1672
cam.data.clip_start=.05;cam.data.clip_end=7600
cam.location=centre;cam.rotation_euler=fwd.to_track_quat('-Z','Y').to_euler()
sc.camera=cam
frame=obj('Balcon · aplomb',None,rig)
frame.location=centre;frame.rotation_euler.z=-angle
focus=obj('Point sur la main courante',None,rig)
focus.parent=frame;focus.location=(0,2.88,-.281)
cam.data.dof.focus_object=focus
cam.data.dof.aperture_fstop=5.6
cam.data.dof.use_dof=True
sun=obj('Percée des nuages',bpy.data.lights.new('Lumière extérieure','SUN'),rig)
sun.location=centre+Vector((0,6,6))
sc.world=bpy.data.worlds.new('Ciel de Paris');sc.world.use_nodes=True
sc.render.engine='CYCLES';sc.cycles.samples=args.samples
sc.render.resolution_percentage=100
sc.render.resolution_x=args.width;sc.render.resolution_y=round(args.width*941/1672)
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
sc.render.film_transparent=True
sc.cycles.max_bounces=4;sc.cycles.diffuse_bounces=2;sc.cycles.glossy_bounces=2
sc.cycles.use_denoising=True
sc.render.use_persistent_data=True
sc.render.image_settings.color_depth='8'
sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=-.08
sc.render.use_file_extension=True
sc.render.threads_mode='AUTO'
try:
    pref=bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type='OPTIX';pref.get_devices()
    if any(d.type=='OPTIX' for d in pref.devices):
        for d in pref.devices:d.use=d.type=='OPTIX'
        sc.cycles.device='GPU'
except Exception as error:print(error)
sc.use_nodes=True
sc.view_layers[0].use_pass_mist=True
mist=sc.world.mist_settings
mist.start=5;mist.falloff='LINEAR'
nt=sc.node_tree;nt.nodes.clear()
rl=nt.nodes.new('CompositorNodeRLayers');rl.location=(-700,40)
fog=nt.nodes.new('CompositorNodeMixRGB');fog.name='Brume';fog.location=(-115,12)
fog.blend_type='MIX'
a=nt.nodes.new('CompositorNodeSetAlpha');a.mode='REPLACE_ALPHA';a.location=(98,0)
out=nt.nodes.new('CompositorNodeComposite');out.location=(349,0)
straight=nt.nodes.new('CompositorNodePremulKey');straight.mapping='PREMUL_TO_STRAIGHT';straight.location=(-424,200)
premul=nt.nodes.new('CompositorNodePremulKey');premul.mapping='STRAIGHT_TO_PREMUL';premul.location=(308,0);out.location=(564,0)
nt.links.new(rl.outputs['Image'],straight.inputs[0]);nt.links.new(straight.outputs[0],fog.inputs[1])
haze=nt.nodes.new('CompositorNodeMath');haze.operation='POWER';haze.inputs[1].default_value=.59;haze.location=(-365,-125)
# Retirer le ciel du passe de distance, y compris au bord des antennes.
def calc(op,x,y,p,q):
    n=nt.nodes.new('CompositorNodeMath');n.operation=op;n.location=(x,y);n.hide=True
    for i,val in enumerate((p,q)):
        if isinstance(val,int): n.inputs[i].default_value=val
        else: nt.links.new(val,n.inputs[i])
    return n.outputs[0]
empty=calc('SUBTRACT',-680,-450,1,rl.outputs['Alpha'])
depth=calc('SUBTRACT',-652,-530,rl.outputs['Mist'],empty)
air=calc('DIVIDE',-509,-610,depth,rl.outputs['Alpha'])
nt.links.new(calc('MAXIMUM',-445,-546,0,air),haze.inputs[0])
nt.links.new(haze.outputs[0],fog.inputs[0]);nt.links.new(fog.outputs[0],a.inputs[0])
nt.links.new(rl.outputs['Alpha'],a.inputs[1]);nt.links.new(a.outputs[0],premul.inputs[0]);nt.links.new(premul.outputs[0],out.inputs[0])
mat=materials()
t=data['terrain']; nx=t['nx'];ny=t['ny']
verts=[(t['x0']+(i%nx)*t['step'],t['y0']+(i//nx)*t['step'],z-.32) for i,z in enumerate(t['z'])]
faces=[(i,i+1,i+nx+1,i+nx) for i in range(len(verts)-nx) if i%nx<nx-1]
land=bpy.data.meshes.new('Terrain · pas %s m'%t['step'])
land.from_pydata(verts,[],faces);land.materials.append(mat['road']);land.update()
obj('Relief de Paris',land,ground)
def groundAt(x,y):
    i=round((x-t['x0'])/t['step']);j=round((y-t['y0'])/t['step'])
    return t['z'][j*nx+i]

def sections(b):
    return [b["ring"]]
def area(r):
    return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1]))*.5

batches={}
rng=random.Random(30131)
def far(b):
    x,y=b['x'],b['y']
    key=(math.floor(x/400),math.floor(y/400))
    if key not in batches:batches[key]=Batch()
    g=batches[key];r=b['ring']
    top=b['top'];base=b['base']-1.6
    stone=rng.choice(['plaster','plaster_light','stone','plaster','stone','brick'])
    zinc=rng.choice(['zinc','zinc_dark','zinc_light','zinc','stone'])
    if b['roof'].startswith('1') and rng.random()<.54:zinc='terracotta'
    eave=max(base+2,top-min(2.4,top-b['eave']))
    shade=rng.uniform(.53,1.1)
    amt=rng.uniform(.02,.21)
    modern=top-base>29
    storeys=round((eave-base)/3.08)
    step=(eave-base)/max(1,storeys)
    perimeter=area(r)
    for (x1,y1),(x2,y2) in zip(r,r[1:]+r[:1]):
        g.add([(x1,y1,base),(x2,y2,base),(x2,y2,eave),(x1,y1,eave)],stone,shade)
        dx=x2-x1;dy=y2-y1;w=math.hypot(dx,dy)
        if w<2.6 or (x1*dy-y1*dx)*perimeter>0:continue
        if b['d']<1080 or (b['d']<3750 and top>114):
            vx,vy=dx/w,dy/w
            n=round(w/(3.14 if modern else 3.48));pitch=w/n
            x0=x1+vy*math.copysign(.13,perimeter);y0=y1-vx*math.copysign(.13,perimeter)
            for floor in range(max(0,storeys-8),storeys):
                z=base+step*(floor+.18)
                for i in range(n):
                    u=pitch*(i+(.11 if modern else .26))
                    a=x0+vx*u;c=y0+vy*u
                    x3=a+vx*pitch*(.78 if modern else .48);y3=c+vy*pitch*(.78 if modern else .48)
                    m='glass_warm' if rng.random()<amt else rng.choice(['glass_dark','glass','glass','shutter'])
                    g.add([(a,c,z),(x3,y3,z),(x3,y3,z+1.86),(a,c,z+1.86)],m,rng.uniform(.32,1.1))
        elif w>5 and rng.random()<.27:
            u=.2+.6*rng.random()
            z=eave-rng.uniform(1.7,3)
            g.rect(x1+(x2-x1)*u-.55,y1+(y2-y1)*u-.55,z,1.6,1.6,1.7,'glass_warm')
    g.add([(x,y,eave) for x,y in r],zinc,shade)
    if top>eave+.21:
        for (x1,y1),(x2,y2) in zip(r,r[1:]+r[:1]):
            g.add([(x1,y1,eave),(x2,y2,eave),(x,y,top)],zinc,shade)

count=[0,0,0,0]
for b in data['buildings']:
    if b['id'] in IDS:continue
    xy=Vector((b['x']-args.east,b['y']-args.north,0))
    d=xy.dot(fwd);across=xy.dot(right)
    if b['d']>args.radius or d < -6 or abs(across)>.55*d+45:continue
    if b['top']<b['base']+1.3 or len(b['ring'])<3:continue
    if b['d']>990:
        far(b);count[3]+=1;continue
    if b['d']<8 or d<1:continue
    level=2 if b['d']<83 else 1 if b['d']<236 else 0
    for part,r in enumerate(sections(b)):
        if abs(area(r))<2.5:continue
        if area(r)<0:r=r[::-1]
        name='Îlot '+b['id'][-8:]+' · '+str(part+1)
        seed=int(b['id'][-7:])+part*91
        ob=building(name,r,b['base'],max(2,b['top']-b['base']),level,seed,mat,
                    near if level==2 else medium,eave=b['eave'])
        if ob:
            ob['IGN']=b['id'];ob['z_sol']=b['base'];ob['z_toit']=b['top']
            count[level]+=1
print('Bâtiments',count,flush=True)
for k,g in batches.items():g.finish('Paris · dalle %s %s'%k,mat,distance)
church=group('07   |   Sacré-Cœur de Montmartre')
basilica(church,mat)
for i,(x,y,z) in enumerate([(-221,716,135),(-148,713,126),(-134,803,152)]):
    spot=obj('Parvis · éclairage %s'%i,bpy.data.lights.new('Ivoire','SPOT'),church)
    spot.location=(x,y,z)
    spot.rotation_euler=(Vector((-178,775,166))-spot.location).to_track_quat('-Z','Y').to_euler()
    spot.data.spot_size=radians(75)
    spot.data.spot_blend=.85
    spot.data.shadow_soft_size=6
    spot.data.color=(1,.72,.44)
for i,(x,y,z,h,r) in enumerate([(-8.18,13.18,54.1,25.38,3.21),(2.03,39.14,55.2,21.65,4.6),
                                (5.5,50,55.8,22.45,5.),(1.,74.,57.,21.,5.4)]):
    tree('Turgot · couronne %02d'%i,x,y,z,h,r,9+12*i,2 if i<2 else 1,green)
if (HERE/'parc.py').exists():
    from parc import park
    park(green,groundAt,tree)
if args.rail:
    from fer import railing
    railing(frame,rig)
    wall=bpy.data.meshes.new('Chambre · dans le reflet')
    wall.from_pydata([(-5,-1,-4),(5,-1,-4),(5,-1,5),(-5,-1,5)],[],[(3,2,1,0)])
    wall.materials.append(mat['soot']);wall.update()
    obj('Mur en retrait',wall,rig).parent=frame
    glint=obj('Reflet du ciel',bpy.data.lights.new('Bande de ciel','AREA'),rig)
    glint.parent=frame;glint.location=(0,4.05,1.14)
    glint.data.shape='RECTANGLE';glint.data.size=4.2;glint.data.size_y=.93
    glint.rotation_euler=Vector((0,-1.17,-1.42)).to_track_quat('-Z','Y').to_euler()
    glint.data.diffuse_factor=.018
    glint.data.color=(.84,.9,1.)
    lamp=obj('Lueur de la pièce',bpy.data.lights.new('Lampe derrière le rideau','AREA'),rig)
    lamp.parent=frame;lamp.location=(-1.5,.9,.49)
    lamp.rotation_euler=Vector((.79,1.9,-1.16)).to_track_quat('-Z','Y').to_euler()
    lamp.data.size=1.5
    lamp.data.color=(1,.629,.36)
print('Scène',len(sc.objects),'objets',sum(len(o.data.polygons) for o in sc.objects if o.type=='MESH'),'faces',flush=True)
for screen in bpy.data.screens:
    for area_ in screen.areas:
        if area_.type=='VIEW_3D':
            space=area_.spaces.active
            space.clip_end=9000;space.clip_start=.05
            space.overlay.show_overlays=False
            space.region_3d.view_perspective='CAMERA'
            space.region_3d.view_camera_zoom=15
for name in args.sky.split(','):
    light(sc,name,mat)
    sc.render.filepath=str(args.out/(name+'.png'))
    if args.save and name=='jour':
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(args.out/'Montmartre.blend'),compress=True)
    bpy.ops.render.render(write_still=True)
