"""Volumes occultants du toit et de ses voisins proches, jamais devant la caméra."""
from pathlib import Path
import sys

import laspy
import numpy as np
from pyproj import CRS, Transformer
from scipy.ndimage import maximum_filter, median_filter

from rayons import AXIS, HERE, PARAMS
from camera import SURVEY, street


def scan(file):
    lon, lat = SURVEY['origin']
    local = CRS.from_proj4(f'+proj=aeqd +ellps=WGS84 +units=m +lat_0={lat} +lon_0={lon}')
    project = Transformer.from_crs(2154, local, always_xy=True).transform
    with laspy.open(file) as src:
        for chunk in src.chunk_iterator(1000000):
            x, y = np.asarray(chunk.x), np.asarray(chunk.y)
            include = ((np.abs(x-651354) < 225) & (np.abs(y-6863652) < 235) &
                       np.isin(chunk.classification,[5,6]) & (np.asarray(chunk.z)>37))
            u, v = street(*project(x[include], y[include]))
            yield u, v, np.asarray(chunk.z)[include]


def reduce(points):
    step = .75
    x0, y0 = -132, -124
    roof = np.zeros((234,352),np.uint16)
    horizons = np.zeros((2,360))
    for u,v,z in points:
        r = np.hypot(u-PARAMS[0],v-PARAMS[1])
        valid = (r>2.65)&(r<175)
        a = np.rint(np.rad2deg(np.arctan2(u-PARAMS[0],v-PARAMS[1])+AXIS)).astype(int)%360
        for line, height in zip(horizons,[-.74,-.45]):
            alt = np.rad2deg(np.arctan2(z-PARAMS[2]-height,r))
            np.maximum.at(line,a[valid],alt[valid])
        i,j = np.floor((v-y0)/step).astype(int),np.floor((u-x0)/step).astype(int)
        keep = valid&(i>=0)&(i<roof.shape[0])&(j>=0)&(j<roof.shape[1])
        np.maximum.at(roof,(i[keep],j[keep]),np.rint(z[keep]*20).astype(np.uint16))
    roof = median_filter(roof,size=3)
    # Lissage d'un degré contre les points isolés et les petits trous du nuage.
    horizons = median_filter(maximum_filter(horizons,size=(1,3),mode='wrap'),size=(1,3),mode='wrap')
    np.savez_compressed(HERE/'terrasse.npz',roof=roof,x0=x0,y0=y0,step=step,
                        altitude=np.rint(horizons*10).astype(np.int16))
    print(np.round(horizons[0,5::10],1))


if __name__ == '__main__':
    reduce(scan(Path(sys.argv[1])/'LHD_FXX_0651_6864_PTS_LAMB93_IGN69.copc.laz'))
