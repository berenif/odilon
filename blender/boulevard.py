"""Décor de rue fictif au premier plan du panorama. Unités en mètres.
Rendu avec fond transparent et une passe pour les obstacles devant la rue.
"""
from pathlib import Path
import math,sys,random,bpy
from mathutils import Vector
from math import sin,cos,radians
sys.path.insert(0,str(Path(__file__).resolve().parent))
from immeuble import Batch,building
from matieres import materials,stone
out=Path(__file__).resolve().parents[1]/'dist'/'boulevard'
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name='03 · Le boulevard'
bpy.context.preferences.filepaths.save_version=0
q='--essai' in sys.argv
sc.render.engine='CYCLES'
sc.cycles.samples=6 if q else 32
sc.cycles.max_bounces=4
sc.cycles.use_denoising=True
sc.cycles.sample_clamp_indirect=3
sc.render.film_transparent=True
sc.render.resolution_x=2720
sc.render.resolution_y=880
sc.render.resolution_percentage=50 if q else 100
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGBA'
sc.view_settings.view_transform='AgX'
try:
    pref=bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type='OPTIX';pref.get_devices()
    if any(d.type=='OPTIX' for d in pref.devices):
        for d in pref.devices:d.use=d.type=='OPTIX'
        sc.cycles.device='GPU'
except Exception as error:print(error)
world=bpy.data.worlds.new("Sur les toits")
world.use_nodes=True
bg=world.node_tree.nodes.get('Background')
sc.world=world
def group(name):
    g=bpy.data.collections.new(name)
    sc.collection.children.link(g)
    return g
back=group('Façades et chaussée')
front=group('Devant les passants')
lights=group('Éclairage public')
def lamp(name,kind,loc,color,power,r):
    l=bpy.data.lights.new(name,kind)
    l.energy=power;l.color=color
    obj=bpy.data.objects.new(name,l)
    lights.objects.link(obj)
    obj.location=loc
    if kind=='SUN':
        l.angle=r
        obj.rotation_euler=Vector((.44,-.91,-.76)).to_track_quat('-Z','Y').to_euler()
    else:l.shadow_soft_size=r
    return obj
sun=lamp("Ciel couvert","SUN",(0,0,20),(1,.905,.84),.55,.37)
# Milieu de la chaussée en (996,857), image de référence 1672 x 941.
# Le rendu de rue occupe (260,500) à (1620,940).
az,el=radians(25),radians(19)
forward=Vector((-sin(az)*cos(el),cos(az)*cos(el),-sin(el)))
right=Vector((cos(az),sin(az),0))
up=right.cross(forward)
bpy.ops.object.camera_add()
cam=sc.camera=bpy.context.object
cam.name="Depuis l'entresol · perspective longue"
cam.data.type='ORTHO'
cam.data.ortho_scale=1360/8.9
cam.data.clip_end=1600
cam.location=-forward*340-right*(56/8.9)+up*(137/8.9)
cam.rotation_euler=forward.to_track_quat('-Z','Y').to_euler()
rng=random.Random(274)
rr=rng.uniform
m=materials()
for key,c in dict(pave=(.21,.20,.185),marque=(.53,.506,.426),bitume=(.103,.105,.114),velours=(.261,.022,.021),pin=(.018,.061,.047),laiton=(.26,.152,.065),boutique=(.18,.151,.09),veilleuse=(.33,.293,.157),bar=(.29,.19,.098),cafe=(.35,.17,.086),ecorce=(.122,.086,.049),tilleul=(.078,.104,.037),reflet=(.156,.191,.081)).items():
    m[key]=stone('stone' if key in ['pave','bitume','ecorce','tilleul'] else key,c)
def bs(key):return next(n for n in m[key].node_tree.nodes if n.type=='BSDF_PRINCIPLED')
bs('bitume').inputs['Roughness'].default_value=.4
def bat(x,y,d,w,h,top,seed,where=back):
    # L'origine du générateur de façades sert à sélectionner les faces visibles.
    dx,dy=-153,311
    ring=[(dx+x+i,dy+y+j) for i,j in [(0,0),(w,0),(w,d),(0,d)]]
    o=building('Îlot '+str(seed),ring,0,top,2,seed,m,where,eave=h)
    o.location.x-=dx;o.location.y-=dy
# Un retour d'immeuble coupe la vue de la rue vers la gauche.
bat(-57,-23,14.4,18,13.8,16.8,923,front)
bat(-39,-21,12.3,16,10.2,13.4,1291,front)
bat(-39,7.7,10.7,17,9.32,11.86,1281)
bat(-22,7.6,13,14,9.53,12.33,9104)
bat(-8,7.65,11.3,18.3,12.39,15.42,71)
bat(10.3,7.71,12.5,13.9,9.31,13.02,14891)
bat(24.2,7.83,10.8,20.7,14.61,18.32,2381)
bat(44.9,7.65,12.6,19.5,16.1,19.6,21271)
bat(64.4,7.65,12.6,22.7,13.2,16.5,12)
# L'immeuble de gauche descend sous l'horizon de l'appui.
# La contre-allée en contrebas se lit derrière les toits du pâté le plus proche.
for x,y,w,d in [(-57,-23,18,14.4),(-39,-21,16,12.3)]:
    o=Batch()
    o.rect(x,y,-14,w,d,14,'plaster')
    for j in range(round(w/2.87)):
        for k in range(3):
            u=x+.75+j*2.88
            z=-2.64-3.1*k
            o.rect(u,y-.074,z,1.21,.087,2.1,'glass_dark')
            o.rect(u-.106,y-.15,z-.06,1.42,.25,.085,'stone')
            o.rect(u+.56,y-.106,z,.071,.089,2.1,'wood')
    o.finish("En contrebas",m,front)
bat(-38,-39,12.6,20.9,6.1,8.85,2395,front)
bat(-17.1,-40,10.4,14.8,4.41,7.81,319,front)
bat(-2.3,-39,11.4,21.7,6.04,9.34,771,front)
bat(19.4,-39,11.4,16.3,5.9,8.2,6482,front)
bat(35.7,-38,11.4,15.2,12.51,15.41,18,front)
g=Batch()
g.rect(-39,-9.6,-.52,133,17.42,.51,'bitume')
for y,w in [(3.68,4.36),(-10,6.32)]:
    g.rect(-39,y,-.021,133,w,.149,'pave')
    for i in range(-39,72):
        g.rect(i,y if y>0 else y+w-.23,.007,.985,.237,.135,'stone',rr(.67,.98))
    for i in range(-39,72,8):
        g.rect(i,3.35 if y>0 else -3.64,-.006,.67,.29,.016,'iron')
    for i in range(-39,72,3):
        g.rect(i,y,.126,.017,w,.004,'zinc_dark')
for i in range(-39,71,6):
    if not -6<i<4:g.rect(i,-.048,-.008,1.94,.096,.011,'marque',rr(.36,.89))
for i in range(-3,4):
    g.rect(-3.2,i*.965-.253,0,3.73,.497,.003,'marque',rr(.56,.8))
for i in range(500):
    x=rr(-36,70)
    y=rng.choice([1,-1])*rr(.83,2.7)
    g.rect(x,y,0,rr(.04,1.05),rr(.04,.21),.001,'bitume',rr(.46,.79))
# Mur de soutènement et garde-corps du trottoir en surplomb.
g.rect(-39,-10,-15,111,1.,15,'stone')
for i in range(-39,70):
    if i%4==0:g.rect(i,-10.16,-12,.41,.35,12.51,'stone')
    g.rect(i,-10.18,.11,1,.46,.39,'stone')
    g.rect(i,-10.23,.5,1,.52,.085,'zinc_dark')
    g.rect(i,-9.99,.53,.065,.067,.64,'iron')
    g.rect(i,-9.99,1.17,1,.061,.071,'iron')
# Vitrines et mobilier. Éclairer séparément les travées d'une même devanture.
def shop(a,b,y,k,awake,blinds):
    width=b-a
    g.rect(a,y-.27,.17,width,.31,3.06,k,.88)
    g.rect(a-.1,y-.42,2.7,width+.2,.45,.48,k)
    for z in [2.67,3.18]:g.rect(a-.1,y-.47,z,width+.2,.36,.069,'laiton')
    num=round(width/1.53)
    for j in range(num):
        x=a+.12+j*(width-.24)/num
        w=(width-.24)/num
        glass=rng.choice(['cafe','bar','boutique','glass_warm']) if awake else 'glass'
        g.rect(x+.065,y-.34,.38,w-.13,.12,2.28,glass)
        g.rect(x+.063,y-.39,2.08,w-.12,.08,.063,k)
        g.rect(x+w*.48,y-.39,.36,.056,.06,2.32,k)
        g.rect(x-.08,y-.48,.16,.172,.34,2.58,k)
        for n in range(6):
            g.rect(x+rr(.14,w-.37),y-.382,.36,rr(.086,.26),.072,rr(.16,1.02),rng.choice([k,'wood','soot','glass_dark']))
        if awake and j%2==0:
            g.rect(x+w*.45,y-.422,1.8,.21,.096,.152,'veilleuse')
    if blinds:
        g.box((a,y-1.95,2.37),(width,0,0),(0,1.46,.38),(0,0,.074),k)
        g.rect(a,y-1.96,2.19,width,.068,.21,k)
        g.rect(a,y-1.966,2.195,width,.07,.033,'wood')
        for side in [a+.05,b-.06]:
            g.beam((side,y-1.92,2.38),(side,y-.32,2.07),.045,'iron')
    if awake:
        for i in range(0,num,3):
            lamp('Lumière de vitrine','POINT',(a+(i+1.3)*width/num,y-.97,1.92),(1,.48,.187),rr(22,52),.69)
shop(-21.55,-15.7,7.6,'pin',False,False)
shop(-11.82,-8.32,7.6,'iron',True,False)
shop(-7.75,-.82,7.65,'velours',True,True)
shop(2.94,9.95,7.65,'velours',True,True)
shop(10.72,15.35,7.71,'iron',False,False)
shop(19.2,23.72,7.71,'laiton',True,False)
shop(24.55,32.45,7.83,'pin',True,True)
shop(36.53,44.52,7.83,'pin',False,True)
shop(45.44,52.46,7.65,'iron',True,False)
shop(55.8,64.12,7.65,'iron',True,False)
for x in (-7.03,-5.24,4.17,6.09,8.2,25.19,27.32,29.52,31.25):
    y=6.37
    g.rect(x-.25,y-.25,.893,.53,.53,.065,'wood')
    g.rect(x-.043,y-.043,.11,.086,.086,.82,'iron')
    for s in [-.52,.52]:
        g.rect(x+s-.14,y-.21,.47,.32,.4,.06,'laiton')
        g.rect(x+s+math.copysign(.13,s),y-.21,.21,.05,.4,.61,'soot')
g.finish('Stores, terrasses et chaussée',m,back)
def lantern(g,x,y,h):
    for z,r,a in [(.14,.155,.33),(.47,.098,.84),(1.3,.063,h-1.3),(h-.34,.098,.091),(h-.16,.137,.16),(h+.48,.294,.063),(h+.54,.213,.053),(h+.58,.135,.064),(h+.6,.042,.217)]:
        g.rect(x-r,y-r,z,r*2,r*2,a,'iron')
    g.rect(x-.18,y-.18,h,.36,.36,.47,'veilleuse')
    for a in [-1,1]:
        for b in [-1,1]:
            g.beam((x+.145*a,y+.145*b,h),(x+.208*a,y+.208*b,h+.483),.042,'iron')
    lamp('Réverbère','POINT',(x,y-.15,h+.18),(1,.603,.29),215, .46)
def plane_tree(g,x,y,r):
    g.beam((x,y,.11),(x-.19,y,3.27),.268,'ecorce')
    for i in range(11):
        a=i*2.39
        z=rr(2.85,4.07)
        b=(x+sin(a)*rr(.68,2.31)*r,y+cos(a)*rr(.81,1.64)*r,z+rr(1.04,3.37)*r)
        g.beam((x-.19,y,rr(2.03,3.11)),b,rr(.072,.144),'ecorce')
        for k in range(4):
            p=(b[0]+rr(-.88,.88)*r,b[1]+rr(-.88,.88)*r,b[2]+rr(.24,1.22)*r)
            g.beam(b,p,.046,'ecorce')
            for n in range(111):
                xx,yy,zz=[j+rr(-1.32,1.32)*r for j in p]
                if math.dist((xx,yy,zz),p)>1.05*r:continue
                l=rr(.105,.351)*r
                g.add([(xx-l,yy,zz+rr(-.31,.31)),(xx,yy-l,zz+rr(-.31,.31)),(xx+l,yy,zz),(xx,yy+l,zz+rr(-.31,.31))],rng.choice(['tilleul','tilleul','reflet','park']),rr(.48,1.1))
for side in [-1,1]:
    g=Batch()
    y=side*4.05
    for x in ([-21.5,3.6,23.6,49.5] if side==1 else [-11.2,14.4,38.7,59]):
        lantern(g,x,y,4.93 if side==1 else 4.65)
    for x,r in ([(-16.1,1.19),(13.66,.94),(38.9,1.14)] if side==1 else [(-19.4,1.16),(32.4,1.05),(56,1.22)]):
        plane_tree(g,x,y+side*.13,r)
    for x in [-5.4,-3.93,1.27,2.7]:
        g.rect(x-.051,y-.051,.14,.102,.102,.92,'iron')
        g.rect(x-.063,y-.063,1.06,.126,.126,.079,'marque')
    g.finish('Tilleuls et réverbères',m,back if side==1 else front)
def exposure(night):
    bg.inputs[0].default_value=(.183,.298,.566,1) if night else (.78,.85,1,1)
    bg.inputs[1].default_value=.084 if night else .97
    sun.data.energy=.012 if night else .52
    for obj in lights.objects:
        if obj!=sun:obj.hide_render=not night
    for key,c,w in [('veilleuse',(1,.64,.31),7.8),('bar',(1,.51,.18),.62),('boutique',(1,.61,.27),.25),('cafe',(1,.46,.14),.41),('glass_warm',(1,.48,.183),.49)]:
        bs(key).inputs['Emission Color'].default_value=(*c,1)
        bs(key).inputs['Emission Strength'].default_value=w*(1 if night else .037)
def render(name):
    sc.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
exposure(False)
render('jour')
exposure(True)
render('nuit')
sc.render.filepath='//Boulevard.png'
sc['description']='Décor de fiction. Les voitures et les passants sont animés dans le navigateur.'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Boulevard.blend'),compress=True)
for obj in back.objects:obj.visible_camera=False
sc.cycles.samples=4
render('masque')
# Obstacles côté façades, pour les passants du trottoir opposé.
for obj in sc.objects:
    if obj.type=='MESH':obj.visible_camera='Tilleuls' in obj.name and obj.name in back.objects
render('arbres')
