"""Calibrated neutral Cycles studies of the original neighbourhood cast."""
import bpy,sys,os,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'model'))
from atelier import *
from portrait import makeup,face,hand
import geom
sc=geom.setup()
scene_id=os.environ.get('STAGE','heads')
key=os.environ.get('NAME',scene_id)
xSize=int(os.environ.get('W',1440));ySize=int(os.environ.get('H',900))
common_paints()
material('atelier · chalk','aca99e',.86)
material('atelier · slate','5c6061',.781)
material('atelier · ink','222d39',.787)
def heads():
    from wardrobe import character
    for k,name in enumerate(('thomas','yvette')):
        with local((.184*(k-.5)*2,0,0),[-1.03,-2.14][k]):
            character(name)
    return (.0,0,1.623),(.0,-1.,.276),.739
def pastry_case(tx):
    """Section the original fixture in the isolated exchange study."""
    from posing import matrix as pose_matrix
    import bmesh
    site=os.environ.get('SCENE','build/Static.blend')
    with bpy.data.libraries.load(str(Path(site).resolve()),link=False) as (read,write):
        write.objects=[k for k in read.objects if k.startswith('Comptoir des gâteaux')]
    assert len(write.objects)==1
    obj=write.objects[0]
    collection('Studio').objects.link(obj)
    # Appending a library object does not evaluate its world transform.
    # Preserve the 45 degree shop rotation in the cutaway.
    bpy.context.view_layer.update()
    assert abs(obj.matrix_world[0][1]-.70710678)<.0001, obj.matrix_world
    obj.matrix_world=pose_matrix(tx)@obj.matrix_world.copy()
    clip=bmesh.new()
    clip.from_mesh(obj.data)
    # Leave the pastry shelves, side panels, counter lip, and brass surface
    # at their original coordinates. The customer should be seen through
    # the open section, so cut away the length towards the studio camera.
    for x,n in [(.33,1),(-.59,-1)]:
        bmesh.ops.bisect_plane(clip,geom=[*clip.verts,*clip.edges,*clip.faces],
            plane_co=(x,0,0),plane_no=(n,0,0),dist=.00002,clear_outer=True)
    clip.to_mesh(obj.data)
    clip.free()
    obj.data.update()

def pose_stage():
    if os.environ.get('POSES'):
        from posing import study
        sheet=json.loads(Path(os.environ['POSES']).read_text())
        if 'counter' in sheet:
            pastry_case(sheet['counter'])
        rows=sheet.get('curbs',[])
        if rows:
            with Batch('Studio','Nez et relevé du trottoir',.003):
                for kerb in rows:
                    with local(kerb['p'],kerb['yaw']):
                        w,l=kerb['width'],kerb['length']
                        for n in range(5):box((.109,(n-2)*l/5,-.064),(.218,l/5-.004,.128),'atelier · chalk')
                        for row in range(2):
                            for n in range(9):
                                box((.219+(row+.5)*(w-.219)/2,(n-4)*l/9,-.065),((w-.219)/2-.003,l/9-.003,.13),'atelier · chalk')
        return study()
    from wardrobe import stage
    return stage(scene_id)
def setup_stage(target,dir,width):
    # The studio camera never enters the neighbourhood file.
    from mathutils import Vector
    cam=sc.camera
    aim=Vector(target)
    cam.location=aim+Vector(dir).normalized()*12.8
    cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO';cam.data.ortho_scale=width
    reach=max(1.,width*.22)
    with Batch('Studio','Sol et fond'):
        box((0,0,-.116),(48,48,.23),'atelier · chalk')
        box((0,7*reach,3),(44,.1,17),'atelier · slate')
        for s in [-1,1]:box((s*14,0,3),(.1,45,17),'atelier · slate')
    sc.world.use_nodes=True
    bg=sc.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.603,.72,1,1)
    bg.inputs[1].default_value=.514
    for name,p,tint,power,area in [
        ('Fenêtre',(-2.01,-2.71,4.76),'ffdfbc',291,2.1),
        ('Réflecteur',(2.41,-2.71,2.71),'e6efff',123,2.63),
        ('Jardin',(1.48,1.01,4.45),'ffddb4',322,1.34)]:
        light(name,tuple(i*reach for i in p),tint,power*reach**2,area*reach,'AREA',target)
    sc.render.engine='CYCLES'
    sc.cycles.use_denoising=False
    sc.cycles.samples=int(os.environ.get('SPP','12'))
    sc.cycles.max_bounces=4
    sc.cycles.sample_clamp_indirect=4
    sc.cycles.use_adaptive_sampling=sc.cycles.samples>12
    sc.cycles.adaptive_min_samples=6
    sc.cycles.adaptive_threshold=.044
    sc.render.resolution_x=xSize
    sc.render.resolution_y=ySize
    sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='OPEN_EXR_MULTILAYER'
    sc.render.image_settings.color_depth='16'
    sc.render.image_settings.exr_codec='ZIP'
    sc.view_layers[0].name='Paris'
    sc.view_layers[0].cycles.denoising_store_passes=True
    sc.render.filepath=str(ROOT/f'work/{key}.exr')
    bpy.context.view_layer.update()
    print('Studio',key,len(bpy.data.objects),'objects',sum(len(o.data.vertices) for o in bpy.data.objects if o.type=='MESH'),'vertices',flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/f'work/{key}.blend'),compress=True)
    bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    setup_stage(*(heads() if scene_id=='heads' else pose_stage()))
