"""Playback lighting without an external script or a Python driver."""
import bpy
import numpy as np
from mathutils import Vector

def bake(scene,frames,add):
    def curve(ob,label,path,i,rows):
        vals=np.asarray([a for _,a in rows],dtype=float)
        if max(vals)-min(vals)>1.e-7:add(ob,label,path,i,rows)
    def channels(ob,label,path,values):
        for i in range(len(values[0][1])):
            curve(ob,label,path,i,[(f,v[i]) for f,v in values])
    def intensity(q,daylight):
        # Keep the design tint stored in linear RGB. Lift energy when
        # low-angle sunlight would take a colour channel beyond unity.
        factor=q['air']['sky'] if daylight else q['air']['key']
        colour=nominal*np.array(factor)
        high=max(.00001,float(max(colour)))
        return power*high,colour/high
    sun=None
    for ob in scene.objects:
        if ob.type!='LIGHT' or ob.lightgroup not in ('Soleil','Ciel'):continue
        sky=ob.lightgroup=='Ciel'
        power=ob.data.energy
        nominal=np.asarray(ob.data.color,dtype=float)
        ob.data['designPowerW']=power
        ob.data['designColour']=nominal.tolist()
        energy=[];tint=[];rotation=[]
        for q in frames:
            f=q['frame']
            e,c=intensity(q,sky)
            tint.append((f,c))
            energy.append((f,e))
            if not sky:
                v=Vector(q['sun']).to_track_quat('Z','Y')
                if rotation and v.dot(rotation[-1][1])<0:v.negate()
                rotation.append((f,v))
        if rotation:
            sun=ob.name
            ob.rotation_mode='QUATERNION'
            ob.rotation_quaternion=rotation[0][1]
            channels(ob,'Trajectoire du soleil','rotation_quaternion',rotation)
        ob.data.color=tint[0][1]
        ob.data.energy=energy[0][1]
        channels(ob,'Chromaticité','color',tint)
        curve(ob.data,'Éclairement','energy',0,energy)
    world=scene.world.node_tree
    socket=world.nodes.get('Background').inputs[0]
    colour=np.array(socket.default_value)[:3]
    tint=[(r['frame'],colour*r['air']['sky']) for r in frames]
    socket.default_value=(*tint[0][1],1.)
    channels(world,'Ciel de Paris',socket.path_from_id('default_value'),tint)
    return sun


def season(scene,frames):
    """Retain whole blades on individual twigs. A Mask modifier leaves the
    original crown and a recoverable rest pose in the file in winter.
    One seasonal sample per take is enough at one season step per local day.
    """
    q=frames[0]['air']
    leaf=q['leaf']
    gold=q.get('gold',0.)
    spring=q.get('spring',0.)
    count=retained=0
    for ob in scene.objects:
        if not ob.get('crown'):continue
        stride=22 if ob['treeID'] in (0,1,2,6,7,8,12,17) else 5
        n=len(ob.data.vertices)//stride
        assert stride*n==len(ob.data.vertices),(ob.name,n)
        count+=n
        keep=n
        if leaf<.99999:
            rng=np.random.default_rng(1081+ob['treeID'])
            show=np.flatnonzero(rng.random(n)<leaf)
            keep=len(show)
            if keep==0:
                ob.hide_render=True
                ob.hide_viewport=True
            else:
                season=ob.vertex_groups.new(name='Saison · feuilles présentes')
                selected=show[:,None]*stride+np.arange(stride)
                season.add(selected.ravel().tolist(),1.,'REPLACE')
                layer=ob.modifiers.new('Feuillaison et chute','MASK')
                layer.vertex_group=season.name
        ob['retainedLeaves']=keep
        ob['fullLeaves']=n
        retained+=keep
    if gold>.002 or spring>.061:
        for i in range(20):
            m=bpy.data.materials.get('leaf'+str(i))
            if not m:continue
            base=np.array(m.diffuse_color[:3])
            early=base*[1.-.071*spring,1.+.117*spring,1.033]
            amber=np.array([base[0]*1.44+base[1]*.286,base[1]*.729,base[2]*.72])
            col=tuple(np.clip(early+gold*.89*(amber-early),0,1))+(1.,)
            m['summer']=base.tolist()
            m.diffuse_color=col
            for node in m.node_tree.nodes:
                if node.type=='BSDF_TRANSLUCENT':node.inputs[0].default_value=col
                if node.type=='BSDF_PRINCIPLED':node.inputs['Base Color'].default_value=col
    return dict(full=count,visible=retained,fraction=leaf,amber=gold,spring=spring)

def brume(frames,add):
    """Finite camera-facing column of suspended droplets. A camera ray
    enters 66 m from the eye, the same near limit used by the compositor.
    Floors, rooms and clothes remain real opaque occluders inside the street.
    """
    from plan import B,EYE,R,U
    import geom
    if max(r['air']['fog'] for r in frames)<.39:return None
    def extinction(q):
        f=np.clip((q['fog']-.023)/.977,0.,1.)
        return float(.000042+.00073*f+.01225*f*f+min(.0016,q['rain']*.00013))
    values=[(r['frame'],extinction(r['air'])) for r in frames]
    mat=geom.material('Brume · diffusion','f2f4ff')
    tree=mat.node_tree
    tree.nodes.remove(tree.nodes['Principled BSDF'])
    n=tree.nodes.new('ShaderNodeVolumeScatter')
    n.location=(-231,-80)
    n.inputs['Anisotropy'].default_value=.132
    n.inputs['Color'].default_value=(.874,.916,.985,1)
    amount=n.inputs['Density']
    amount.default_value=values[0][1]
    if abs(values[0][1]-values[-1][1])>1.e-7:
        add(tree,'Extinction',amount.path_from_id('default_value'),0,values)
    tree.links.new(n.outputs[0],tree.nodes['Material Output'].inputs['Volume'])
    with geom.Batch('00 · Optique et lumière/Conditions','Brume · rue des Ormes') as volume:
        # Right × Up = Back. Near and far faces follow the orthographic
        # film, so parcels at the top and bottom have natural depth falloff.
        vs=[EYE-B*z+R*x+U*y for z in (164.,66.) for x,y in
            ((-51.,-42.),(51.,-42.),(51.,42.),(-51.,42.))]
        geom.mesh(vs,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)
    volume.obj.display_type='WIRE'
    volume.obj.hide_select=True
    return dict(object=volume.obj.name,extinction=values[0][1])

