"""Reopen the saved file in a clean Blender process. No drivers or add-ons.

Recompute camera and skinning transforms, including active actor/prop changes.
The only external inputs to this check are test oracles. It does not repair
or relink anything in the file.
"""
from pathlib import Path
import bpy, math, sys, json, os, hashlib
import numpy as np
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
ROOT=Path(__file__).resolve().parents[1]
WEB_ASSETS=ROOT.parent/'docs/le-quartier/assets'
env=os.environ
sc=bpy.context.scene
def sha(f):return hashlib.sha256(Path(f).read_bytes()).hexdigest()
report=Path(env.get('ASSEMBLY_REPORT','review/06-browser/assembly.json'))
take=json.loads(report.read_text())
assert sha(bpy.data.filepath)==take['blend']['sha256']
data=bpy.data
assert not data.libraries,[(s.name,s.filepath) for s in data.libraries]
external=[]
for v in [*data.images,*data.fonts]:
    if getattr(v,'source','FILE')=='FILE' and v.filepath and v.filepath!='<builtin>' and not v.packed_file:
        external.append(v.filepath)
assert not external,external
for name in ('scene','calendar'):
    fn=name+'.json'
    assert json.loads(data.texts[fn].as_string())==json.loads((WEB_ASSETS/fn).read_text()),fn
    assert sha(WEB_ASSETS/fn)==take['book'][name],fn
scene=json.loads(data.texts['scene.json'].as_string())
assert sc['sceneManifestSHA256']==take['book']['scene']
c=scene['camera']
actor_index=json.loads(Path(env.get('CAST_INDEX',WEB_ASSETS/'actors.json')).read_text())
rig_defs={m['key']:m['rig'] for m in actor_index['meshes'] if 'rig' in m}
assert take['book']['cast']==actor_index['sha256']
assert sc.unit_settings.scale_length==1
assert sc.camera.data.type=='ORTHO' and abs(sc.camera.data.ortho_scale-c['width'])<.00001
assert sc.render.resolution_percentage==100 and (sc.render.resolution_x,sc.render.resolution_y)==(3840,2160)
assert sc.render.engine=='CYCLES'
assert sc.render.fps==take['book']['fps']
assert sc.frame_start==1 and sc.frame_end==1+take['book']['stride']*(take['book']['count']-1)
def error(M,E):
    return float(np.max(np.abs(np.asarray(M)-np.asarray(E))))
def camera():
    assert error(sc.camera.matrix_world,c['world'])<.00004
    a=world_to_camera_view(sc,sc.camera,Vector((0.,0.,0.)))
    b=world_to_camera_view(sc,sc.camera,Vector((.65,-.65,12.5)))
    marks=[[q.x*1280,(1-q.y)*720] for q in (a,b)]
    assert error(marks,[[576.,439.],[602.,150.31]])<.12,marks
    return marks
guides={o['id']:o for o in data.collections['09 · Circulations (hors rendu)'].all_objects if o.get('id')}
assert set(guides)==set(scene['routes'])
for name,o in guides.items():
    pts=[list((o.matrix_world@Vector(pt.co[:3]))[:]) for pt in o.data.splines[0].points]
    assert error(pts,scene['routes'][name]['points'])<.00001 and o.hide_render,name
shower=take['atmosphere']['rain']
drops=data.objects[shower['object']]
assert len(drops.data.vertices)==shower['count']*6
assert (not drops.hide_render)==shower['active'] and (not drops.hide_viewport)==shower['active']
survey=data.images['Pluie · hauteur en m · toits et arbres']
assert survey.packed_file and list(survey.size)==[1536,1536]
# Metres survive the trip through the packed EXR, including buildings >1 m.
def rain_field(x,y,k=0):
    return survey.pixels[4*(int((x+46)*1536/89)+1536*int((y+46)*1536/89))+k]
assert 3.92<rain_field(-.172,-.172)<4.1 and -.18<rain_field(1.85,-10.25)<-.05
def rainfall(ref,dg):
    if not shower['active']:return None
    m=drops.evaluated_get(dg).data
    n=len(m.vertices)
    assert 0<n<len(drops.data.vertices) and n%6==0
    def vec(src,prop):
        ret=np.empty((n,3),dtype='f')
        src.foreach_get(prop,ret.ravel())
        return ret[::6].astype(float)
    start=vec(m.attributes['Départ'].data,'vector')
    speed=vec(m.attributes['Vitesse'].data,'vector')
    t=(ref['ms']-take['book']['start'])*.001
    positions=np.empty((n,3),dtype='f')
    m.vertices.foreach_get('co',positions.ravel())
    centre=positions.reshape(-1,6,3).mean(axis=1)
    size=[89.,89.,21.]
    expected=np.mod(start+t*speed,1.)*size-[46.,46.,.022]
    err=error(np.mod((centre-expected)+np.array(size)*.5,size),np.array(size)*.5)
    assert err<.00015,err
    return dict(inAir=n//6,intercepted=shower['count']-n//6,travelErrorM=err)
def lighting_check(ref):
    circuits=take['atmosphere'].get('circuits',{})
    if not circuits:return {}
    shops=('bakery','florist','market','cafe')
    assert all(circuits['shops'][s] for s in shops)
    assert circuits['lights']['local']==32 and circuits['lights']['voisin']>60
    assert len(set(circuits['tv']))>=4
    def expected(ob):
        kind=ob['circuit'];key=ob['channel']
        if kind=='local':return ref['rooms'][int(key)]
        if kind=='commerce':return ref['shops'][shops.index(key)]
        if kind=='rue':return ref['lamp']
        return None
    worst=checked=0
    for ob in sc.objects:
        if ob.type!='LIGHT' or 'circuit' not in ob.data:continue
        L=ob.data
        level=expected(L)
        if level is None:continue
        checked+=1
        e=abs(L.energy/L['designPowerW']-level)
        worst=max(worst,e)
    for name in circuits['sources']:
        op=data.materials[name]
        value=op.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value
        level=expected(op)
        if level is not None and op['designEmission']>1.e-7:
            checked+=1
            worst=max(worst,abs(value/op['designEmission']-level))
    assert checked>80 and worst<.00005,(checked,worst)
    return dict(compared=checked,maxDimmerError=worst)
def weather_check(ref):
    # Evaluate actual modifier output with script auto-run disabled. Tests
    # include a canopy and the hem of a sheer as well as the sun and sky.
    air=ref['air']
    t=air['t'];breeze=air['gust']
    s=data.objects[take['atmosphere']['sun']]
    ray=s.matrix_world.to_quaternion()@Vector((0,0,1))
    sunError=error(ray,ref['sun'])
    solarFlux=s.data.energy*np.asarray(s.data.color)
    reference=s.data['designPowerW']*np.array(s.data['designColour'])*air['key']
    fluxError=error(solarFlux,reference)
    sky=sc.world.node_tree.nodes.get('Background').inputs[0].default_value
    skyError=error(sky[:3],np.array([.636,.758,1])*air['sky'])
    assert max(sunError,fluxError,skyError)<.00001,(sunError,fluxError,skyError)
    dg=bpy.context.evaluated_depsgraph_get()
    def probe(ob,sample):
        m=ob.evaluated_get(dg).data
        assert len(m.vertices)==len(ob.data.vertices),ob
        return np.array([ob.data.vertices[int(i)].co[:] for i in sample]),np.array([m.vertices[int(i)].co[:] for i in sample])
    crown=next(o for o in sc.objects if o.get('treeID')==17 and o.get('crown'))
    if 'retainedLeaves' in crown and not crown.hide_render:
        assert len(crown.evaluated_get(dg).data.vertices)==22*crown['retainedLeaves']
    tree=crown
    if tree.hide_render or any(m.type=='MASK' for m in tree.modifiers):
        tree=next(o for o in sc.objects if o.get('treeID')==17 and not o.get('crown'))
    assert next(m for m in tree.modifiers if m.type=='NODES').node_group
    pos,out=probe(tree,np.linspace(0,len(tree.data.vertices)-1,97,dtype=int))
    delta=pos+np.asarray(tree.matrix_world.translation)-np.array(c['aim'])
    x,y=[np.dot(delta,c[k]) for k in ('right','up')]
    px=57*(.5+x/(c['width']*1.25));py=49*(.5-y/(c['height']*1.25))
    beat=.74+.25*np.sin(.193*px+.704*t)+.21*np.sin(1.135*t+py)
    dx=.66*np.sin(t*1.22+py)+.29*np.sin(px*.7+2.14*t)+.21*np.sin(py*4.4-t*3.2)
    dy=.21*np.sin(1.63*t+px)+.31*np.cos(1.741*t+py)+.17*np.sin(px*3.6+3.46*t)
    weight=np.clip(pos[:,2]*1.281/crown['heightMetres']-.116,0.,1.)**2
    strength=beat*weight*breeze*c['width']*1.25/1600
    offset=(np.outer(dx*strength,-np.array(c['right'])+.24*np.array(c['back']))+
            np.outer(dy*strength,np.array(c['up'])+.19*np.array(c['back'])))
    actual=out-pos
    treeError=error(actual,offset)
    cloth=next(o for o in sc.objects if o.get('dynamic')=='wind')
    pos,out=probe(cloth,np.linspace(0,len(cloth.data.vertices)-1,79,dtype=int))
    fold=pos+np.array(cloth.matrix_world.translation)
    p=fold@np.array([2.31,1.744,.71])
    d=.015*breeze*np.clip(1.-pos[:,2]*(4096./10060.),0.,1.)**2*(np.sin(p+2.5*t)+.28*np.cos(fold[:,2]*6.92+.67*t))
    clothError=error(out-pos,np.outer(d,[0,1,0]))
    assert max(treeError,clothError)<.00035,(treeError,clothError,tree.name,cloth.name)
    return dict(fixtures=lighting_check(ref),shower=rainfall(ref,dg),sunError=sunError,solarFluxError=fluxError,skyError=skyError,treeErrorM=treeError,
        hemErrorM=clothError,treeTravelMM=round(1000*float(np.linalg.norm(actual,axis=1).max()),4),
        hemTravelMM=round(1000*float(np.max(np.abs(d))),4))
checks=[]
with Path(env.get('PACKETS','work/take.jsonl')).open() as f:
    book=json.loads(next(f))
    assert book['count']==take['book']['count']
    sample=set(round((book['count']-1)*j/8) for j in range(9))
    for j,row in enumerate(f):
        if j not in sample:continue
        ref=json.loads(row)
        sc.frame_set(ref['frame'])
        bpy.context.view_layer.update()
        marks=camera()
        active={r['track']:r for r in ref['records']}
        actual={k for k,(o,r) in take['tracks'].items() if not data.objects[o].hide_render}
        assert actual==set(active),(actual^set(active),sc.frame_current)
        worst=(0.,'','')
        tested=0
        for key,rec in active.items():
            objname,rig=take['tracks'][key]
            obj=data.objects[objname];ob=data.objects[rig]
            assert obj.parent==ob and any(m.type=='ARMATURE' and m.object==ob for m in obj.modifiers),key
            names=rig_defs[rec['key']]['joints']
            for i,name in enumerate(names):
                pb=ob.pose.bones[name]
                skin=ob.matrix_world@pb.matrix@pb.bone.matrix_local.inverted()
                refPose=rec['pose'][i if len(rec['pose'])>1 else 0]
                delta=error(np.array(skin)[:3].ravel(),refPose)
                tested+=1
                worst=max(worst,(delta,key,name))
        assert worst[0]<.000155,worst
        elements={name:M for name,M in ref['motion']}
        seen={k for k in book['names'] if not data.objects[k].hide_render}
        assert set(elements)==seen,(set(elements)^seen,sc.frame_current)
        architecture=max((error(np.array(data.objects[k].matrix_world)[:3].ravel(),M),k) for k,M in elements.items())
        assert architecture[0]<.000155,architecture
        checks.append(dict(frame=sc.frame_current,tracks=len(active),bones=tested,architecture=len(seen),maxPose=worst,maxPlacement=architecture,air=weather_check(ref)))
assert len(checks)==len(sample)
result=dict(blender=bpy.app.version_string,sha256=take['blend']['sha256'],collections=len(data.collections),
    routes=len(guides),external=external,packedFonts=sum(1 for f in data.fonts if f.packed_file),packedImages=sum(1 for i in data.images if i.packed_file),
    cameraMarks=marks,checks=checks)
report.with_name('reopen.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
print('Reopen',len(checks),'frames',sum(r['bones'] for r in checks),'bone transforms',
    'max',max(r['maxPose'][0] for r in checks),'unpacked',len(external),flush=True)

