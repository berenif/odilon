"""Cycles linear passes on the locked camera. Supports overlap and off-axis tiles."""
import bpy,sys,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'model'))
from plan import *
import mathutils
sc=bpy.context.scene
env=os.environ
sc.render.engine="CYCLES"
if env.get('QUARTIER_GPU'):
    backend=env['QUARTIER_GPU']
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type=backend
    prefs.refresh_devices()
    for device in prefs.devices:device.use=device.type==backend
    devices=[d.name for d in prefs.devices if d.use]
    if not devices:raise RuntimeError('No Cycles device for '+backend)
    sc.cycles.device='GPU'
    print('Cycles',backend,devices,flush=True)
sc.render.resolution_percentage=100
layer=sc.view_layers[0]
preview=env.get("MODE","preview")=="preview"
if not preview:
    from night import circuits
    circuits()
size=int(env.get('SIZE',1280 if preview else 3840))
scale=float(env.get("OVERSCAN",1.0))
# Crop rectangle is specified in reset view fractions.
rect=list(map(float,env.get('RECT',f'{(1-scale)/2},{(1-scale)/2},{scale},{scale}').split(',')))
x,y,w,h=rect
sc.camera.location=mathutils.Vector(EYE+R*WIDTH*(x+w*.5-.5)+U*HEIGHT*(.5-y-h*.5))
sc.camera.data.ortho_scale=max(w*WIDTH,h*HEIGHT)
sc.render.resolution_x=round(size*w)
sc.render.resolution_y=round(size*9/16*h)
sc.render.threads_mode='FIXED'
sc.render.threads=int(env.get('THREADS',4))
if hasattr(sc.render.image_settings,'media_type'):
    sc.render.image_settings.media_type='MULTI_LAYER_IMAGE'
sc.render.image_settings.file_format='OPEN_EXR_MULTILAYER'
sc.render.image_settings.color_depth='32' if env.get("FULL32") else '16'
sc.render.image_settings.exr_codec='ZIP'
sc.render.image_settings.color_mode='RGBA'
sc.render.filepath=str(Path(env.get('EXR',ROOT/'work/preview.exr')).resolve())
Path(sc.render.filepath).parent.mkdir(exist_ok=True,parents=True)
sc.render.use_persistent_data=False
sc.render.use_compositing=False
sc.cycles.samples=int(env.get('SPP',4 if preview else 40))
sc.cycles.use_adaptive_sampling=sc.cycles.samples>8
sc.cycles.adaptive_min_samples=min(8,sc.cycles.samples)
sc.cycles.adaptive_threshold=float(env.get('THRESHOLD',.042))
sc.cycles.use_denoising=False
sc.cycles.max_bounces=int(env.get('BOUNCES',3 if preview else 4))
sc.cycles.blur_glossy=.6
sc.cycles.sample_clamp_indirect=5
sc.cycles.use_auto_tile=True
sc.cycles.tile_size=int(env.get('TILE',2048 if not preview else 1024))
sc.cycles.pixel_filter_type='BLACKMAN_HARRIS'
sc.cycles.filter_width=float(env.get("FILTER",1.22))
if preview:
    for lg in list(layer.lightgroups):
        if lg.name in env.get('DARK','Foyers,Chambres,Rue').split(','):
            for ob in bpy.data.objects:
                if ob.type=='LIGHT' and ob.lightgroup==lg.name:ob.hide_render=True
    while len(layer.lightgroups):
        layer.active_lightgroup_index=0
        bpy.ops.scene.view_layer_remove_lightgroup()
else:
    layer.use_pass_z=True;layer.use_pass_normal=True;layer.use_pass_material_index=True;layer.use_pass_object_index=True
    layer.use_pass_glossy_direct=True;layer.use_pass_glossy_indirect=True;layer.use_pass_glossy_color=True
    layer.use_pass_diffuse_color=True
    layer.use_pass_diffuse_direct=True
    layer.pass_alpha_threshold=.56
layer.cycles.denoising_store_passes=True
if env.get('STATIC','1')=='1':
    for ob in bpy.data.objects:
        if ob.get("dynamic") in ('actor','vehicle','door','shutter','movable','furniture','wind'):
            ob.hide_render=True
if env.get('NOCROWN'):
    for ob in bpy.data.objects:
        if ob.get('crown'):ob.hide_render=True
if env.get('PREVIEW_PART'):
    for ob in bpy.data.objects:
        if ob.type=='MESH' and ob.get('label','') in env['PREVIEW_PART'].split(','):ob.hide_render=True
if env.get('SETGROUPS'):
    for ob in bpy.data.objects:
        if ob.type=='LIGHT':ob.hide_render=ob.lightgroup not in env['SETGROUPS'].split(',')
if env.get('SEED'):sc.cycles.seed=int(env['SEED'])
print('Cycles •',rect,sc.render.resolution_x,sc.render.resolution_y,sc.render.filepath,flush=True)
if env.get('SPHERICAL'):
    import reflections
    wanted=env.get('STATIONS','')
    select=[int(i) for i in wanted.split(',')] if wanted else range(len(reflections.POINTS))
    reflections.capture(sc,ROOT/'work/argent',size,select)
else:
    bpy.ops.render.render(write_still=True)
