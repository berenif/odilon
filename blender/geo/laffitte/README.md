# Paris, du boulevard des Italiens à Montmartre

© IGN, BD TOPO®, RGE ALTI® et MNS LiDAR HD, extraction du 29 décembre 2026.
Données réutilisées sous [Licence Ouverte 2.0](https://www.data.gouv.fr/pages/legal/licences/etalab-2-0).
Les fiches du catalogue ont été mises à jour le 12 novembre 2026 pour la
[BD TOPO](https://www.data.gouv.fr/datasets/bd-topo-r), le 1er octobre 2026 pour
le [RGE ALTI](https://www.data.gouv.fr/datasets/rge-alti-r) et le 30 septembre 2026
pour le [MNS LiDAR HD](https://www.data.gouv.fr/datasets/mns-lidar-hd).
Conserver la source et la date lors de la redistribution.

## Secteur et coordonnées

Le fichier `../laffitte.json.gz` contient 8 465 emprises et 1 209 cours. Le point de vue
de référence se situe à 2,336817° E et 48,871058° N, au siège du Crédit Lyonnais,
19 boulevard des Italiens. L’origine reprend le géoréférencement de la photographie
[Rue Laffitte from Credit Lyonnais HQ](https://commons.wikimedia.org/wiki/File:Rue_Laffitte_from_Credit_Lyonnais_HQ.jpg),
prise par Tangopaso le 25 novembre 2010 et placée par son auteur dans le domaine public.
Le relèvement du centre du dôme est calculé à partir de ses coordonnées IGN.
L’axe est à 14,707° du nord vrai, dans le sens horaire. Le secteur de 335° à 55°
s’étend sur 2 250 m, avec une marge de 120 m pour les déplacements.

La projection azimutale équidistante WGS84 est centrée sur `origin` (longitude, latitude).
X croît vers l’est, Y vers le nord. Les distances sont en mètres et les altitudes
absolues en mètres NGF-IGN69. Le sol à l’origine est à 36,71 m. La grille
`terrain` commence à `x0, y0`, au sud-ouest. Elle comprend `nx × ny` échantillons
espacés de 10 m. L’altitude à la colonne i et la ligne j est `z[j * nx + i]`.

Le relevé ponctuel du toit à l’origine donne 62,15 m, valeur locale distincte du
sommet estimé de l’ensemble de la parcelle. L’altitude de l’appareil en 2010 reste
inconnue. La position publiée permet une reconstitution approximative de la vue.

| Repère | X (m) | Y (m) | Z (m NGF) |
|---|---:|---:|---:|
| Toit du Crédit Lyonnais, à l’origine | 0 | 0 | 62,15 |
| Clocher de Notre-Dame-de-Lorette, point haut échantillonné | 160,73 | 621,16 | 70,18 |
| Croix du dôme du Sacré-Cœur, modèle | 455,68 | 1 736,11 | 206,16 |
| Axe du campanile, hauteur du modèle | 451,24 | 1 792,76 | 209,02 |

Le centroïde de l’emprise cadastrale et l’axe du dôme sont séparés d’environ 3,2 m.
Le second donne le relèvement de référence, à 1 794,92 m de la caméra en plan.

## Provenance et interprétation

* Le service WFS de la Géoplateforme fournit la couche `BDTOPO_V3:batiment`
  du [référentiel de l’IGN](https://www.data.gouv.fr/datasets/referentiel-a-grande-echelle-rge).
  Les attributs suivent la [documentation BD TOPO](https://bdtopoexplorer.ign.fr/).
  Seuls les bâtiments en service sont conservés. En deçà de 650 m la surface
  minimale retenue est de 5 m² et la tolérance de simplification de 10 cm.
  Au-delà, ces valeurs passent à 20 m² et 52 cm. L’arrondi des coordonnées
  au centimètre sert à compresser les données.
* Le [service altimétrique de l’IGN](https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/calcul-altimetrique/)
  interroge le [RGE ALTI](https://www.data.gouv.fr/datasets/rge-alti-r) pour le sol
  et le [modèle numérique de surface LiDAR HD](https://www.data.gouv.fr/datasets/mns-lidar-hd)
  pour les hauteurs de couverture. Les 32 085 points sur les toits sont répartis
  selon une suite de Halton à l’intérieur des polygones. Les arbres, les édicules
  et les écarts entre dates d’acquisition peuvent influencer les résultats.
* Les trois masses de la basilique portent les identifiants IGN se terminant
  par 48831, 48827 et 48847. La modélisation de `../../coeur.py` reprend
  l’implantation et les profils du MNS. Le dessin des baies, des corniches
  et des sculptures est une interprétation de [la façade](https://www.sacre-coeur-montmartre.com/decouvrir/patrimoine-et-art-sacre/lentree-et-sa-facade/)
  et de [la coupole](https://www.sacre-coeur-montmartre.com/decouvrir/patrimoine-et-art-sacre/la-coupole/).

## Structure des emprises

`buildings` est trié par distance `d` au centroïde `x, y`. Chaque entrée porte un
identifiant `id` dérivé de la clé IGN CLEABS. Les sommets de `ring` sont ordonnés
dans le sens trigonométrique et ceux des cours `holes` dans le sens horaire.
Le premier sommet n’est pas répété. Les champs `kind`, `use`, `floors` et `roof`
reprennent la nature, l’usage principal, le nombre d’étages et les codes de
[matériaux de couverture](https://doc-datafoncier.cerema.fr/doc/ff/pb40_pevprincipale/dmatto).

`base`, `eave` et `top` désignent le pied du bâtiment, l’égout et la hauteur
supérieure estimée du toit. Les mesures de la BD TOPO sont privilégiées pour le
sol et l’égout. Les lettres de `flags` indiquent les traitements complémentaires.

| Code | Traitement |
|---|---|
| g | Interpolation bilinéaire du sol sur la grille RGE ALTI |
| h | Estimation de l’égout à 3,25 m par niveau, avec un niveau au minimum |
| l | Égout estimé au 25e centile du MNS |
| s | Sommet estimé au 85e centile du MNS, ou au maximum pour les deux tours |
| r | Sommet estimé à 2,45 m au-dessus de l’égout, ou à sa cote pour une toiture basse ou en béton |

## Vérification et mise à jour

Blender lit directement le fichier gzip en local avec la bibliothèque standard.
Seuls les scripts de préparation nécessitent les dépendances ci-dessous.
Depuis ce dossier, avec Python 3.12 dans un environnement virtuel, exécuter
les commandes suivantes pour vérifier les données livrées hors ligne après installation.

```sh
python -m pip install -r requirements.txt
python verify.py
```

Le contrôle examine les emprises, les cours, les altitudes et les distances,
puis compare les coordonnées planes à un calcul géodésique WGS84 indépendant.
Un nouvel appel à `python build.py --cache .ign-cache` récupère les données manquantes
auprès de l’IGN et remplace `../laffitte.json.gz`. Employer un répertoire de cache neuf
pour actualiser l’ensemble. Le contenu peut évoluer avec les publications de l’IGN.

Le relevé complémentaire du Sacré-Cœur comprend 7 571 points du modèle de surface
à un mètre d’intervalle. La commande `python build.py --survey profils.csv`
reconstitue ce relevé seul, dans les axes du transept et de la nef et dans le
repère du rendu. Le script de modélisation utilise les dimensions relevées
sur ces profils et fonctionne sans le fichier CSV.
