"""Reconstruire le relief lointain à partir des dalles IGN classées (hors Blender)."""
import argparse
import gzip
import json
from pathlib import Path

import laspy
import numpy as np
from pydelatin import Delatin
from pyproj import CRS, Transformer
from scipy import ndimage as ndi

from camera import AXIS, HERE, SURVEY, street

TILES = ('0651_6864', '0651_6865', '0651_6866', '0652_6865', '0652_6866')
# v début, v fin, u gauche, u droite, maille et erreur de simplification (m)
BANDS = (
    (193, 672, -156, 190, .5, .47),
    (671, 1381, -320, 376, 1, .95),
    (1380, 2040, -436, 516, 1, .80),
)


def points(folder):
    lon, lat = SURVEY['origin']
    local = CRS.from_proj4(f'+proj=aeqd +ellps=WGS84 +units=m +lat_0={lat} +lon_0={lon}')
    transform = Transformer.from_crs(2154, local, always_xy=True).transform
    for tile in TILES:
        with laspy.open(folder / f'LHD_FXX_{tile}_PTS_LAMB93_IGN69.copc.laz') as src:
            for chunk in src.chunk_iterator(1_000_000):
                x, y = np.asarray(chunk.x), np.asarray(chunk.y)
                # Présélection large dans le Lambert 93, puis projection exacte.
                e, n = x - 651354, y - 6863652
                u, v = e*.970 - n*.242, e*.242 + n*.970
                keep = ((v > 170) & (v < 2070) & (np.abs(u - .023*v) < .245*v + 30)
                        & np.isin(chunk.classification, [1, 2, 3, 4, 5, 6]) & (chunk.z > 24))
                if not keep.any():
                    continue
                u, v = street(*transform(x[keep], y[keep]))
                yield u, v, np.asarray(chunk.z)[keep], np.asarray(chunk.classification)[keep]


def grid(band):
    v0, v1, u0, u1, step, _ = band
    return np.zeros((round((v1 - v0)/step) + 1, round((u1 - u0)/step) + 1), dtype=np.int32)


def raster(band, field, u, v, z, kind):
    v0, _, u0, _, step, _ = band
    rows, cols = field.shape
    x = np.rint((u - u0)/step).astype(int)
    y = np.rint((v - v0)/step).astype(int)
    # En mars 2023, des retours linéaires à 70–76 m traversent plusieurs
    # parcelles sans appui au sol. Ne pas les extruder en murs de 40 m.
    suspended = (v > 310) & (v < 361) & (u > 10) & (u < 52) & (z > 66.5)
    ok = (x >= 0) & (x < cols) & (y >= 0) & (y < rows) & ~suspended
    # Conserver la classe de l'écho le plus haut lors de la fusion des dalles.
    packed = np.rint(100*z[ok]).astype(int) * 8 + kind[ok]
    np.maximum.at(field, (y[ok], x[ok]), packed)


def triangulate(band, field, terrain):
    v0, v1, u0, u1, step, error = band
    # Retirer les échos isolés sans arrondir les arêtes avec un flou.
    nearest = ndi.distance_transform_edt(field == 0, return_distances=False, return_indices=True)
    field = ndi.median_filter(field[tuple(nearest)], size=3)
    z = (field // 8) * .01
    u, v = np.meshgrid(np.linspace(u0, u1, z.shape[1]), np.linspace(v0, v1, z.shape[0]))
    x, y = u*np.cos(AXIS) + v*np.sin(AXIS), v*np.cos(AXIS) - u*np.sin(AXIS)
    tx = (x - terrain['x0']) / terrain['step']
    ty = (y - terrain['y0']) / terrain['step']
    base = np.array(terrain['z']).reshape(terrain['ny'], terrain['nx'])
    ground = ndi.map_coordinates(base, [ty, tx], order=1, mode='nearest')
    # Les volumes construits dans la maquette ont leur propre profil.
    rue = (v < 586) & (u > -4) & (u < 23)
    lorette = (v > 582) & (v < 654) & (u > -6) & (u < 27.5)
    dx, dy = u - 36.26, v - 1794.95
    a = AXIS + .0783176632
    ex, ey = dx*np.cos(a) + dy*np.sin(a), dy*np.cos(a) - dx*np.sin(a)
    coeur = ((abs(ex) < 27) & (ey > -39) & (ey < 50)) | ((abs(ex) < 10) & (ey > 46) & (ey < 64))
    edge = abs(u - .023*v) > .233*v + 15
    tour = np.hypot(u + 73.53, v - 1862.42) <= 6.85
    clocher = (abs(u + 18.5) <= 4) & (abs(v - 1788.74) <= 4)
    mask = edge | rue | lorette | coeur | tour | clocher
    z[mask] = ground[mask] - .40
    mesh = Delatin(np.ascontiguousarray(z[::-1], dtype='f'), max_error=error)
    xyz = mesh.vertices.copy()
    i, j = xyz[:, :2].astype(int).T
    forest = ((field[j, i] % 8) == 5) & ~mask[j, i]
    xyz[:, 0] = u0 + step * i
    xyz[:, 1] = v0 + step * j
    faces = mesh.triangles.astype('i4')
    # Les versants occultés restent présents pour les ombres.
    return xyz, faces, forest


def compact(xyz, faces, trees):
    # Balayage par ligne. Écrire les écarts entre indices ou coordonnées voisins.
    order = np.lexsort((xyz[:, 0], xyz[:, 1]))
    coords = np.rint(xyz[order] * [2, 2, 100]).astype('<i2')
    lookup = np.empty(len(order), dtype=np.int32)
    lookup[order] = np.arange(len(order), dtype=np.int32)
    idx = lookup[faces]
    # Rotation cyclique, sans changer l'orientation des triangles.
    first = np.argmin(idx, axis=1)[:, None]
    idx = np.take_along_axis(idx, (first + np.arange(3)) % 3, axis=1)
    idx = idx[np.lexsort((idx[:, 2], idx[:, 1], idx[:, 0]))]
    idx[:, 1:] -= idx[:, :1]
    idx[1:, 0] = np.diff(idx[:, 0])
    coords[1:] = np.diff(coords, axis=0)
    return coords.T, idx.T, trees[order]


def main(folder, output):
    fields = [grid(band) for band in BANDS]
    for cloud in points(folder):
        for band, field in zip(BANDS, fields):
            if cloud[1].max() >= band[0] and cloud[1].min() <= band[1]:
                raster(band, field, *cloud)
    with gzip.open(HERE.parent / 'geo' / 'laffitte.json.gz', 'rt', encoding='utf-8') as file:
        terrain = json.load(file)['terrain']
    parts = {}
    for idx, (band, field) in enumerate(zip(BANDS, fields)):
        xyz, faces, trees = triangulate(band, field, terrain)
        # Centimètres en hauteur, demi-mètres en plan.
        parts[f'points{idx}'], parts[f'faces{idx}'], parts[f'trees{idx}'] = compact(xyz, faces, trees)
        print(band, len(xyz), len(faces), flush=True)
    np.savez_compressed(output, **parts)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('folder', type=Path)
    cli.add_argument('--output', type=Path, default=HERE / 'relief.npz')
    args = cli.parse_args()
    main(args.folder, args.output)
