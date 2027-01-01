"""Second circuits in the main homes. Localised lamps in the surrounding parcels."""
import bpy,mathutils,zlib
from geom import collection,linear
from plan import project
def circuits():
    sc=bpy.context.scene
    if sc.get('circuitsVersion')==1:return
    layer=sc.view_layers[0]
    if not layer.lightgroups.get('Chambres'):layer.lightgroups.add(name='Chambres')
    for o in bpy.data.objects:
        if o.lightgroup=='Foyers' and o.get('roomID','').endswith('b'):
            o.lightgroup='Chambres'
    count=0
    for o in list(bpy.data.objects):
        k=o.get('lightRegion','')
        if not k.startswith('ancien-') or o.type!='MESH':continue
        slots={i for i,s in enumerate(o.material_slots) if s.material and s.material.pass_index==5}
        if not slots:continue
        pane=next((face for face in o.data.polygons if face.material_index in slots),None)
        if pane is None:continue
        q=pane.center
        px,py=project(list(o.matrix_world@q))
        if px< -265 or px>1545 or py< -178 or py>920:continue
        code=zlib.crc32(k.encode())
        if code%11 in [6,8]:continue
        tone=['ffd191','f5d6a5','ffbb7d','edd7bc','ccdedf','ffe5b1','ebbd8a'][code%7]
        p=o.matrix_world@(q+mathutils.Vector((.283 if code&4 else -.29,.211,.456 if code&8 else .625)))
        l=bpy.data.lights.new('Voisin '+k,'POINT')
        l.energy=(7.1,11.3,9.5,15.2,12.6)[code%5]
        l.color=linear(tone)
        l.shadow_soft_size=.213
        ob=bpy.data.objects.new(l.name,l)
        collection('00 · Optique et lumière/Lumières des voisins').objects.link(ob)
        ob.location=p
        ob.lightgroup='Foyers'
        ob['lightRegion']=k
        count+=1
    print('Independent room circuits and',count,'neighbour lights',flush=True)
    sc['circuitsVersion']=1
