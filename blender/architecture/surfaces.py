"""Pierre de taille, ardoise, zinc et verre. Les textures entrent dans le BSDF,
jamais dans une couche d'émission superposée à la ville."""
from pathlib import Path

import bpy

from camera import PARAMS, SIZE, axes

HERE = Path(__file__).parent
# Nom dans Blender, réflectance linéaire, rugosité, métal, famille.
SPEC = {
    'stone': ('Pierre de Paris', (.483, .411, .318), .77, 0, 'pierre'),
    'limestone': ('Calcaire clair', (.625, .56, .461), .72, 0, 'pierre'),
    'column': ('Fûts · calcaire blond', (.601, .528, .402), .67, 0, 'pierre'),
    'tympanum': ('Fond de la frise', (.218, .190, .148), .86, 0, 'pierre'),
    'carved': ('Sculpture patinée', (.342, .289, .212), .81, 0, 'pierre'),
    'cement': ('Béton bouchardé', (.363, .349, .316), .8, 0, 'pierre'),
    'plaster': ('Enduit au sable', (.489, .39, .290), .86, 0, 'mur'),
    'plaster_light': ('Chaux', (.628, .556, .431), .84, 0, 'mur'),
    'brick': ('Brique', (.32, .199, .145), .88, 0, 'mur'),
    'terracotta': ('Mitrons de terre cuite', (.292, .128, .081), .86, 0, 'mur'),
    'dome': ('Travertin de la basilique', (.773, .746, .672), .69, 0, 'pierre'),
    'zinc': ('Zinc mat', (.183, .211, .241), .483, .6, 'zinc'),
    'zinc_light': ('Zinc laminé', (.34, .374, .391), .426, .68, 'zinc'),
    'flashing': ('Solins et couvertines', (.284, .308, .326), .357, .71, 'zinc'),
    'zinc_dark': ('Ardoise', (.052, .063, .082), .65, .041, 'ardoise'),
    'slate': ('Pureau d’ardoise', (.065, .072, .083), .586, .055, 'tuile'),
    'bronze': ('Cuivre vert-de-gris', (.127, .214, .174), .641, .318, 'zinc'),
    'patina': ('Cuivre oxydé', (.127, .239, .214), .53, .315, 'zinc'),
    'iron': ('Fonte peinte', (.028, .03, .033), .358, .385, 'peinture'),
    'grille': ('Baie ajourée', (.009, .016, .021), .63, .28, 'peinture'),
    'wood': ('Menuiseries ivoire', (.647, .61, .545), .38, 0, 'peinture'),
    'shutter': ('Persiennes', (.253, .273, .268), .46, .06, 'peinture'),
    'oak': ('Porte en chêne', (.091, .043, .021), .48, 0, 'peinture'),
    'glass': ('Fenêtre, fond sombre', (.032, .046, .051), .106, 0, 'verre'),
    'glass_dark': ('Fenêtre, pièce en retrait', (.009, .014, .02), .072, 0, 'verre'),
    'glass_warm': ('Fenêtre, rideau', (.164, .117, .067), .127, 0, 'verre'),
    'glass_silver': ('Bande vitrée, teinte fumée', (.041, .043, .048), .023, .291, 'verre'),
    'glass_green': ('Double vitrage vert', (.048, .083, .066), .068, .035, 'verre'),
    'glass_rail': ('Garde-corps en verre feuilleté', (.891, .947, .934), .014, 0, 'transparent'),
    'globe': ('Verre opalin', (.712, .69, .6), .28, 0, 'peinture'),
    'road': ('Asphalte', (.068, .064, .059), .84, 0, 'pierre'),
    'mark': ('Peinture de voirie', (.386, .371, .309), .733, 0, 'peinture'),
    'soil': ('Terre', (.05, .031, .023), .86, 0, 'mur'),
    'park': ('Feuillage de la butte', (.059, .085, .033), .78, 0, 'arbre'),
    'leaf': ('Buis', (.043, .079, .02), .48, 0, 'feuille'),
    'linden': ('Tilleul', (.094, .145, .025), .59, 0, 'feuille'),
    'ivy': ('Lierre', (.032, .056, .019), .415, 0, 'feuille'),
    'flower': ('Fleurs de la terrasse', (.48, .036, .012), .59, 0, 'feuille'),
    'soot': ('Suie', (.051, .043, .038), .816, 0, 'mur'),
    'glass_office': ('Verre clair des attiques', (.019, .027, .036), .024, .053, 'verre')
}


class Network:
    def __init__(self, tree):
        self.tree = tree
        tree.nodes.clear()

    def node(self, kind, x, y, label='', hide=False):
        n = self.tree.nodes.new('ShaderNode'+kind)
        n.location = x, y
        n.label = label
        n.hide = hide
        return n

    def plug(self, value, port):
        if isinstance(value, bpy.types.NodeSocket):
            self.tree.links.new(value, port)
        else:
            port.default_value = value

    def math(self, name, x, y, a, b, label=''):
        n = self.node('Math', x, y, label, True)
        n.operation = name
        self.plug(a, n.inputs[0])
        self.plug(b, n.inputs[1])
        return n.outputs[0]

    def vec(self, name, x, y, a, b, label=''):
        n = self.node('VectorMath', x, y, label, True)
        n.operation = name
        self.plug(a, n.inputs[0])
        self.plug(b, n.inputs[1])
        return n.outputs['Value' if name == 'DOT_PRODUCT' else 'Vector']

    def mix(self, kind, x, y, a, b, fac=1, label=''):
        n = self.node('MixRGB', x, y, label, True)
        n.blend_type = kind
        for i, t in enumerate((fac, a, b)):
            self.plug(t, n.inputs[i])
        return n.outputs[0]

    def noise(self, coord, x, y, scale, detail, name, rough=.625):
        n = self.node('TexNoise', x, y, name)
        self.plug(coord, n.inputs[0])
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough
        return n.outputs[0]

    def ramp(self, a, x, y, stops, name=''):
        n = self.node('ValToRGB', x, y, name)
        self.plug(a, n.inputs[0])
        elements = n.color_ramp.elements
        elements.remove(elements[1])
        for i, (p, c) in enumerate(stops):
            stop = elements.new(p) if i else elements[0]
            stop.position = p
            stop.color = (*(c if isinstance(c, tuple) else (c, c, c)), 1)
        return n.outputs[0]


def pack(path, name):
    im = bpy.data.images.load(str(HERE/path))
    im.colorspace_settings.name = 'Non-Color'
    im.name = name
    im.pack()
    im.filepath = '//'+path
    return im


def details():
    """Un même espace d'échantillonnage, attaché au point de vue du relevé
    et indépendant de l'orientation de l'éclairage et des normales de surface."""
    tree = bpy.data.node_groups.new('Butte · détails locaux du relevé de 2010', 'ShaderNodeTree')
    tree.interface.new_socket(name='Rapport diffus', in_out='OUTPUT', socket_type='NodeSocketColor')
    net = Network(tree)
    im = pack('details-butte.jpg', 'Butte · détail décomposé, Tangopaso (domaine public)')
    pos = net.node('NewGeometry', -1710, 0).outputs['Position']
    delta = net.vec('SUBTRACT', -1510, 0, pos, PARAMS[:3], 'Point de vue')
    right, down, front = axes()
    z = net.vec('DOT_PRODUCT', -1290, -180, delta, front, 'Profondeur axiale')
    uv = net.node('CombineXYZ', -450, 160)
    for i, axis in enumerate([right, down]):
        h = 186-i*134
        dot = net.vec('DOT_PRODUCT', -1290, h, delta, axis)
        ratio = net.math('DIVIDE', -1090, h, dot, z)
        k = im.size[i]
        p = net.math('MULTIPLY', -887, h, ratio, PARAMS[6]*(1-2*i)/k)
        uv_axis = net.math('ADD', -680, h, p, .5 if i == 0 else 1-SIZE[1]/(2*k))
        net.plug(uv_axis, uv.inputs[i])
    tex = net.node('TexImage', -236, 165, 'Fenêtres, cheminées et pierre')
    tex.image, tex.extension = im, 'EXTEND'
    net.plug(uv.outputs[0], tex.inputs[0])
    c = net.vec('MULTIPLY', 101, 63, tex.outputs['Color'], (255/145,)*3, 'Neutre à 145')
    out = tree.nodes.new('NodeGroupOutput')
    out.location = (328, 104)
    net.plug(c, out.inputs[0])
    return tree


def bsdf(key, grain, hill=None, finish=None):
    title, base, rough, metal, family = SPEC[key]
    if finish:
        title, base, rough, metal = finish
    m = bpy.data.materials.new(('Butte · ' if hill else '')+title)
    m.diffuse_color = (*base, 1)
    m.roughness, m.metallic = rough, metal
    m.use_nodes = True
    m['usage'] = key
    m['famille'] = family
    m.pass_index = 1+list(SPEC).index(key)+(100 if hill else 0)
    net = Network(m.node_tree)
    mtl = net.node('BsdfPrincipled', 860, 444, title)
    output = net.node('OutputMaterial', 1463, 449).inputs[0]
    net.plug(mtl.outputs[0], output)
    mtl.inputs['Roughness'].default_value = rough
    mtl.inputs['Metallic'].default_value = metal
    xyz = net.node('NewGeometry', -1780, -18).outputs['Position']
    obj = net.node('ObjectInfo', -1752, 650)
    face = net.node('Attribute', -1754, 385, 'Intensité par élément')
    face.attribute_name = 'variation'
    random = net.math('MULTIPLY', -1495, 644, obj.outputs['Random'], .167 if hill else .089)
    tone = net.math('ADD', -1267, 644, random, .924 if hill else .96)
    variation = net.math('MAXIMUM', -1495, 417, face.outputs['Fac'], .23)
    tone = net.math('MULTIPLY', -1033, 558, tone, variation)
    value = net.mix('MULTIPLY', -808, 524, (*base, 1), tone, .92)
    if family in ('verre', 'transparent'):
        mtl.inputs['IOR'].default_value = 1.515
        mtl.inputs['Specular IOR Level'].default_value = .673
        mtl.inputs['Coat Weight'].default_value = .43
        mtl.inputs['Coat Roughness'].default_value = .096
        if key in ('glass_silver', 'glass_office'):
            silver = key == 'glass_silver'
            mtl.inputs['Coat Weight'].default_value = .848 if silver else .514
            mtl.inputs['Coat Roughness'].default_value = .012 if silver else .036
            # Vitrage mince, sans déviation du rayon transmis. Les stores
            # et la partie opaque des allèges se trouvent derrière la vitre.
            through = net.node('BsdfTransparent', 898, 626, 'Transmission des vitrages de bureaux')
            through.inputs[0].default_value = (.78, .91, .923, 1) if silver else (.858, .934, .913, 1)
            mix = net.node('MixShader', 1198, 448)
            mix.inputs[0].default_value = .267 if silver else .513
            net.plug(mtl.outputs[0], mix.inputs[1])
            net.plug(through.outputs[0], mix.inputs[2])
            net.plug(mix.outputs[0], output)
        if family == 'transparent':
            # Une seule surface pour la lame mince. Garder le terme de
            # Fresnel sans le doubler sur chaque trajet transmis.
            through = net.node('BsdfTransparent', 891, 678, 'Verre feuilleté')
            through.inputs[0].default_value = (.961, .987, .981, 1)
            mtl.inputs['Metallic'].default_value = 1
            mtl.inputs['Coat Weight'].default_value = 0
            fresnel = net.node('Fresnel', 617, 859)
            fresnel.inputs['IOR'].default_value = 1.515
            mix = net.node('MixShader', 1198, 448)
            net.plug(fresnel.outputs[0], mix.inputs[0])
            net.plug(through.outputs[0], mix.inputs[1])
            net.plug(mtl.outputs[0], mix.inputs[2])
            net.plug(mix.outputs[0], output)
        else:
            # La très faible déformation des grandes vitres modifie seulement
            # la direction réfléchie. Aucun reflet ne vient de la photographie.
            q = net.vec('MULTIPLY', -931, -65, xyz, (.67, .67, .403))
            warp = net.noise(q, -608, -78, 1.43, 1.34, 'Flèche de la vitre', .32)
            n = net.node('Bump', 212, -105, 'Déformation des reflets')
            n.inputs['Strength'].default_value = .65
            n.inputs['Distance'].default_value = .0023 if key == 'glass_silver' else .0049
            net.plug(warp, n.inputs['Height'])
            net.plug(n.outputs[0], mtl.inputs['Normal'])
            net.plug(n.outputs[0], mtl.inputs['Coat Normal'])
    elif family in ('pierre', 'mur', 'ardoise', 'zinc', 'tuile', 'arbre'):
        is_metal = family == 'zinc'
        q = net.vec('MULTIPLY', -1510, 15, xyz, (1.15, 1.15, .434))
        bloom = net.noise(q, -1282, 61, 1.033 if not hill else .39, 5.3, 'Altération à grande échelle')
        stain = net.ramp(bloom, -998, 68, [
            (.198, (.421, .373, .311)), (.37, (.759, .721, .665)),
            (.51, (.989, .978, .964)), (.715, (1.216, 1.211, 1.207))], 'Patine permanente')
        amount = .43 if key in ['dome', 'column'] else .91 if key in ['carved', 'zinc', 'cement', 'park'] else .724
        value = net.mix('MULTIPLY', -512, 437, value, stain, amount)
        if key in ('carved', 'stone', 'column', 'limestone') and not hill:
            wash = net.vec('MULTIPLY', -1495, -1311, xyz, (2.79, 2.79, 1.348))
            film = net.noise(wash, -1263, -1306, .702, 7.986, 'Encroûtement et mousses', .664)
            deposits = net.ramp(film, -995, -1298, [(.132, (.071, .054, .05)),
                        (.231, (.22, .199, .171)), (.296, (.672, .658, .603)), (.372, 1.)])
            value = net.mix('MULTIPLY', -285, 237, value, deposits,
                            .968 if key == 'carved' else .753 if key == 'stone' else .498)
        # Des coulures en espace monde restent à leur place quand le soleil tourne.
        stream = net.vec('MULTIPLY', -1511, -455, xyz, (4.72, 4.72, .293))
        runs = net.noise(stream, -1278, -455, 2.01, 3.91, 'Ruissellement')
        dark = net.ramp(runs, -1007, -401, [(.206, .412), (.428, .946), (.586, 1.017), (.778, 1.185)])
        value = net.mix('MULTIPLY', -277, 413, value, dark, .303 if key in ('column', 'dome') else .475)
        size = .30 if hill else .641 if family == 'mur' else .83
        # La déformation lente empêche le même grain de former une frise
        # sur les longs murs. Les directions du joint restent celles du modèle.
        uw = net.node('TexNoise', -2309, -806, 'Décalage du grain')
        net.plug(xyz, uw.inputs['Vector'])
        uw.inputs['Scale'].default_value = .511
        uw.inputs['Detail'].default_value = 1.174
        wr = net.vec('MULTIPLY', -2030, -819, uw.outputs['Color'], (.623, .711, .521))
        warped = net.vec('ADD', -1748, -919, xyz, wr)
        uv = net.vec('MULTIPLY', -1472, -925, warped, (size, size, size*.58))
        tex = net.node('TexImage', -1183, -900, 'Empreinte de la matière · relevé de 2010')
        tex.image, tex.projection, tex.projection_blend = grain, 'BOX', .19
        net.plug(uv, tex.inputs['Vector'])
        channels = net.node('SeparateColor', -828, -873, 'Enduit · calcaire · ardoise')
        net.plug(tex.outputs[0], channels.inputs[0])
        detail = channels.outputs[2 if family == 'ardoise' else 1 if family in ('pierre', 'zinc', 'tuile') else 0]
        mod = net.math('MULTIPLY', -577, -860, detail, 1.993)
        value = net.mix('MULTIPLY', -7, 413, value, mod, .253 if is_metal else .327)
        r = net.math('MULTIPLY', -291, -772, detail, .255 if not is_metal else .433)
        net.plug(net.math('ADD', 0, -758, r, rough-(.216 if is_metal else .127)), mtl.inputs['Roughness'])
        if not hill:
            b = net.node('Bump', 283, -561, 'Relief du grain')
            b.inputs['Strength'].default_value = .216
            b.inputs['Distance'].default_value = .0032 if is_metal else .009
            net.plug(detail, b.inputs['Height'])
            net.plug(b.outputs[0], mtl.inputs['Normal'])
    elif family == 'feuille':
        mtl.inputs['Subsurface Weight'].default_value = .0
        mtl.inputs['Sheen Weight'].default_value = .186
    if hill and family not in ('verre', 'transparent'):
        layer = net.node('Group', -31, 732)
        layer.node_tree = hill
        layer.width = 255
        value = net.mix('MULTIPLY', 502, 422, value, layer.outputs[0], .967 if key == 'dome' else .849)
    net.plug(value, mtl.inputs['Base Color'])
    return m


def palette():
    grain = pack('grain.png', 'Enduit · pierre · ardoise de la rue Laffitte')
    h = details()
    mats = {key: bsdf(key, grain) for key in SPEC}
    hill = {key: bsdf(key, grain, h) if key in ('stone', 'plaster_light', 'plaster', 'park',
            'dome', 'zinc', 'zinc_light', 'zinc_dark', 'limestone', 'brick', 'carved') else m
            for key, m in mats.items()}
    # Les variantes gardent l'indice de la matière de base pour le calcul
    # annuel. Le vert olive des feuilles planes diffère des plis délavés.
    mats['cuivre_plat'] = bsdf('bronze', grain, finish=(
        'Cuivre · feuilles anciennes', (.178, .207, .115), .694, .183))
    mats['epi'] = bsdf('zinc_light', grain, finish=(
        'Zinc · épi oxydé', (.214, .222, .227), .672, .341))
    mats['zinc_blanc'] = bsdf('zinc_light', grain, finish=(
        'Zinc · couverture de la rue Pillet-Will', (.436, .447, .452), .541, .342))
    chalk = bpy.data.materials.new('Contrôle · plâtre neutre')
    chalk.use_nodes = True
    shader = chalk.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (.58, .565, .515, 1)
    shader.inputs['Roughness'].default_value = .814
    return mats, hill, chalk
