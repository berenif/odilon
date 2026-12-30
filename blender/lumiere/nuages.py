"""Champ de nuages périodique pour le champ étroit vers le nord.

Pas de photographie de ciel. Intégrer la densité d'un volume turbulent aux
angles du téléobjectif et la lumière reçue depuis les deux côtés. Le navigateur
choisit la couleur, le contraste, le côté éclairé et l'advection du volume.
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]


def turbulent(rng, shape, grid):
    knots = rng.standard_normal(grid, dtype='f')
    p = [(np.arange(size)*n/size).astype('f') for size,n in zip(shape,grid)]
    return map_coordinates(knots, np.asarray(np.meshgrid(*p,indexing='ij')),
                           order=1, mode='grid-wrap',prefilter=False)


def sun(density, sign):
    # Propagation de la lumière le long d'un rayon oblique.
    incoming = np.zeros_like(density)
    for k in range(len(density)-2,-1,-1):
        above = incoming[k+1]+density[k+1]
        incoming[k] = .46*np.roll(above,sign,axis=1)+.54*np.roll(above,2*sign,axis=1)
    return np.exp(-.641*incoming)


def volume(rng):
    # Cellules de 15 m. Couche à base assez régulière, sommets pommelés
    # de hauteurs différentes. Les axes fins sont déformés par les grands.
    shape = (96,120,1152)
    z,y,x = shape
    base = turbulent(rng,(1,y,x),(1,5,21))
    field = .63*base + .41*turbulent(rng,shape,(5,6,40))
    for k in range(5):
        field += .325*.66**k*turbulent(rng,shape,(8*2**k,10*2**k,72*2**k))
    altitude = np.arange(z,dtype='f')[:,None,None]
    field -= .00135*(altitude-36)**2
    field -= (np.maximum(0,21-altitude)*.27)**2
    field -= np.maximum(0,np.abs(np.arange(y,dtype='f')[None,:,None]-y/2)-42)*.052
    # Un déplacement en trois dimensions évite les stries de la grille.
    flow = np.empty((3,)+shape,'f')
    for axis,n in enumerate(shape):
        coord = np.arange(n,dtype='f').reshape([n if i==axis else 1 for i in range(3)])
        flow[axis] = coord + 3.2*turbulent(rng,shape,(4,6,46))
        flow[axis] += 1.65*turbulent(rng,shape,(10,13,113))
        flow[axis] += .756*turbulent(rng,shape,(27,26,255))
        if axis!=2:
            np.clip(flow[axis],0,n-1,out=flow[axis])
    field = map_coordinates(field,flow,mode='grid-wrap',order=1,prefilter=False)
    return np.minimum(.51,np.maximum(0,field-.156)**1.39*.71)


def make():
    rng = np.random.default_rng(116625)
    density = volume(rng)
    east,west = sun(density,1),sun(density,-1)
    rows,cols = 328,3584
    # Projection cylindrique aux angles du regard (de 1,36 à 6,36°).
    # Banc à 14-16 km. L'échelle horizontale est celle du plan moyen.
    angle = np.linspace(.111,.0238,rows,dtype='f')
    result = np.zeros((rows,cols,3),'f')
    alpha,light_a,light_b = result.transpose(2,0,1)
    x = np.arange(cols,dtype='f')*density.shape[2]/cols
    # Voile de cirrus plus haut et strates éloignées avec une échelle propre.
    veil = .49*turbulent(rng,(rows,cols),(4,9))
    for k in range(6):
        veil += .41*.708**k*turbulent(rng,(rows,cols),(17*2**k,26*2**k))
    sample_y,sample_x = np.meshgrid(np.arange(rows),np.arange(cols),indexing='ij')
    a = .48 + .32*np.sin(np.arange(cols,dtype='f')[None,:]/cols*4*np.pi)
    coords = np.array([sample_y+13*turbulent(rng,(rows,cols),(5,26)),
                       sample_x+60*turbulent(rng,(rows,cols),(4,23))+sample_y*a],'f')
    veil = map_coordinates(veil,coords,mode='grid-wrap',order=1,prefilter=False)
    # L'érosion à petite échelle reste stable lorsque le vent pousse le banc.
    ripple = .54*turbulent(rng,(rows,cols),(68,522))
    ripple += .246*turbulent(rng,(rows,cols),(158,1278))
    # Hypothèse de longue focale pour conserver la périodicité en azimut.
    for j in range(density.shape[1]):
        z = (angle*(14200+15*j)-477)/15
        p = np.array(np.broadcast_arrays(z[:,None],x[None,:]),'f')
        p[0] += .35*ripple + .178*veil
        p[1] += .49*ripple
        def sample(a):
            return map_coordinates(a[:,j],p,mode='grid-wrap',order=1,prefilter=False)
        fog = sample(density)
        fog[(z<1)|(z>=density.shape[0]-1)] = 0
        power = (1-alpha)*(1-np.exp(-fog))
        alpha += power
        below = .13+.14*np.clip((z-20)/32,0,1)[:,None]
        light_a += power*(below+.81*sample(east))
        light_b += power*(below+.81*sample(west))
    # Souligner les filaments qui accrochent encore la lumière du couchant.
    edge = alpha-gaussian_filter(alpha,[4,4],mode='wrap')
    haze = np.minimum(1,np.maximum(.0,.32+.43*veil))
    power = (1-alpha)*haze*.56
    filaments = .062*veil+.037*ripple+.154*edge
    light_a += power*(.73+.25*haze)+alpha*filaments
    light_b += power*(.73+.25*haze)+alpha*filaments
    alpha += power
    file = ROOT/'docs'/'lumiere'/'nuages.webp'
    Image.fromarray(np.uint8(np.clip(result*255,0,255))).save(file,quality=97,method=6)
    print(file, file.stat().st_size)


if __name__ == '__main__':
    make()
