"""Road-height, all-direction optical captures. Never used as the view camera."""
import math
from plan import WEST,EAST,FAR,NEAR,ROAD
CENTRE=((WEST+EAST)*.5,(FAR+NEAR)*.5,ROAD+1.36)
STEP=14.
# One strip follows the avenue, a second the side street. They share the
# middle camera at the junction. Origin to +Y is the middle of the film.
POINTS=tuple((CENTRE[0]+STEP*i,*CENTRE[1:]) for i in range(-1,4))+tuple(
    (CENTRE[0],CENTRE[1]+STEP*i,CENTRE[2]) for i in range(1,4))
def configuration():
    return dict(order='Five stations along +X. Index 1 and indices 5 through 7 along +Y.',
        projection='Latitude longitude. Top is +Z. Centre is +Y. 3/4 across is +X.',
        centres=list(POINTS),interval=STEP,layers=['sky','sun','practical'],
        groups=['Ciel','Soleil','Boutiques + 0.28 Foyers + 0.2 Chambres + Rue'],
        cameras=['Argenture · %02d'%(i+1) for i in range(len(POINTS))],
        widths=[768,384],curves=[.61,.71,.239],files=['argent-%s'%k for k in ('sky','sun','lamp')])
def make_camera(name):
    import bpy
    data=bpy.data.cameras.new(name)
    data.type='PANO'
    data.panorama_type='EQUIRECTANGULAR'
    data.clip_start=.016
    data.clip_end=185.
    data.display_size=.38
    cam=bpy.data.objects.new(name,data)
    cam.rotation_euler=(math.pi/2,0.,0.)
    return cam
def place():
    """Add the optical positions as editable secondary cameras."""
    import bpy
    from geom import collection
    book=configuration()
    group=collection('09 · Circulations (hors rendu)/Argenture')
    for name,p in zip(book['cameras'],POINTS):
        cam=bpy.data.objects.get(name)
        if cam is None:
            cam=make_camera(name)
            group.objects.link(cam)
        cam.location=p
        cam.hide_render=True
        cam['purpose']='Reflets sur carrosserie, ciel et immeubles · 2:1'
    return group
def capture(sc,folder,width,indices):
    import bpy
    book=configuration()
    folder.mkdir(exist_ok=True,parents=True)
    cam=make_camera('Sonde · Cycles')
    sc.collection.objects.link(cam)
    sc.camera=cam
    sc.render.use_persistent_data=True
    sc.render.resolution_x=width
    sc.render.resolution_y=width//2
    sc.render.film_transparent=False
    layer=sc.view_layers[0]
    for key in ('z','normal','material_index','object_index','glossy_direct','glossy_indirect','glossy_color','diffuse_color','diffuse_direct'):
        setattr(layer,'use_pass_'+key,False)
    for i in indices:
        name=book['cameras'][i]
        fixture=bpy.data.objects.get(name)
        p=fixture.location if fixture else POINTS[i]
        cam.location=p
        sc.render.filepath=str(folder/('%02d.exr'%i))
        print('Reflect ·',name,tuple(p),flush=True)
        bpy.ops.render.render(write_still=True)
