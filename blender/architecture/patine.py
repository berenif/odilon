"""Altération des calcaires. Les dépôts sont repérés en coordonnées de façade,
sans information de visibilité, de normale ou de direction solaire.
"""
from math import cos, sin

import bpy

from surfaces import Network


def crust(label, levels, spots=(), axis=(0, 0), angle=0, center=0):
    """Concentration sur les bandeaux et autour des rejets d'eau.

    levels : altitude, concentration relative
    spots : abscisse locale, altitude, demi-largeur, demi-hauteur, concentration
    """
    group = bpy.data.node_groups.new('Dépôts · '+label, 'ShaderNodeTree')
    group.interface.new_socket(name='Transmittance', in_out='OUTPUT', socket_type='NodeSocketColor')
    net = Network(group)
    pos = net.node('NewGeometry', -2382, 353).outputs['Position']
    up = net.vec('DOT_PRODUCT', -2070, 367, pos, (0, 0, 1), 'Altitude')
    low, high = levels[0][0], levels[-1][0]
    z = net.math('SUBTRACT', -1863, 367, up, low)
    z = net.math('DIVIDE', -1655, 367, z, high-low)
    mask = net.ramp(z, -1428, 371, [((h-low)/(high-low), m) for h, m in levels], 'Retombées des bandeaux')
    if spots:
        local = net.vec('SUBTRACT', -2161, -3, pos, (*axis, 0), 'Axe du pan coupé')
        x = net.vec('DOT_PRODUCT', -1944, -3, local, (cos(angle), sin(angle), 0))
        plane = net.node('CombineXYZ', -1721, -2, 'Abscisse et altitude')
        net.plug(x, plane.inputs[0])
        net.plug(up, plane.inputs[1])
        for i, (u, h, du, dh, amount) in enumerate(spots):
            y = -214-i*106
            d = net.vec('SUBTRACT', -1507, y, plane.outputs[0], (u+center, h, 0))
            d = net.vec('MULTIPLY', -1295, y, d, (1/du, 1/dh, 0))
            radius = net.vec('DOT_PRODUCT', -1084, y, d, d)
            patch = net.math('SUBTRACT', -873, y, 1, radius)
            patch = net.math('MULTIPLY', -658, y, patch, amount)
            mask = net.math('MAXIMUM', -441+i*24, y, mask, patch)
    # Le film s'accumule de manière inégale, avec des traînées verticales
    # à l'échelle de quelques centimètres et des lacunes aux bords.
    flow = net.vec('MULTIPLY', -1507, 829, pos, (3.3, 3.3, 1.56))
    stain = net.noise(flow, -1263, 829, 1.151, 6.35, 'Croûtes et traces de pluie', .688)
    clumps = net.ramp(stain, -984, 810, [
        (.156, .11), (.319, .44), (.465, .81), (.534, 1.), (.685, 1.28), (.833, 1.36)], 'Irrégularité')
    film = net.math('MULTIPLY', -141, 344, mask, clumps)
    coeff = net.ramp(film, 85, 349, [
        (0., 1.), (.277, (.814, .803, .784)), (.525, (.518, .498, .457)),
        (.786, (.201, .204, .206)), (1., (.066, .068, .081))], 'Absorption du calcaire')
    node = group.nodes.new('NodeGroupOutput')
    node.location = 409, 336
    net.plug(coeff, node.inputs[0])
    return group


def weathered(mats, field):
    """Une instance par calcaire, avec les mêmes identifiants de matière."""
    out = mats.copy()
    for key in ('stone', 'carved', 'column', 'limestone', 'tympanum'):
        m = out[key] = mats[key].copy()
        m.name = field.name+' · '+mats[key].name
        tree = m.node_tree
        inp = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color']
        source = inp.links[0].from_socket
        layer = tree.nodes.new('ShaderNodeGroup')
        layer.node_tree = field
        layer.location = (222, 243)
        layer.width = 219
        tint = tree.nodes.new('ShaderNodeMixRGB')
        tint.location = (514, 403)
        tint.blend_type = 'MULTIPLY'
        tint.inputs[0].default_value = 1
        tree.links.new(source, tint.inputs[1])
        tree.links.new(layer.outputs[0], tint.inputs[2])
        tree.links.new(tint.outputs[0], inp)
    return out
