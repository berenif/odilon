"""Finalise la scène modifiable après la préparation du ciel et du rideau."""
import bpy,sys
from pathlib import Path
from mathutils import Vector
D=Path(bpy.data.filepath).parent
dst=Path(sys.argv[sys.argv.index('--')+1]).resolve()
bpy.context.preferences.filepaths.save_version=0
s=bpy.context.scene
cam=s.camera;cam.data.show_background_images=True
guide=bpy.data.images.load(str(D/'nuit.png'))
guide.name="Repère du cadrage · vue solide";guide.pack();guide.filepath='//nuit.png'
back=cam.data.background_images.new()
back.image=guide;back.alpha=1;back.display_depth='BACK'
nt=s.node_tree
out=next(n for n in nt.nodes if n.type=='COMPOSITE')
city=out.inputs[0].links[0].from_socket
def plate(name,title,z):
    image=bpy.data.images.load(str(D/(name+'.png')))
    image.name=title;image.pack()
    image.filepath='//'+name+'.png'
    bg=cam.data.background_images.new()
    bg.image=image;bg.alpha=1;bg.display_depth=z
    source=nt.nodes.new('CompositorNodeImage');source.image=image
    source.label=title
    source.location=(244,496 if z=='BACK' else -405)
    size=nt.nodes.new('CompositorNodeScale');size.space='RENDER_SIZE'
    size.location=(536,source.location.y)
    nt.links.new(source.outputs[0],size.inputs[0])
    return size.outputs[0]
room=plate('chambre-nuit','Rideau, olivier et boiseries','FRONT')
def over(bg,fg,title,x):
    n=nt.nodes.new('CompositorNodeAlphaOver');n.label=title;n.location=(x,130)
    nt.links.new(bg,n.inputs[1]);nt.links.new(fg,n.inputs[2])
    return n.outputs[0]
complete=over(city,room,'Depuis la chambre',731)
nt.links.new(complete,out.inputs[0]);out.location=(986,120)
s.render.filepath='//Rue-Laffitte.png'
s.render.image_settings.color_mode='RGB'
s.render.use_persistent_data=False
s['lieu']='Boulevard des Italiens, vue vers la rue Laffitte, Paris.'
s['sources']='© IGN BD TOPO, RGE ALTI, LiDAR HD · extraction décembre 2026 · Licence Ouverte 2.0. Tangopaso · domaine public. Vue nocturne adaptée de Luc Viatour, CC BY-SA 2.0, et Pierre Blaché, CC0.'
s['cadre']='Caméra 40 mm · f/5,6 · mise au point à 3,34 m sur la pierre.'
s['données']='X est, Y nord en mètres par rapport au point géographique de référence. Z altitude NGF.'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.type='SOLID';space.shading.color_type='MATERIAL'
            space.shading.show_cavity=True;space.shading.cavity_type='BOTH'
            space.shading.curvature_ridge_factor=1.15;space.shading.curvature_valley_factor=1.18
            space.shading.light='STUDIO'
            space.region_3d.view_distance=21
            space.region_3d.view_location=cam.location+cam.rotation_euler.to_matrix()@Vector((0,0,-21))
            space.region_3d.view_camera_zoom=10
            space.region_3d.view_perspective='CAMERA'
            space.overlay.show_overlays=False
note=bpy.data.texts.new('À lire · Odilon')
note.write("""LE BALCON D’ODILON   /   Paris, rue Laffitte

F12 pour le rendu de nuit. Les images nécessaires sont intégrées au fichier.
Le choix de la scène se trouve en haut à droite dans Blender.

01 · La fenêtre
L'appui en calcaire est en 3D. La caméra de 40 mm fait le point sur le
rebord à 3,34 m. Le compositeur ajoute le bord de la fenêtre
et la perspective téléobjectif de la seconde scène. Le dôme et le campanile de
nuit sont alignés sur le point de vue du cliché de jour. Les toits et le
petit dôme de droite viennent de la seconde photo de la butte.

02 · Rue Laffitte
Pavé numérique 0 pour quitter et retrouver la caméra. Le mode Solide
permet d'examiner les maillages des toitures et de la basilique.
La projection centrale utilise le matériau de substitution PHOTO sur
le calque de vue. Elle est conçue pour la caméra d'origine et ne couvre
pas la face cachée des objets. Pour un rendu libre, enlever le matériau
de substitution du calque et masquer le cyclorama au rendu.
L'orientation et l'altitude sont estimées, les détails d'architecture
reconstruits. Les cours, façades arrière et rues restent simplifiées.

Odilon, les objets, la pluie et le passage du temps vivent dans Odilon.html.

Vues de nuit et d’heure bleue, recadrage, assemblage et étalonnage
sous CC BY-SA 2.0 · https://creativecommons.org/licenses/by-sa/2.0/
Luc Viatour, Paris by night, CC BY-SA 2.0
https://commons.wikimedia.org/wiki/File:Paris_by_night_-_Basilique_du_Sacr%C3%A9-C%C5%93ur_de_Montmartre.jpg
Pierre Blaché, Basilica of the Sacred Heart of Paris, CC0
https://commons.wikimedia.org/wiki/File:Basilica_of_the_Sacred_Heart_of_Paris,_11_January_2020.jpg
Tangopaso, Rue Laffitte from Credit Lyonnais HQ, domaine public.
https://commons.wikimedia.org/wiki/File:Rue_Laffitte_from_Credit_Lyonnais_HQ.jpg
© IGN BD TOPO, RGE ALTI, MNS LiDAR HD · décembre 2026 · Licence Ouverte 2.0
https://www.data.gouv.fr/pages/legal/licences/etalab-2-0
""")
city=next(x for x in bpy.data.scenes if x!=s)
city.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.94
city.camera.data.display_size=1.1
city.render.filepath='//Vue-Laffitte.png'
city.view_layers[0].objects.active=city.camera
s.render.resolution_percentage=100
s.render.use_persistent_data=False
city.render.use_persistent_data=False
bpy.context.view_layer.objects.active=cam
cam.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True,relative_remap=False)
print('Vue livrée',len(bpy.data.objects),[i.name for i in bpy.data.images if i.packed_file])
