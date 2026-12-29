# Odilon lisse les plumes de son aile

Sur la pierre, Odilon se tasse, tourne la tête vers l’aile et fait trois passes. Il reste penché entre les deux premières, relève la tête vers les toits avant la troisième, puis s’ébroue. Dans la prise initiale, vers 2,43 s, le bec descendait trop bas, remontait brusquement jusqu’à la plume et repartait vers le bas. La première correction du bec restait difficile à voir depuis la fenêtre, car les deux ailes bougeaient encore ensemble.

## Ce que montrent les films

Les temps suivent la lecture des aperçus. Les pattes et le bord du support servent de repères. Les prises sont comparées au moment où le bec rejoint le plumage.

- [ujung, corneille noire sur une souche](https://www.pond5.com/stock-footage/item/61353999-slow-motion-carrion-crow-cleaning-feathers-and-cawing), de profil gauche, légèrement de dos. De 1,0 à 2,1 s, le bec s’oriente vers le bas et disparaît en partie devant l’épaule. Le petit retrait vers 3,3–3,8 s précède une seconde prise vers 4,1–4,5 s. La tête se redresse bien davantage vers 6,2–6,8 s. Les pattes restent en place sur la souche. Le film est ralenti et la plume saisie est masquée.
- [kormich845, corneille mantelée sur une branche](https://www.pond5.com/stock-footage/item/342286876-hooded-crow-perched-tree-branch-preening-feathers-city-park), de face. Vers 22,0–23,5 s puis 23,8–26,1 s, la tête tourne avant que l’aile à droite de l’image ne s’écarte de la queue. L’aile reste un instant écartée quand la tête revient. Cette espèce voisine donne un repère pour l’ordre des gestes.
- [adege, corneille au plumage noir](https://pixabay.com/videos/crow-corvid-bird-preening-122021/), de trois quarts arrière. Entre 15 et 19,5 s puis entre 21 et 31,5 s, la tête reste penchée pendant des durées différentes. La branche bouge avec l’oiseau. Le bec est souvent caché et l’espèce exacte n’est pas précisée.
- [Ahmet Yüksek, corneille mantelée sur une rambarde](https://www.pexels.com/video/hooded-crow-preening-featuring-natural-behavior-37219182/), de face. Vers 1,8–2,6 s, une touffe du poitrail s’étire puis retombe quand la tête se relève. Il s’agit du poitrail. Entre 17 et 22 s, c’est la patte qui gratte la joue. Cette partie a été écartée.

## Réglage et mesures

Dans `docs/odilon-life.js`, la nuque se soulève selon l’inclinaison prévue du bec. Le corps bascule sur les deux appuis. Dans `docs/odilon-model.js`, l’épaule de l’aile proche se soulève, puis le poignet entraîne les rémiges. Le point d’appui sur la plume guide la tête. Au retrait du bec, l’épaule commence à se ranger après 110 ms et le poignet après 170 ms. Ces décalages, l’amplitude du geste et la pause de guet sont des choix d’animation. Le trajet précis du bec dans les plumes ne se lit pas dans les films.

Dans la vue de profil à 1 920 × 1 080 px, la pointe de la première rémige monte de **109 px** entre 1,925 et 2,83 s, contre **11 px** dans la prise initiale. La différence de hauteur entre les deux pointes atteint 85 px. Le mouvement de l’aile opposée suit principalement le tronc. À 4,65 s, le bec se détache devant les toits avant la dernière passe.

La mesure suit le point de prise projeté du bec dans le plan fixe de 1 920 × 1 080 px. Pour chaque passe, on relève le point le plus bas atteint dans les 180 ms précédant la première pose entièrement guidée par la plume (`comb === 1`). La remontée est sa différence de hauteur avec cette pose. La tête mesure environ 72 px de haut au départ.

| Prise sur la plume | Remontée avant | Remontée après | Distance entre le début et la fin de la passe après réglage |
| --- | ---: | ---: | ---: |
| 2,550 s | 15,1 px | 0,0 px | 44,2 px |
| 3,817 s | 15,3 px | 0,0 px | 42,3 px |
| 5,458 s | 16,9 px | 0,0 px | 42,5 px |

Les deux griffes médianes gardent leur point d’appui sur la pierre, avec un déplacement maximal projeté de 0,0 px dans les deux prises. Les instants de contact, les plumes visées et les temps de pause sont conservés. Une autre prise sur le bord extérieur, tournée vers la gauche au format téléphone, vérifie qu’un bruit pendant la rotation suspend le geste et que le bec retrouve sa trajectoire sans doubler le son de la passe.

## Refaire la comparaison

Avec les dépendances du projet et Chromium installé pour Playwright, exécuter depuis la racine du dépôt dans PowerShell.

```powershell
New-Item -ItemType Directory -Force -Path dist/toilette
git archive --format=zip -o dist/toilette/base.zip 4ce15c9 docs
Expand-Archive -LiteralPath dist/toilette/base.zip -DestinationPath dist/toilette/base -Force
node tests/toilette.mjs dist/toilette/avant dist/toilette/base/docs
node tests/toilette.mjs dist/toilette/apres docs
```

Le scénario commence à 0 s, sans prélecture, le 22 mai 2026 à 9 h 05 à Paris. Odilon regarde à droite au centre de la pierre. La variante 0 utilise la graine 71129 et celle du monde vaut 891938. La météo est identique et aucun bruit de rue ne vient interrompre les prises filmées. Le pas est de 1/120 s. Les fichiers `vue` donnent dix secondes à 30 images/s. Les fichiers `detail` couvrent 1,8 à 6,5 s à 120 images/s. Lus à 30 images/s, ils donnent un ralenti au quart sans interpolation. Les deux séries commencent au même instant dans chaque version. Les coordonnées sont dans `poses.json`.
