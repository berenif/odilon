# Rue Laffitte · étude de cadrage

Ouvrir **dist/camera/Cadrage.html** pour juger la vue dans la fenêtre d’Odilon.
L’atelier utilise le moteur du balcon et une lumière de travail fixe. Il ne consulte
ni le carnet des visites ni le réseau. Les vues **Avant**, **Maquette**, **Photo**
et **Tracé** gardent la même pose. Dans la vue photographique, les côtés au-delà du
cliché restent en maquette. Le garde-corps du photographe est visible sur le cliché
seul. La fenêtre d’Odilon a son propre appui.

**Centrer** rétablit la proposition symétrique. Le cadrage par défaut décale l’image
vers la droite de 91,7 px sur 1 600 × 900 et de 86,0 px sur 390 × 844. Ce décalage
fixe laisse la chaussée à côté de la corneille au repos. La marche n’entraîne aucun
mouvement du cadre. La photographie conserve toute sa hauteur et occupe 48,3 % de
la largeur libre sur écran. Le portique laisse 21,7 % de l’ouverture au-dessous de
lui. Une partie de la voie de gauche disparaît derrière les façades proches.

Dans **Repères**, choisir une église, une bordure ou un toit pour agrandir ce détail.
Le cercle blanc indique le point relevé sur le cliché, la croix jaune la projection
du point en 3D. L’écart est calculé dans le format sélectionné avant agrandissement.
La loupe accède aussi aux points situés hors du champ étroit du téléphone.

## Dans Blender

Le fichier **Laffitte.blend** contient une caméra verrouillée, les volumes en mètres
et l’image de référence empaquetée. Le pavé numérique 0 entre ou sort de la caméra.
Dans les propriétés de données de la caméra, activer les images d’arrière-plan pour
faire apparaître la photo en surimpression. Le mode ajusté conserve ses proportions.
Le bord supérieur du ciel et le bas du cliché coïncident avec ceux du rendu élargi.

Pour examiner les points dans la scène, afficher la collection 05 et rétablir les
incrustations de la vue 3D. Les quatre cercles sont des contrôles indépendants.
Les autres axes indiquent les observations utilisées dans le calcul. Leurs propriétés
contiennent les pixels relevés à la main. F12 rend la ville sur fond transparent
et enregistre la distance de la première surface. Les côtés de l’image ménagent une
marge de recadrage. Le modèle a été étudié depuis ce toit, hors champ il est incomplet.

## Méthode

La photographie verticale de Tangopaso a été prise le 25 novembre 2010 à 10 h 56
sur le toit du 19 boulevard des Italiens. Son repère publié (2,336817° E, 48,871058° N)
est l’origine de la projection azimutale équidistante WGS84 du projet. Les axes U et V
sont une rotation du plan est-nord. V pointe à 13,55° à l’est du nord et U à droite.
Z est l’altitude NGF-IGN69. La faible correction de courbure utilise un rayon effectif
de 7 300 km, approximation qui inclut la réfraction.

Dans `prise.json`, chaque ligne donne le nom, U, V, Z en mètres, puis x et y dans la
photo d’origine, depuis le coin supérieur gauche. Pour les points de calage suivent
deux échelles de pondération en pixels. Une ordonnée nulle au sens JSON indique une
verticale mesurée en x seulement. Les signaux et les bords de rue ont un poids moindre
que les repères sur les églises. Les hauteurs des signaux sont estimées. Les étages,
travées et plantations forment des volumes simplifiés. Le levé et la photo sont
séparés de treize ans.

Le calcul suppose le centre optique au centre de l’image sans correction radiale.
La focale initiale de 23 204 pixels provient des 30,5 mm et de la résolution du plan
focal, zoom numérique déjà compris. L’ajustement robuste utilise dix repères sur la
butte et l’église et huit contraintes dans la rue. Les paramètres initiaux et leurs
échelles de régularisation sont dans `prior` et `spread`, dans l’ordre U, V, Z,
azimut, élévation, roulis et focale. Les angles sont en degrés. Les contrôles
`holdouts` sont exclus de ce calcul.

La solution estime la position à 2,3368151° E, 48,8709430° N, 63,34 m NGF.
Le toit dans un carré de deux mètres autour de ce point est à 61,78 m en médiane
dans le nuage de points. L’écart de 1,56 m est plausible. La position de l’appareil
en 2010 reste incertaine. Le second cliché, pris à 10 h 48 et à 6,1 mm, est calé
séparément avec six observations. Sa position estimée est à 17,3 m à l’ouest.
Il aide à identifier la façade vitrée, la haie et les gradins du pavillon est.
Ses pixels ne prolongent pas la photo principale.

En retirant chacun des 18 repères de calage à tour de rôle, l’altitude estimée
varie de 63,32 à 63,39 m et l’azimut de 14,856° à 14,859°. Le recul le long de la rue
est moins bien déterminé, de 11,41 à 13,58 m par rapport à l’origine du projet.
Ces variations indiquent la sensibilité du calcul au choix des repères. Elles ne
prennent pas en compte les erreurs systématiques du relevé ou de l’objectif.

| Contrôles indépendants | Écran 1 600 × 900 | Téléphone 390 × 844 |
| --- | ---: | ---: |
| Pignon ouest | 4,0 px | 3,8 px |
| Décrochement ouest | 6,3 px | 5,9 px |
| Coiffe du toit en ardoise | 2,1 px | 2,0 px |
| Angle de la terrasse est | 9,8 px | 9,2 px |

Les écarts sont des distances de reprojection des points. Ils ne mesurent pas la
fidélité de toutes les surfaces. Le tracé provient de la profondeur du rendu et des
bordures visibles. Les courbes orange signalent les plans des deux églises. Le bleu
distingue les autres profondeurs. Pour les dix repères des églises et de la butte,
on vérifie qu’une surface apparaît à la profondeur prévue, dans un voisinage
d’environ 1,5 px à l’écran. Le repère bas est le socle de la colonne à droite de
l’axe du portique. La ferronnerie masque le centre du perron.

Le calcul vérifie aussi la ligne passant à 10 % de la
largeur de chaussée du bord est, tous les mètres de V = 310 à V = 552.
Les valeurs détaillées sont écrites dans `dist/camera/mesures.json` au rendu.

## Reproduire

Depuis la racine du dépôt, avec Node 22.8 ou plus récent, lancer `npm ci` puis
`npm run cadrage`. Cette commande utilise les deux rendus WebP livrés avec les
sources. `npm test` contrôle les projections. `npm run test:cadrage` ouvre le
fichier autonome dans les trois moteurs de Playwright, vérifie le passage devant
la rue et enregistre les vues fixes. Installer les navigateurs de Playwright
au préalable si nécessaire.

Pour recalculer la caméra, utiliser Python avec NumPy et SciPy. Pour refaire les
deux rendus à partir des volumes, utiliser Blender 4.5.9 LTS et le relief fourni.
Le paramètre GPU est facultatif. Seul le calcul du relief nécessite les dalles LAZ.

```sh
python blender/cadrage/camera.py --fit
blender -b --factory-startup --python-exit-code 1 --python blender/cadrage/maquette.py -- --height 1800 --samples 32 --gpu OPTIX
npm run maquette
npm run test:cadrage
```

Le fichier `relief.npz` regroupe trois bandes triangulées à partir des échos hauts
de cinq dalles jointives. Les deux premières coordonnées sont en demi-mètres et la
troisième en centimètres. Les sommets sont triés par ligne et codés par différence.
Les façades proches, les églises et la rue remplacent le relief à leur emplacement.
Des échos linéaires suspendus à 70–76 m traversant plusieurs parcelles ont été
retirés pour éviter leur extrusion en murs. Le reste de la butte reste un modèle de
surface simplifié. Les ombres, vitrages et activités de la rue restent à étudier.

Pour reconstruire ce fichier, placer les cinq dalles dans un dossier hors du dépôt
puis lancer `python blender/cadrage/relief.py DOSSIER` avec Python 3.12, NumPy, SciPy,
pyproj, laspy, lazrs et pydelatin 0.4.0. Les noms suivent le patron
`LHD_FXX_0651_6864_PTS_LAMB93_IGN69.copc.laz`. Les autres paires d’indices sont
0651_6865, 0651_6866, 0652_6865 et 0652_6866. [Première dalle IGN (LAZ, 106 Mo)](https://data.geopf.fr/telechargement/download/LiDARHD-NUALID/NUALHD_1-0__LAZ_LAMB93_KE_2025-06-06/LHD_FXX_0651_6864_PTS_LAMB93_IGN69.copc.laz).

## Sources

- Tangopaso, [Rue Laffitte](https://commons.wikimedia.org/wiki/File:Rue_Laffitte_from_Credit_Lyonnais_HQ.jpg)
  et [vue large](https://commons.wikimedia.org/wiki/File:Sacr%C3%A9-Coeur_from_Credit_Lyonnais_HQ.jpg),
  photographies placées dans le domaine public par leur auteur.
- [Timographie360, Montmartre](https://www.timographie360.fr/visites/photo360/paris/montmartre/).
  Observation du lanternon et des coupoles depuis le campanile. Aucune image du tour n’est incluse.
- © IGN, [BD TOPO, RGE ALTI et MNS](../geo/laffitte/README.md) et
  [nuages de points LiDAR HD](https://www.data.gouv.fr/datasets/nuages-de-points-lidar-hd),
  mission 22LHDKE des 2 et 3 mars 2023, édition du 6 juin 2025, extraction du
  29 décembre 2026, [Licence Ouverte 2.0](https://www.data.gouv.fr/pages/legal/licences/etalab-2-0).
- Ville de Paris, Direction de la voirie et des déplacements,
  [chaussées](https://opendata.paris.fr/explore/dataset/plan-de-voirie-chaussees/)
  et [signalisation tricolore](https://opendata.paris.fr/explore/dataset/signalisation-tricolore/),
  consultées le 29 décembre 2026 sous [ODbL](https://opendatacommons.org/licenses/odbl/).
  Les sections de voirie et les relevés des feux sont regroupés dans `prise.json`.
