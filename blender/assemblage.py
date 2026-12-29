"""Ajouter le décor du boulevard à la vue de nuit à deux scènes.

Blender 4.5 : blender -b Montmartre.blend --python-exit-code 1 -P blender/assemblage.py
Ajouter -- --verifier pour rouvrir le résultat et lancer un rendu F12.
"""
import subprocess
import sys
from hashlib import sha256
from pathlib import Path

import bpy
import numpy as np
import PyOpenColorIO as ocio

root=Path(__file__).resolve().parents[1]
street=root/'dist'/'boulevard'
dst=root/'dist'/'Montmartre-rue.blend'
source=street/'Boulevard.blend'
png=street/'boulevard-cadre.png'
window=bpy.context.scene
if len(bpy.data.scenes)!=2 or not window.name.startswith('01'):
    raise ValueError('Ouvrir au départ la scène 01 du fichier à deux scènes.')
if Path(bpy.data.filepath).resolve()==dst.resolve():
    raise ValueError('Le fichier de départ doit être distinct du résultat.')
if not source.is_file():
    raise FileNotFoundError('Exécuter blender/boulevard.py au préalable.')

subprocess.run(['node',str(root/'scripts'/'assemblage.mjs')],cwd=root,check=True)

def inventory(s):
    return (s.name, s.camera.name, len(s.objects),
            sum(len(o.data.polygons) for o in s.objects if o.type=='MESH'))

def packed_images():
    return {i.name:sha256(i.packed_file.data).hexdigest()
            for i in bpy.data.images if i.packed_file}

old_images=packed_images()
scenes=[inventory(s) for s in bpy.data.scenes]
with bpy.data.libraries.load(str(source),link=False) as (library,local):
    local.scenes=[next(s for s in library.scenes if s.startswith('03'))]
road=local.scenes[0]
road.use_fake_user=True
road.render.filepath='//Boulevard.png'
road.view_layers[0].objects.active=road.camera
scenes.append(inventory(road))

def linear_image(im):
    """Revenir du rendu écran vers la lumière linéaire du compositeur.

    Garder le contraste AgX des deux anciennes scènes. Les valeurs d'écran
    du navigateur ont déjà été étalonnées, y compris les fenêtres éclairées.
    """
    path=Path(bpy.utils.resource_path('LOCAL'))/'datafiles'/'colormanagement'/'config.ocio'
    config=ocio.Config.CreateFromFile(str(path))
    settings=window.view_settings
    group=ocio.GroupTransform()
    group.appendTransform(ocio.LookTransform(src='scene_linear',dst='scene_linear',
                                              looks=settings.look))
    group.appendTransform(ocio.DisplayViewTransform(src='scene_linear',
        display=window.display_settings.display_device,view=settings.view_transform))
    inverse=config.getProcessor(group,ocio.TRANSFORM_DIR_INVERSE).getDefaultCPUProcessor()
    w,h=im.size
    assert (w,h)==(1672,941)
    rgba=np.empty((w*h,4),dtype=np.float32)
    im.colorspace_settings.name='Non-Color'
    im.pixels.foreach_get(rgba.ravel())
    im.colorspace_settings.name='sRGB'
    visible=rgba[:,3]>0
    pixels=rgba[visible].copy()
    inverse.applyRGBA(pixels)
    rgba[visible,:3]=pixels[:,:3]*pixels[:,3:4]*(2**(-settings.exposure))
    rgba[~visible,:3]=0
    image=bpy.data.images.new('Boulevard · nuit · lumière linéaire',width=w,height=h,
                              alpha=True,float_buffer=True)
    image.alpha_mode='PREMUL'
    image.pixels.foreach_set(rgba.ravel())
    image.file_format='OPEN_EXR'
    image.filepath_raw='//boulevard-nuit.exr'
    image.update()
    image.pack()
    return image

guide=bpy.data.images.load(str(png))
guide.name='Boulevard · repère en vue solide'
linear=linear_image(guide)
guide.pack()
guide.filepath='//'+png.name
# Le dépaquetage reste relatif au projet, même sur une autre machine.
for im in bpy.data.images:
    if im.filepath.startswith('//') and len(im.packed_files)==1:
        im.packed_files[0].filepath=im.filepath
back=window.camera.data.background_images.new()
back.image=guide
back.alpha=1
back.display_depth='BACK'

# Depuis la ville vers la chambre : rue, pierre, cadre et rideau.
tree=window.node_tree
stone=next(n for n in tree.nodes if n.type=='R_LAYERS' and n.label=='Appui en pierre')
front=next(n for n in tree.nodes if n.type=='ALPHAOVER' and
           n.inputs[2].links[0].from_node==stone)
city=front.inputs[1].links[0].from_socket
for node in (city.node,city.node.inputs[0].links[0].from_node):
    node.location.x-=410
image=tree.nodes.new('CompositorNodeImage')
image.image=linear
image.label='Boulevard · vue fixe'
image.location=(-841,730)
scale=tree.nodes.new('CompositorNodeScale')
scale.space='RENDER_SIZE'
scale.location=(-555,730)
over=tree.nodes.new('CompositorNodeAlphaOver')
over.label='La rue sous la fenêtre'
over.location=(-301,371)
tree.links.new(image.outputs[0],scale.inputs[0])
tree.links.new(city,over.inputs[1])
tree.links.new(scale.outputs[0],over.inputs[2])
tree.links.new(over.outputs[0],front.inputs[1])

note=next(t for t in bpy.data.texts if t.name.startswith('À lire'))
text=note.as_string()
mark='Odilon, les objets'
assert mark in text
note.from_string(text.replace(mark,"""03 · Le boulevard
La rue au pied de la fenêtre est un décor fictif. La caméra orthographique
de cette scène cadre les commerces, les trottoirs et les réverbères en 3D.
Le compositeur de la scène 01 utilise une image nocturne fixe de ce décor,
étalonnée et intégrée au fichier. Elle conserve le petit dôme à droite.
Les modifications de la scène 03 ne changent pas cette image intégrée.
Les voitures et les passants sont animés dans le navigateur, dans Odilon.html.

"""+mark,1))

bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True,relative_remap=False)
print('Assemblage',dst,scenes)

if '--verifier' in sys.argv:
    bpy.ops.wm.open_mainfile(filepath=str(dst))
    assert [inventory(s) for s in bpy.data.scenes]==scenes
    assert inventory(bpy.context.scene)==scenes[0]
    assert scenes[-1][-1]>0 and bpy.data.scenes[-1].camera.data.type=='ORTHO'
    assert not bpy.data.libraries
    packed=packed_images()
    assert old_images.items()<=packed.items() and len(packed)==len(old_images)+2
    assert all(i.packed_file and i.size[0] and i.has_data
               for i in bpy.data.images if i.source=='FILE')
    print('Images intégrées',list(packed))
    preferences=bpy.context.preferences.addons['cycles'].preferences
    if 'OPTIX' in {x[0] for x in preferences.get_device_types(bpy.context)}:
        preferences.compute_device_type='OPTIX'
        preferences.get_devices()
        for dev in preferences.devices:
            dev.use=dev.type=='OPTIX'
    bpy.context.scene.render.filepath=str(street/'F12.png')
    bpy.ops.render.render(write_still=True)
