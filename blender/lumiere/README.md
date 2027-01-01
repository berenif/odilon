# Rue Laffitte · Lumière et météo de Paris

## Regarder le balcon

**Odilon.html** ouvre le jeu. Le soleil, les sorties et le sommeil suivent
l’heure de Paris, même si le navigateur se trouve dans un autre fuseau.
La fenêtre s’ouvre sans attendre le réseau. Appuyer sur **G**, puis déplier
**Météo à Paris** pour voir l’origine des données, l’heure du dernier bulletin
et les conditions estimées. Décocher **Recevoir la météo de Paris** pour
utiliser uniquement la simulation locale. Ce choix est mémorisé avec les
autres réglages du balcon.

**Lumiere.html** est un atelier autonome. Les dates, le vent et les averses
sont des reconstitutions. Aucune requête, aucune lecture du carnet. Odilon
reste sur la lèvre extérieure pour comparer les effets de la lumière.
La touche **Espace** lance la lecture. On peut déplacer le curseur, sauter
à un repère, masquer la corneille et alterner entre paysage et portrait.

| Étude | À observer |
| --- | --- |
| Après l’averse | De 16 h à 21 h 24 le 14 septembre 2026. La pluie efface la butte, le zinc sèche avant la chaussée, les fenêtres reflètent encore le ciel au crépuscule. |
| Rue | Cycle de 72 secondes sous la pluie à 19 h 18, le 19 octobre. Observer les deux carrefours, les phares et les reflets. |
| Éclaircies | Le 21 juin à 14 h, 70 secondes de vent vers la butte. Comparer les trouées sur la terrasse, au feu de mi-rue, au fronton de Lorette et à la croix du dôme. |
| Brume | Même instant à 16 h 45, visibilité réglable entre 450 m et 45 km. Comparer les bâtiments proches, le clocher et le Sacré-Cœur. |
| Juin et décembre | La même vue de l’aube à la nuit. Vérifier la lumière du matin sur la pierre et la longueur de l’ombre d’une cheminée de 1 m à midi solaire. |

Dans la première étude, le dernier bulletin de pluie date de 18 h 15.
La liaison se coupe à 18 h 20. Son influence tombe à zéro à 19 h 35.
Le nouveau bulletin arrive à 19 h 36 pendant l’éclaircie. L’atelier ralentit
les moments de transition. Les calculs de pluie et de séchage utilisent
toujours le temps écoulé à Paris. **Apres-l-averse.mp4** reprend ce parcours
en 88 secondes, à 25 images par seconde, sans commandes ni son.

## Notre-Dame-de-Lorette depuis le balcon

La [Ville de Paris](https://www.paris.fr/pages/les-travaux-se-poursuivent-a-notre-dame-de-lorette-30750)
documente le nettoyage du portique, du fronton, des corniches et du clocher.
Les photographies de décembre 2026 servent de référence pour la pierre claire.
Les cinq teintes de calcaire sont des estimations. La passe de matières
retrouve les triangles de l’église par leur objet et leur matériau, puis
corrige leur réflectance sous le soleil et le ciel. Les creux sculptés et
les sous-faces gardent davantage de patine. La grille, la couverture et
les immeubles au premier plan conservent leurs matériaux.

Sur les toits voisins, les variations de zinc et de terre cuite sont
interprétées d’après les versants et les souches de la rue modélisés dans
[`quartier.py`](../architecture/quartier.py). Les largeurs de feuille,
les lots de métal et les différences de cuisson ne sont pas des relevés.
Les souches restent sur leurs appuis mesurés. Les reflets du zinc,
de l’ardoise et du cuivre oxydé varient avec l’exposition à la pluie.

Cette finition appartient au tirage du balcon et de **Lumiere.html**.
**Architecture.blend** et ses planches fixes gardent la patine antérieure.
Pour refaire la comparaison, suivre le [protocole de prises](../../references/controle.md).

## Du toit au soleil

L’[optique](../cadrage/prise.json) et les
[maillages](../architecture/README.md) sont ceux des deux premières études.
Le centre optique du 19 boulevard des Italiens est à 48,870943° N et
2,336815° E, à la cote 63,34 m. L’axe de vue est à 14,8574° à l’est du nord.
La rue définit l’axe des calculs à 13,55°. Le modèle travaille en mètres.
Les deux bords de chaque ouverture reprennent les repères du fichier
**Architecture.blend**. L’exposition et la météo ne modifient aucun de ces repères.
Au-delà d’un rapport largeur sur hauteur de 2,74, la fenêtre reste centrée
entre deux marges pour conserver la hauteur et éviter de dépasser le capteur.

[`odilon-soleil.js`](../../docs/odilon-soleil.js) applique les
[équations solaires de Meeus présentées par la NOAA](https://gml.noaa.gov/grad/solcalc/calcdetails.html).
Le soleil géométrique règle les ombres. Le lever et le coucher utilisent
une hauteur de −0,833°. Le décalage d’**Europe/Paris** est déterminé pour
chaque instant, notamment le jour où l’heure change. Le carnet garde ses
instants absolus en millisecondes et sa clé d’origine. Le repos qui se
prolonge après minuit appartient à la soirée précédente.

À midi solaire, le soleil est derrière le balcon. Le calcaire et l’oiseau
reçoivent de la lumière réfléchie. Pour la lumière rasante,
[`odilon-fenetre.js`](../../docs/odilon-fenetre.js) teste le profil
angulaire du quartier, les deux montants et le linteau, à plusieurs endroits
sur la corneille et sur l’appui. Les dimensions du premier plan sont déduites
du montage à 40 mm de [l’appui](../appui.py). Le débord de 12 cm est une
hypothèse. L’appartement du premier plan reste une fiction.

## Les bulletins et le repli local

Les [conditions actuelles d’Open-Meteo](https://open-meteo.com/en/docs)
sont des estimations de modèle, généralement par pas de 15 minutes.
Le seul service météo autorisé est `https://api.open-meteo.com/v1/forecast`.
La [requête](../../docs/odilon-meteo.js) utilise les coordonnées fixes du toit
et des données de temps en UTC, sans géolocalisation, cookie ou identifiant
de visite. Elle demande couverture nuageuse, nuages bas, visibilité, vent,
rafales, précipitations, neige, code météo, température, humidité et
rayonnements direct normal et diffus.

- La [station](../../docs/odilon-station.js) contrôle le lieu, les unités,
  l’âge et les plages de valeurs. Une réponse absente ou invalide laisse
  l’oiseau et le soleil continuer leur course. Les tentatives s’espacent
  après un échec. La requête est annulée quand l’onglet devient invisible.
- Le premier bulletin arrive progressivement en 20 secondes, les suivants
  en 75 secondes. Entre 20 et 80 minutes après l’heure du modèle, la météo
  simulée prend progressivement le relais. Les directions de vent se mélangent
  dans les axes de la fenêtre. La brume se mélange en extinction optique.
- Le vent déplace un champ de nuages volumétrique précalculé. Les rafales,
  l’ombre d’un nuage, les gouttes, les flocons et les impacts sur la pierre
  sont simulés. Les bulletins ne décrivent pas chaque nuage au-dessus du toit.
- Le calcaire, le zinc et la chaussée ont trois réserves d’eau distinctes.
  Sept directions de pluie donnent l’abri de chaque surface. Vent, soleil,
  température et humidité modulent le séchage. Le film d’eau se fragmente
  sur les aspérités de la rue. L’état de ces réserves et le dernier bulletin
  sont conservés à part dans `odilon-meteo-v1`, si le
  navigateur autorise le stockage.

La transmission vaut `0,05^(distance / visibilité)`, selon le seuil de 5 %
de l’[Organisation météorologique mondiale](https://www.weather.gov/media/epz/mesonet/CWOP-WMO8.pdf#page=214).
À 3 km de visibilité, environ 90 % du contraste reste à 100 m, 53 % à
640 m et 17 % à 1,8 km. Le modèle suppose une brume uniforme. La visibilité
au sol ne suffit pas à déduire la hauteur d’une nappe sur la butte. Les
sources lumineuses ponctuelles s’atténuent séparément des murs éclairés.

## Éclairer les mêmes bâtiments

Le rendu du ciel diffus, les normales, l’albédo et la couverture à la limite
des toits viennent de la scène fixe. Les rayons d’ombre rencontrent aussi
des volumes hors champ et le relief du toit, extraits de la BD TOPO et du
LiDAR HD. Ces volumes restent invisibles pour la caméra.

Dans `docs/lumiere/`, le capteur complet mesure 3 456 × 1 440 pixels. Le jeu
ne décode pour le calcul que les couches et la largeur utiles à l’ouverture.
Les quatre images de deux trajectoires saisonnières suffisent au calcul du
soleil. Le soir, les cartes d’émission et de reflets prennent le relais.

Sur l’ardoise de la rotonde, un bord de quelques millimètres suffit à
intercepter un rayon isolé. Pour éviter des pointillés noirs au soleil bas,
quatre visées décalées complètent celle du centre sur les reliefs de pierre
et de métal et sur les couvertures. Pour retenir une visée, il faut qu’elle
rencontre le même objet et la même matière que le rayon central, à une
profondeur et une orientation proches.
Sur les pixels où au moins deux visées supplémentaires sont valides et
où une des 27 directions d’essai donne des réponses différentes, la majorité
décide de l’ensoleillement. Le centre départage les égalités. Le calcul
s’effectue à la fabrication des cartes. Les silhouettes, les distances et
les masques de circulation gardent leur visée centrale.

| Couches | Fonction |
| --- | --- |
| `relief`, `versants` | Distance le long du rayon, matière, couverture du bord des toits, normale et part exposée à la pluie. |
| `ciel`, `mur` | Lumière indirecte de Cycles et couleur de la surface éclairée. |
| `soleil-N-0`, `soleil-N-1` | Trois plus longues plages de soleil par pixel, pour 13 déclinaisons et 255 instants entre l’horizon est et l’horizon ouest. |
| `nuages` | Densité et deux directions d’éclairage du volume de nuages. |
| `veille`, `logement` | Émissions, lumière réfléchie et éclairage de la ville à additionner au ciel déclinant. |
| `circuits` | Groupes de fenêtres, éclairage des monuments et de la terrasse. |
| `eau` | Reflets sur la chaussée, visibilité des foyers et irrégularités du revêtement. |
| `horizon.js` | Hauteur angulaire des occultants autour de l’appui, par degré d’azimut. |

L’[éclairage](../../docs/odilon-eclairement.js) interpole les limites des
plages de soleil puis évalue incidence, pénombre, couleur et brillance par
matière. Un Worker développe les images successives. En cas d’indisponibilité,
le navigateur exécute le même calcul par bandes. Le fondu additionne les
couleurs prémultipliées pour garder la densité de brume pendant la transition.

Les pièces visibles au premier plan proviennent de huit décors modélisés
pour ce point de vue. Les deux passes d’émission se répartissent entre
les [circuits de la quatrième étude](../rue/README.md). Les positions et flux des 24 foyers de
la rue suivent le [relevé municipal](lampes.json). Un seul support a une
hauteur renseignée, 7 m. Les 23 autres sont placés à 6,4 m par hypothèse.
Les feux, la circulation et les horaires des fenêtres sont simulés.
Leur animation dans le navigateur conserve la géométrie de cette étude.

### Les éclaircies sur la butte

Par temps variable, le [champ d’ombre](../../docs/odilon-eclaircies.js)
se déplace dans les axes de la rue. On intègre les deux composantes du vent
à partir de l’ouverture du balcon. Une mise à jour du bulletin infléchit
le mouvement sans décaler les ombres déjà en place. Le modèle utilise le
vent à 10 m comme approximation. La forme et la position des nuages sont
simulées. Le banc visible dans le ciel est beaucoup plus loin, à 14–16 km.

La distance de chaque point vient de `relief.webp`. On suit le rayon
solaire de ce point jusqu’au plan horizontal de l’appui. Les points alignés
avec le soleil voient donc la même trouée. Une grille de 20 m permet
d’interpoler l’occultation entre les îlots. Le soleil direct, sa réflexion
et la largeur de la pénombre varient ensemble. La lumière bleue du ciel
reste visible dans l’ombre. Au niveau de la rue, les passants et les
véhicules reprennent l’éclairement calculé au sol.

Dans **Éclaircies**, les pourcentages indiquent la transmission du soleil
direct avant les obstacles du bâti. Les quatre repères viennent de
[`prise.json`](../cadrage/prise.json). On peut ouvrir l’étude directement
avec `Lumiere.html#eclaircies`. Pour exporter les 70 secondes en 14 secondes,
lancer la commande suivante après `npm run lumiere`.

```sh
node scripts/film-lumiere.mjs dist/lumiere/Eclaircies.mp4 350 --eclaircies
```

### Fichier autonome et site

Le fichier autonome comprend toutes les trajectoires. Il peut démarrer
hors ligne, même à la première visite. Les distributions autonomes ne
déclarent aucun service worker.

Pour le site, servir **docs/** sur HTTPS ou sur localhost. Après le premier
dessin, un navigateur compatible prépare une copie locale du jeu, si le mode
d’économie de données est désactivé. Laisser cette copie se terminer avant
une première déconnexion. Le cache ne contient que les ressources publiques
du balcon. Il ne contient ni le carnet ni les réponses du service météo.
Le serveur reste prioritaire à la prochaine visite.

Lors d’une réouverture hors ligne à une saison encore absente du cache,
`annee.webp` permet d’éclairer la ville avec le bon angle solaire et des
ombres moins détaillées. La pleine définition revient progressivement à la
reconnexion. Un site jamais chargé, une réserve évincée par le navigateur
ou le refus du stockage nécessitent la version autonome pour une ouverture
sans réseau.

## Refaire les fichiers et les contrôles

Les couches sont fournies. Depuis la racine des sources, avec Node 22.8 ou
plus récent, les commandes suivantes ne nécessitent ni Blender ni clé d’API.

```sh
npm ci
npm test
npm run offline
npm run lumiere
npx playwright install chromium firefox webkit
npm run test:lumiere -- --vues
npm run test:cache
npm run test:nuages
npm run epreuve:lumiere
npm run test:browser -- --observe
node tests/frames.mjs
node tests/frames.mjs --canvas
```

**test:lumiere** exerce le jeu et l’atelier avec des bulletins de contrôle.
Il vérifie le démarrage sans réponse, une coupure au milieu d’une averse,
la reconnexion, le passage à minuit, les deux changements d’heure et
l’absence de demande de position. Les contrôles en portrait utilisent des
fenêtres de navigateur simulées. Sous Windows, WebKit de Playwright empêche
la navigation initiale en `file:` avec son mode hors ligne. Pour ce démarrage
précis, le test bloque HTTP et HTTPS et signale la déconnexion dès la création
de la page. Pour le site, **test:cache** coupe réellement la desserte HTTP
puis rouvre la scène dans Chromium.
**test:nuages** mesure l’effet d’un nuage sur les pixels des toits, de l’appui
et des plumes le matin et à midi solaire, dans WebGL et Canvas. Il vérifie
aussi que la pause et la réduction des mouvements arrêtent la dérive du ciel.

Les deux planches sont produites dans **dist/lumiere/**. L’option
`node scripts/epreuve-lumiere.mjs --couverture` renouvelle aussi l’aperçu
du balcon à 20 h 34. Pour la vidéo, installer FFmpeg avec libx264,
disponible dans le chemin de recherche ou désigné par la variable `FFMPEG`,
puis exécuter `node scripts/film-lumiere.mjs`.

### Scène Cycles

**Lumiere.blend** est une copie de travail indépendante, avec les images
intégrées. Les 233 positions de contrôle proviennent de l’atelier. L’image 1
donne le plein jour, 889 la pluie, 1 694 le couchant, 1 936 l’heure bleue et
2 200 la nuit. Les images 2 201 à 2 205 sont des témoins à sélectionner hors
de la plage de prévisualisation. **F12** calcule l’image du capteur entier.
Cycles conserve le ciel procédural et la transformation AgX du modèle.
Le compositing de l’appui, les gouttes, les nuages mobiles, l’oiseau et le
calcul du verre et des surfaces humides à l’écran se jugent dans le navigateur.
Le fichier de travail n’effectue aucune requête réseau.

Pour recréer cette copie, placer **Architecture.blend** dans
`dist/architecture/` ou le reconstruire selon la
[notice des matières](../architecture/README.md). Utiliser Blender 4.5 LTS ou 5.3.
Le dossier `dist/calcul` est réservé aux fichiers de travail. Utiliser un
dossier neuf si la géométrie change pour éviter les réemplois de rayons.

```sh
node scripts/chronologie.mjs dist/calcul
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python blender/lumiere/pieces.py -- dist/calcul
blender -b --factory-startup --disable-autoexec dist/architecture/Architecture.blend --python-exit-code 1 --python blender/lumiere/scene.py -- dist/calcul dist/lumiere/Lumiere.blend
blender -b --factory-startup --disable-autoexec dist/lumiere/Lumiere.blend --python-exit-code 1 --python blender/lumiere/verifier_scene.py -- dist/calcul --frames 1 889 1694 1936 2200 2201 2202 2204 2205
```

### Reconstruire les couches du jeu

Les opérations suivantes régénèrent **docs/lumiere/**. Elles utilisent le
même `dist/calcul` que ci-dessus et Python 3.12 en dehors de Blender.
L’ordre importe, en particulier la création du relief avant la grille
annuelle. Les 13 trajectoires utilisent environ 17,7 milliards de rayons,
hors repérage initial. Prévoir plusieurs gigaoctets de stockage temporaire et de mémoire
vive. Les coordonnées proches, le filtrage du relief et le profil d’horizon
sont décrits dans [la préparation des rayons](rayons.py) et
[la préparation des matières](matieres.py).

```sh
python -m pip install numpy Pillow scipy OpenEXR embreex ephem
blender -b --factory-startup --disable-autoexec dist/architecture/Architecture.blend --python-exit-code 1 --python blender/lumiere/atelier.py -- dist/calcul --height 2400 --samples 112
python blender/lumiere/trajectoires.py dist/calcul --height 1440 --threads 7
python blender/lumiere/matieres.py dist/calcul
python blender/lumiere/livrer.py dist/calcul
blender -b --factory-startup --disable-autoexec dist/architecture/Architecture.blend --python-exit-code 1 --python blender/lumiere/soir.py -- dist/calcul/paris --height 2000 --samples 144
python blender/lumiere/lueurs.py dist/calcul/paris
node scripts/circuits.mjs
python blender/lumiere/nuages.py
python blender/lumiere/controle.py dist/calcul
node scripts/controle-lumiere.mjs dist/calcul
npm run offline
npm run lumiere
```

Sous Blender 5.3.1, les tirages de référence utilisent OptiX. Pour employer
ce moteur, ajouter `OPTIX` à la commande de **pieces.py** et `--gpu OPTIX`
à celles de **atelier.py**, **soir.py** et **verifier_scene.py**. Les autres
versions du moteur et les autres débruiteurs peuvent produire des écarts
de texture. Les calculs ont utilisé NumPy 2.2.6, Pillow 13.0.0, SciPy 1.18.1,
OpenEXR 3.5.5, embreex 4.4.0.post1 et ephem 4.2.1.

Les données extraites sont incluses. Pour mettre à jour le relief local,
`terrasse.py` accepte le dossier contenant la dalle
`LHD_FXX_0651_6864_PTS_LAMB93_IGN69.copc.laz` et nécessite `pyproj`,
`laspy` et `lazrs`. Pour mettre à jour les foyers, passer à
`lampes.py` le fichier JSON de la [requête de la Ville de Paris](https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/eclairage-public/records?where=search%28%22LAFFITTE%22%29&limit=100).
Cette projection demande `pyproj`. Régénérer les couches correspondantes
après tout changement des données.

## Résultats de contrôle du tirage

- 8 760 positions solaires en 2026 comparées à PyEphem, réfraction désactivée.
  Écarts maximaux de 0,013° en hauteur et 0,023° en azimut, arrondis par excès.
- À midi solaire le 21 juin, le soleil est à 64,57° et l’ombre de 1 m mesure
  0,476 m. Le 21 décembre, il est à 17,69° et l’ombre mesure 3,135 m.
- 80 000 points tirés dans l’ouverture paysage, 145 instants de jour.
  Sur 8 882 261 incidences retenues, l’état soleil ou ombre du navigateur
  coïncide avec le lancer de rayons dans 98,57 % des cas. L’écart absolu
  moyen pondéré par le cosinus d’incidence est de 1,51 %. Les occultants
  hors champ interceptent 130 428 rayons qui auraient atteint le soleil.
  L’interpolation et la conservation de trois plages par pixel approchent
  notamment les ombres les plus fines.
- Le contrôle de **Lumiere.blend** relit les coordonnées, les transformations
  et la topologie des maillages visibles. Il compare les deux ouvertures et
  la direction de la lumière pour 233 instants après réouverture du fichier.

Les valeurs numériques figurent dans **controle-soleil.json** et
**controle-blender.json**. Les bulletins et le séchage des études sont des
scénarios de contrôle. Ils ne constituent pas une archive météorologique.

## Provenance

- Photographie de Tangopaso, domaine public, maillages et références des
  [études de cadrage](../cadrage/README.md) et
  [d’architecture](../architecture/README.md).
- Relief et bâti © IGN, BD TOPO, RGE ALTI, MNS et LiDAR HD, décembre 2026,
  [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/).
- [Éclairage public](https://opendata.paris.fr/explore/dataset/eclairage-public/)
  © Ville de Paris, extrait reprojeté dans [lampes.json](lampes.json)
  sous [ODbL](https://opendatacommons.org/licenses/odbl/).
- [Open-Meteo](https://open-meteo.com/) pour les estimations adaptées au jeu,
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Le point d’accès
  gratuit est destiné à un usage non commercial. Consulter les
  [conditions du service](https://open-meteo.com/en/terms) avant une diffusion
  commerciale.
