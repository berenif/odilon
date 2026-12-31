"""blender -b -t 4 -P blender/manhattan/scene.py
Diorama en perspective forcée. R = chaussée, V = parc, B = eau.
Les coordonnées sont mesurées dans la vue de référence de 1672 × 941.
"""
from pathlib import Path
import bpy
from math import atan

root = Path(__file__).resolve().parents[2]
assets = root / 'docs/lumiere'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 2
scene.cycles.use_denoising = False
scene.render.resolution_x, scene.render.resolution_y = 1672, 941
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'Raw'
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 100
scene.render.filepath = str(assets/'masques.webp')
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.angle = 2*atan(836/1200)
cam.data.clip_end = 2000
plate = bpy.data.images.load(str(assets/'manhattan.webp'))

def layer(name, outline, depth, colour):
    points = []
    for x,y in outline:
        d = depth(y) if callable(depth) else depth
        points.append(((x-836)*d/1200,(470.5-y)*d/1200,-d))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],[list(range(len(points)))])
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    uv = mesh.uv_layers.new()
    for i,(x,y) in enumerate(outline):
        uv.data[i].uv = x/1672,1-y/941
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = plate
    emission = nodes.new('ShaderNodeEmission')
    emission.inputs[0].default_value = (*colour,1)
    mat.node_tree.links.new(emission.outputs[0],nodes.get('Material Output').inputs[0])
    mesh.materials.append(mat)

layer('Manhattan',[(0,0),(1672,0),(1672,941),(0,941)],900,(0,0,0))
layer('Central Park',[(0,0),(250,0),(380,145),(551,54),(665,171),(677,259),
 (907,215),(1082,170),(1286,288),(1277,372),(1142,448),(960,539),(680,602),
 (300,656),(0,740)],310,(0,1,0))
layer('The Pond',[(760,457),(870,429),(980,424),(1054,470),(1052,498),
 (936,532),(810,539),(733,510)],85,(0,0,1))
layer('Avenue',[(1280,367),(1303,367),(1313,473),(1294,599),(1252,735),
 (1288,761),(1672,805),(1672,941),(0,941),(0,806),(353,737),(705,645),
 (929,575),(1060,521),(1160,461)],lambda y:10400/(y-315),(1,0,0))
layer('Façades',[(1330,0),(1672,0),(1672,747),(1462,703),(1360,450)],250,(0,0,0))
layer('Passerelle',[(836,395),(889,379),(970,380),(1012,395),(991,434),
 (968,413),(932,408),(891,414),(870,438)],80,(0,0,0))
bpy.ops.render.render(write_still=True)
