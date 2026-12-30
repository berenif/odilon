"""Trois positions de contrôle. Convention d'azimut depuis le nord géographique."""
from math import cos, radians, sin

import bpy
from mathutils import Vector

from camera import AXIS
from surfaces import Network

# Libellé, azimut et hauteur en degrés, taille angulaire, énergie et couleur
# du soleil, éclairage indirect du ciel et teinte du lointain.
TESTS = {
    'jour': ('Jour voilé', 167.55, 39, 4.1, 3.18, (1., .887, .733), .712, (.509, .668, .836)),
    'est': ('Soleil bas · sud-est', 164.55, 17.5, .76, 4.32, (1., .733, .492), .439, (.705, .703, .68)),
    'ouest': ('Soleil bas · sud-ouest', 234.55, 17.5, .76, 4.32, (1., .733, .492), .439, (.705, .703, .68))
}


def sunlight(name):
    _, az, elevation, *_ = TESTS[name]
    a, e = radians(az)-AXIS, radians(elevation)
    return Vector((sin(a)*cos(e), cos(a)*cos(e), sin(e)))


def sky(scene):
    scene.world = world = bpy.data.worlds.new('Paris · ciel de travail')
    world.use_nodes = True
    net = Network(world.node_tree)
    direction = net.node('TexCoord', -1820, 130).outputs['Generated']
    sep = net.node('SeparateXYZ', -1550, 591)
    net.plug(direction, sep.inputs[0])
    # La hauteur du rayon règle la couleur de la voûte, aussi dans les reflets.
    sky_color = net.ramp(sep.outputs[2], -1160, 627, [
        (0, (1.254, 1.174, 1.033)), (.037, (1.199, 1.226, 1.207)),
        (.053, (.946, 1.079, 1.184)), (.083, (.338, .606, .896)),
        (.106, (.142, .348, .594)), (.35, (.06, .201, .462)),
        (1, (.027, .093, .221))], 'Voûte du ciel')
    divisor = net.math('MAXIMUM', -1371, 268, sep.outputs[2], .016)
    inv = net.math('DIVIDE', -1132, 249, .33, divisor)
    p = net.vec('MULTIPLY', -1292, -66, direction, (1.3, .837, 1))
    q = net.node('VectorMath', -921, -73, 'Plan des nuages')
    q.operation = 'SCALE'
    net.plug(p, q.inputs[0])
    net.plug(inv, q.inputs['Scale'])
    high = net.noise(q.outputs[0], -637, 118, 1.53, 6.7, 'Voile d’altitude')
    coverage = net.ramp(high, -367, 151, [(.424, .0), (.574, .061), (.706, .522), (.83, 1.)])
    pattern = net.mix('MIX', -25, 502, sky_color, (1.13, 1.124, 1.11, 1), coverage)
    # La lumière diffuse reste identique lors des deux contrôles à soleil bas.
    ray = net.node('LightPath', -245, -211)
    show = net.math('MAXIMUM', 43, -155, ray.outputs['Is Camera Ray'], ray.outputs['Is Glossy Ray'])
    base = net.node('RGB', -226, 340, 'Éclairement des ombres')
    dawn = net.node('RGB', 19, 810, 'Couleur du ciel apparent')
    sky_rgb = net.mix('MULTIPLY', 267, 659, pattern, dawn.outputs[0])
    c = net.mix('MIX', 498, 513, base.outputs[0], sky_rgb, show)
    bg = net.node('Background', 716, 513)
    net.plug(c, bg.inputs[0])
    net.plug(bg.outputs[0], net.node('OutputWorld', 929, 519).inputs[0])
    world.mist_settings.start = 42
    world.mist_settings.depth = 2510
    world.mist_settings.falloff = 'LINEAR'
    return base.outputs[0], dawn.outputs[0]


def rig(scene, col, fog):
    ambient, tint = sky(scene)
    lamp = bpy.data.lights.new('Soleil orientable', 'SUN')
    ob = bpy.data.objects.new(lamp.name, lamp)
    col.objects.link(ob)
    ob.location = (4, 27, 74)
    scene.frame_start, scene.frame_end = 1, len(TESTS)
    for frame, (name, spec) in enumerate(TESTS.items(), 1):
        title, azimuth, elevation, angle, energy, color, strength, haze = spec
        scene.timeline_markers.new(title, frame=frame)
        direction = sunlight(name)
        ob.rotation_euler = (-direction).to_track_quat('-Z', 'Y').to_euler()
        ob.keyframe_insert('rotation_euler', frame=frame)
        lamp.energy, lamp.color, lamp.angle = energy, color, radians(angle)
        for key in ('energy', 'color', 'angle'):
            lamp.keyframe_insert(key, frame=frame)
        ambient.default_value = (strength*.717, strength*.828, strength, 1)
        tint.default_value = (1., 1., 1., 1) if frame == 1 else (1.57, 1.091, .826, 1)
        fog.default_value = (*haze, 1)
        for port in (ambient, tint, fog):
            port.keyframe_insert('default_value', frame=frame)
    scene.frame_set(1)
    return ob
