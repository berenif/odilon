"""Blender 4.3 entry point. Run from repository root with -b -P model/generate.py."""
import os,sys,importlib,time,json
from pathlib import Path
sys.path.insert(0,os.path.dirname(__file__))
import geom
from plan import *
import bpy
import solar
start=time.time()
def info(s):print(f'Quartier [{time.time()-start:6.1f}s] {s}',flush=True)
detailed=['street','shops','residence','parcels','gardens','patina','actors']
selection=os.environ.get('PARTS',','.join(detailed)).split(',')
sc=geom.setup()
from finish import palette
import craft
def daylight():
    layer=sc.view_layers[0]
    layer.name='Paris'
    for name in ['Ciel','Soleil','Boutiques','Foyers','Rue']:
        layer.lightgroups.add(name=name)
    sun=solar.direction()
    ob=geom.sun_vec(sun['direction'],4.65,.029,(1,.795,.697))
    ob.lightgroup="Soleil"
    ob['instantUTC']=solar.MATCH
    sc.world.lightgroup="Ciel"
    bg=sc.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.636,.758,1,1);bg.inputs[1].default_value=.82
    # Ground-bounced, pale urban fill on the two façades.
    geom.light("Ciel · ouest",(-10,1,13.4),'ffebdc',940,16,'AREA',(1,5,4),'Ciel')
    geom.light("Ciel · sud",(8,-12,9.3),'fff0db',689,17,'AREA',(7,2,4),'Ciel')
    sc.view_settings.exposure=-.25
    sc['north']=NORTH
    sc['geometry_version']='1.1.0'
    sc['units']='1 Blender unit = 1 metre'
    sc['site']='Paris IX · fiction. 48.87323 N 2.33745 E'
    sc['comparison_utc']=solar.MATCH
    sc['camera_projection']=json.dumps(camera())
daylight()
palette();info('Materials')
for name in selection:
    info('Édition · '+name)
    importlib.import_module(name).build()
craft.fit_text()
if 'street' in selection:
    from routes_blender import place
    place()
info('Update')
bpy.context.view_layer.update()
for ob in bpy.data.objects:
    if ob.type not in ('MESH','FONT'):continue
    group=ob.get('sourcegroup','Ciel')
    name=ob.users_collection[0].name if ob.users_collection else ''
    if ob.get('homeID'):
        ident=ob['homeID'];k=4*(int(ident[1])-1)+ord(ident[2])-65
        ob.pass_index=100+2*k+(ob.get('roomID','').endswith('b'))
        if 'Suspension' in ob.name or 'lamp' in ob.name or 'desk' in ob.name:group='Foyers'
    elif ob.get('lampID') is not None:
        ob.pass_index=300+ob['lampID']
        group='Rue'
    elif ob.get('crown'):
        ob.pass_index=400+ob['treeID']
    elif ob.get('parcel') is not None:ob.pass_index=500+ob['parcel']
    elif ob.name.startswith('Vitrine') or ob.name.startswith('Étagère') or 'fourni' in name or 'pastry' in name or 'gâteaux' in ob.name or 'cloison' in ob.name or 'Menuiseries' in name or ob.type=='FONT':
        ob.pass_index=201;group='Boutiques'
    elif any(m.material and m.material.pass_index==9 for m in ob.material_slots):group='Boutiques'
    ob.lightgroup=group
if 'parcels' in selection:
    from night import circuits
    circuits()
for m in bpy.data.meshes:
    if not m.polygons:raise ValueError('Empty geometry '+m.name)
for f in bpy.data.fonts:
    if f.filepath and f.filepath!='<builtin>' and os.path.isfile(f.filepath):f.pack()
for im in bpy.data.images:
    if im.source=='FILE' and im.filepath and os.path.isfile(im.filepath):im.pack()
info('Objects %d, vertices %d, faces %d'%(len(bpy.data.objects),sum(len(m.vertices) for m in bpy.data.meshes),sum(len(m.polygons) for m in bpy.data.meshes)))
sc.cycles.samples=64
sc.cycles.use_denoising=False
sc.view_layers[0].cycles.denoising_store_passes=True
sc.render.filepath='//Le-Quartier-jour'
out=Path(os.environ.get('OUT',ROOT/'build/Le-Quartier.blend')).absolute()
geom.save(out)
info('Saved '+str(out))

