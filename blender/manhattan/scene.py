"""Maquette métrique de Manhattan. Lancer depuis la racine du dépôt.
blender -b -t 4 -P blender/manhattan/scene.py -- preview
blender -b -t 4 -P blender/manhattan/scene.py -- jour soir
"""
import bpy, math, random, sys, json
from pathlib import Path
from mathutils import Vector
from math import sin, cos, pi, sqrt
R=random.Random(408)
rand=R.uniform
root=Path(__file__).resolve().parents[2]
out=root/'dist/manhattan'
out.mkdir(parents=True,exist_ok=True)
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['jour','soir']
preview='preview' in args
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=2 if preview else 256
scene.cycles.use_denoising=not preview
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.025
scene.cycles.adaptive_min_samples=16
scene.cycles.denoising_prefilter='ACCURATE'
scene.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
scene.cycles.max_bounces=3
scene.cycles.diffuse_bounces=1
scene.cycles.glossy_bounces=2
scene.cycles.sample_clamp_indirect=3
scene.render.resolution_x=2560
scene.render.resolution_y=1440
scene.render.resolution_percentage=50 if preview else 100
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.world=bpy.data.worlds.new('Atmosphère')
scene.world.use_nodes=True
sky=scene.world.node_tree.nodes.get('Background')
bpy.ops.object.camera_add(location=(-112,-64,100))
cam=scene.camera=bpy.context.object
cam.name='Central Park · isométrie'
# Visée sur (-12, 36, 0), à égale incidence sur les trois axes.
cam.rotation_euler=(math.acos(1/sqrt(3)),0,-pi/4)
cam.data.type='ORTHO'
cam.data.ortho_scale=84
cam.data.clip_end=2500
geo={}
materials={}
emissions=[]
def mat(name,color,rough=.72,noise=0,emit=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    p=nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=rough
    if noise:
        n=nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value=noise
        n.inputs['Detail'].default_value=5
        links=m.node_tree.links
        links.new(nodes.new('ShaderNodeTexCoord').outputs['Object'],n.inputs[0])
        ramp=nodes.new('ShaderNodeValToRGB')
        for stop,gain,pos in zip(ramp.color_ramp.elements,[.4,1.52],[.27,.73]):
            stop.color=(*(v*gain for v in color),1)
            stop.position=pos
        links.new(n.outputs[0],ramp.inputs[0])
        links.new(ramp.outputs[0],p.inputs['Base Color'])
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.24
        bump.inputs['Distance'].default_value=.018
        links.new(n.outputs[0],bump.inputs['Height'])
        links.new(bump.outputs[0],p.inputs['Normal'])
    if emit:
        p.inputs['Emission Color'].default_value=(1,.55,.23,1)
        emissions.append((p.inputs['Emission Strength'],emit))
        m.cycles.emission_sampling='NONE'
    materials[name]=m
    return name

stone=mat('Calcaire',(.53,.46,.39),noise=2)
trim=mat('Corniches',(.68,.61,.53),noise=4)
slate=mat('Ardoise',(.13,.135,.15),noise=6)
iron=mat('Fonte',(.032,.04,.043),.36)
glass=mat('Verre',(.045,.085,.12),.15)
warm=[mat('Fenêtres '+str(i),(.095,.12,.14),.25,emit=v) for i,v in enumerate([.35,1,2.4])]
lamp=mat('Globes',(.85,.76,.54),.24,emit=12)
paving=mat('Dalles',(.33,.31,.29),noise=14)
road=mat('Bitume',(.085,.087,.095),.61,18)
chalk=mat('Bandes',(.72,.72,.68),noise=19)
yellow=mat('Taxis',(.86,.47,.03),noise=15)
grass=mat('Pelouse',(.135,.235,.042),noise=1.6)
water=mat('Étang',(.025,.076,.069),.105,3)
wood=mat('Bois',(.145,.065,.028),noise=4)
bark=mat('Troncs',(.085,.055,.033),noise=8)
leaf=[mat('Feuillage '+str(i),col,noise=3) for i,col in enumerate([
    (.055,.126,.019),(.103,.187,.024),(.17,.254,.034),(.065,.15,.046),(.23,.32,.067)])]
def poly(m,vs,fs):
    v,f=geo.setdefault(m,([],[]))
    n=len(v)
    v.extend(vs)
    f.extend(tuple(n+i for i in face) for face in fs)
def box(m,x,y,z,w,d,h):
    poly(m,[(x+i*w/2,y+j*d/2,z+k*h/2) for k in (-1,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],
         [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def pole(m,a,b,r,end=None,n=8):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    poly(m,[p+size*(u*cos(i*2*pi/n)+v*sin(i*2*pi/n)) for p,size in [(a,r),(b,end or r)] for i in range(n)],
         [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))])
def ball(m,x,y,z,a,b,c,n=10,jitter=0):
    vs=[]
    for j in range(6):
        t=pi*(j/5-.5)
        for i in range(n):
            angle=2*pi*(i+.5*(j%2))/n
            k=rand(1-jitter,1+jitter) if jitter else 1
            vs.append((x+a*k*cos(angle)*cos(t),y+b*k*sin(angle)*cos(t),z+c*k*sin(t)))
    poly(m,vs,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for i in range(n) for j in range(5)])
def flush(group):
    items=[]
    for m,(v,f) in geo.items():
        mesh=bpy.data.meshes.new(m)
        mesh.from_pydata(v,[],f)
        obj=bpy.data.objects.new(group+' · '+m,mesh)
        scene.collection.objects.link(obj)
        mesh.materials.append(materials[m])
        items.append(obj)
    geo.clear()
    return items

# Avenue de 14 m, quatre voies et bande cyclable. Les repères sont partagés
# avec les marcheurs, y compris les pentes de la passerelle.
layout=dict(cross=[14,18],lanes=[-5.35,-2.05,1.62,4.52],bike=6.48,
            walks=[[-10.8,-7.55],[7.7,13.2]],bridge=[-38,61,24],bench=[-13.55,32])
box(road,0,180,-.1,14,470,.2)
for sign in [-1,1]:
    box(yellow,.09*sign,180,.007,.092,440,.012)
    for y in [*range(-40,10,7),*range(22,400,7)]:box(chalk,sign*3.48,y,.009,.12,3,.011)
    for y in range(-50,400,2):
        box(paving,-9.4 if sign<0 else 10.77,y,.057,4.8 if sign<0 else 7.54,1.988,.18)
        box(trim,sign*7.1,y,.083,.21,1.986,.16)
    for x in range(8,14):box(slate,sign*x,170,.149,.012,455,.003)
box(chalk,6,180,.01,.095,440,.01)
for i in range(16):box(chalk,-6.53+i*.87,16,.009,.46,4,.013)
box(chalk,-3.5,19.5,.008,7,.35,.01)
box(chalk,3.5,12.5,.008,7,.35,.01)
for y in range(25,240,26):
    pole(iron,(1,y,0),(1,y,.016),.285,n=24)
    for j in range(-4,5):box(slate,1+j*.051,y,.018,.02,.34,.005)
# Lisière et ouverture du parc face au passage.
for lo,hi in [(-50,13),(19,285)]:
    box(slate,-11.63,(lo+hi)/2,.32,.42,hi-lo,.36)
    for i in range((hi-lo)*6):
        box(iron,-11.63,lo+i/6,.9,.026,.026,1.04)
    for z in [.54,1.28]:box(iron,-11.63,(lo+hi)/2,z,.05,hi-lo,.05)
    for y in range(lo,hi+1,6):
        box(stone,-11.63,y,.74,.5,.5,1.2)
        box(trim,-11.63,y,1.37,.64,.64,.1)
        ball(iron,-11.63,y,1.53,.145,.145,.145)
lamps=[]
def lantern(x,y,h):
    lamps.append((x,y,h))
    for z,r,t in [(.15,.202,.71),(.71,.136,.89),(.89,.064,h-.32),(h-.34,.15,h-.27)]:
        pole(iron,(x,y,z),(x,y,t),r)
    pole(lamp,(x,y,h-.27),(x,y,h+.18),.13,.205)
    pole(iron,(x,y,h+.18),(x,y,h+.37),.29,.04)
    for i in [-1,1]:
        pole(iron,(x+.125*i,y,h-.27),(x+.204*i,y,h+.18),.016)
for y in range(-15,320,19):
    lantern(-7.4,y,4.15)
    lantern(7.46,y+6,4.15)
for x,y in [(-7.27,19),(7.27,13)]:
    pole(iron,(x,y,0),(x,y,3.64),.075)
    box(yellow,x,y,3.22,.42,.3,1.12)
    box(iron,x,y-.16,3.22,.37,.025,1.07)
    for z in [2.91,3.22,3.53]:pole(iron,(x,y-.17,z),(x,y-.23,z),.13,n=16)
flush('Avenue')
# Plan d’eau et chemin de rive
box(grass,-145,155,-.22,266,470,.65)
box(grass,-11.9,155,.068,.27,470,.074)
ball(water,-38,55,.117,19,27,.013,n=96)
for j in range(185):
    a=j*2*pi/185
    x,y=-38+19*cos(a),55+27*sin(a)
    ball(R.choice([slate,stone]),x,y,.18,rand(.3,.96),rand(.42,1.1),rand(.14,.6),7,.31)
box(paving,-14.92,110,.11,3.58,298,.08)
box(paving,-40,16,.114,57,5.6,.083)
box(paving,-62,40,.11,4,48,.08)
box(paving,-61,61,.111,5,4.9,.08)
for y in range(24,128,16):lantern(-16.52,y,3.11)
for y in [32,44,55,77]:
    for j in range(5):box(wood,-13.21-j*.085,y,.61,.07,2.62,.07)
    for j in range(4):box(wood,-13.18,y,.7+.1*j,.08,2.62,.08)
    for s in [-1,1]:box(iron,-13.36,y+s, .4,.37,.07,.5)
# Pont arqué en pierre
for j in range(96):
    x=-62+j*.5
    h=lambda x: .175+3.1*max(0,1-((x+38)/24)**2)
    y=61
    z=h(x+.25)
    lo=.11+2.32*sqrt(max(0,1-((x+38)/10)**2))
    box(stone,x+.25,y,(z+lo)/2,.504,4.9,z-lo)
    for sign in [-1,1]:
        yy=y+sign*2.39
        box(trim,x+.25,yy,z-.12,.51,.36,.33)
        box(stone,x+.25,yy,z+.43,.13,.14,.86)
        pole(trim,(x,yy,h(x)+.84),(x+.5,yy,h(x+.5)+.84),.095)
        if j%12==0:box(stone,x,yy,z+.48,.44,.44,1.13)
flush('Parc')
# Immeubles de l'avenue : baies en retrait, balcons, corniches, portiques.
brick=[mat('Brique '+str(i),c,noise=6) for i,c in enumerate([(.43,.32,.23),(.3,.15,.092),(.34,.32,.29),(.32,.23,.17)])]
def window():
    return R.choice(warm) if R.random()<.39 else glass
for i in range(13):
    y0=(i if i<11 else i-13)*24
    floors=R.randrange(9,21)
    facade=R.choice([stone,*brick])
    box(facade,24.6,y0+12,floors*1.65,20,23.93,floors*3.3)
    for j in range(floors):
        z=j*3.3
        if j in [0,1,3,floors-1] or j%5==1:
            for a,r in [(0,.46),(.17,.28),(.27,.18)]:
                box(trim,14.55,y0+12,z+a,r*2,24,.135)
        for k in range(8):
            y=y0+1.5+3*k
            if j==0:
                box(iron,14.5,y,1.52,.32,2.78,2.98)
                box(R.choice(warm),14.32,y,1.6,.05,2.57,2.58)
                box(iron,14.2,y,1.6,.13,.09,2.74)
                box(trim,14.41,y-1.42,1.65,.69,.32,3.3)
                if k in [3,4] and i>0:
                    box(iron,13.07,y,3.08,3.67,3.02,.37)
                    box(lamp,13.1,y,2.88,2.7,.12,.02)
                    box(iron,11.38,y+(k-3.5)*2.6,1.5,.1,.1,3)
                continue
            box(slate,14.55,y,z+1.7,.21,1.78,2.35)
            box(window(),14.424,y,z+1.7,.05,1.52,2.18)
            box(trim,14.38,y,z+.51,.45,1.96,.14)
            box(iron,14.35,y,z+1.83,.08,1.55,.064)
            box(iron,14.36,y,z+1.7,.085,.057,2.18)
            if k%3==0 and i<4 and j<9:
                box(stone,14,y,z+.46,1.16,2.38,.16)
                box(iron,13.46,y,z+1.43,.045,2.35,.04)
                for q in range(14):box(iron,13.46,y-1.1+q*.17,z+.94,.028,.028,.99)
    box(trim,24.6,y0+12,floors*3.3,21.5,24,.59)
flush('Cinquième avenue')
# Skyline en plusieurs plans.
for i in range(82):
    x=rand(-754,10)
    y=rand(360,940)
    size=rand(24,46)
    h=rand(42,114)*y/610
    if i%7==0:h*=1.46
    if i==0:x,y,h,size=-151,530,121,22
    if i==1:x,y,h,size=-410,582,153,29
    wall=R.choice([slate,glass,*brick])
    for step in range(3):
        z=h*(1-.12*(2-step))
        w=size*(1-step*.19)
        box(wall,x,y,z/2,w,w,z)
        box(slate,x,y,z,w+.45,w+.45,.82)
        for j in range(int(h*(.5 if step==0 else .76+.12*(step-1))/3.75),int(z/3.75)):
            for k in range(int(w/3.22)):
                u=-w/2+1.8+k*3.22
                box(window(),x+u,y-w/2-.05,j*3.75,1.84,.17,2.16)
                box(window(),x+w/2+.05,y+u,j*3.75,.17,1.84,2.16)
        for k in range(int(w/4)):
            box(stone,x-w/2+k*4,y-w/2,z/2,.27,.39,z)
    if i%4==0:pole(iron,(x,y,h),(x,y,h+16),.34)
flush('Manhattan')
# Ramures instanciées. Les bouquets portent de vraies feuilles planes.
def tree(number):
    pole(bark,(0,0,0),(0,0,6),.32,.1)
    for j in range(14):
        a=j*2.39
        p=Vector((cos(a)*rand(1,3.5),sin(a)*rand(1,3.5),rand(4.5,8.9)))
        pole(bark,(0,0,rand(1.7,3.5)),p,.136,.04)
        for k in range(7):
            q=p+Vector((rand(-1.4,1.4),rand(-1.4,1.4),rand(-1.25,1.25)))
            pole(bark,p,q,.041,.016,5)
            ball(R.choice(leaf[:4]),*q,1.18,1.18,1.12,7,.38)
            for _ in range(72):
                d=Vector((rand(-1,1),rand(-1,1),rand(-1,1))).normalized()
                center=q+d*rand(.94,1.64)
                v=Vector((rand(-.16,.16),rand(-.12,.12),rand(-.07,.08)))
                u=d.cross(v)*.78
                poly(R.choice(leaf),[center+v,center+u,center-v,center-u],[(0,1,2,3)])
    return flush('Orme '+str(number))
trees=[tree(i) for i in range(4)]
for row in range(7):
    for j in range(34):
        x,y=-18-12*row+rand(-2,2),j*10+rand(-3,3)
        if row==1 and j==2:x,y=-26,24
        if y<20 or -62<x<-16 and 25<y<85:continue
        size=1.19 if row==1 and j==2 else rand(.72,1.82)
        if row==0:size*=.78
        if row==0 and y<70:continue
        angle=rand(0,6.28)
        for old in R.choice(trees):
            obj=bpy.data.objects.new('Orme',old.data)
            scene.collection.objects.link(obj)
            obj.location=(x,y,.11)
            obj.scale=(size,)*3
            obj.rotation_euler.z=angle
# Quelques ormes au premier plan, en laissant le passage et le pont dégagés.
for j,(x,y,size) in enumerate([(-21,6,.86),(-32,8,1.08),(-44,11,.81),(-54,24,.92),
                               (-24,-7,1.16),(-20,37,.55),(-19,66,.72),(-35,88,1)]):
    for old in trees[j%4]:
        obj=bpy.data.objects.new('Orme',old.data)
        scene.collection.objects.link(obj)
        obj.location=(x,y,.11)
        obj.scale=(size,)*3
        obj.rotation_euler.z=j*1.73
for old in sum(trees,[]):
    old.hide_render=True
    old.hide_set(True)
for j in range(95):
    x,y=-17.8,rand(23,84)
    t=rand(.39,.84)
    ball(R.choice(leaf),x,y,.42,t,t,t,7,.32)
flush('Haies')
def light(kind,pos,color):
    bpy.ops.object.light_add(type=kind,location=pos)
    src=bpy.context.object.data
    src.color=color
    return src
sun=light('SUN',(0,0,120),(1,.87,.7))
sun.angle=.12
bpy.context.object.rotation_euler=(.62,-.54,-.58)
bulbs=[]
for x,y,z in lamps:
    if y>140:continue
    pt=light('POINT',(x,y,z-.46),(1,.57,.24))
    pt.shadow_soft_size=.29
    bulbs.append(pt)
for y in range(-24,110,12):
    pt=light('POINT',(13.15,y,2.7),(1,.48,.21))
    pt.shadow_soft_size=1
    bulbs.append(pt)
# Projection et profondeur axiale identiques pour le rendu et le navigateur.
bpy.context.view_layer.update()
matrix=cam.matrix_world.to_3x3().transposed()
axes=[list(matrix[0]),list(-matrix[1]),list(-matrix[2])]
width,height=scene.render.resolution_x,scene.render.resolution_y
layout.update(width=width,height=height,orthoScale=cam.data.ortho_scale,origin=list(cam.location),
              right=axes[0],down=axes[1],forward=axes[2],lamps=lamps)
(root/'docs/odilon-prise.js').write_text('// Produit par blender/manhattan/scene.py, distances en mètres.\nexport const prise='+json.dumps(layout,indent=2)+';\n')
scene.view_layers[0].use_pass_z=True
scene.view_layers[0].use_pass_material_index=True
for i,key in enumerate([road,water,grass,*leaf,lamp,*warm],1):
    materials[key].pass_index=i
scene.use_nodes=True
nodes=scene.node_tree.nodes
links=scene.node_tree.links
rl=nodes.get('Render Layers')
depth=nodes.new('CompositorNodeOutputFile')
depth.base_path=str(out)
depth.format.file_format='OPEN_EXR'
depth.format.color_mode='RGB'
depth.format.color_depth='32'
depth.file_slots[0].path='depth'
links.new(rl.outputs['Depth'],depth.inputs[0])
mask=depth.file_slots.new('materials')
links.new(rl.outputs['IndexMA'],depth.inputs[1])
for mode in args:
    night=mode=='soir'
    sky.inputs[0].default_value=(.24,.32,.53,1) if night else (.67,.78,1,1)
    sky.inputs[1].default_value=.126 if night else .85
    sun.energy=0 if night else 2.45
    for p in bulbs:p.energy=94 if night else 0
    for control,value in emissions:control.default_value=value if night else .02
    materials[road].node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.21 if night else .61
    if mode in ('jour','modele'):
        for area in bpy.context.screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.clip_end=2500
                area.spaces.active.overlay.show_overlays=False
                area.spaces.active.shading.color_type='MATERIAL'
        for material in materials.values():
            material.diffuse_color=material.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value
        depth.base_path='//passes/'
        scene.render.filepath='//jour.png'
        bpy.ops.wm.save_as_mainfile(filepath=str(out/'Manhattan.blend'),compress=True,relative_remap=False)
        depth.base_path=str(out)
    if mode=='modele':continue
    if preview:scene.render.resolution_percentage=30
    if mode=='masques':
        # Les passes Z et IndexMA sont des mesures ponctuelles, sans filtrage.
        scene.cycles.samples=1
        scene.cycles.use_denoising=False
    scene.render.filepath=str(out/(mode+'.png'))
    bpy.ops.render.render(write_still=True)
    if mode in ('jour','masques'):
        import numpy as np
        def read(name):
            im=bpy.data.images.load(str(out/(name+'0001.exr')))
            w,h=im.size
            buf=np.empty((h,w,4),'f')
            im.pixels.foreach_get(buf.ravel())
            return buf[::-1,:,0].copy()
        # Centimètres, saturation au-delà de 655 m. La couche B désigne le matériau.
        d=np.clip(np.rint(read('depth')*100),0,65535).astype('uint16')
        np.stack([d>>8,d&255,read('materials')],axis=-1).astype('uint8').tofile(out/'relief.rgb')
