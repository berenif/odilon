"""Lancer des rayons dans les triangles évalués de la scène, sans changer l'optique."""
import gzip
import json
from math import cos, sin, radians
from pathlib import Path
import sys

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent/'cadrage'))
from camera import PARAMS, SIZE, AXIS, axes, street, curvature

LATITUDE = radians(48.870943)


def solar(declination, angle, latitude=LATITUDE, axis=AXIS):
    """Soleil dans le repère U, V, Z. L'angle horaire s'annule à midi solaire."""
    d, a = radians(declination), radians(angle)
    east = -cos(d)*sin(a)
    north = cos(latitude)*sin(d)-sin(latitude)*cos(d)*cos(a)
    z = sin(latitude)*sin(d)+cos(latitude)*cos(d)*cos(a)
    return np.array([cos(axis)*east-sin(axis)*north, sin(axis)*east+cos(axis)*north, z], np.float32)


def terrace():
    # Modèle de hauteur derrière les premiers toits visibles. Rien n'est ajouté
    # aux rayons de la caméra. Le relief reste disponible dans les sources.
    with np.load(HERE/'terrasse.npz') as data:
        grid = data['roof'].astype('f')/20
        x0, y0, step = [float(data[k]) for k in ('x0','y0','step')]
    quads = []
    for axis in (0,1):
        diff = np.diff(grid, axis=axis)
        i,j = np.nonzero(np.abs(diff)>.08)
        u = x0+step*(j+axis)
        v = y0+step*(i+1-axis)
        low = grid[i,j]
        high = low+diff[i,j]
        a = np.column_stack((u, v, low))
        b = np.column_stack((u, v, high))
        d = np.array([step*(1-axis),step*axis,0])
        quads.extend([np.stack([a,b,a+d],axis=1),np.stack([b,b+d,a+d],axis=1)])
    return np.concatenate(quads).astype('f')


def neighbours():
    # L'enveloppe simplifiée du quartier en dehors du champ sert uniquement à
    # l'occultation. Ne jamais déposer une deuxième couverture sur un toit visible.
    with gzip.open(HERE.parent/'geo'/'laffitte.json.gz', 'rt', encoding='utf-8') as file:
        lots = json.load(file)['buildings']
    walls = []
    for lot in lots:
        u, v = street(lot['x'], lot['y'])
        if v > 2190 or (v < 52 and abs(u)<132) or abs(u-.023*v) > .244*max(v, 0)+185:
            continue
        if v >= 193.65 and abs(u-.023*v) <= .244*v+29:
            continue
        poly = [street(*q) for q in lot['ring']]
        # Trois plans de coupe conservateurs de la caméra, avec une marge de 2 m.
        if not (all(y < 52 for _, y in poly) or
                all(x < PARAMS[0]-.218*(y-PARAMS[1])-2 for x, y in poly) or
                all(x > PARAMS[0]+.264*(y-PARAMS[1])+2 for x, y in poly)):
            continue
        z = lot['top']-.45-curvature(u,v)
        for k, point in enumerate(poly):
            a, b = poly[k-1], point
            low = lot['base']-1
            walls.extend([((*a, low), (*b, low), (*a, z)), ((*a, z), (*b, low), (*b, z))])
    return np.concatenate([np.asarray(walls, np.float32), terrace()])


def world(path, shadows=False, neighbours_visible=True):
    # La scène native utilise aussi les occultants, sans extension Embree
    # dans le Python de Blender.
    from embreex.rtcore_scene import EmbreeScene
    from embreex.mesh_construction import TriangleMesh
    scene = EmbreeScene()
    verts = np.load(path/'points.npy', mmap_mode='r')
    faces = np.load(path/'faces.npy', mmap_mode='r')
    if shadows:
        # Le garde-corps est transparent. L'angle du vitrage des bureaux,
        # ses stores et ses entrées en retrait restent de vrais obstacles.
        material = np.load(path/'matiere.npy')
        faces = np.ascontiguousarray(faces[(material % 100) != 29])
    TriangleMesh(scene, np.asarray(verts), np.asarray(faces))
    if shadows and neighbours_visible:
        TriangleMesh(scene, neighbours())
    return scene


def camera(scene, height, pixels=None, offset=(0., 0.), view=None):
    w = round(2.4*height)
    right, down, front = axes().astype(np.float32)
    focal = float(height*PARAMS[-1]/SIZE[1])
    if view:
        w = view['width']
        focal = w/view['orthoScale'] if 'orthoScale' in view else view['focal']
        right, down, front = np.array([view[k] for k in ('right','down','forward')], 'f')
    x = (np.arange(w, dtype=np.float32)+.5+offset[0]-w*.5)/focal
    y = (np.arange(height, dtype=np.float32)+.5+offset[1]-height*.5)/focal
    if pixels is None:
        rays = (front + x[:,None]*right + y[:,None,None]*down).reshape(-1, 3)
    else:
        rays = front + x[pixels%w, None]*right + y[pixels//w, None]*down
    start = np.empty_like(rays)
    start[:] = view['origin'] if view else PARAMS[:3]
    if view and 'orthoScale' in view:
        # Chaque pixel a sa propre origine sur le plan de la caméra.
        start += rays-front
        rays[:] = front
    hit = scene.run(start, rays, output=1)
    ids = hit['primID']
    valid = np.flatnonzero(ids >= 0)
    rays = rays[valid]
    depth = hit['tfar'][valid]
    pos = start[valid] + depth[:, None]*rays
    normal = hit['Ng'][valid]
    normal *= np.where(np.sum(normal*rays, axis=1)>0,-1.,1.)[:,None]
    normal /= np.maximum(1e-14,np.linalg.norm(normal, axis=1, keepdims=True))
    return valid, ids[valid], pos, normal, depth


def footprints(path, height, data, view=None):
    """Quatre visées supplémentaires sur les profils de pierre et de métal.

    Ne retenir que les intersections proches sur la même surface. Une
    maille de garde-corps ne doit pas reporter son ombre sur la fenêtre
    qu'on aperçoit au travers. Le premier rayon garde son rôle pour les
    profondeurs, les identifiants et les occultations des acteurs.
    """
    material = np.load(path/'matiere.npy')
    objects = np.load(path/'objet.npy')
    faces = data['faces']
    kind = material[faces] % 100
    select = np.flatnonzero((kind <= 5) | ((kind >= 11) & (kind <= 18)))
    pixels, faces = data['pixels'][select], faces[select]
    normals, depth = data['normals'][select], data['depths'][select]
    # Grille tournée. Tolérance de deux pixels dans la profondeur, pour
    # conserver les petits plis de zinc et les recouvrements d'ardoise.
    if view and 'orthoScale' in view:
        radius = np.full_like(depth,2*view['orthoScale']/view['width'])
    else:
        radius = depth*(2/view['focal'] if view else 2*SIZE[1]/(height*PARAMS[-1]))
    scene = world(path)
    samples = []
    for offset in ((-.125, -.375), (.375, -.125), (.125, .375), (-.375, .125)):
        i, face, pos, normal, d = camera(scene, height, pixels, offset, view)
        same = (objects[face] == objects[faces[i]]) & (material[face] == material[faces[i]])
        keep = same & (np.abs(d-depth[i]) < radius[i]) & ((normal*normals[i]).sum(axis=1) > .84)
        origin = pos[keep]+normal[keep]*(.0011+d[keep, None]*.000002)
        samples.append((select[i[keep]].astype('i'), origin))
    return samples


def receivers(path, height):
    camera_scene = world(path)
    indices, triangles, pos, normal, depth = camera(camera_scene, height)
    np.savez(path/f'points-{height}.npz', pixels=indices.astype(np.int32), faces=triangles,
             origins=pos+normal*(.0011+depth[:, None]*.000002), normals=normal, depths=depth)
    print(height, len(indices), len(neighbours()), 'triangles extérieurs', flush=True)


if __name__ == '__main__':
    receivers(Path(sys.argv[1]), int(sys.argv[2]))
