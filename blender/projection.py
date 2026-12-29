"""Projection centrale de Paris sur la géométrie IGN, de jour et de nuit."""
import bpy,math
from mathutils import Vector

def photograph(s,cam,origin,forward,right,obj,group,rig,here):
    # L’appui est vu à 40 mm. La photographie de la rue est au téléobjectif.
    # Les deux prises partagent la verticale, le point de vue et l'azimut.
    city=bpy.data.scenes.new('02  ·  Rue Laffitte  /  Ville')
    city.world=s.world.copy()
    for c in list(s.collection.children):
        if c!=rig:
            city.collection.children.link(c)
            s.collection.children.unlink(c)
    city.render.engine='CYCLES';city.cycles.samples=min(6,s.cycles.samples)
    city.cycles.use_denoising=False;city.cycles.device=s.cycles.device
    city.render.resolution_x=s.render.resolution_x;city.render.resolution_y=s.render.resolution_y
    city.render.resolution_percentage=100
    city.render.film_transparent=True
    city.render.filter_size=1.6
    city.view_settings.view_transform='AgX';city.view_settings.look='AgX - Medium High Contrast'
    city.render.use_persistent_data=True
    city.render.image_settings.file_format='PNG'
    city['origine']='48.871058 N, 2.336817 E · boulevard des Italiens'
    city['sources']=s['sources']
    photo=cam.copy();photo.data=cam.data.copy()
    photo.name='Perspective du cliché · calage estimé'
    city.collection.objects.link(photo);city.camera=photo
    # Focale équivalente après recadrage horizontal. Ordonnées vers le bas.
    # Recul de la caméra. Conserver la correspondance des trois clichés
    # en élargissant leur champ ensemble autour du sommet de la butte.
    w=1672;h=941;zoom=.90
    F=10752*zoom;horizon=230+(1042-230)*zoom
    scale=2.16*zoom;left=190;top=230+(-93-230)*zoom
    photo.data.lens=36*F/w
    photo.data.shift_y=(horizon-.5*h)/w
    photo.data.dof.use_dof=False
    photo.data.clip_start=4
    photo.data.dof.focus_object=None
    # Image haute résolution dans son orientation native. Même projection sur
    # les murs, les versants et le cyclorama au-delà de la butte.
    im=bpy.data.images.load(str(here.parent/'references'/'rue-laffitte.jpg'))
    im.name='Rue Laffitte · Tangopaso · Domaine public'
    im.pack();im.filepath='//rue-laffitte.jpg'
    mat=bpy.data.materials.new('PHOTO  ·  Montmartre  /  Jour et nuit')
    mat.use_nodes=True;nt=mat.node_tree;nt.nodes.clear();link=nt.links.new
    def node(t,x,y,title=''):
        n=nt.nodes.new('ShaderNode'+t);n.location=(x,y);n.label=title
        return n
    def mathnode(op,x,y,a,b):
        n=node('Math',x,y);n.operation=op;n.hide=True
        for i,k in enumerate([a,b]):
            if isinstance(k,(int,float)):n.inputs[i].default_value=k
            else:link(k,n.inputs[i])
        return n.outputs[0]
    def dot(v,y):
        a=node('VectorMath',-1240,y);a.operation='DOT_PRODUCT'
        link(local.outputs[0],a.inputs[0]);a.inputs[1].default_value=v
        return a.outputs['Value']
    position=node('NewGeometry',-1770,130)
    local=node('VectorMath',-1490,120,'Point de vue')
    local.operation='SUBTRACT';link(position.outputs['Position'],local.inputs[0]);local.inputs[1].default_value=origin
    f=dot(forward,90);x=dot(right,360);z=dot((0,0,1),-171)
    def project(p,y,j,base):
        a=mathnode('DIVIDE',-1015,y,p,f)
        b=mathnode('MULTIPLY',-836,y,a,F/(j*scale))
        return mathnode('ADD',-638,y,b,base)
    u=project(x,314,750,(w*.5-left)/(scale*750))
    v=project(z,14,1000,1-(horizon-top)/(scale*1000))
    combine=node('CombineXYZ',-420,240,'Point de fuite')
    link(u,combine.inputs[0]);link(v,combine.inputs[1])
    tex=node('TexImage',-184,240,'Rue Laffitte · 3 312 × 4 416')
    tex.image=im;tex.extension='EXTEND';tex.interpolation='Linear'
    link(combine.outputs[0],tex.inputs[0])
    mult=node('VectorMath',199,240,'Balance des blancs')
    mult.operation='MULTIPLY';link(tex.outputs[0],mult.inputs[0])
    rgb=node('Gamma',409,250,'Réponse de la pellicule')
    link(mult.outputs[0],rgb.inputs[0])
    # La modulation reste dans l'espace du cliché. Les détails d'architecture
    # gardent leurs coordonnées jusque dans le brouillard.
    lamp=node('VectorMath',630,272,'Éclairage urbain')
    lamp.operation='MULTIPLY';link(rgb.outputs[0],lamp.inputs[0])
    base=node('VectorMath',835,262,'Diffusion atmosphérique')
    base.operation='ADD';link(lamp.outputs[0],base.inputs[0])
    from nuit import nocturne
    final,nightgrade=nocturne(here,node,mathnode,link,u,v,base.outputs[0])
    em=node('Emission',2176,268)
    link(final.outputs[0],em.inputs[0])
    out=node('OutputMaterial',2396,275);link(em.outputs[0],out.inputs[0])
    geo=bpy.data.meshes.new('Cyclorama · ciel au-delà de la butte')
    geo.from_pydata([origin+forward*2800+right*x+Vector((0,0,z)) for x,z in [(-540,-530),(540,-530),(540,630),(-540,630)]],[],[(0,1,2,3)])
    geo.materials.append(mat);geo.update()
    screen=obj('Fond de ciel · 2,8 km',geo,city.collection)
    screen.hide_viewport=True;screen.visible_shadow=False
    city.view_layers[0].material_override=mat
    city.view_layers[0].name='Projection photographique'
    # La caméra de premier plan conserve l'optique et le point du rebord.
    s.name='01  ·  La fenêtre  /  Paris'
    s.use_nodes=True;nt=s.node_tree
    fg=next(n for n in nt.nodes if n.type=='R_LAYERS')
    for n in list(nt.nodes):
        if n!=fg and n.name!='Brume':nt.nodes.remove(n)
    nt.nodes['Brume'].hide=True;nt.nodes['Brume'].location=(-515,-423)
    fg.location=(-360,-67);fg.label='Appui en pierre'
    sheet=nt.nodes.new('CompositorNodeRLayers');sheet.scene=city;sheet.layer=city.view_layers[0].name
    sheet.location=(-798,365);sheet.label='Paris · projection de la photographie'
    blur=nt.nodes.new('CompositorNodeBlur');blur.filter_type='GAUSS';blur.size_x=blur.size_y=max(2,round(s.render.resolution_x/765));blur.location=(-422,349)
    nt.links.new(sheet.outputs[0],blur.inputs[0])
    over=nt.nodes.new('CompositorNodeAlphaOver');over.location=(-3,112)
    nt.links.new(blur.outputs[0],over.inputs[1]);nt.links.new(fg.outputs[0],over.inputs[2])
    out=nt.nodes.new('CompositorNodeComposite');out.location=(309,117)
    nt.links.new(over.outputs[0],out.inputs[0])
    def grade(name):
        tint,exp,gain,haze={
           'jour':((1,.985,.99),1.37,(1.54,1.54,1.54),(.0,.0,.0)),
           'pluie':((.86,.932,1.025),1.35,(.78,.78,.78),(.038,.042,.049)),
           'soleil':((1,.904,.808),1.54,(1.07,1.04,1.03),(.012,.012,.019)),
           'aurore':((.82,.946,1.17),1.1,(.247,.247,.247),(.006,.009,.012)),
           'nuit':((.81,.92,1.1),1.21,(.024,.024,.024),(.003,.004,.006)),
        }[name]
        mult.inputs[1].default_value=tint;rgb.inputs[1].default_value=exp
        lamp.inputs[1].default_value=gain;base.inputs[1].default_value=haze
        nightgrade(name)
    return grade

