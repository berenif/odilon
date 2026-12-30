"""Comparaison indépendante de l'éphéméride et des masques d'ensoleillement.

Comparer les rayons lancés dans la géométrie complète à ceux de la scène
sans les volumes ajoutés pour l'occultation. Ne modifie pas les livrables.
"""
import argparse
from datetime import datetime, timezone, timedelta
import json
from math import degrees, sin, cos
from pathlib import Path
import ephem
import numpy as np
from rayons import street, world


def year(folder):
    obs = ephem.Observer()
    obs.lat = '48.870943'
    obs.lon = '2.336815'
    obs.elevation = 63.337188
    obs.pressure = 0  # comparer les élévations géométriques, sans réfraction
    d = datetime(2026,1,1,0,13,51,tzinfo=timezone.utc)
    samples,dates = [],[]
    for _ in range(365*24):
        obs.date = d
        sun = ephem.Sun(obs)
        at = round(d.timestamp()*1000)
        samples.append([at,degrees(sun.alt),degrees(sun.az)])
        if d.day==15 and sun.alt>0:
            direction = [*street(sin(sun.az)*cos(sun.alt),cos(sun.az)*cos(sun.alt)),sin(sun.alt)]
            dates.append((at,np.array(direction,np.float32)))
        d += timedelta(hours=1)
    (folder/'almanach.json').write_text(json.dumps(samples),encoding='utf-8')
    return dates


def verify(folder,count):
    rng = np.random.default_rng(20261230)
    dates = year(folder)
    with np.load(folder/'points-1440.npz') as data:
        p = data['pixels']
        # Même largeur utile que le paysage 1 600 x 900, hors deux pixels de garde.
        valid = np.flatnonzero(((p%3456)>=457)&((p%3456)<2694))
        choose = rng.choice(valid,count,replace=False)
        pixels = p[choose]
        origins = data['origins'][choose]
        normals = data['normals'][choose]
    scene = world(folder,True)
    # Exclure aussi le garde-corps transparent de la scène de référence.
    bare = world(folder,True,neighbours_visible=False)
    result = []
    with (folder/'temoins.bin').open('wb') as file:
        pixels.astype('<i4').tofile(file)
        for t,d in dates:
            free = scene.run(origins,d[None],query='OCCLUDED') < 0
            open_sky = bare.run(origins,d[None],query='OCCLUDED') < 0
            incidence = np.maximum(0,(normals*d).sum(axis=1))
            incidence = np.uint8(np.rint(255*np.minimum(1,incidence)))
            incidence.tofile(file)
            (free.astype(np.uint8)+2*open_sky.astype(np.uint8)).tofile(file)
            result.append(t)
    (folder/'temoins.json').write_text(json.dumps(dict(samples=count,times=result)),encoding='utf-8')
    print(len(result),'positions,',count,'points par position')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('path',type=Path)
    cli.add_argument('--count',type=int,default=80000)
    args = cli.parse_args()
    verify(args.path,args.count)
