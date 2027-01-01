"""Weather assemblies for the Blender takes.

A volumetric distribution of narrow streaks is made of actual vertices.
Each belongs to a world-space trajectory, independent of the camera or the
time spent rendering. A packed image holds two orthographic roof surveys,
never scene colour. A dry take retains the editable shower off stage.
"""
from pathlib import Path
import math,gzip,bpy
import numpy as np
from plan import R,WEB_ASSETS
from breeze import Graph
import geom

def hash21(k,shift):
    p=np.stack((k%157,k//157,k%157),axis=1).astype('f')+np.float32(shift)
    p*=np.float32([.1031,.1030,.0973])
    p-=np.floor(p)
    p+=np.sum(p*(p[:,[1,2,0]]+np.float32(33.33)),axis=1,keepdims=True)
    data=p[:,2]*(p[:,0]+p[:,1])
    return data-np.floor(data)

def survey():
    size=1536
    height=WEB_ASSETS/'bakes/shelter.gz'
    data=np.frombuffer(gzip.decompress(height.read_bytes()),'<u2').reshape(-1,2)
    colours=np.ones((len(data),4),'f')
    colours[:,:2]=data/1000.-1.
    colours[:,2]=0
    im=bpy.data.images.new('Pluie · hauteur en m · toits et arbres',width=size,height=size,alpha=False,float_buffer=True)
    im.colorspace_settings.name='Non-Color'
    im.file_format='OPEN_EXR'
    im.pixels.foreach_set(colours.ravel())
    im.update()
    im.pack()
    return im

def streak_material():
    m=bpy.data.materials.new('Eau · lumière dispersée')
    m.diffuse_color=(.66,.758,.896,.093)
    m.use_nodes=True
    nt=m.node_tree
    def node(typ,x,y):
        a=nt.nodes.new(typ);a.location=(x,y);return a
    bs=nt.nodes.get('Principled BSDF')
    bs.location=(-362,-41)
    bs.inputs['Base Color'].default_value=(.603,.72,.93,1.)
    bs.inputs['Roughness'].default_value=.278
    bs.inputs['Emission Color'].default_value=(.362,.523,.792,1.)
    bs.inputs['Emission Strength'].default_value=.137
    tr=node('ShaderNodeBsdfTransparent',-233,316)
    mix=node('ShaderNodeMixShader',46,271)
    mix.inputs[0].default_value=.102
    output=nt.nodes.get('Material Output')
    output.location=(327,204)
    nt.links.new(tr.outputs[0],mix.inputs[1]);nt.links.new(bs.outputs[0],mix.inputs[2])
    nt.links.new(mix.outputs[0],output.inputs[0])
    return m

def drops(frames,add):
    q=frames[0]['air']
    intensity=max(r['air']['rain'] for r in frames)
    amount=min(1.7,intensity/5)**.614 if intensity>.033 else 1.
    n=round(amount*10496)
    k=np.arange(n)
    seed=hash21(k,3.1)
    speed=np.stack((np.full(n,.39*q['wind']),np.full(n,.166*q['wind']),-6.83-2.7*seed),axis=1)
    size=np.array([89.,89.,21.])
    origin=np.array([46.,46.,.022])
    phase=np.stack([hash21(k,x) for x in (.87,12.43,38.44)],axis=1)
    start=(phase*size+q['t']*speed)%size
    base=start-origin
    # Six real vertices, tapered silhouette and a central ridge on each drop.
    h=hash21(k,45.)
    length=speed*(.0124+.005*h[:,None])
    axis=speed/np.linalg.norm(speed,axis=1)[:,None]
    radial=np.cross(axis,R)
    radial*=.0043/np.maximum(np.linalg.norm(radial,axis=1,keepdims=True),.0001)
    width=R[None,:]*(.0057+.0044*h[:,None])
    corners=np.stack((-length,width,radial,-width,-radial,length),axis=1)
    verts=(corners+base[:,None,:]).reshape(-1,3)
    side=[face for i in range(4) for face in ((0,1+i,1+(i+1)%4),(5,1+(i+1)%4,1+i))]
    faces=(np.asarray(side)[None,:,:]+k[:,None,None]*6).reshape(-1,3)
    me=bpy.data.meshes.new('Averse · particules')
    me.from_pydata(verts.tolist(),[],faces.tolist())
    me.materials.append(streak_material())
    me.update()
    obj=bpy.data.objects.new('Averse · 89 × 89 × 21 m',me)
    obj['dropCount']=n
    obj['fallRangeMetresPerSecond']=[6.83,9.53]
    obj['precipitationMMH']=intensity
    geom.collection('00 · Optique et lumière/Conditions').objects.link(obj)
    obj.visible_shadow=False;obj.visible_diffuse=False;obj.visible_glossy=False
    for name,value in [('Départ',start/size),('Vitesse',speed/size)]:
        att=me.attributes.new(name,'FLOAT_VECTOR','POINT')
        att.data.foreach_set('vector',np.asarray(np.repeat(value,6,axis=0),'f').ravel())
    G=Graph('Averse · volume et abris')
    G.tree.description='The first two channels of the embedded survey are roof and canopy heights in metres.'
    elapsed=G.value('Durée · s',6,[(r['frame'],(r['ms']-frames[0]['ms'])*.001) for r in frames],add)
    def attr(name,row):
        a=G.node('GeometryNodeInputNamedAttribute',1,row,name)
        a.data_type='FLOAT_VECTOR';a.inputs['Name'].default_value=name
        return a.outputs['Attribute']
    f,v=G.scalar,G.vector
    start=attr('Départ',2)
    move=v(2,5,'SCALE',attr('Vitesse',4),elapsed,'Dérive et chute')
    phi=v(4,4,'FRACTION',v(3,3,'ADD',start,move),None,'Volume périodique')
    offset=v(6,1,'MULTIPLY',v(5,1,'SUBTRACT',phi,start),size)
    wet=G.node('GeometryNodeSetPosition',7,0,'Pluie')
    G.bind(G.group_in.outputs['Geometry'],wet.inputs['Geometry'])
    G.bind(offset,wet.inputs['Offset'])
    im=G.node('GeometryNodeImageTexture',5,4,'Altitudes')
    im.inputs['Image'].default_value=survey();im.interpolation='Closest';im.extension='EXTEND'
    G.bind(phi,im.inputs['Vector'])
    heights=G.node('ShaderNodeSeparateXYZ',6,4)
    G.bind(im.outputs['Color'],heights.inputs[0])
    z=G.node('ShaderNodeSeparateXYZ',5,6)
    G.bind(phi,z.inputs[0])
    top=f(6,6,'MULTIPLY_ADD',z.outputs[2],21.,.208,'Portée')
    blocked=f(7,3,'GREATER_THAN',heights.outputs[0],top)
    tree=f(7,4,'GREATER_THAN',heights.outputs[1],f(6,7,'SUBTRACT',top,.08))
    block=G.node('GeometryNodeDeleteGeometry',10,0,'Toits, auvents et feuillage')
    block.domain='POINT'
    G.bind(wet.outputs[0],block.inputs[0])
    # Some rain passes through crowns in summer. The same rain above a
    # canopy is unaffected. The street is exposed beneath bare branches.
    parity=G.node('ShaderNodeSeparateXYZ',6,8,'Dispersion')
    G.bind(attr('Vitesse',8),parity.inputs[0])
    under=f(8,5,'MULTIPLY',tree,f(7,7,'LESS_THAN',parity.outputs[2],(-9.53+2.7*.774*q['leaf'])/21.))
    G.bind(f(9,3,'MAXIMUM',blocked,under),block.inputs['Selection'])
    out=G.node('NodeGroupOutput',11,0)
    G.bind(block.outputs[0],out.inputs[0])
    G.apply(obj,'Masque sous les toits')
    obj.hide_viewport=obj.hide_render=intensity<=.033
    return {'object':obj.name,'count':int(n),'active':not obj.hide_render}

def surface_water(frames,add):
    # The falloff is keyed independently of the visible shower. This is
    # important for a dry interval just after the rain.
    if max(r['air']['wet'] for r in frames)<.001:return []
    targets=[]
    for mat in list(bpy.data.materials):
        if not mat.use_nodes or mat.pass_index not in (2,3,8):continue
        if mat.name in ('sand','flint'):continue
        nt=mat.node_tree
        bs=nt.nodes.get('Principled BSDF')
        if not bs:continue
        x,y=bs.location
        def put(kind,col,row):
            n=nt.nodes.new(kind)
            n.location=(x-980+col*206,y-810-row*288)
            return n
        def mul(sock,gain,label):
            m=put('ShaderNodeMath',3,2);m.operation='MULTIPLY';m.inputs[1].default_value=gain
            nt.links.new(sock,m.inputs[0]);m.label=label
            return m
        wet=put('ShaderNodeValue',2,1);wet.label='Sol humide'
        port=wet.outputs[0]
        series=[(r['frame'],r['air']['wet']) for r in frames]
        port.default_value=series[0][1]
        if max(x[1] for x in series)-min(x[1] for x in series)>.001:
            add(nt,'Séchage',port.path_from_id('default_value'),0,series)
        loc=put('ShaderNodeNewGeometry',0,0)
        noise=put('ShaderNodeTexNoise',1,0)
        noise.inputs['Scale'].default_value=1.61
        noise.inputs['Detail'].default_value=4.
        nt.links.new(loc.outputs['Position'],noise.inputs['Vector'])
        pool=put('ShaderNodeMapRange',2,0)
        for k,r in zip(('From Min','From Max','To Min','To Max'),(.307,.662,.135,.72 if mat.pass_index==2 else .484)):
            pool.inputs[k].default_value=r
        nt.links.new(noise.outputs['Fac'],pool.inputs[0])
        film=put('ShaderNodeMath',3,0);film.operation='MULTIPLY'
        nt.links.new(pool.outputs[0],film.inputs[0]);nt.links.new(port,film.inputs[1])
        nt.links.new(film.outputs[0],bs.inputs['Coat Weight'])
        bs.inputs['Coat IOR'].default_value=1.334
        bs.inputs['Coat Roughness'].default_value=.16 if mat.pass_index==2 else .222
        c=bs.inputs['Base Color'];darken=put('ShaderNodeMixRGB',4,1)
        darken.blend_type='MULTIPLY'
        shade=mul(port,1.,'Assombrissement')
        nt.links.new(shade.outputs[0],darken.inputs[0])
        if c.links:nt.links.new(c.links[0].from_socket,darken.inputs[1])
        else:darken.inputs[1].default_value=c.default_value
        darken.inputs[2].default_value=(.425,.453,.496,1.) if mat.pass_index==2 else (.707,.723,.738,1.)
        nt.links.new(darken.outputs[0],c)
        targets.append(mat.name)
    return targets

