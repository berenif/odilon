"""Link the cast, create an actor and pose it from a web pose packet.

Poses are arrays of 3x4 world transforms, indexed in armature order. Each
matrix transforms a rest vertex, including its world position and yaw. A
regular pose-bone local transform preserves editability and keyframes.
"""
from pathlib import Path
import bpy,json,os
from mathutils import Matrix
from geom import collection
from plan import ROOT
from actors import LIBRARY

def matrix(rows):
    return Matrix([rows[:4],rows[4:8],rows[8:12],[0,0,0,1]])

def models(scene=None):
    if not bpy.data.collections.get(LIBRARY):
        with bpy.data.libraries.load(str(ROOT/os.environ.get('CAST_SCENE','build/Population.blend')),link=False) as (source,destination):
            assert LIBRARY in source.collections
            destination.collections=[LIBRARY]
        lib=destination.collections[0]
        if scene:scene.collection.children.link(lib)
        lib.hide_render=True;lib.hide_viewport=True
    return {o['assetKey']:o for o in bpy.data.objects if o.type=='MESH' and o.get('actorDefinition')}

def instantiate(source,key,path,name,overrides=None):
    rest=source[key]
    obj=rest.copy()
    rig=rest.parent.copy()
    col=collection(path)
    col.objects.link(obj)
    col.objects.link(rig)
    obj.name=name
    rig.name='Mouvement · '+name
    obj.parent=rig
    for modifier in obj.modifiers:
        if modifier.type=='ARMATURE':modifier.object=rig
    for ob in (obj,rig):
        ob['asset']=False
        ob.hide_viewport=False
        ob.hide_render=False
        ob['assetKey']=key
    del obj['actorDefinition']
    if overrides:
        for i,slot in enumerate(obj.material_slots):
            m=slot.material
            if not m:continue
            n=m.get('swatch',0)
            if not n or n>=len(overrides) or not overrides[n]:continue
            color=overrides[n]
            def srgb(v):return 12.92*v if v<.0031308 else 1.055*v**(1/2.4)-.055
            strength=color[3] if len(color)>3 else 1.
            rgb=[srgb(m.diffuse_color[k])*(1.-strength)+color[k]*strength for k in range(3)]
            c=tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb)+(1.,)
            slot.link='OBJECT'
            slot.material=m.copy()
            slot.material.diffuse_color=c
            if slot.material.use_nodes:
                for node in slot.material.node_tree.nodes:
                    if node.type=='BSDF_PRINCIPLED':node.inputs['Base Color'].default_value=c
                    if node.type=='MIX_RGB':node.inputs[1].default_value=c
    rig.show_in_front=False
    rig.hide_set(True)
    d=json.loads(rest['actorDefinition'])
    return obj,rig,d

def apply(instance,packet,frame=None):
    obj,rig,d=instance
    transforms=packet.get('pose') or [packet['matrix']]
    if len(transforms)==1:transforms=transforms*len(d['joints'])
    if len(d['joints'])!=len(transforms):raise ValueError((obj.name,len(transforms),len(d['joints'])))
    world=dict(zip(d['joints'],map(matrix,transforms)))
    rig.rotation_mode='QUATERNION'
    old=rig.rotation_quaternion.copy()
    rig.matrix_world=world['Root']
    if old.dot(rig.rotation_quaternion)<0:rig.rotation_quaternion.negate()
    def key(o):
        if frame is not None:
            for field in ('location','rotation_quaternion','scale'):
                o.keyframe_insert(data_path=field,frame=frame,group=o.name)
    key(rig)
    for name in d['joints']:
        pb=rig.pose.bones[name]
        pb.rotation_mode='QUATERNION'
        rest=pb.bone.matrix_local
        relative=world[d['parents'].get(name,'Root')].inverted_safe()@world[name]
        last=pb.rotation_quaternion.copy()
        pb.matrix_basis=rest.inverted_safe()@relative@rest
        if last.dot(pb.rotation_quaternion)<0:pb.rotation_quaternion.negate()
        key(pb)
    return world

def validate(rig,world):
    err=0
    for name,expected in world.items():
        bone=rig.pose.bones[name]
        actual=rig.matrix_world@bone.matrix@bone.bone.matrix_local.inverted()
        err=max(err,max(abs(a-b) for ra,rb in zip(expected,actual) for a,b in zip(ra,rb)))
    return err

def study():
    data=json.loads(Path(os.environ['POSES']).read_text())
    source=models()
    checks=[]
    for i,record in enumerate(data['parts']):
        k=record['key']
        instance=instantiate(source,k,'Silhouettes',k+' • '+str(i+1),record.get('palette'))
        checks.append((instance[1],apply(instance,record)))
    bpy.context.view_layer.update()
    errors=[(r.name,validate(r,w)) for r,w in checks]
    print('Pose matrix error',max(errors,key=lambda e:e[1]),flush=True)
    assert max(n for k,n in errors)<.00015
    return data['aim'],data['eye'],data['width']

