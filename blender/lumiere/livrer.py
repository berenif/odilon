"""Publier dans le dossier du jeu uniquement les tranches utiles à la lumière."""
from pathlib import Path
import shutil
import sys
import numpy as np
from PIL import Image

from trajectoires import limits

HERE = Path(__file__).resolve().parent
DEST = HERE.parents[1]/'docs'/'lumiere'


def majority(values, coverage, step):
    """Calculer une occultation majoritaire par cellule, sans moyenner des heures."""
    h, w = coverage.shape
    a, b = h//step, w//step
    # Histogramme des débuts (+1) et des fins (-1) d'éclairement.
    cell = (np.arange(h,dtype='i')[:,None]//step)*(w//step)+np.arange(w,dtype='i')//step
    count = np.bincount(cell.ravel(),weights=coverage.ravel(),minlength=a*b)
    cell = cell.ravel()*256
    change = np.zeros(a*b*256,'i')
    packed = values.reshape(h*w,6)
    for k in range(6):
        hits = packed[:,k if k%2 else k+1]>0
        events = np.bincount(cell[hits]+packed[hits,k],minlength=change.size)
        change += events.astype('i')*(1-2*(k%2))
    out = np.zeros((a*b,3,2),'uint8')
    for i in range(0,a*b,4096):
        n = count[i:i+4096,None]
        lit = change.reshape(-1,256)[i:i+4096,:255].cumsum(axis=1)
        out[i:i+4096] = limits((lit>.44*n)&(n>0),3)[0]
    return out.reshape(a,b,6)


def deliver(path, dest=DEST, width=3456, height=1440):
    dest.mkdir(parents=True,exist_ok=True)
    # Une cellule pour 8 × 8 points sur le site en cas de changement de saison.
    # Le fichier autonome a déjà les tables complètes pour toute l'année.
    rows=height//8
    year = np.empty((13*rows,2*(width//8),3),'uint8')
    coverage = np.asarray(Image.open(dest/'relief.webp'))[:,:,2]>0
    for k in range(13):
        parts = []
        for part in range(2):
            src = path/f'course-{(k-6)*3.91:+.3f}-{part}.webp'
            with Image.open(src) as image:
                assert image.size==(width,height)
                parts.append(np.asarray(image))
            shutil.copyfile(src,dest/f'soleil-{k}-{part}.webp')
        coarse = majority(np.dstack(parts),coverage,8)
        year[k*rows:(k+1)*rows] = np.hstack(np.split(coarse,2,axis=2))
    Image.fromarray(year).save(dest/'annee.webp',lossless=True,method=5)


if __name__ == '__main__':
    deliver(Path(sys.argv[1]))
