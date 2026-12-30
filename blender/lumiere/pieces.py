"""Petits intérieurs en volume, éclairés séparément derrière les vitrages du soir."""
from math import cos, sin, pi
from pathlib import Path
from random import Random
import sys

import bpy

HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE.parent/i) for i in ('architecture','cadrage','')]
from paris import gpu_devices


def material(name,color,power=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Roughness'].default_value=.595
    if power:
        shader.inputs['Emission Color'].default_value=(*color,1)
        shader.inputs['Emission Strength'].default_value=power
    return m


def room(i,scene,palette):
    rng=Random(7412+i*31)
    x0,z0=(i%4-1.5)*3,(i//4-.5)*4
    wall,trim,wood,dark,bronze,glow,shade,cloth,blue,brown,clear=palette
    office=i>=4
    def shape(mat,vertices,faces):
        mesh=bpy.data.meshes.new(mat.name)
        mesh.from_pydata([(x+x0,y,z+z0) for x,y,z in vertices],[],faces)
        mesh.materials.append(mat)
        obj=bpy.data.objects.new(mat.name,mesh)
        scene.collection.objects.link(obj)
        return obj
    def box(mat,x,y,z,w,d,h):
        vertices=[(x+w*(j&1),y+d*(j>>1&1),z+h*(j>>2)) for j in range(8)]
        return shape(mat,vertices,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)])
    def lamp(x,y,z):
        vertices=[]
        sides=28
        for dz,r in [(0,.29),(.33,.178)]:
            for j in range(sides):
                v=2*pi*j/sides
                vertices.append((x+r*cos(v),y+r*sin(v),z+dz))
        shape(glow,vertices,[(j,(j+1)%sides,(j+1)%sides+sides,j+sides) for j in range(sides)])
    def light(x,y,z,power,color,size):
        data=bpy.data.lights.new('Point de lumière','POINT')
        data.energy,data.color,data.shadow_soft_size=power,color,size
        ob=bpy.data.objects.new(data.name,data)
        ob.location=(x0+x,y,z0+z)
        scene.collection.objects.link(ob)
    # Baie dans un retour de mur. Le regard depuis la rue découvre le plafond
    # ou le sol suivant la position relative du bureau.
    panel=trim if office else [wall,trim,cloth,wall][i]
    box(panel,-1.62,3.8,-1.97,3.24,.15,3.96)
    box(wood,-1.62,-.13,-2.07,3.24,4,.159)
    box(trim,-1.61,.03,1.9,3.22,4,.125)
    for x in [-1.57,1.451]:
        box(panel,x,.04,-1.92,.109,3.83,3.89)
    box(trim,-1.5,3.712,1.773,3.0,.102,.127)
    x=(-.81 if i in (0,2,5,7) else .52)
    var=1 if x<0 else -1
    # Bibliothèque, dossiers reliés, tableaux encadrés.
    shelf=.34 if x<0 else -1.32
    box(wood,shelf,3.27,-1.92,.963,.5,2.733)
    for j in range(5):
        h=.324-j*.475
        box(dark,shelf+.036,3.206,h,.891,.07,.421)
        for k in range(11):
            if rng.random()<.22:
                continue
            box(rng.choice([wall,blue,bronze,brown,wood]),shelf+.061+k*.074,3.119,h,.066,.136,rng.uniform(.194,.403))
    xx=-.984 if x<0 else -.116
    box(dark,xx,3.67,-.164,1.053,.11,.808)
    box(trim,xx+.022,3.601,-.144,1.009,.11,.761)
    box(blue if i%2 else brown,xx+.126,3.583,-.044,.804,.08,.56)
    box(wood,-1.486,1.762,-1.224,2.948,.784,.092)
    for tx in [-1.265,.995]:
        box(dark,tx,1.814,-1.922,.097,.519,.704)
    if office:
        for xx in ([-.69,.43] if i in [4,6] else [x]):
            box(dark,xx-.038,2.135,-1.17,.076,.073,.434)
            box(dark,xx-.48,2.095,-.9,.96,.08,.57)
            box(blue,xx-.44,2.063,-.85,.88,.039,.488)
        box(dark,-x-.25,1.171,-1.477,.599,.25,.831)
        for j in range(2):
            box(clear,-1.24,1+j*1.65,1.792,2.47,.312,.062)
        light(.21,2.83,1.37,38,(.91,.956,1.),.43)
    else:
        z=-.426 if i!=1 else .538
        box(bronze,x,2.118,-1.174,.048,.048,z+1.513)
        lamp(x,2.118,z)
        light(x,2.118,z+.042,16,(1.,.794,.523),.226)
        if i in (0,2):
            box(dark,.116,1.394,1.037,.018,.018,.863)
            lamp(.116,1.394,.96)
    light(var*.186,2.023,1.276,22 if office else 11.6,(1,.911,.797),.294)
    if not office:
        # Deux pans de tissu aux plis souples.
        for side in (-1,1):
            v=[]
            w=rng.uniform(.28,.92)
            for k in range(45):
                u=k/44
                for z in [-1.96,1.97]:
                    v.append((side*(1.54-w*u),.285+.058*cos(33*u+side)+.013*sin(81*u),z))
            shape(cloth,v,[(2*k,2*k+1,2*k+3,2*k+2) for k in range(44)])
    elif i in (5,7):
        for j in range(21 if i==7 else 9):
            box(shade,-1.49,.18,1.794-j*.099,2.98,.082,.046)
    if i in (2,3,6):
        # Persiennes ou rideaux sur la moitié de la fenêtre.
        for j in range(16):
            box(cloth,1.414-j*.048,.123,-1.97,.033,.036,3.965)


def make(dest,gpu):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    view=bpy.context.scene
    view.name='De la lumière derrière les vitres'
    view.render.engine='CYCLES'
    view.cycles.samples=88
    view.cycles.use_denoising=True
    view.cycles.max_bounces=6
    gpu_devices(view,gpu)
    view.world=bpy.data.worlds.new('Cour')
    view.world.color=(.006,.009,.017)
    camera=bpy.data.cameras.new('Intérieurs')
    obj=bpy.data.objects.new('Axe de lecture',camera)
    view.collection.objects.link(obj)
    obj.location=(0,-24,0)
    obj.rotation_euler.x=pi/2
    camera.lens=72
    camera.sensor_width=36
    view.camera=obj
    palette=[material(*spec) for spec in [
        ('Plâtre',(.73,.704,.638)),('Boiserie',(.635,.63,.604)),
        ('Bois',(.194,.091,.041)),('Laque',(.038,.03,.021)),('Bronze',(.216,.148,.053)),
        ('Abat-jour',(1.,.871,.552),2.3),('Stores',(.38,.424,.46)),('Chanvre',(.438,.357,.283)),
        ('Bleu',(.049,.086,.117)),('Terre de Sienne',(.34,.074,.032)),
        ('Plafonnier',(.86,.917,1.),2.1)]]
    for i in range(8):
        room(i,view,palette)
    view.render.resolution_x,view.render.resolution_y=1536,1024
    view.render.resolution_percentage=100
    view.render.image_settings.file_format='OPEN_EXR'
    view.render.image_settings.color_mode='RGB'
    view.render.image_settings.color_depth='16'
    view.render.filepath=str(dest.resolve()/'interieurs.exr')
    bpy.ops.render.render(write_still=True)


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:]
    make(Path(args[0]),args[1] if len(args)>1 else None)
