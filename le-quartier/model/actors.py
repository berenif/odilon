"""Shared metre-space skeletons. Blender and WebGL read the same bind pose.

The armature heads are stored in the visible garment's own coordinates.
Bone roll is immaterial to the exchange, which uses rest-to-current matrices.
The free root is at pavement height, with +X forward and +Y to the left.
"""
import json,os
from mathutils import Matrix,Vector
import bpy
from geom import collection
from atelier import common_paints,sign
from wardrobe import character,COSTUMES,child_shape
from habits import carried
import canopy
from mobility import bicycle,scooter,CHAIN,STEER,handhold,PEDAL
from vehicles import Car
from company import stroller,leash
from spaniel import dog
from lanes import FLEET

LIBRARY='09 · Atelier des habitants'
def sole_profile(ob):
    # Lower convex chain in the sagittal plane, including stitching and heels.
    # A pitch only changes the supporting point on this chain. Keeping it on
    # the rig avoids an arbitrary pivot offset for every different shoe.
    idx=ob.vertex_groups['Foot.L'].index
    points=sorted(set((round(v.co.x,6),round(v.co.z,6)) for v in ob.data.vertices
       if v.co.z<.061 and v.co.y>0 and any(g.group==idx and g.weight>.8 for g in v.groups)))
    hull=[]
    for p in points:
        while len(hull)>1:
            a,b=hull[-2:]
            if (b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]):break
            hull.pop()
        hull.append(p)
    if len(hull)<3:raise ValueError((ob.name,'Incomplete shoe contact',hull))
    return hull
ITEMS=('paper','marketBag','flowers','journal','watering','tray','box','book','phone',
    'cup','loaf','fruit','stems','bottle','teaTowel','brush','knife','pour')
CARS=('saloon','compact','estate','van')
SIDES=(1,-1)
def costume(k):
    return 'Habitants' if k in COSTUMES else 'Rue' if k in CARS+('cycle','scooter','stroller') else 'Compagnons' if k in ('dog','leash') else 'Accessoires'
def pathof(k):
    return LIBRARY+'/'+costume(k)+'/'+k.capitalize()+' · modèle'
def create(k):
    path=pathof(k)
    piv={'Root':[0.,0.,0.]}
    end={'Root':[.14,0,0]}
    parent={}
    attributes={}
    def bone(name,p,q=None,par='Root'):
        piv[name]=list(p)
        end[name]=list(q) if q is not None else [p[0],p[1],p[2]+.086]
        parent[name]=par
    def axle(k,p,r=.1,par='Root'):
        bone(k,p,(p[0],p[1]+r,p[2]),par)
    if k in COSTUMES:
        ob,w=character(k,path)
        attributes['sole']=sole_profile(ob)
        for tag in ('cut','scale','bag','child','older','female','shoe','variant','shoulder','shorts','curl','both'):
            if tag in w:attributes[tag]=w[tag]
        from grasp import flexible,flexion
        if flexible(w):attributes['grasp']={}
        bone('Hips',(0,0,.988),(0,0,1.116))
        bone('Chest',(0,0,1.116),(0,0,1.546),'Hips')
        bone('Head',(0,0,1.546),(0,0,1.782),'Chest')
        for s in SIDES:
            t=sign(s)
            h=(0,.096*s,.988);j=(0,h[1],.533);a=(0,h[1],.088)
            u=(0,s*w['shoulder'],1.473);e=(0,u[1],1.152);v=(0,u[1]+.005*s,.89)
            bone('Thigh'+t,h,j,'Hips')
            bone('Shin'+t,j,a,'Thigh'+t)
            bone('Foot'+t,a,(.169,h[1],.049),'Shin'+t)
            bone('Upper'+t,u,e,'Chest')
            bone('Lower'+t,e,v,'Upper'+t)
            bone('Hand'+t,v,(0,v[1]-.03*s,.761),'Lower'+t)
            if w.get('rolled'):
                assert flexible(w)
                bone('Radius'+t,e,v,'Lower'+t)
                bone('Carpal'+t,v,(0,v[1],.858),'Radius'+t)
            if flexible(w):
                for part,base,goal,angles in flexion(w,s,v):
                    x,y,z=base
                    bone(part,base,(x,y-.012*s,z-.016),'Hand'+t)
                    attributes['grasp'][part]=[goal,angles]
            if ob.vertex_groups.get('Tail'+t):
                bone('Tail'+t,(0,h[1],.991),(0,h[1],.727),'Hips')
        if w.get('cut')=='trench':
            from garments import TRENCH
            for i,z in enumerate(TRENCH[:-1]):
                bone('Ring'+str(i),(0.,0.,z),(0.,0.,z+.066),'Hips')
        if w.get('bag')=='handbag':
            grip=(.006,-w['shoulder']+.022,.792)
            bone('Bag.R',grip,(grip[0],grip[1],.521),'Hand.R')
        if w.get('child'):
            for table in (piv,end):
                for i,p in table.items():table[i]=child_shape([p])[0].tolist()
    elif k in CARS:
        car=Car(k);ob=car.build(path)
        jamb=min(car.xf0-.069,car.L-car.R-.124)
        attributes.update(innerGrip=[(jamb+car.split)*.5-.024,car.W-.155,car.bot+.436])
        attributes.update(wheelbase=car.L,radius=car.R,track=car.track,width=car.W*2,front=car.B,rear=car.A)
        for s in SIDES:
            axle('Rear'+sign(s),(0,car.track*s,car.R))
            axle('Front'+sign(s),(car.L,car.track*s,car.R))
        if car.van:
            c=car.cargo
            attributes.update(cargo=c)
            bone('Cargo.Sled',c['sled'])
            for j in range(c['count']):
                p=(c['x'],0.,c['base']+c['pitch']*(j+.5))
                bone(f'Roll.{j:02}',p,(p[0],.13,p[2]))
        deck=.553 if car.van else .331
        bone('DriverDoor',(car.xf0-.068,car.W*.941,car.bot+.2),(car.xf0-.068,car.W*.941,car.bot+.701))
        bone('DriverBody',(car.front+.036,car.W*.431,deck+.267),(car.front-.017,car.W*.431,deck+.805))
        bone('Driver',(car.front-.017,car.W*.431,deck+.805),(car.front-.017,car.W*.431,deck+1.031),'DriverBody')
    elif k in ('cycle','scooter'):
        ob=bicycle(path) if k=='cycle' else scooter(path)
        axle_x=FLEET[k]['wheelbase'];R=FLEET[k]['radius']
        attributes.update(radius=R,wheelbase=axle_x)
        axle('Rear',(0,0,R))
        if k=='cycle':
            attributes.update(saddle=[.233,0,.972],**handhold('cycle',.253))
            bone('Steer',STEER,(.803,0,.991))
            axle('Crank',CHAIN,.122)
            for s in SIDES:axle('Pedal'+sign(s),(.43+s*PEDAL,.129*s,.287),.047,'Crank')
        else:
            attributes.update(saddle=[.416,0,.8],**handhold('scooter',.31))
            bone('Steer',(1.083,0,.941),(1.028,0,1.118))
        axle('Front',(axle_x,0,R),.115,'Steer')
    elif k=='stroller':
        ob=stroller(path)
        attributes.update(wheelbase=.63,grip=[-.346,.22,1.016])
        for s in SIDES:
            axle('Rear'+sign(s),(0,.273*s,.139))
            axle('Front'+sign(s),(.63,.273*s,.094))
    elif k=='dog':
        ob=dog(path)
        bone('Muzzle',(.225,0,.49),(.372,0,.506))
        bone('Tail',(-.196,0,.396),(-.318,0,.46))
        for s in SIDES:
            for name,x,dx in (('Hind',-.151,.05),('Front',.151,-.022)):
                tag=name+sign(s)
                knee=(x+dx,.075*s,.18)
                bone(tag,(x,.075*s,.321),knee)
                bone('Paw'+tag,knee,(x,.075*s,.025),tag)
    elif k=='leash':
        ob=leash(path)
        for i in range(9):bone('K'+str(i),(i/8,0,0),((i+1)/8,0,0))
    elif k=='canopy':
        ob=canopy.umbrella(path)
        canopy.bind(bone)
        attributes.update(spine=canopy.SEGMENTS,runner=canopy.OPEN)
    else:
        ob=carried(k,path)
        if k=='pour':
            for i in range(12):bone('Drop'+str(i),(0,0,0),(0,0,-.013))
    names=list(piv)
    missing=set(g.name for g in ob.vertex_groups)-set(names)
    if missing:raise ValueError((k,missing))
    definition=dict(key=k,joints=names,pivots=piv,tips=end,parents=parent,category=costume(k),**attributes)
    ob['actorDefinition']=json.dumps(definition,ensure_ascii=False)
    return ob,definition

def skeleton(ob,definition,place=None):
    k=definition['key']
    data=bpy.data.armatures.new('Articulation · '+k)
    data.display_type='OCTAHEDRAL'
    rig=bpy.data.objects.new('Pose · '+k,data)
    col=place or ob.users_collection[0]
    col.objects.link(rig)
    rig['dynamic']=ob['dynamic']
    rig['assetKey']=k
    rig['asset']=True
    rig.show_in_front=False
    layer=bpy.context.view_layer
    layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name in definition['joints']:
        b=data.edit_bones.new(name)
        b.head=definition['pivots'][name]
        b.tail=definition['tips'][name]
        if name in definition['parents']:
            b.parent=data.edit_bones[definition['parents'][name]]
            b.use_connect=False
        b.use_deform=True
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.parent=rig
    mod=ob.modifiers.new('Armature · peau et vêtements','ARMATURE')
    mod.object=rig
    mod.use_deform_preserve_volume=False
    mod.use_vertex_groups=True
    mod.use_bone_envelopes=False
    rig.hide_set(True)
    return rig

def build():
    common_paints()
    defaultKeys=tuple(COSTUMES)+CARS+('cycle','scooter','canopy','stroller','dog','leash')+ITEMS
    only=os.environ.get('CAST')
    keys=only.split(',') if only else defaultKeys
    things={}
    for i,k in enumerate(keys):
        ob,d=create(k)
        things[k]=(ob,d)
        print('Atelier',i+1,len(keys),k,len(ob.data.vertices),len(d['joints']),flush=True)
    for k,(ob,d) in things.items():
        skeleton(ob,d)
    bpy.context.view_layer.objects.active=None
    lib=collection(LIBRARY)
    lib.hide_render=True
    lib.hide_viewport=True
    return things

