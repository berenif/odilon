"""Blender background export of the exact evaluated static scene to Embree.
One triangle record per face, world-space positions, material and semantic region.
The files are intermediate. No actors or movable leaves are present.
"""
import bpy,sys,os,json,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'model'))
from plan import *
dg=bpy.context.evaluated_depsgraph_get()
sc=bpy.context.scene
folder=ROOT/os.environ.get('GEOMETRY','work/geometry');folder.mkdir(exist_ok=True,parents=True)
RINDEX={h['id']:1+i*2 for i,h in enumerate(rooms())}
def region(obj):
    if obj.get('homeID') in RINDEX:
        return RINDEX[obj['homeID']]+int(obj.get('roomID','').endswith('b'))
    if obj.get('lampID') is not None:return 90+int(obj['lampID'])
    if obj.get('crown'):return 150+int(obj['treeID'])
    for k in ('shop','doorID'):
        if obj.get(k) in ['bakery','florist','market','cafe']:
            return 41+['bakery','florist','market','cafe'].index(obj[k])
    if obj.get('parcel') is not None:return 50+int(obj['parcel'])
    for i,c in enumerate(['01 · Au coin du fournil','03 · Aux lilas','04 · Primeurs','05 · Café des Ormes']):
        coll=bpy.data.collections.get(c)
        if coll and obj.name in coll.all_objects:return 41+i
    return 0
def triangles(ob):
    obj=ob.evaluated_get(dg)
    me=obj.to_mesh(preserve_all_data_layers=False,depsgraph=dg)
    me.calc_loop_triangles()
    v=np.empty(len(me.vertices)*3,np.float32)
    me.vertices.foreach_get('co',v)
    v=v.reshape(-1,3)
    mat=np.array(obj.matrix_world,dtype=np.float32)
    v=v@mat[:3,:3].T+mat[:3,3]
    f=np.empty(len(me.loop_triangles)*3,np.int32)
    me.loop_triangles.foreach_get('vertices',f)
    f=f.reshape(-1,3)
    inds=np.empty(len(f),np.int32)
    me.loop_triangles.foreach_get('material_index',inds)
    m=np.asarray([s.material.pass_index if s.material else 0 for s in obj.material_slots] or [0],np.uint16)[inds]
    obj.to_mesh_clear()
    return v,f,m
def export():
    objects=[];total=0
    with open(folder/'triangles.f32','wb') as faces,open(folder/'tags.u16','wb') as tags:
        for obj in bpy.data.objects:
            if obj.hide_render or obj.type not in ('MESH','FONT','CURVE','SURFACE'):continue
            if obj.get('dynamic') in ('actor','vehicle','door','shutter','movable','furniture','wind'):continue
            if obj.get('asset'):continue
            v,f,m=triangles(obj)
            if not len(f):continue
            reg=region(obj)
            # Two-sided, translucent panes are explicitly separated from the opaque BVH.
            rows=np.stack((m,np.full_like(m,reg),np.full_like(m,len(objects))),1)
            rows.tofile(tags)
            v[f].tofile(faces)
            objects.append(dict(name=obj.name,region=reg,first=total,count=len(f),pane=obj.get('paneID'),home=obj.get('homeID'),lit=obj.get('lightRegion'),tree=obj.get('treeID')))
            total+=len(f)
    meta=dict(blender=bpy.app.version_string,triangles=total,objects=objects,camera=camera())
    (folder/'geometry.json').write_text(json.dumps(meta,indent=2,ensure_ascii=False))
    print('Embree source ·',total,'triangles in',len(objects),'evaluated objects')
if __name__=='__main__':export()
