"""Make one self-contained, editable Blender scene from street and population.

The browser and this importer use the same metre-space pose packet. Reuse
the mesh library for each character, create a private armature object and
write standard Blender animation curves. No drivers, handlers or add-ons
are needed when reopening the saved file.
"""
import os,sys,json,time,hashlib
from pathlib import Path
from collections import defaultdict
import bpy
import numpy as np
from mathutils import Matrix
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'model'))
import geom,posing,routes_blender,breeze,daytime,rain,practicals
from plan import camera,WEB_ASSETS
env=os.environ
sc=geom.SC=bpy.context.scene
start=time.monotonic()
def log(*args):print('Take %6.1f'%(time.monotonic()-start),*args,flush=True)
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
dest=Path(env.get('OUT','build/Le-Quartier.blend')).absolute()
packet=Path(env.get('PACKETS','work/take.jsonl'))
with open(packet) as f:
    book=json.loads(next(f))
    assert book['schema']=='fr.le-quartier.take'
    for k in ('scene','calendar'):assert book[k]==digest(WEB_ASSETS/(k+'.json')),k
    assert book['cast']==json.loads(Path(env.get('CAST_INDEX',WEB_ASSETS/'actors.json')).read_text())['sha256']
    assert book['extras']==json.loads(Path(env.get('ELEMENT_INDEX',WEB_ASSETS/'elements.json')).read_text())['sha256']
    frames=[json.loads(line) for line in f]
assert len(frames)==book['count'] and frames[0]['frame']==1
fps=book['fps'];last=frames[-1]['frame'];stride=book['stride']
times=[q['frame'] for q in frames]
log('UTC',book['utc'],'frames',last,'FPS',fps,'samples',len(frames))
n_guides=routes_blender.reconcile(json.loads((WEB_ASSETS/'scene.json').read_text())['routes'])
log('Embedded routes',n_guides)

def curve(action,group,field,idx,keys,constant=False):
    fc=action.fcurves.new(data_path=field,index=idx,action_group=group)
    fc.keyframe_points.add(len(keys))
    fc.keyframe_points.foreach_set('co',np.asarray(keys,dtype='f').ravel())
    interpolation='CONSTANT' if constant else 'LINEAR'
    code=bpy.types.Keyframe.bl_rna.properties['interpolation'].enum_items[interpolation].value
    fc.keyframe_points.foreach_set('interpolation',np.full(len(keys),code,dtype=np.int32))
    fc.update()
    return len(keys)

counter={'channels':0,'keys':0}
def add(ob,group,field,idx,keys,constant=False):
    if not ob.animation_data:ob.animation_data_create()
    if not ob.animation_data.action:ob.animation_data.action=bpy.data.actions.new('Paris · '+ob.name)
    counter['keys']+=curve(ob.animation_data.action,group,field,idx,keys,constant)
    counter['channels']+=1

def visibility(ob,seen):
    visible=set(seen)
    state=None;keys=[]
    for f in times:
        hidden=f not in visible
        if hidden!=state:keys.append((f,int(hidden)))
        state=hidden
    for name in ['hide_render','hide_viewport']:
        setattr(ob,name,bool(keys[0][1]))
        if len(keys)>1:add(ob,'Présence',name,0,keys,True)

def motion(ob,bone,poses):
    # Decompose bind-relative matrices and keep quaternion signs continuous.
    # Avoid keying redundant translation and scale on hundreds of joints.
    rows=[];prev=None
    for t,M in poses:
        p,r,s=M.decompose()
        r.normalize()
        if prev is not None and r.dot(prev)<0:r.negate()
        rows.append((t,*p,*r,*s));prev=r
    a=np.float64(rows)
    target=ob.pose.bones[bone] if bone else ob
    group=bone or 'Placement'
    target.rotation_mode='QUATERNION'
    for field,index,size in (('location',1,3),('rotation_quaternion',4,4),('scale',8,3)):
        data=a[:,index:index+size]
        setattr(target,field,tuple(data[0]))
        path=target.path_from_id(field) if bone else field
        for j in range(size):
            v=data[:,j]
            delta=np.abs(np.diff(v))
            threshold=5e-6 if field!='rotation_quaternion' else 1.7e-6
            if not np.any(delta>threshold):continue
            keep=np.ones(len(v),bool)
            if len(v)>2:keep[1:-1]=(delta[:-1]>threshold*.05)|(delta[1:]>threshold*.05)
            add(ob,group,path,j,np.column_stack((a[keep,0],v[keep])))

def matrices(d,record):
    p=record['pose']
    if len(p)==1:p=p*len(d['joints'])
    if len(p)!=len(d['joints']):raise ValueError((d['key'],len(p)))
    return {k:posing.matrix(row) for k,row in zip(d['joints'],p)}

def rig_animation(rig,d,tracks):
    poses=[(f,matrices(d,v)) for f,v in tracks]
    motion(rig,None,[(f,m['Root']) for f,m in poses])
    for name in d['joints']:
        if name=='Root':continue
        parent=d['parents'].get(name,'Root')
        rest=rig.data.bones[name].matrix_local
        inv=rest.inverted_safe()
        motion(rig,name,[(f,inv@m[parent].inverted_safe()@m[name]@rest) for f,m in poses])
    return poses

actors=defaultdict(list)
architecture={name:[] for name in book['names']}
for q in frames:
    for record in q['records']:actors[record['track']].append((q['frame'],record))
    for name,M in q['motion']:architecture[name].append((q['frame'],posing.matrix(M)))
for name,rows in architecture.items():
    obj=bpy.data.objects.get(name)
    if obj is None:raise KeyError(name)
    visibility(obj,[f for f,m in rows])
    if rows:motion(obj,None,rows)
circuits=practicals.bake(sc,frames,add)
log('Practical lights',circuits['lights'])
air=dict(sun=daytime.bake(sc,frames,add),trees=breeze.canopies(sc,frames,add),curtains=breeze.linen(sc,frames,add))
air.update(rain=rain.drops(frames,add),wet=rain.surface_water(frames,add))
air.update(circuits=circuits,season=daytime.season(sc,frames),fog=daytime.brume(frames,add))
log('Animated architectural components',len(architecture),air)
source=posing.models(sc)
lookup={}
validate_at={times[0],times[len(times)//2],times[-1]}
checks=defaultdict(list)
families={'driver':'Véhicules','rider':'Deux-roues','prop':'Accessoires','resident':'Appartements',
          'guest':'Terrasse','staff':'Commerces','customer':'Clients','walker':'Passants',
          'dog':'Chiens','stroller':'Poussettes','leash':'Accessoires','child':'Familles'}
for i,(track,rows) in enumerate(actors.items()):
    a=rows[0][1];k=a['key'];role=a['role']
    group='07 · Vie quotidienne/'+families.get(role,'Passants')
    title='%02d · %s'%(i+1,source[k].name)
    obj,rig,d=posing.instantiate(source,k,group,title,a.get('palette'))
    obj['trip']=a['owner'];obj['role']=role;obj['track']=track
    rig['track']=track
    lookup[track]=[obj.name,rig.name]
    samples=rig_animation(rig,d,rows)
    visibility(obj,[f for f,m in samples])
    for f,world in samples:
        if f in validate_at:checks[f].append((rig,world))
    if (i+1)%12==0:log('Armatures',i+1,'of',len(actors))
log('Keyed',counter)
sc.frame_start=1;sc.frame_end=max(1,last)
sc.render.fps=fps;sc.render.fps_base=1.
sc.sync_mode='FRAME_DROP'
sc.render.resolution_x=3840;sc.render.resolution_y=2160
sc.render.resolution_percentage=100
sc.cycles.samples=64;sc.cycles.use_denoising=False
sc.render.filepath='//Le-Quartier'
sc.render.image_settings.file_format='OPEN_EXR_MULTILAYER'
sc.render.image_settings.color_depth='32'
sc.render.image_settings.exr_codec='ZIP'
sc['timelineStartUTC']=book['utc']
sc['timelineWeather']=book['weather']
sc['timelineFPS']=fps
sc['timelineSeed']=book['seed']
sc['timelinePoseStep']=stride
sc['sceneManifestSHA256']=book['scene']
for f,label in [(1,'Au coin de la rue'),(1+round(2.84*fps),'Le vélo cède le passage'),(1+round(9.95*fps),'Le trottoir'),(1+round(14.36*fps),'Reprise')]:
    if f<=last and book['utc'].startswith('2026-06-17T10:42:00'):sc.timeline_markers.new(label,frame=f)
for name in ['scene.json','calendar.json']:
    t=bpy.data.texts.new(name);t.write((WEB_ASSETS/name).read_text())
notice=bpy.data.texts.new('Le Quartier · Read me')
notice.write(f"""LE QUARTIER   /   PARIS IXᵉ

An invented street. One Blender unit equals one metre.
Frame 1 is the locked comparison camera at {book['paris']['time']} Europe/Paris on {book['paris']['date']}.
The next {book['duration']:g} seconds use the same keyed gestures and routes as the browser.
The view contains real geometry. The reference image is absent from the model.

07 · Vie quotidienne holds the active figures and their rigs.
Unhide an armature with its eye in the Outliner before editing its pose.
09 · Atelier des habitants holds the reusable rest meshes and skeletons.
Lights retain designPowerW. Camera settings, individual homes and paths are in scene.json.
Edit the breeze in Tilleuls · branche et feuillage. Each voile has four shape keys.
The sun, sky and lamp cues follow the same clock as the inhabitants.
Averse in Conditions holds the rain volume. It is hidden on dry days.
The scene includes all textures and fonts. It requires no drivers or auto-run.
See README.md for rendering, external guided denoising and the two web builds.
""")
bpy.context.view_layer.objects.active=None
maximum=0.;review=[]
for frame in sorted(validate_at):
    sc.frame_set(frame)
    bpy.context.view_layer.update()
    errors=[(posing.validate(rig,world),rig.name) for rig,world in checks[frame]]
    maximum=max(maximum,max((x for x,name in errors),default=0))
    review.append(dict(frame=frame,rigs=len(errors),worst=max(errors,default=(0,'-'))))
    log('Armature comparison',review[-1])
if maximum>.000155:raise ValueError(('Bind to pose drift',maximum))
sc.frame_set(1)
bpy.context.view_layer.update()
for area in (a for screen in bpy.data.screens for a in screen.areas if a.type=='VIEW_3D'):
    area.spaces.active.region_3d.view_perspective='CAMERA'
    area.spaces.active.overlay.show_overlays=False
    area.spaces.active.shading.color_type='MATERIAL'
for image in bpy.data.images:
    if image.source=='FILE' and image.filepath and not image.packed_file:image.pack()
for font in bpy.data.fonts:
    if font.filepath and font.filepath!='<builtin>' and not font.packed_file:font.pack()
result={'book':book,'atmosphere':air,'routes':n_guides,'activeTracks':len(actors),'definitions':len(source),'animatedArchitecture':len(architecture),
        'objects':len(bpy.data.objects),'vertices':sum(len(m.vertices) for m in bpy.data.meshes),
        'materials':len(bpy.data.materials),'images':sum(int(bool(i.packed_file)) for i in bpy.data.images),
        'fonts':sum(int(bool(f.packed_file)) for f in bpy.data.fonts),'actions':len(bpy.data.actions),
        'timeline':counter,'checks':review,'tracks':lookup}
if env.get('NO_SAVE')!='1':
    geom.save(dest)
    result['blend']={'file':dest.name,'bytes':dest.stat().st_size,'sha256':digest(dest)}
log('Complete',result.get('blend'))
out=Path(env.get('ASSEMBLY_REPORT','review/06-browser/assembly.json'))
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(json.dumps(result,ensure_ascii=False,indent=2))

