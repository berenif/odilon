"""Passes additives de lumière du soir pour le même modèle, sans image de nuit.

La passe des logements s'ajoute à la lumière publique, y compris les rebonds
contre les tableaux. Un rendu partiel relève le reflet des lampes dans l'eau.
"""
import argparse
import json
from math import floor, radians, sin
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent/i) for i in ('architecture','cadrage','')]
from camera import SURVEY, curvature
from paris import gpu_devices
from verifier import composition, lorette


def circuit(view):
    lamps = bpy.data.collections.new('Lueur · ville')
    view.collection.children.link(lamps)
    def light(label, pos, power, size, color, aim=None, beam=None):
        data = bpy.data.lights.new(label, 'POINT' if aim is None else 'SPOT' if beam else 'AREA')
        data.energy, data.color = power, color
        node = bpy.data.objects.new(label,data)
        lamps.objects.link(node)
        node.location = pos
        if aim:
            node.rotation_euler = (Vector(aim)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
        if data.type == 'AREA':
            data.shape, data.size = 'DISK',size
        else:
            data.shadow_soft_size = size
        if beam:
            data.spot_size, data.spot_blend = radians(beam), .766

    # Les coordonnées de la Ville désignent les foyers. Une hauteur n'est
    # indiquée que pour le candélabre. Pour les consoles, estimation à 6,4 m.
    positions = json.loads((HERE/'lampes.json').read_text(encoding='utf8'))['positions']
    profile = np.array(SURVEY['sections'])
    for ident,u,v,h,k,flux in positions:
        z = np.interp(v, profile[:,0],profile[:,1])+(h or 6.4)-curvature(u,v)
        light('Rue Laffitte · '+ident,(u,v,z),740*flux/4129,.146,(1,.56,.248),(9.5,v,z-9),144)
    # Retour des rues transversales et de quelques vitrines en bas du champ.
    for i, v in enumerate([307,365,393,445,486,555]):
        z = np.interp(v, profile[:,0],profile[:,1])
        for x in [3.7,15.2]:
            light('Retour de rue',(x,v,z+3.1),29+i*2,2.4,(1,.54+.069*(i%3),.287+.084*(i%4)),(9,v,z))
    for k in range(7):
        x,y = -1.32+.027*k,88.347+k*3.308
        light('Terrasse · calcaire',(x,y,58.693),2.6,.096,(1.,.51,.192))
    # Éclairage des monuments dans leur propre repère, sans plaquer de cliché.
    for sign in (-1,1):
        a = sign*10.31
        light('Lorette · fronton',(10.64+a,579.3,44.38),181,1.9,(1,.693,.394),(10.64,584,49.29),111)
        light('Lorette · colonnes',(10.64+sign*7.84,581.8,35.65),92,1.1,(1,.602,.29),(10.64+sign*5.2,584,42))
        light('Lorette · porche',(10.64+sign*5.5,586.1,43.53),31,.64,(1,.44,.155))
        light('Lorette · clocher',(10.64+sign*6.7,631,54.2),71,1.,(1,.72,.44),(10.64,638,60))
    for x,y,z,power,color in [
        (14,1763,167,2137,(1.,.766,.464)),(56,1774,166,1230,(1.,.639,.319)),
        (3,1827,167,1463,(1.,.713,.448)),(44,1826,163,1273,(1.,.668,.34))]:
        dest=(36.26,1794.95,185.8) if y<1800 else (19.29,1846.65,186)
        light('Sacré-Cœur · dômes',(x,y,z),power,4.7,color,dest)
    for x in [9,36,64,88]:
        light('Sacré-Cœur · parvis',(x,1723.4,129.87),2411,5.3,(1,.743,.485),(x-4,1764,149.5))
    light('Sacré-Cœur · nef',(-8.1,1757,132),2083,4.1,(1,.711,.454),(5,1787,146))
    light('Haussmann · bandeau',(25,153,49.02),128,4.2,(1,.526,.244),(15,168,53.42))
    return lamps


def chance(x):
    a=sin(x*15.413+1.079)*48321.13
    return a-floor(a)


def rooms(view,atlas):
    # Une couleur par baie, dans le maillage qui a servi au rendu diurne.
    # Les stores, châssis et moulures occultent physiquement ces surfaces.
    keys = ('glass','glass_dark','glass_warm','glass_office','glass_green','glass_silver','globe')
    choices = [(1.,.454,.131),(1.,.531,.203),(1.,.671,.37),(1.,.724,.524),(.84,.898,1.)]
    for obj in view.objects:
        if obj.type!='MESH' or obj.hide_render:
            continue
        mesh = obj.data
        ids = {i:m.get('usage') for i,m in enumerate(mesh.materials) if m.get('usage') in keys}
        if not ids:
            continue
        index = np.empty(len(mesh.polygons),np.int32)
        mesh.polygons.foreach_get('material_index',index)
        valid = np.flatnonzero(np.isin(index,list(ids)))
        if not len(valid):
            continue
        for name in ('veille','logement'):
            mesh.attributes.new(name,'FLOAT_COLOR','FACE')
        # Intérieurs éclairés dans une scène distincte. La lumière se retrouve
        # derrière les vrais châssis, en amont des réflexions et des rebonds.
        close = any(c.name == '03 · Toits proches' for c in obj.users_collection)
        if close:
            layer = mesh.uv_layers.new(name='Intérieurs')
        colors = np.zeros((2,len(index),4),'f')
        for k in valid:
            poly = mesh.polygons[int(k)]
            kind = ids[index[k]]
            if kind=='globe':
                colors[0,k] = (2.37,1.04,.38,1.)
                continue
            if poly.area < .104:
                continue
            u,v,z = obj.matrix_world @ poly.center
            seed = 41.81*round(u,1)+16.17*round(v,1)+7.97*round(z,1)
            office = kind in ('glass_silver','glass_office')
            warm = kind=='glass_warm'
            lit = chance(seed)
            distant = v>630
            dormer = obj.name.startswith('Haussmann · Lucarne')
            active = .258 if distant else .238 if office else .316
            if lit>active and not (dormer or warm):
                continue
            late = lit<(.022 if office else .051)
            tone = chance(seed+23.31)
            col = choices[min(4, int(tone**1.5*5))] if not office else choices[2+int(tone*3)]
            energy = (.23+1.03*chance(seed+8)**1.37)
            if office:
                if kind=='glass_silver' and z>65.4:
                    continue
                energy *= .37
            if distant:
                energy *= 2.67
            if dormer and not close:
                late, col, energy = False, choices[1], .58
            if close:
                # Décalage de la portion de pièce vue entre les tableaux.
                coords=np.array([mesh.vertices[j].co[:] for j in poly.vertices])
                uv=coords[:,[int(np.ptp(coords[:,1])>np.ptp(coords[:,0])),2]].copy()
                uv=(uv-uv.min(axis=0))/np.maximum(np.ptp(uv,axis=0),.001)
                room=int(chance(seed+59.31)*4)
                if dormer:
                    # Même circuit du soir, abat-jour et puissance propres à la baie.
                    late=False
                    col=choices[int(tone*3)]
                    energy=.36+.41*chance(seed+8)
                if chance(seed+9.1)>.56:
                    uv[:,0]=1-uv[:,0]
                span=.64+.29*chance(seed+89.55)
                uv[:,0]=(room+.018+.13*chance(seed+19.2)+min(span,.816)*uv[:,0])/4
                uv[:,1]=(int(office)+.045+.117*chance(seed+14.5)+.809*uv[:,1])/2
                for j,point in zip(poly.loop_indices,uv):
                    layer.data[j].uv=point
                energy *= 2.67 if office else 4.93
            colors[int(not late),k,:3] = np.asarray(col)*energy
            colors[int(not late),k,3] = 1.
        for name,field in zip(('veille','logement'),colors):
            mesh.attributes[name].data.foreach_set('color',field.ravel())

    ports=[]
    for mat in bpy.data.materials:
        if mat.get('usage') not in keys:
            continue
        nodes, links=mat.node_tree.nodes,mat.node_tree.links
        shader = next(n for n in nodes if n.type=='BSDF_PRINCIPLED')
        coord = nodes.new('ShaderNodeNewGeometry')
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=1.84
        noise.inputs['Detail'].default_value=2.1
        links.new(coord.outputs['Position'],noise.inputs['Vector'])
        noise.location,coord.location = (451,-1899),(211,-1899)
        ramp=nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position=.263
        ramp.color_ramp.elements[0].color=(.088,.071,.061,1)
        ramp.color_ramp.elements[1].position=.678
        ramp.location=(668,-1899)
        links.new(noise.outputs['Fac'],ramp.inputs[0])
        attr = nodes.new('ShaderNodeAttribute')
        attr.attribute_name='veille'
        attr.location=(691,-1645)
        times=nodes.new('ShaderNodeMixRGB')
        times.blend_type='MULTIPLY'
        times.inputs[0].default_value=.16 if mat.get('usage')=='globe' else .535
        links.new(attr.outputs['Color'],times.inputs[1])
        links.new(ramp.outputs[0],times.inputs[2])
        times.location=(1068,-1714)
        if mat.get('usage')!='globe':
            uv=nodes.new('ShaderNodeUVMap')
            uv.uv_map='Intérieurs'
            uv.location=(1011,-2055)
            image=nodes.new('ShaderNodeTexImage')
            image.image=atlas
            image.location=(1261,-2055)
            links.new(uv.outputs[0],image.inputs['Vector'])
            # Sans UV de pièce (fenêtres lointaines), conserver le gain diffus.
            check=nodes.new('ShaderNodeSeparateXYZ')
            links.new(uv.outputs[0],check.inputs[0])
            valid=nodes.new('ShaderNodeMath')
            valid.operation='GREATER_THAN'
            valid.inputs[1].default_value=.001
            links.new(check.outputs[0],valid.inputs[0])
            check.location=(1253,-2351)
            valid.location=(1456,-2368)
            temper=nodes.new('ShaderNodeMixRGB')
            temper.blend_type='MULTIPLY'
            links.new(valid.outputs[0],temper.inputs[0])
            links.new(times.outputs[0],temper.inputs[1])
            links.new(image.outputs[0],temper.inputs[2])
            temper.location=(1714,-1602)
            times=temper
        links.new(times.outputs[0],shader.inputs['Emission Color'])
        shader.inputs['Emission Strength'].default_value=1.
        ports.append(attr)
    return ports


def rain():
    for mat in bpy.data.materials:
        if mat.get('usage') not in ('road','mark'):
            continue
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        shader = next(n for n in nodes if n.type=='BSDF_PRINCIPLED')
        p = nodes.new('ShaderNodeNewGeometry')
        tex = nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value = 3.78
        tex.inputs['Detail'].default_value = 5.2
        links.new(p.outputs['Position'],tex.inputs['Vector'])
        wet = nodes.new('ShaderNodeValToRGB')
        for e,v,g in zip(wet.color_ramp.elements,[.24,.75],[.043,.416]):
            e.position, e.color = v, (g,g,g,1.)
        links.new(tex.outputs['Fac'],wet.inputs[0])
        shader.inputs['Coat Weight'].default_value=.886
        links.new(wet.outputs[0],shader.inputs['Coat Roughness'])
        shade = nodes.new('ShaderNodeBump')
        shade.inputs['Distance'].default_value=.051
        shade.inputs['Strength'].default_value=.657
        links.new(tex.outputs['Fac'],shade.inputs['Height'])
        links.new(shade.outputs[0],shader.inputs['Coat Normal'])


def night(view, args):
    folder=args.path.resolve()
    folder.mkdir(exist_ok=True,parents=True)
    view.frame_set(1)
    composition(view)
    lorette(view)
    for obj in view.objects:
        if obj.type=='LIGHT':
            obj.hide_render=True
    view.world = bpy.data.worlds.new('Lumière additive')
    view.world.color = (0,0,0)
    view.render.use_compositing=False
    view.render.film_transparent=True
    view.render.resolution_y=args.height
    view.render.resolution_x=round(2.4*args.height)
    view.cycles.samples=args.samples
    view.cycles.max_bounces=4
    view.cycles.sample_clamp_indirect=7
    gpu_devices(view,args.gpu)
    if args.gpu=='OPTIX' and view.cycles.device=='GPU':
        view.cycles.denoiser='OPTIX'
    settings=view.render.image_settings
    settings.file_format='OPEN_EXR'
    settings.color_mode='RGBA'
    settings.color_depth='16'
    settings.exr_codec='ZIP'
    lights = circuit(view)
    ports = rooms(view,bpy.data.images.load(str(folder.parent/'interieurs.exr')))
    for name in ('veille','logement','pave'):
        if name not in args.views:
            continue
        lights.hide_render = name=='logement'
        for node in ports:
            node.attribute_name='logement' if name=='logement' else 'veille'
        if name=='pave':
            rain()
            r=view.render
            r.use_border=r.use_crop_to_border=True
            r.border_min_x=.44
            r.border_max_x=.58
            r.border_min_y=0
            r.border_max_y=.37
            view.cycles.samples=args.samples*4
        view.render.filepath=str(folder/(name+'.exr'))
        bpy.ops.render.render(write_still=True)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('path',type=Path)
    cli.add_argument('--gpu',choices=['OPTIX','CUDA','METAL','ONEAPI','HIP'])
    cli.add_argument('--height',type=int,default=2000)
    cli.add_argument('--samples',type=int,default=128)
    cli.add_argument('--views',nargs='+',default=['veille','logement','pave'])
    args=cli.parse_args(sys.argv[sys.argv.index('--')+1:])
    night(bpy.context.scene,args)
