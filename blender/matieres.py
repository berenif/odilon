"""Matériaux de la ville, en unités linéaires. Les textures sont procédurales."""
import bpy
from math import radians
from mathutils import Vector

palette={
 'plaster':(.51,.43,.344), 'plaster_light':(.69,.61,.49),'stone':(.46,.416,.36),
 'zinc':(.19,.211,.245),'zinc_light':(.284,.3,.324),'zinc_dark':(.105,.121,.149),
 'glass':(.049,.062,.078),'glass_dark':(.017,.019,.022),'glass_warm':(.087,.071,.051),
 'wood':(.5,.457,.393),'shutter':(.265,.292,.272),'iron':(.031,.029,.028),
 'terracotta':(.34,.119,.054),'brick':(.333,.174,.095),'soot':(.057,.048,.045),
 'road':(.09,.087,.08),'park':(.095,.111,.048),'dome':(.72,.68,.59)
}
def stone(k,tone):
    m=bpy.data.materials.new(k)
    m.diffuse_color=(*tone,1)
    m.use_nodes=True
    n=m.node_tree.nodes
    n.clear()
    link=m.node_tree.links.new
    def node(t,x,y):
        v=n.new(t);v.location=(x,y);return v
    def mul(a,b,f,x,y):
        u=node('ShaderNodeMixRGB',x,y)
        u.blend_type='MULTIPLY';u.inputs[0].default_value=f
        for port,value in ((u.inputs[1],a),(u.inputs[2],b)):
            if isinstance(value,tuple):port.default_value=value
            else:link(value,port)
        return u.outputs[0]
    surface=node('ShaderNodeBsdfPrincipled',500,230)
    link(surface.outputs[0],node('ShaderNodeOutputMaterial',815,250).inputs[0])
    metal=k.startswith('zinc')
    glass=k.startswith('glass')
    plaster=k in {'plaster','plaster_light','stone','brick','dome'}
    surface.inputs['Metallic'].default_value=.56 if metal else .39 if k=='iron' else .05
    surface.inputs['Roughness'].default_value=.243 if glass else .53 if metal else .78
    if glass:
        surface.inputs['IOR'].default_value=1.49
        if k=='glass_warm':
            surface.inputs['Emission Color'].default_value=(1,.463,.177,1)
    at=node('ShaderNodeAttribute',-485,491);at.attribute_name='variation'
    random=node('ShaderNodeObjectInfo',-845,660)
    value=mul((*tone,1),random.outputs['Random'],.24,-612,660)
    value=mul(value,at.outputs['Fac'],.69,-351,617)
    if plaster or metal or k in ('terracotta','wood','soot'):
        geom=node('ShaderNodeTexCoord',-1207,210)
        vec=node('ShaderNodeVectorMath',-984,175);vec.operation='MULTIPLY'
        vec.inputs[1].default_value=(1,1,.31 if plaster else 1)
        link(geom.outputs['Object'],vec.inputs[0])
        noise=node('ShaderNodeTexNoise',-776,154)
        link(vec.outputs[0],noise.inputs[0])
        noise.inputs['Scale'].default_value=1.85 if plaster else 2.73
        noise.inputs['Detail'].default_value=6;noise.inputs['Roughness'].default_value=.69
        ramp=node('ShaderNodeValToRGB',-520,151)
        a,b=ramp.color_ramp.elements
        a.position=.29;a.color=(.19,.175,.16,1)
        b.position=.6;b.color=(1.27,1.26,1.24,1)
        link(noise.outputs[0],ramp.inputs[0])
        value=mul(value,ramp.outputs[0],.73 if plaster else .51,-89,357)
        fine=node('ShaderNodeTexNoise',-644,-203)
        link(geom.outputs['Object'],fine.inputs[0])
        fine.inputs['Scale'].default_value=24 if plaster else 13
        fine.inputs['Detail'].default_value=3
        bump=node('ShaderNodeBump',101,-130)
        bump.inputs['Strength'].default_value=.22 if metal else .47
        bump.inputs['Distance'].default_value=.009 if metal else .023
        link(fine.outputs[0],bump.inputs['Height']);link(bump.outputs[0],surface.inputs['Normal'])
    link(value,surface.inputs['Base Color'])
    return m

def materials():
    return {k:stone(k,tone) for k,tone in palette.items()}

def light(scene,name,mat):
    # Intensité diffuse, soleil, température, hauteur et transparence de l'air.
    ambient,power,color,altitude,lit,mist,fog={
        'jour':(.92,1.79,(1,.89,.76),34,.012,6470,(.81,.836,.928)),
        'soleil':(.37,1.39,(1,.636,.341),13,.31,6530,(.505,.433,.405)),
        'pluie':(.53,.105,(.8,.85,.96),33,.04,3430,(.652,.705,.802)),
        'aurore':(.132,.176,(.65,.73,.95),4,.89,6300,(.236,.274,.36)),
        'nuit':(.091,.059,(.567,.714,1),31,.234,5460,(.036,.037,.044))
    }[name]
    blue=name in {'aurore','nuit'}
    world=scene.world
    bg=world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value=(.532,.647,.871,1) if blue else (.827,.892,1,1)
    bg.inputs['Strength'].default_value=ambient
    o=scene.objects['Percée des nuages']
    o.data.energy=power;o.data.color=color;o.data.angle=radians(7 if name=='soleil' else 18)
    o.rotation_euler=Vector((-.84,.18,-__import__('math').tan(radians(altitude)))).to_track_quat('-Z','Y').to_euler()
    for k in ('zinc','zinc_light','zinc_dark','glass_warm'):
        p=next(x for x in mat[k].node_tree.nodes if x.type=='BSDF_PRINCIPLED')
        if k=='glass_warm':p.inputs['Emission Strength'].default_value=lit
        else:p.inputs['Roughness'].default_value=.33 if name=='pluie' else .51
    world.mist_settings.depth=mist
    weight={'nuit':1,'aurore':1.4,'soleil':.82,'jour':0,'pluie':0}[name]
    for i,power in enumerate((20500,26500,14800)):
        if 'Parvis · éclairage %s'%i in scene.objects:scene.objects['Parvis · éclairage %s'%i].data.energy=power*weight
    dome=next(x for x in mat['dome'].node_tree.nodes if x.type=='BSDF_PRINCIPLED')
    dome.inputs['Emission Color'].default_value=(1,.76,.53,1)
    dome.inputs['Emission Strength'].default_value=.021*weight
    if 'Reflet du ciel' in scene.objects:
        scene.objects['Reflet du ciel'].data.energy=64*ambient + (11 if blue else 0)
        scene.objects['Lueur de la pièce'].data.energy=(2.48 if blue else .66)*weight
        scene.objects['Fenêtre réfléchie'].data.energy=8.3 if blue else 0
    scene.node_tree.nodes['Brume'].inputs[2].default_value=(*fog,1)

