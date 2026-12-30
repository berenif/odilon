"""Calage de la vue du Crédit Lyonnais. Aucune dépendance à Blender."""
import argparse
import json
from math import cos, radians, sin
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
SURVEY = json.loads((HERE / 'prise.json').read_text(encoding='utf-8'))
SIZE = np.array(SURVEY['image'])
AXIS = radians(SURVEY['streetBearing'])
CAM = SURVEY['camera']
PARAMS = np.array([*CAM['position'], CAM['bearing'], CAM['pitch'], CAM['roll'], CAM['focalPixels']])


def street(east, north):
    return cos(AXIS) * east - sin(AXIS) * north, sin(AXIS) * east + cos(AXIS) * north


def curvature(u, v):
    return (u*u + v*v) / (2 * SURVEY['effectiveRadius'])


def axes(p=PARAMS):
    """Lignes de passage du repère de la rue au repère image, droite, bas, avant."""
    a, b, c = np.deg2rad(p[3:6])
    a -= AXIS
    front = np.array([sin(a)*cos(b), cos(a)*cos(b), sin(b)])
    right = np.array([cos(a), -sin(a), 0])
    up = np.cross(right, front)
    return np.array([cos(c)*right - sin(c)*up, -sin(c)*right - cos(c)*up, front])


def project(points, p=PARAMS, size=SIZE):
    """Points U,V,NGF en mètres vers les pixels de la photographie en pied."""
    q = np.array(points, dtype=float)
    q[..., 2] -= curvature(q[..., 0], q[..., 1])
    local = (q - p[:3]) @ axes(p).T
    return np.asarray(size) / 2 + p[6] * local[..., :2] / local[..., 2:3]


def observations(group, photo=SURVEY):
    return np.array([row[1:] for row in photo[group]], dtype=float)


def fit(photo=SURVEY):
    from scipy.optimize import least_squares

    # Chaque vue a ses propres contrôles. Aucun point de contrôle de la seconde
    # photo ne contribue à la résolution de la première.
    points = np.vstack([observations(k, photo) for k in ('landmarks', 'street') if k in photo])
    mask = np.isfinite(points[:, 3:5])

    def residual(p):
        errors = project(points[:, :3], p, photo['image']) - points[:, 3:5]
        return np.r_[errors[mask] / points[:, 5:7][mask], (p - photo['prior']) / photo['spread']]

    return least_squares(residual, photo['prior'], x_scale='jac', loss='soft_l1').x


def report(p, photo=SURVEY):
    for group in ('landmarks', 'street', 'holdouts'):
        if group not in photo:
            continue
        pts = observations(group, photo)
        predictions = project(pts[:, :3], p, photo['image'])
        for row, xy, delta in zip(photo[group], predictions, predictions - pts[:, 3:5]):
            print(f'{row[0]:<30} {xy[0]:7.1f} {xy[1]:7.1f}   {delta[0]:+6.1f} {delta[1]:+6.1f}')


def sensitivity():
    """Retirer un repère de calage à la fois, toujours sans les quatre contrôles."""
    trials = []
    for key in ('landmarks', 'street'):
        rows = SURVEY[key]
        for i in range(len(rows)):
            trials.append(fit({**SURVEY, key: rows[:i] + rows[i+1:]}))
    print('Sensibilité sur', len(trials), 'ajustements, dans le même ordre que la caméra')
    print('Minima', np.min(trials, axis=0).tolist())
    print('Maxima', np.max(trials, axis=0).tolist())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--fit', action='store_true', help='Recalculer avec SciPy sans modifier le fichier')
    args = parser.parse_args()
    camera = fit() if args.fit else PARAMS
    print(camera.tolist())
    report(camera)
    if args.fit:
        wide = fit(SURVEY['wide'])
        print('Vue large', wide.tolist())
        report(wide, SURVEY['wide'])
        print('Distance entre les deux appareils (m)', np.linalg.norm(wide[:3] - camera[:3]))
        sensitivity()
