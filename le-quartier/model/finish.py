"""Blender material library, in sRGB paint colours. Scans are licensed CC0.
The wall stone is drawn in geometry. No photographs of architecture are mapped.
"""
import json
from geom import *
from pathlib import Path
src=Path(__file__).parent/'textures'
scans=json.loads((src/'sources.json').read_text())
# Pass indices also used by the web renderer and the Embree surface classifier
# 1 masonry, 2 road, 3 pavement, 4 metal roof, 5 glass, 6 leaves, 7 wood/iron,
# 8 marking, 9 artificial light, 10 fabric, 11 bread/produce, 12 exposed soil,
# 13 internal wall, 14 screen, 15 background pane, 16 tree bark
def textured(key,c,source,scale=None,amount=.56,rough=.72,depth=.0016,metal=0,idx=1,angle=0):
    m=material(key,c,rough,metal,idx=idx)
    nt=m.node_tree;link=nt.links.new
    def node(name,x,y):
        a=nt.nodes.new('ShaderNode'+name);a.location=(x,y);return a
    p=nt.nodes.get('Principled BSDF')
    p.location=(160,160)
    nt.nodes.get('Material Output').location=(490,170)
    ge=node('NewGeometry',-1340,30)
    ma=node('Mapping',-1130,10)
    if not scale:scale=scans[source]['dimensionsMM'][0]*.001
    if isinstance(scale,(tuple,list)):ma.inputs[3].default_value=[1/x for x in scale]
    else:ma.inputs[3].default_value=(1/scale,)*3
    ma.inputs[2].default_value=(0,0,angle)
    link(ge.outputs['Position'],ma.inputs[0])
    def img(tag,y):
        im=node('TexImage',-885,y)
        im.image=bpy.data.images.load(str(src/(source+'-'+tag+'.jpg')),check_existing=True)
        im.image.colorspace_settings.name='Non-Color'
        im.projection='BOX'
        im.projection_blend=.12
        link(ma.outputs[0],im.inputs['Vector'])
        return im.outputs[0]
    col=img('color',395)
    factor=255./sum(scans[source]['color']['mean'])*3
    mult=node('VectorMath',-600,395);mult.operation='SCALE'
    mult.inputs['Scale'].default_value=factor
    link(col,mult.inputs[0])
    mix=node('MixRGB',-335,375)
    mix.blend_type='MULTIPLY';mix.inputs[0].default_value=amount
    mix.inputs[1].default_value=(*linear(c),1)
    link(mult.outputs[0],mix.inputs[2]);link(mix.outputs[0],p.inputs['Base Color'])
    rg=node('MapRange',-347,86)
    av=1./factor
    rg.inputs[1].default_value=av-.16
    rg.inputs[2].default_value=av+.16
    rg.inputs[3].default_value=min(.98,rough+.095)
    rg.inputs[4].default_value=rough-.12
    link(col,rg.inputs[0]);link(rg.outputs[0],p.inputs['Roughness'])
    if depth:
        b=node('Bump',-84,-130)
        b.inputs['Strength'].default_value=.59;b.inputs['Distance'].default_value=depth
        link(img('height',-68),b.inputs['Height'])
        link(b.outputs[0],p.inputs['Normal'])
    return m
def noise_paint(name,a,b,freq,rough=.67,bump=.0008,metal=0,idx=1,stretch=(1,1,1)):
    m=material(name,a,rough,metal,idx=idx)
    nt=m.node_tree;link=nt.links.new;p=nt.nodes.get('Principled BSDF')
    nt.nodes.get('Material Output').location=(620,100)
    p.location=(280,90)
    g=nt.nodes.new('ShaderNodeNewGeometry');g.location=(-820,180)
    s=nt.nodes.new("ShaderNodeVectorMath");s.operation="MULTIPLY";s.location=(-644,166)
    s.inputs[1].default_value=stretch;link(g.outputs[0],s.inputs[0])
    n=nt.nodes.new('ShaderNodeTexNoise');n.location=(-428,193)
    n.inputs['Scale'].default_value=freq;n.inputs['Detail'].default_value=5;n.inputs['Roughness'].default_value=.69
    link(s.outputs[0],n.inputs[0])
    mix=nt.nodes.new('ShaderNodeValToRGB');mix.location=(-88,299)
    for i,c in enumerate([a,b]):
        mix.color_ramp.elements[i].position=.25+.5*i
        mix.color_ramp.elements[i].color=(*linear(c),1)
    link(n.outputs[0],mix.inputs[0]);link(mix.outputs[0],p.inputs['Base Color'])
    if bump:
        b=nt.nodes.new('ShaderNodeBump');b.location=(-37,0)
        b.inputs['Distance'].default_value=bump;b.inputs['Strength'].default_value=.52
        link(n.outputs[0],b.inputs['Height']);link(b.outputs[0],p.inputs['Normal'])
    return m
def glazing(key,ratio,tint,rough=.064):
    m=material(key,'5b6565',rough,0,idx=5)
    nt=m.node_tree;link=nt.links.new
    gl=nt.nodes.get('Principled BSDF')
    gl.location=(-180,-100)
    gl.inputs['Base Color'].default_value=(.82,.88,.92,1)
    gl.inputs['Metallic'].default_value=1
    out=nt.nodes.get('Material Output');out.location=(520,150)
    tr=nt.nodes.new('ShaderNodeBsdfTransparent');tr.inputs[0].default_value=(*linear(tint),1);tr.location=(-175,122)
    fr=nt.nodes.new('ShaderNodeFresnel');fr.inputs[0].default_value=1.505;fr.location=(-805,488)
    weight=nt.nodes.new('ShaderNodeMath');weight.operation='MULTIPLY_ADD';weight.location=(-414,490)
    weight.inputs[1].default_value=.74;weight.inputs[2].default_value=ratio
    link(fr.outputs[0],weight.inputs[0])
    mix=nt.nodes.new('ShaderNodeMixShader');mix.location=(168,228)
    link(weight.outputs[0],mix.inputs[0]);link(tr.outputs[0],mix.inputs[1]);link(gl.outputs[0],mix.inputs[2])
    link(mix.outputs[0],out.inputs[0])
    return m
def leaf(name,c):
    m=material(name,c,.58,idx=6)
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Specular IOR Level'].default_value=.31
    p.inputs['Sheen Weight'].default_value=.07
    nt=m.node_tree;link=nt.links.new
    out=nt.nodes.get('Material Output');out.location=(567,46)
    tr=nt.nodes.new('ShaderNodeBsdfTranslucent');tr.inputs[0].default_value=(*linear(c),1);tr.location=(-100,390)
    mix=nt.nodes.new('ShaderNodeMixShader');mix.location=(300,307);mix.inputs[0].default_value=.235
    link(p.outputs[0],mix.inputs[1]);link(tr.outputs[0],mix.inputs[2]);link(mix.outputs[0],out.inputs[0])
def palette():
    # A range of warm oolitic stones and two fine tooling scales
    for i,c in enumerate(['e0d1b9','d7c6ad','e5d6c1','dcccb6','d4c3ae','dfceb9','e9ddc9','d8cbb8','cfbda5','c8b49d']):
        textured('lutece'+str(i),c,'white_plaster_02',2.13,.651,.74,.00135)
    textured('sill','efe4cf','plastered_wall',1.45,.84,.62,.00125)
    textured('eve','d6c7ad','grey_plaster_02',2.8,.33,.79,.0023)
    textured('repair','bcae9a','grey_plaster_02',1.3,.52,.79,.0022)
    textured('plinth','786a5d','concrete_floor',1.42,.84,.55,.0022)
    textured('grit','8d7867','smooth_concrete_floor',1.71,.46,.74,.0023)
    textured('brun','684435','rosewood_veneer_02',(1.37,1.37,1.22),1,.38,.0038,idx=7)
    for key,c in [('chene','a66634'),('walnut','754125'),('oak','985831'),('darkoak','482c1d'),('parquet','b7895f'),('mahogany','553022'),('crate','aa7b51'),('beech','c0915e'),('chestnut','834726')]:
        noise_paint(key,c,{'chene':'623a1e','walnut':'412014','oak':'ab6633','darkoak':'6a3616','parquet':'92633e','mahogany':'331c15','crate':'d09966','beech':'a57b57','chestnut':'b57349'}[key],21.5,.41,.0005,idx=7,stretch=(2.1,2.1,.10))
    textured('macadam','323137','clean_asphalt',2.14,1,.865,.036,idx=2)
    textured('patch','2d2c2d','asphalt_02',3.3,.69,.78,.004,idx=2,angle=.61)
    textured('gutter','61594f','smooth_concrete_floor',1.24,.62,.68,.003,idx=2)
    textured('bark','685d50','bark_platanus',(1.27,1.27,1.93),1,.77,.025,idx=16)
    textured('curb','c6b5a3','concrete_floor',1.15,.85,.67,.003,idx=3)
    for i,c in enumerate(['bcb0a0','b3a79a','bcafa2','c8b7a5','b5a899','c3b4a1','bab0a6','c8baae','ae9f93','b7a08e','b8aea6','bcb2ac']):
        textured('paver'+str(i),tuple(t*f for t,f in zip(linear(c),(.789,.735,.837))),'concrete_floor',1.81,.81,.76,.002,idx=3,angle=i*.34)
    textured('zebra','e5e0d8','asphalt_02',2.12,.53,.73,.004,idx=8)
    textured('roadgold','b7a067','clean_asphalt',1.7,.76,.78,.012,idx=8)
    for i,c in enumerate(['707988','727c8a','7c8593','687482','626e7d','88909b']):
        textured('zinc'+str(i),c,'white_plaster_02',2.72,.8,.42,.001,metal=.51,idx=4,angle=i*.19)
    for name,c,r,me in [
        ('forge','222122',.34,.66),('black','151617',.42,.33),('iron','292e2d',.43,.57),('post','222d2c',.32,.56),
        ('slate','3f474f',.45,.5),('gun','4b4d4c',.32,.65),('lead','7e827e',.43,.55),('steel','a1a8ac',.28,.72),
        ('chrome','d0d5d8',.20,.9),('bronze','795332',.36,.63),('brass','c0934f',.27,.77),('gold','f0bb73',.26,.62),
        ('verdigris','47625a',.54,.48),('patina','415247',.58,.44),('oldgold','957041',.53,.61),
        ('coal','262623',.53,.21),('seal','252423',.61,0),('gutterpipe','999b98',.41,.63),
        ('mercerie','584c43',.42,.18),('cream','e7dcc6',.44,.05),('milk','faf4df',.38,0),('faience','ddd8cf',.18,0),
        ('moss','454a26',.8,0),('clay','ae5d3b',.64,0),('terra','9c4625',.7,0),('tar','392d27',.72,0),
        ('sage','647359',.45,.06),('laurel','435443',.39,.06),('menthe','93967a',.53,.05),
        ('wine','541622',.45,.03),('oxblood','3d101b',.45,.02),('lemon','f5dd9b',.52,0),('vieil','9f9b85',.62,0),
        ('porcelain','f0eeec',.19,.06),('vermilion','a03e2d',.34,.07),('paris','16335a',.34,.19),
        ('verdure','215244',.32,.09),('blue','334253',.51,.22),('putty','82766b',.7,0),('stain','897868',.74,0),
        ('charcoal','30282a',.51,.1),('linen','ddd4c6',.81,0),('bluegrey','667077',.65,0),('rubber','1d1b1b',.63,0)]:
        material(name,c,r,me,idx=7 if me>.01 else 1)
    for n,c,idx in [('mortar','918779',1),('sand','807268',3),('soil','423425',12),('windowblack','171616',15),('tv','142335',14),('ivory','e5dcc9',13),('salon','cfc4b6',13),('paper','f3eadc',10),('flint','6a6259',3)]:
        material(n,c,.74 if n!='tv' else .16,idx=idx)
    for j,c in enumerate(['#ddd5c5','#f5eee3','#b2a28f','#dfcdbc','#8d877d','#c9ada1','#80949b','#cdbd96','#9a8b7c','#dbd1c7','#819184','#cfb297']):
        material('drape'+str(j),c,.91,idx=10)
    noise_paint('burgundy','370718','651627',4.2,.86,.0007,idx=10)
    noise_paint('canvas','d1b18d','f1e4c9',8.,.87,.00055,idx=10)
    noise_paint('tactile','b4ab9b','e9e3d8',22.,.74,.0006,idx=3)
    material('joint BEV','80786e',.86,idx=3)
    material('plot BEV','dad3c6',.59,idx=3)
    noise_paint('cedar','9a5c35','d4a36a',7.4,.51,.0006,idx=7,stretch=(.12,3,3))
    noise_paint('crust','984616','f0b858',13,.62,.001,idx=11)
    noise_paint('baked','69270d','c27324',14,.55,.00094,idx=11)
    noise_paint('croissant','ab5119','f0c172',25,.54,.00087,idx=11)
    noise_paint('croute','7f3513','d88a3f',36,.44,.00072,idx=11)
    noise_paint('farine','8b4e27','f9e3bc',33,.83,.00077,idx=11)
    noise_paint('malt','592211','aa6743',25,.66,.00091,idx=11)
    noise_paint('mie','c28245','f2ce88',57,.86,.00063,idx=11)
    material('papier','b78f63',.78,idx=11)
    noise_paint('lime','cdbda7','eadfc6',4.6,.76,.001,idx=1)
    glazing('vitrine',.058,'fffbf6',.047)
    m=glazing('Porte · verre clair',.132,'f6fcff',.021)
    m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.636,.828,.983,1)
    material('Laiton · tirant poli','f9c775',.221,.74,idx=7)
    material('Feuille · or mat','dfbd7d',.384,.48,idx=7)
    glazing('verre',.104,'e6eeed',.062)
    # Double glazing in the new residence retains an angular reflection
    # even when the room beyond is unlit. Each light has its own bow.
    for j,(rho,rough) in enumerate(((.168,.034),(.19,.048),(.206,.031),(.178,.056))):
        m=glazing('baie'+str(j),rho,'f5f7f4',rough)
        nt=m.node_tree;link=nt.links.new
        principal=nt.nodes.get('Principled BSDF')
        principal.inputs['Metallic'].default_value=.896
        principal.inputs['Base Color'].default_value=(.724,.828,.909,1)
        geo=nt.nodes.new('ShaderNodeNewGeometry');geo.location=(-1290,-356)
        wobble=nt.nodes.new('ShaderNodeTexNoise');wobble.location=(-1048,-391)
        wobble.inputs['Scale'].default_value=.747+.142*j
        wobble.inputs['Detail'].default_value=1.36
        link(geo.outputs['Position'],wobble.inputs[0])
        bump=nt.nodes.new('ShaderNodeBump');bump.location=(-533,-254)
        bump.inputs['Strength'].default_value=.21
        bump.inputs['Distance'].default_value=.016
        link(wobble.outputs['Fac'],bump.inputs['Height'])
        link(bump.outputs[0],principal.inputs['Normal'])
    glazing('atelier',.147,'e3eceb',.079)
    glazing('ancien',.176,'d3dcdb',.093)
    glazing('deco',.06,'fafcfb',.05)
    for i,c in enumerate(['3e5224','5a6c29','74862b','97a448','9aab35','889131','b8b257','afba42','55601b','525d2e','264429','4a602d','718441','88935a','a5ac6b','374e31','475532','7b8324','a5aa30','bdb855']):
        leaf('leaf'+str(i),c)
    for key,c in [('lamp','ffdc95'),('bulb','ffdc9b'),('sconce','ffd480'),('shoplamp','ffbf6a'),('neon','fff4d8'),('read','ffe3b2')]:
        material(key,c,.39,emission=(c,{'lamp':1.5,'bulb':3.5,'shoplamp':6,'neon':2}.get(key,2.2)),idx=9)
    material('lettres','ffe3ad',.34,.26,emission=('ffcf8c',.45),idx=11)
