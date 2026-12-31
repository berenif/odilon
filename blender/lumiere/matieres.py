"""Préparer les couches de lumière de la caméra de la rue Laffitte, en RVB opaque."""
import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
import OpenEXR
from scipy.ndimage import distance_transform_edt

from rayons import AXIS, PARAMS, world

HERE = Path(__file__).resolve().parent
DOCS = HERE.parents[1]/'docs'/'lumiere'


def save(dest, name, samples, exact=False):
    image = Image.fromarray(np.round(np.clip(samples, 0, 255)).astype('uint8'))
    file = dest/(name+'.webp')
    image.save(file, lossless=exact, method=5, quality=94)
    print(name, image.size, file.stat().st_size, flush=True)


def scale(data, w, h):
    # Le tirage du ciel est suréchantillonné. Réduire les radiances avant
    # l'encodage perceptuel et conserver la couverture précise du bord des toits.
    def channel(ch):
        return np.asarray(Image.fromarray(ch.astype('f')).resize((w, h), Image.Resampling.LANCZOS))
    if data.ndim == 2:
        return channel(data)
    return np.dstack([channel(x) for x in data.transpose(2, 0, 1)])


def fall(scene, origins, normals, amount):
    # Sept directions, de la pluie tombant droit à celle rabattue sur le mur.
    # Une dalle, une corniche ou un chéneau peuvent bloquer les gouttes.
    slope = np.array([[0, 0, 1], [.19, -.19, 1], [-.19, -.19, 1], [0, -.38, 1],
                      [-.46, 0, 1], [.46, 0, 1], [0, .34, 1]], 'f')
    slope /= np.linalg.norm(slope, axis=1, keepdims=True)
    def ray(d):
        free = scene.run(origins, d[None], query='OCCLUDED') < 0
        return free*np.maximum(0, np.sum(normals*d, axis=1))
    with ThreadPoolExecutor(5) as pool:
        rain = sum(pool.map(ray, slope))
    # L'eau ruisselle aussi sur les parements verticaux.
    return np.minimum(1, np.sqrt(rain/amount))


def skyline(scene, view=None, axis=AXIS):
    # Hauteur des occultants vus à hauteur d'appui, également hors cadre.
    az, elev = np.meshgrid(np.deg2rad(np.arange(360))-axis, np.deg2rad(np.arange(.1, 55.1, .2)))
    rays = np.column_stack([(np.sin(az)*np.cos(elev)).ravel(), (np.cos(az)*np.cos(elev)).ravel(),
                            np.sin(elev).ravel()]).astype('f')
    o = np.empty_like(rays)
    o[:] = (np.array(view["origin"]) if view else PARAMS[:3]) + [0, 0, -.74]
    blocked = scene.run(o, rays, query='OCCLUDED') >= 0
    horizon = np.max(np.where(blocked.reshape(az.shape), np.rad2deg(elev), 0), axis=0)
    if view:return horizon.round(1)
    with np.load(HERE/'terrasse.npz') as scan:
        return np.maximum(horizon, scan['altitude'][0]*.1).round(1)


def lorette(path, faces, index, origins, normals, pixels, diffuse, ambient):
    """Patines locales dans les deux passes linéaires, avant compression."""
    names = json.loads((path/'geometrie.json').read_text(encoding='utf-8'))['objects']
    objects = np.load(path/'objet.npy', mmap_mode='r')[faces]
    def select(*prefixes):
        return np.isin(objects, [int(i) for i, name in names.items() if name.startswith(prefixes)])

    # La couleur diffuse porte la croûte de l'ancien tirage. Remonter son
    # albédo, sans supprimer l'occlusion des chapiteaux et des modillons.
    church = select('Nef, marches', 'Portique · colonne', 'Entablement et fronton',
                    'Tympan et trois vertus', 'Clocher · baie')
    stone = church & (index >= 1) & (index <= 5)
    if not stone.any():
        raise ValueError('Notre-Dame-de-Lorette absente du relevé')
    albedo = diffuse.reshape(-1, 3)
    sky = ambient.reshape(-1, 3)
    ids = pixels[stone]
    # Pierre, calcaire, fûts, fond du tympan et sculpture. Garder une
    # différence de teinte entre les sculptures et le fond en retrait.
    clean = np.array([[.66,.606,.512], [.714,.664,.576], [.704,.643,.535],
                      [.387,.348,.286], [.636,.581,.493]], 'f')[index[stone]-1]
    old = albedo[ids]
    gain = np.clip(clean/np.maximum(old, .05), .93, 3.65)
    amount = .79-.32*np.maximum(0, -normals[stone, 2:3])
    factor = 1+amount*(gain-1)
    albedo[ids] *= factor
    sky[ids] *= factor

    # Les joints et les couronnements sont déjà modélisés. Moduler les
    # feuilles entre eux en mètres, suivant la ligne de niveau du versant.
    street = select('Est · ', 'Ouest · ', 'Rue Laffitte · Combles', 'IGN · ')
    roof = (street & (origins[:,1] > 170) & (origins[:,1] < 900)
            & (np.abs(origins[:,0]-10) < 44) & (origins[:,2] > 49))
    material = index % 100
    zinc = roof & np.isin(material, [12,13]) & (normals[:,2] > .18)
    x,y,z = origins[zinc].T
    a,b,_ = normals[zinc].T
    slope = np.hypot(a,b)
    u = np.where(slope > .04, (b*x-a*y)/np.maximum(.04,slope), x)
    phase = objects[zinc]*1.719
    pitch = .565+.048*np.sin(phase)
    sheet = np.floor(u/pitch+phase)
    batch = np.floor((u+.14*z)/(5*pitch))
    # Fondre les écarts entre feuilles quand elles passent sous cinq pixels.
    detail = np.clip((pitch*diffuse.shape[0]*5.12/y-2)/3, 0, 1)
    tone = 1+.14*detail*np.sin(sheet*13.73+phase)+.15*np.cos(batch*7.14+phase)
    # Une partie des mitrons est plus cuite ou noircie que ses voisins.
    pots = roof & (material == 10)
    x,y,z = origins[pots].T
    clay = .91+.23*np.cos(np.floor(x*3.1)*5.31+np.floor(y*2.7)*3.76)
    for layer in (albedo,sky):
        layer[pixels[zinc]] *= tone[:,None]
        layer[pixels[pots]] *= clay[:,None]
    print('Lorette, zinc, terre cuite :', len(ids), len(tone), len(clay), flush=True)


def materials(path, dest, h, view=None, axis=AXIS):
    w = view['width'] if view else round(h*2.4)
    origin = np.array(view['origin'],'f') if view else PARAMS[:3].astype('f')
    data = np.load(path/f'points-{h}.npz')
    p, origins, normal = data['pixels'], data['origins'], data['normals']
    # Le premier triangle détermine la nature de la surface. La portée est
    # la longueur du rayon, pas sa projection sur l'axe du téléobjectif.
    index = np.load(path/'matiere.npy')[data['faces']]
    depth = data['depths'] if view and 'orthoScale' in view else np.linalg.norm(origins-origin, axis=1)
    sky = np.ones(w*h, bool)
    sky[p] = False
    sky = sky.reshape(h,w)
    scene = world(path, True, neighbours_visible=not view)
    horizon = skyline(scene, view, axis)
    (dest/'horizon.js').write_text('// Hauteur angulaire en degrés depuis le nord, par azimut entier.\n'+
                                    'export const horizon='+json.dumps(horizon.tolist(),separators=(',',':'))+';\n', encoding='utf-8')
    wet = fall(scene, origins, normal, 5.3)
    del scene
    # Cycles 5.3 sépare les passes en parties EXR et développe leurs noms.
    # Les anciens tirages conservent leurs noms courts dans une seule partie.
    buffer = {k: v for part in OpenEXR.File(str(path/'ciel.exr')).parts
              for k, v in part.channels.items()}
    def src(name):
        long_name = {'DiffCol': 'Diffuse Color', 'GlossCol': 'Glossy Color'}.get(name, name)
        key = 'Paris.'+long_name
        return buffer[key if key in buffer else 'Paris.'+name].pixels
    ambient = scale(src('Combined'), w, h)
    alpha = np.clip(ambient[:,:,3], 0, 1)
    divisor = np.maximum(.09, alpha)[:,:,None]
    diffuse = scale(src('DiffCol'), w, h)/divisor
    gloss = scale(src('GlossCol'), w, h)/divisor
    diffuse += gloss*.198
    # Les capteurs de Cycles intègrent le relief des patines. Ne pas mélanger
    # les normales de deux immeubles séparés par un bord de silhouette.
    bump = np.column_stack([scale(src('Normal.'+a), w, h).ravel()[p] for a in 'XYZ'])
    bump /= np.maximum(.0001, np.linalg.norm(bump, axis=1, keepdims=True))
    indirect = ambient[:,:,:3]/divisor
    if view is None:
        lorette(path, data['faces'], index, origins, normal, p, diffuse, indirect)
    normal += ((normal*bump).sum(axis=1)>.884)[:,None]*(bump-normal)*.6
    del buffer, bump, gloss
    # Représentation octaédrique dans le repère (U, Z, −V).
    n = normal[:,[0,2,1]]
    n /= np.maximum(.0001, np.abs(n).sum(axis=1, keepdims=True))
    nx, nz, ny = n.T
    x = np.where(ny>0, np.copysign(1-np.abs(nz), nx), nx)
    z = np.where(ny>0, np.copysign(1-np.abs(nx), nz), nz)
    # Couverture anticrénelée, y compris les petites pièces en plein ciel.
    fringe = sky & (alpha>.02)
    nearest = tuple(a[fringe] for a in distance_transform_edt(sky, return_distances=False, return_indices=True))
    def matrix(a,b,c):
        array = np.zeros((h*w,3),'f')
        array[p] = np.column_stack([a,b,c])
        array = array.reshape(h, w, 3)
        array[fringe] = array[nearest]
        return array
    relief = matrix(np.sqrt(depth)*5.45,index,alpha.ravel()[p]*255)
    relief[fringe,2] = alpha[fringe]*255
    # Le canal de protection ne doit pas hériter du bruit des réflexions.
    orient = matrix(np.rint(x*96)+128, np.rint(z*96)+128, np.rint(wet*15)*17)
    save(dest,'relief',relief,True)
    save(dest,'versants',orient,True)
    for name, value in [('mur',diffuse),('ciel',indirect)]:
        value[sky & ~fringe]=0
        value[fringe] = value[nearest]
        save(dest,name,np.sqrt(np.clip(value,0,1))*255)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('path', type=Path)
    cli.add_argument('--dest', type=Path, default=DOCS)
    cli.add_argument('--height', type=int, default=1440)
    args = cli.parse_args()
    args.dest.mkdir(exist_ok=True, parents=True)
    materials(args.path,args.dest,args.height)
