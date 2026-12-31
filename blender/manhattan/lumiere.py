"""Extraction des triangles et passes linéaires depuis Manhattan.blend."""
from pathlib import Path
import bpy, sys
import numpy as np

out=Path(__file__).resolve().parents[2]/'dist/manhattan'
out.mkdir(parents=True,exist_ok=True)
s=bpy.context.scene
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['triangles','ciel','veille','logement','eau']
if 'triangles' in args:
    ids={'Calcaire':1,'Corniches':2,'Fonte':12,'Verre':24,'Globes':30,
         'Dalles':32,'Bitume':31,'Bandes':31,'Taxis':31,'Étang':19,'Pelouse':41,'Troncs':43}
    vs,fs,ms,objs=[],[],[],[]
    total=0
    for i,o in enumerate(s.objects):
        if o.type!='MESH' or o.hide_render: continue
        m=o.data
        m.calc_loop_triangles()
        v=np.empty(len(m.vertices)*3,'f')
        m.vertices.foreach_get('co',v)
        a=np.array(o.matrix_world,'f')
        vs.append(v.reshape(-1,3)@a[:3,:3].T+a[:3,3])
        f=np.empty(len(m.loop_triangles)*3,'i')
        m.loop_triangles.foreach_get('vertices',f)
        f=f.reshape(-1,3)
        fs.append(f+total)
        total+=len(v)//3
        name=m.materials[0].name
        kind=25 if name.startswith('Fenêtres') else 42 if name.startswith('Feuillage') else ids.get(name,3)
        ms.append(np.full(len(f),kind,'B'))
        objs.append(np.full(len(f),i,'i'))
    for name,pieces in zip(['points','faces','matiere','objet'],[vs,fs,ms,objs]):
        np.save(out/name,np.concatenate(pieces))
    print('Triangles',sum(map(len,fs)),flush=True)
    del vs,fs,ms,objs

s.use_nodes=False
s.render.use_compositing=False
s.render.image_settings.file_format='OPEN_EXR_MULTILAYER'
s.render.image_settings.color_depth='32'
s.render.image_settings.exr_codec='ZIP'
layer=s.view_layers[0]
layer.name='Paris' # Schéma de canaux du développeur commun.
# Le capteur livré fait 2560 × 1440. Suréchantillonner la lumière en
# espace linéaire avant de réduire les passes, comme pour la rue Laffitte.
s.render.resolution_percentage=100
s.cycles.samples=256
s.cycles.use_adaptive_sampling=True
s.cycles.adaptive_threshold=.025
s.cycles.adaptive_min_samples=16
s.cycles.use_denoising=True
s.cycles.denoiser='OPENIMAGEDENOISE'
s.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
s.cycles.denoising_prefilter='ACCURATE'
s.cycles.use_auto_tile=False
s.render.use_persistent_data=True
for mode in args:
    if mode=='triangles':continue
    if mode not in ('ciel','veille','logement','eau'):
        raise ValueError(mode)
    sky=mode=='ciel'
    s.render.resolution_x,s.render.resolution_y=(3840,2160) if sky else (3200,1800)
    layer.use_pass_diffuse_color=layer.use_pass_glossy_color=layer.use_pass_normal=sky
    layer.use_pass_z=layer.use_pass_material_index=False
    print(mode,s.render.resolution_x,s.render.resolution_y,s.cycles.samples,s.cycles.denoiser,flush=True)
    for o in s.objects:
        if o.type=='LIGHT':
            o.data.energy=(94 if o.location.x<13 else 56) if o.data.type=='POINT' and mode in ['veille','eau'] else 0
    bg=s.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.85,.9,1,1)
    bg.inputs[1].default_value=.82 if mode=='ciel' else 0
    for m in bpy.data.materials:
        if not m.use_nodes:continue
        shader=m.node_tree.nodes.get('Principled BSDF')
        if not shader:continue
        if m.name=='Bitume':shader.inputs['Roughness'].default_value=.21 if mode=='eau' else .61
        if m.name.startswith('Fenêtres'):
            shader.inputs['Emission Strength'].default_value=[.35,1,2.4][int(m.name[-1])] if mode=='logement' else 0
        if m.name=='Globes':shader.inputs['Emission Strength'].default_value=12 if mode in ['veille','eau'] else 0
    s.render.filepath=str(out/(mode+'.exr'))
    bpy.ops.render.render(write_still=True)
