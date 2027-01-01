"""Blender 4.3 → compact meshes for WebGL 2.

Run inside the authoring file with SET=elements or SET=actors. Positions are
relative to Blender pivots. A and B refer to the same vertex groups used by
the armature. No hidden animation is baked into the triangles.
"""
import bpy
import sys,os,math,json
import numpy as np
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'model'))
from plan import ROOT
dest=Path(os.environ.get('PORTABLE',ROOT/'work/portable'))
dest.mkdir(exist_ok=True,parents=True)
library=os.environ.get('SET','elements')
def probe():
    from geom import Batch,material,box,ell,cyl
    material('test yellow','f89218',.5)
    material('test edge','8e241f',.36)
    material('test white','eeead8',.4)
    with Batch('Tests','Borne mobile',.009,1,dynamic='probe'):
        box((0,0,.422),(.413,.421,.834),'test yellow')
        box((0,0,.76),(.436,.438,.098),'test edge')
        cyl((0,0,1.065),.049,.596,'test white',12)
        ell((0,0,1.413),.221,'test yellow',32,16)
    bpy.context.view_layer.update()
if library=='probe':probe()
dg=bpy.context.evaluated_depsgraph_get()
def fields(ob):
    cols=['dynamic','homeID','windowID','side','restingFraction','aperture','drop','doorID','glass','swing','slideMetres','shop','slot','tableID','lod']
    return {k:ob[k] for k in cols if ob.get(k) is not None}
def color(c):
    return [int(np.clip(round(255*(x*12.92 if x<.0031308 else (1.055*x**(1/2.4)-.055))),0,255)) for x in c]
def properties(ob):
    table=[]
    for slot in ob.material_slots:
        m=slot.material
        if not m:raise ValueError('Missing material '+ob.name)
        rgb=color(m.diffuse_color[:3])
        table.append([m.pass_index,*rgb,m.get('swatch',0),round(m.roughness*255),round(m.metallic*255)])
    return np.array(table,dtype=np.uint8)
def weights(obj,definition,me):
    # At most two weights per point. Extra paint groups are retained in Blender.
    out=np.zeros((len(me.vertices),3),np.uint8)
    if not definition:return out
    joint=definition['joints']
    ids={g.index:joint.index(g.name) for g in obj.vertex_groups if g.name in joint}
    for v in me.vertices:
        pick=sorted([(g.weight,ids[g.group]) for g in v.groups if g.weight>.00001 and g.group in ids],reverse=True)[:2]
        if not pick:continue
        row=out[v.index];row[0]=pick[0][1]
        if len(pick)>1:
            row[1]=pick[1][1]
            row[2]=round(255*pick[1][0]/(pick[0][0]+pick[1][0]))
        else:row[1]=row[0]
    return out
def fetch(ob):
    cols=fields(ob)
    definition=json.loads(ob['actorDefinition']) if 'actorDefinition' in ob else None
    if definition:cols['rig']=definition
    # Intentionally keep authored armature rest shape and omit bevels on fine
    # slats, whose edges project to less than a tenth of a pixel at reset.
    if definition or ob.get('dynamic')=='shutter':
        obj=ob
        me=ob.data
    else:
        obj=ob.evaluated_get(dg)
        me=obj.to_mesh(preserve_all_data_layers=False,depsgraph=dg)
    me.calc_loop_triangles()
    v=np.empty(len(me.vertices)*3,np.float32)
    me.vertices.foreach_get('co',v)
    v=v.reshape(-1,3)
    if np.max(np.abs(v))>7.999:raise ValueError(('out of bounds',ob.name,v.min(0),v.max(0)))
    # Use split loop normals at hard edges. Seam vertices are welded below.
    normal=np.empty((len(me.loops)*3,),np.float32)
    me.corner_normals.foreach_get('vector',normal)
    normal=normal.reshape(-1,3)
    loop=np.empty(len(me.loops),np.int32)
    me.loops.foreach_get('vertex_index',loop)
    tri=np.empty(len(me.loop_triangles)*3,np.int32)
    me.loop_triangles.foreach_get('loops',tri)
    mi=np.empty(len(me.loop_triangles),np.int32)
    me.loop_triangles.foreach_get('material_index',mi)
    surface=properties(obj)[mi]
    skin=weights(obj,definition,me)
    colour=me.color_attributes.get('Épiderme')
    if colour is not None:
        vertexColour=np.empty((len(v),4),np.float32)
        colour.data.foreach_get('color_srgb',vertexColour.ravel())
    if obj!=ob:obj.to_mesh_clear()
    # Put the transparent polygons last for the independent optical pass.
    transparent=np.isin(surface[:,0],[5,24])
    order=np.argsort(transparent,kind='stable')
    surf=np.repeat(surface[order],3,axis=0)
    corners=tri.reshape(-1,3)[order].ravel()
    vi=loop[corners]
    buf=np.zeros((len(vi),20),np.uint8)
    buf[:,:6]=np.rint(v[vi]*4096).astype('<i2').view(np.uint8)
    N=normal[corners].copy()
    if definition and definition.get('key')!='nino' and colour is not None:
        # A street pixel integrates many hair ribbons. Keep the profile
        # of every lock and fold the local normal toward the larger wave.
        hair=(surf[:,0]==18)&(v[vi,2]>1.637)&(surf[:,4]!=7)
        if np.any(hair):
            flow=(v[vi[hair]]-np.float32([.008,0,1.666]))*np.float32([.92,1.48,.8])
            flow/=np.maximum(1e-6,np.linalg.norm(flow,axis=1,keepdims=True))
            strand=N[hair]
            strand*=np.where(np.sum(flow*strand,axis=1,keepdims=True)>0,1.,-1.)
            strength=np.clip((v[vi[hair],2]-1.637)/.046,0,1)[:,None]*.662
            mixed=flow*strength+strand*(1-strength)
            N[hair]=mixed/np.maximum(1e-6,np.linalg.norm(mixed,axis=1,keepdims=True))
    buf[:,6:9]=np.rint(np.clip(N,-1,1)*127).astype(np.int8).view('u1')
    buf[:,9:14]=surf[:,:5]
    if colour is not None:
        painted=(surf[:,0]==17)|((surf[:,0]==18)&(surf[:,4]==15))
        buf[painted,10:13]=np.clip(np.rint(vertexColour[vi[painted],:3]*255),0,255).astype('u1')
        buf[painted,13]=0
    buf[:,14:17]=skin[vi]
    buf[:,17]=255
    buf[:,18:]=surf[:,5:]
    packed,first,topology=np.unique(buf.view('V20').ravel(),return_index=True,return_inverse=True)
    order=np.argsort(first)
    remap=np.empty_like(order);remap[order]=np.arange(len(order))
    vertices=buf[first[order]]
    indices=remap[topology].astype('<u4')
    trans=int(np.count_nonzero(transparent)*3)
    key=definition['key'] if definition else ob.name
    cols.update(key=key,name=ob.name,count=len(indices),vertices=len(vertices),opaque=len(indices)-trans,glassIndices=trans,
        bounds=[v.min(axis=0).tolist(),v.max(axis=0).tolist()],
        p=list(ob.location),r=list(ob.rotation_euler),scale=list(ob.scale))
    return cols,vertices,indices
def variants(obj):
    meta,vertex,indices=fetch(obj)
    yield meta,vertex,indices
    if library!='actors' or os.environ.get('LODS','1')=='0' or len(indices)<7500*3:return
    # Collapse the unposed Blender mesh. The decimator interpolates the
    # garment's painted vertex groups and the colour attribute on faces.
    clone=obj.copy()
    clone.parent=None
    clone.modifiers.clear()
    clone.hide_render=False;clone.hide_viewport=False
    bpy.context.scene.collection.objects.link(clone)
    clone.hide_set(False)
    protected=None
    if meta['key']=='yvette':
        # Keep the moving underside of the hem and the leg cross sections.
        # A long chord through the space between the knee and the ankle can
        # pierce the lining in the reduced mesh, despite a correct full rig.
        clone.data=obj.data.copy()
        protected=clone.vertex_groups.new(name='Volumes à conserver')
        ids={g.index for g in clone.vertex_groups if g.name.startswith(('Ring','Shin.','Thigh.'))}
        pins=[p.index for p in clone.data.vertices if .265<p.co.z<.878
              and any(g.group in ids for g in p.groups)]
        protected.add(pins,1.,'REPLACE')
    source=clone.data
    mod=clone.modifiers.new('Vue générale','DECIMATE')
    mod.decimate_type='COLLAPSE'
    mod.use_collapse_triangulate=True
    count=10500 if meta['dynamic']=='vehicle' else 5260
    if protected:
        count+=2200
        mod.vertex_group=protected.name
        mod.invert_vertex_group=True
        mod.vertex_group_factor=1.
    mod.ratio=min(.474,count*3/len(indices))
    bpy.context.view_layer.update()
    reduced=bpy.data.meshes.new_from_object(clone.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
    clone.modifiers.clear()
    clone.data=reduced
    record,v,t=fetch(clone)
    record.update(lod=1,key=meta['key']+'~',lowOf=meta['key'])
    assert len(t)<len(indices) and len(t)>300
    del record['rig']
    bpy.data.objects.remove(clone,do_unlink=True)
    bpy.data.meshes.remove(reduced)
    if protected:bpy.data.meshes.remove(source)
    yield record,v,t
def export():
    items=[]
    vtotal=itotal=0
    with open(dest/(library+'.vertices'),'wb') as v,open(dest/(library+'.indices'),'wb') as i:
        for obj in sorted(list(bpy.data.objects),key=lambda ob:ob.name):
            if obj.type!='MESH':continue
            if library=='elements' and obj.get('dynamic') not in ('door','shutter','movable','furniture','wind'):continue
            if library=='actors' and not obj.get('actorDefinition'):continue
            if library=='probe' and obj.get('dynamic')!='probe':continue
            for meta,vertex,indices in variants(obj):
                if library=='actors':print('Mesh',meta['key'],len(vertex),len(indices)//3,flush=True)
                meta.update(start=itotal,first=vtotal)
                vertex.tofile(v);(indices+vtotal).astype('<u4').tofile(i)
                items.append(meta)
                vtotal+=len(vertex);itotal+=len(indices)
    assert len(items)>0,library
    print(library,len(items),'meshes',vtotal,'vertices',itotal//3,'triangles',flush=True)
    assert len({k['key'] for k in items})==len(items)
    (dest/(library+'.json')).write_text(json.dumps(dict(version='1.0',name=library,vertexStride=20,indexBytes=4,unitsPerMetre=4096,vertexCount=vtotal,indexCount=itotal,meshes=items),ensure_ascii=False,indent=2))
if __name__=='__main__':export()
