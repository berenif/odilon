"""Heures d'ensoleillement de chaque élément du cadre sur plusieurs trajectoires.

Chaque colonne représente un rayon de la caméra. Les occultations, y compris
les corniches, les creux et les volumes hors champ, viennent des triangles.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from math import degrees, acos, tan, radians
from pathlib import Path
from time import perf_counter

import numpy as np
from PIL import Image

from rayons import LATITUDE, solar, world, receivers, footprints


def arc(declination, latitude=LATITUDE):
    return degrees(acos(-tan(latitude)*tan(radians(declination))))


def limits(block, slots):
    """Garder les plus longues plages de soleil, de la première à la dernière."""
    # Intervalles semi-ouverts. Les extrémités d'une plage tiennent sur un octet.
    on = np.concatenate([np.zeros((len(block), 1), np.int8), block,
                         np.zeros((len(block), 1), np.int8)], axis=1)
    events = np.diff(on, axis=1)
    index, left = np.nonzero(events == 1)
    right = np.nonzero(events == -1)[1]
    duration = right-left
    counts = np.bincount(index, minlength=len(block))
    rank = np.arange(len(index)) - np.repeat(np.cumsum(counts)-counts, counts)
    lengths = np.zeros((len(block), max(slots, counts.max())), np.int16)
    lengths[index, rank] = duration
    # Plages vides à la fin, sans exposer de faux jours de lumière sur les bords.
    order = np.argsort(-lengths, axis=1, kind='stable')[:, :slots]
    retained = np.zeros_like(lengths, bool)
    retained[np.arange(len(block))[:, None], order] = True
    keep = retained[index, rank]
    valid = index[keep]
    counts = np.bincount(valid, minlength=len(block))
    dest = np.arange(len(valid)) - np.repeat(np.cumsum(counts)-counts, counts)
    result = np.zeros((len(block), slots, 2), np.uint8)
    result[valid, dest, 0] = left[keep]
    result[valid, dest, 1] = right[keep]
    return result, [int(duration.sum()), *np.take_along_axis(lengths, order, axis=1).sum(axis=0).tolist()]


def penumbra(scene, origins, samples, threads, latitude=LATITUDE, bearing=None):
    """Repérer les pixels traversés par une ombre au cours de l'année.

    Chaque visée est évaluée dans la scène entière. Sur les surfaces
    uniformément éclairées, le rayon central suffit au reste du calcul.
    """
    def compare(declination, part):
        direction = solar(declination, arc(declination, latitude)*part, latitude, **bearing)[None]
        center = scene.run(origins, direction, query='OCCLUDED') < 0
        mixed = np.zeros(len(origins), bool)
        for i, sub in samples:
            visible = scene.run(sub, direction, query='OCCLUDED') < 0
            mixed[i] |= visible != center[i]
        return mixed
    bearing = bearing or {}
    count = np.zeros(len(origins), np.int8)
    for i, _ in samples:
        count[i] += 1
    probes = [(d, t) for d in (-23.46, 0., 23.46) for t in np.linspace(-.82, .82, 9)]
    with ThreadPoolExecutor(threads) as pool:
        mixed = np.logical_or.reduce(list(pool.map(lambda p: compare(*p), probes)))
    selected = np.flatnonzero(mixed & (count >= 2))
    index = np.full(len(origins), -1, 'i')
    index[selected] = np.arange(len(selected))
    field = []
    for i, sub in samples:
        k = index[i]
        field.append((k[k >= 0], sub[k >= 0]))
    print(len(selected), 'pixels à visibilité partielle ·', len(probes), 'directions', flush=True)
    return selected, field, count[selected]


def bake(scene, origins, pixels, path, height, declination, threads, profile=None, *, width=None, latitude=LATITUDE, bearing=None):
    n = len(pixels)
    start = perf_counter()
    span = arc(declination, latitude)
    # Centre du disque solaire. La taille apparente du disque et la lumière
    # diffuse se combinent avec ces temps dans le navigateur.
    steps = 255
    def cast(i):
        d = solar(declination, span*(2*(i+.5)/steps-1), latitude, **(bearing or {}))
        clear = scene.run(origins, d[None], query='OCCLUDED') < 0
        if profile:
            # Une seule limite d'ensoleillement par transition. La majorité
            # de surface décide et le centre départage les égalités.
            ids, field, count = profile
            center = clear[ids]
            votes = center.astype(np.int8)
            for k, sub in field:
                votes[k] += scene.run(sub, d[None], query='OCCLUDED') < 0
            clear[ids] = votes*2+center > count+1
        return np.packbits(clear)
    with ThreadPoolExecutor(threads) as pool:
        packed = np.asarray(list(pool.map(cast, range(steps))))
    rays = n + (sum(len(k) for k, _ in profile[1]) if profile else 0)
    print(f'{declination:+.3f}° · {rays*steps:,} rayons · {perf_counter()-start:.2f} s', flush=True)
    stats = np.zeros(4, np.int64)
    size = 32768
    result = np.zeros((height*(width or round(height*2.4)), 3, 2), np.uint8)
    for i in range(0, n, size):
        block = np.unpackbits(packed[:, i//8:(i+size)//8], axis=1)[:, :min(size, n-i)].T
        table, sums = limits(block, 3)
        result[pixels[i:i+size]] = table
        stats += sums
    print('Part du rayonnement conservée', np.cumsum(stats[1:])/stats[0], flush=True)
    result = result.reshape(height, -1, 6)
    # Deux images RVB opaques. Aucune conversion alpha prémultipliée sur les valeurs.
    for i, sub in enumerate(np.split(result, 2, axis=-1)):
        f = path/f'course-{declination:+.3f}-{i}.webp'
        Image.fromarray(sub).save(f, lossless=True, method=4)
        print(f.name, f.stat().st_size, 'octets', flush=True)
    print(f'Total {perf_counter()-start:.2f} s', flush=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('path', type=Path)
    cli.add_argument('--height', type=int, default=1080)
    cli.add_argument('--threads', type=int, default=8)
    cli.add_argument('--angles', type=float, nargs='+')
    cli.add_argument('--single', action='store_true', help='Contrôle avec une seule visée par pixel')
    options = cli.parse_args()
    folder = options.path.resolve()
    height = options.height
    cache = folder/f'points-{height}.npz'
    if not cache.exists():
        receivers(folder, height)
    with np.load(cache) as data:
        origins, pixels = data['origins'], data['pixels']
        samples = None if options.single else footprints(folder, height, data)
    scene = world(folder, True)
    scene.run(origins[:2], np.array([[0, 0, 1]], np.float32))
    profile = penumbra(scene, origins, samples, options.threads) if samples else None
    del samples
    for angle in options.angles or np.linspace(-23.46, 23.46, 13):
        bake(scene, origins, pixels, folder, height, angle, options.threads, profile)
