# Rue Laffitte · Architecture et matières

Depuis le 19 boulevard des Italiens, la rue conduit à Notre-Dame-de-Lorette.
Le Sacré-Cœur et le campanile apparaissent au-delà du clocher, sur la butte.
Cet atelier conserve la [caméra de l’étude de cadrage](../cadrage/README.md).

## Examiner la scène

Ouvrir **Architecture.html** pour retrouver la fenêtre d’Odilon. Le fichier
fonctionne hors ligne, sans accès au carnet de visites. Les vues **Matières**,
**Plâtre**, **Photo** et **Contours** ont le même axe. Les vues en plâtre
remplacent toutes les surfaces par un même matériau opaque, y compris les
vitres et les feuillages.

Cliquer sur un bâtiment ou sur **Comparer les détails**. Faire glisser une vue
déplace les deux images ensemble. Les flèches changent de sujet. Écarter ou
rapprocher deux doigts, tourner la molette ou utiliser les touches + et −
pour régler le grossissement. Le bouton central de la loupe rétablit
le cadrage du détail. **Échap** revient au balcon. La loupe utilise un tirage
plus fin sur l’église et l’angle du boulevard tant que toute la zone observée
y tient. À l’extérieur du cliché de 2010, le modèle se prolonge sur les côtés.

**Superposer** (touche S) permet de contrôler un bord ou une ombre au même
endroit dans les deux vues. Déplacer le trait avec la souris, au doigt ou avec
les flèches. Début et Fin montrent l’une ou l’autre des vues en entier.
Appuyer de nouveau sur S pour retrouver les deux images séparées.

- **Soleil bas** permet de comparer les ombres sur les portes derrière les
  colonnes, sur la vitre de la lucarne et sous les dalles des balcons.
- **Volume** compare le plâtre et les matières pour la même position du soleil.
- **Photo** place le cliché à côté du rendu de jour. Les traits verticaux
  délimitent le cliché lorsque le détail déborde de ses bords.
- **Brume** garde le soleil de jour et augmente la diffusion avec la distance.
- **Éclairement** montre la contribution diffuse directe de Cycles, sans la
  couleur des surfaces. Les deux vues partagent la même échelle.
- **Couleur** montre la composante diffuse avant éclairage puis le rendu éclairé.
  Les surfaces dont la réponse est principalement spéculaire y paraissent sombres.

## Dans Blender

Le fichier **Architecture.blend** contient les maillages, les matériaux, les
deux textures et la photographie de calage. En vue caméra, **F12** calcule
le tirage large de la ville. La fenêtre, la corneille et les recadrages sont
appliqués ensuite par le moteur du balcon. Le pavé numérique **0** permet de
quitter ou de retrouver le point de vue. La caméra est verrouillée.

Le tirage mesure 2,4 fois la hauteur du champ vertical. La collection masquée
**08 · Ouvertures du balcon** indique les bords gauche et droit des ouvertures
sur ordinateur et téléphone. Activer son œil pour les afficher en mode Solide.
Ces traits ne participent jamais au rendu. La collection **09** reprend les
repères métriques du cadrage. La photo est disponible dans les images d’arrière-plan
de la caméra avec une opacité de 56 %. L’activer dans les propriétés de la caméra.

| Image de la timeline | Éclairage | Azimut depuis le nord | Hauteur |
| --- | --- | ---: | ---: |
| 1 | Jour voilé | 167,55° | 39° |
| 2 | Soleil bas au sud-est | 164,55° | 17,5° |
| 3 | Soleil bas au sud-ouest | 234,55° | 17,5° |

Pour voir le plâtre, choisir **Contrôle · plâtre neutre** comme matériau de
remplacement du calque de vue. Pour la brume plus forte, utiliser l’image 1
et passer la seconde valeur du nœud **Densité de brume** de 0,351 à 0,823.
Les trois éclairages sont des essais comparatifs. La fenêtre et l’oiseau
gardent la lumière de l’étude de cadrage. L’heure de Paris, la météo en direct
et la circulation relèvent des étapes suivantes.

## Géométrie et matières

- **Lorette.** La parcelle `BATIMENT0000000245190217` donne un toit à
  54,22 m NGF. Le [point haut du MNS](../geo/laffitte/README.md) atteint
  70,18 m. Les retours du nuage LiDAR HD montent à 70,28 m au sommet du
  clocher. Le modèle garde ces 10 cm d’écart entre les deux relevés. Les
  colonnes, la façade en retrait, le fronton, les sculptures, le treillis
  du clocher et son couronnement en cuivre sont des volumes distincts.
- **Angle du boulevard.** Les rangs d’ardoise suivent la courbure du toit.
  Le brisis se retourne derrière le dôme jusqu’à la première lucarne.
  Le cintre, la coquille sculptée, les impostes et la vitre en retrait
  forment des pièces distinctes. Sur la rotonde, la balustrade de pierre
  sépare deux étages de ferronneries. Les dépôts se concentrent au pied
  des jouées et sur les bandeaux. Le relief porte les ombres.
- **Cours et pignons.** Sept ailes suivent les retraits des parcelles.
  Les noues, les solins, les souches de cheminée et les paraboles se lisent
  en enfilade. Les maisons de la rive est possèdent leurs propres hauteurs
  de balcon, types de persiennes, lucarnes et traitements d’enduit.
- **Façades proches.** Les ressauts et les ouvertures sont modélisés, ainsi
  que les garde-corps, les bacs plantés et les globes de la terrasse ouest.
  Les deux versants en cuivre diffèrent par le sens et l’oxydation des plis.
  Les vitrages des bureaux réfléchissent des immeubles hors champ sur les
  deux rives. Les lames des stores sont placées derrière le verre et règlent
  l’ouverture par pièce. L’enseigne visible de dos est orientée vers la voie.
- **Montmartre.** Le modèle garde la forme mesurée de la basilique, du
  campanile et des toits qui se détachent sur le ciel. Les emprises de la
  BD TOPO et une enveloppe de visibilité issue du nuage de points déterminent
  le détail des autres bâtiments. Les cimes suivent les retours de végétation.
  Le terrain à pas de 10 m adoucit les bords du square. Le profil LiDAR permet
  de placer trois paliers à environ 122,79, 115,61 et 110,69 m NGF. Le dessin
  des escaliers et des grilles entre ces niveaux est une interprétation.
- **Photographie.** `scripts/releves.mjs` extrait de petits échantillons de
  grain d’enduit, de pierre et d’ardoise. Sur la butte, le contraste local
  et la teinte de la photo modulent les surfaces visibles depuis la caméra
  de relevé. Le traitement atténue les variations d’éclairement à grande
  échelle et les hautes lumières. Il peut subsister de petits contrastes
  photographiques dans les lointains. Aucune photo entière n’éclaire la scène.

Le projet reconstitue la vue depuis cette fenêtre. Les élévations et les
emprises sont mieux documentées que les détails des travées, les ornements
et les parties cachées. Le dessin des sculptures est simplifié à l’échelle
de la rue. La photographie de 2010 et le relevé de 2023 sont séparés par
treize ans. Les deux côtés prolongent la ville à partir des emprises, du
relief et de la seconde photographie, prise plus à l’ouest. Le garde-corps du
photographe appartient au cliché de contrôle. Odilon a son propre appui.
Les [comparaisons avec les prises de vues réelles](../../references/facades.md)
précisent les repères utilisés et les limites de cette reconstitution.

## Reproduire les rendus et les contrôles

Depuis les sources, **npm ci** puis **npm run architecture** recréent
`dist/architecture/Architecture.html` à partir des vues fournies. **npm test**
contrôle le cadrage, les mesures et la brume. **npm run test:architecture**
essaie le fichier autonome dans Chromium, Firefox et WebKit avec Playwright
et écrit des captures dans `dist/architecture/vues/`.

Pour reconstruire la 3D, utiliser Blender 4.5 LTS ou 5.3. Les commandes suivantes
utilisent la version de Blender présente sur le chemin de recherche. Ajouter
`--gpu OPTIX` après le séparateur `--` pour une carte NVIDIA compatible.
Les textures et le relief sont fournis. Le premier appel Node n’est nécessaire
que pour refaire les textures à partir du cliché du projet.

```sh
node scripts/releves.mjs
blender -b --factory-startup --python-exit-code 1 --python blender/architecture/paris.py -- --height 3000 --samples 80 --save
blender -b --factory-startup --disable-autoexec dist/architecture/Architecture.blend --python-exit-code 1 --python blender/architecture/verifier.py -- dist/architecture/ombres.json
blender -b --factory-startup --python-exit-code 1 --python blender/architecture/paris.py -- --height 2000 --samples 48 --output dist/architecture/mesure --aux --views jour est ouest
blender -b --factory-startup --python-exit-code 1 --python blender/architecture/controle.py -- dist/architecture/mesure
blender -b --factory-startup --python-exit-code 1 --python blender/architecture/paris.py -- --height 5520 --samples 64 --output dist/architecture/loupe --crop 5344 1980 4000 3030 --views jour est ouest platre-jour platre-est platre-ouest
npm run matieres -- dist/architecture dist/architecture/mesure dist/architecture/loupe
npm run architecture
node scripts/epreuve.mjs
```

Le recadrage de contrôle est exprimé en pixels du tirage large à partir du
coin supérieur gauche. Il conserve le capteur vertical, le roulis et la focale.
Les rendus Cycles peuvent différer légèrement selon l’appareil, la version
de Blender et le débruitage. Conserver la même version pour les trois séries.

`controle.py` compare les identifiants de pièces et de matériaux ainsi que les
distances axiales sur les trois éclairages. Il mesure la couleur diffuse dans
les passes EXR linéaires avant débruitage, transformation AgX et compression.
Il compare l’éclairement direct et les reflets dans onze zones. Les 14 écarts
mesurent la distance d’un repère photographique au bord visible le plus proche
de la pièce attendue. Ils ne constituent pas une mesure de toutes les façades.
Les 243 points de chaussée suivent une ligne à 90 % de la largeur de la voie
depuis le bord ouest, du mètre 310 au mètre 552. La passe de profondeur teste
les quatre centres de pixels autour de chaque point et conserve aussi l’écart
du pixel le plus proche. Sur le rendu de contrôle de 4 800 × 2 000, ce pixel
touche la bordure aux mètres 457 et 458. La visée exacte en 3D atteint bien
l’asphalte. Le rapport est fourni dans `atelier/architecture/mesures.json`.

`verifier.py` rouvre la scène, vérifie les limites des deux formats, les
textures empaquetées et la caméra. Il lance les 243 rayons depuis l’objectif
dans la scène complète. Il contrôle aussi la ligne de vue vers chacun des
17 ouvrants des deux étages supérieurs de l’aile sud présents dans le tirage.
Il vérifie aussi l’appui de huit souches et de trois mâts d’antenne à
27 endroits, sur les maillages des toitures voisines. Les solins eux-mêmes
sont exclus du test. Il teste ensuite les ombres directement sur les maillages.
Ces derniers rayons partent d’une ligne horizontale de 15 m devant les portes,
des vitres de la lucarne et d’une bande de mur sous le balcon. Ils sont limités
au bâtiment étudié. Les rendus prennent aussi en compte les immeubles voisins.

## Sources

- Tangopaso, [Rue Laffitte](https://commons.wikimedia.org/wiki/File:Rue_Laffitte_from_Credit_Lyonnais_HQ.jpg)
  et [vue large](https://commons.wikimedia.org/wiki/File:Sacr%C3%A9-Coeur_from_Credit_Lyonnais_HQ.jpg),
  photographies du 25 novembre 2010 placées dans le domaine public par leur auteur.
- © IGN, [BD TOPO, RGE ALTI et MNS](../geo/laffitte/README.md) et
  [LiDAR HD](https://www.data.gouv.fr/datasets/nuages-de-points-lidar-hd),
  mission 22LHDKE des 2 et 3 mars 2023, extraction du 29 décembre 2026,
  [Licence Ouverte 2.0](https://www.data.gouv.fr/pages/legal/licences/etalab-2-0).
- Ville de Paris, Direction de la voirie et des déplacements,
  [chaussées](https://opendata.paris.fr/explore/dataset/plan-de-voirie-chaussees/)
  et [signalisation tricolore](https://opendata.paris.fr/explore/dataset/signalisation-tricolore/),
  consultées le 29 décembre 2026 sous [ODbL](https://opendatacommons.org/licenses/odbl/).
  Les sections et les relevés des feux sont disponibles dans `blender/cadrage/prise.json`.
- Notre-Dame-de-Lorette, [Art, Culture et Foi](https://artculturefoi.paris/decouvrir-les-eglises-de-paris/notre-dame-de-lorette/),
  [Fondation Avenir du Patrimoine à Paris](https://www.fondationavenirpatrimoineparis.fr/nos-chantiers/sauvegarder-notre-dame-de-lorette/),
  [détail du fronton](https://commons.wikimedia.org/wiki/File:PA00088905_-_%C3%89glise_Notre-Dame-de-Lorette%2C_Paris_%28detail_fronton%29.jpg),
  [portique](https://www.twoboomersabroad.com/post/church-of-notre-dame-de-lorette-paris)
  et [vue d’ensemble](https://www.telerama.fr/restos-loisirs/balade-arpenter-le-paris-des-lumieres-sur-les-traces-du-peintre-greuze-7029368.php).
- [Dôme du Sacré-Cœur](https://www.sacre-coeur-montmartre.com/decouvrir/patrimoine-et-art-sacre/la-coupole/)
  et [panorama depuis le campanile](https://www.timographie360.fr/visites/photo360/paris/montmartre/).
  Les vues complémentaires des deux églises ont servi de références visuelles uniquement.
