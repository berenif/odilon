# Le balcon d’Odilon

![Odilon endormi face au Sacré-Cœur](docs/montmartre.jpg)

À la fenêtre du boulevard des Italiens, la rue Laffitte mène le regard jusqu’à Montmartre. La corneille peut descendre sur la pierre, emporter une brindille, quitter le cadre ou s’endormir. La vue reste fixe pendant ses absences.

Pour ouvrir la version autonome, lancer **Odilon.html** dans un navigateur récent. Depuis les sources, **npm run offline** recrée ce fichier dans **dist/** sans lancer Blender.

## La rue sous la fenêtre

Le panorama photographique s’arrête aux toits. Pour ouvrir une vue sur la chaussée, j’ai ajouté une rue fictive en contrebas. Le café, les trottoirs, les immeubles et le passage piéton sont modélisés dans Blender. Les passants et les voitures sont dessinés en temps réel dans le même repère. Les caches des tilleuls, des réverbères et des toits occultent les silhouettes à mesure qu’elles se déplacent.

Les voitures ralentissent à l’approche du passage piéton. Les feux de freinage s’allument puis les voitures repartent après la traversée. La pluie étire les reflets des phares et certains passants ouvrent leur parapluie. Les deux sens de circulation suivent un cycle de 41 secondes. Les modèles des voitures et leurs horaires varient à chaque cycle. La scène continue de vivre quand Odilon quitte la fenêtre.

Les vidéos du matin et de la nuit montrent les premières secondes de ces mouvements. Le bouton **Agrandir la rue** sous chaque vidéo de Comparaison.html montre le détail du passage sans déplacer la caméra dans le plan.

## Le vent à la fenêtre

Le navigateur anime le plan en temps réel. Deux couches de nuages passent derrière la silhouette de la butte. Une même rafale infléchit les branches de l’olivier, soulève la feuille sur la pierre, froisse les plumes et atteint le rideau avec retard. Les brins de vapeur s’élèvent au-dessus des toits. La nuit, Odilon respire dans son aile, se tasse sur ses pattes et entrouvre quelquefois un œil. Ces mouvements viennent des articulations de la corneille.

La touche **P** suspend la scène. L’option de mouvement réduit fige les nuages, les fenêtres, les déplacements dans la rue et la végétation, atténue les gestes de la corneille et conserve le passage des heures. Les extraits vidéo sont silencieux. Le son reste disponible sur demande dans le plan interactif.

**node tests/atmosphere.mjs** mesure séparément les variations dans les nuages, les feuillages, le rideau, les appartements et le plumage. Le contrôle observe aussi la pierre du dôme et vérifie la pause et la réduction des mouvements.

## La ville dans Blender

La dernière consigne de cadrage remplace le lieu du [brief initial](PROMPT.md) par [la troisième photographie proposée](https://commons.wikimedia.org/wiki/File:Rue_Laffitte_from_Credit_Lyonnais_HQ.jpg). Le [point de vue](https://www.google.com/maps/search/?api=1&query=48.871058,2.336817) est celui de la terrasse du Crédit lyonnais. L’appartement au premier plan est une fiction. La distance calculée au centre du dôme est de 1 795 mètres.

Le fichier **Montmartre.blend**, enregistré dans Blender 4.5.9 LTS, contient trois scènes. **01 · La fenêtre** réunit le calcaire, les lumières, les bords de la fenêtre et la ville. F12 lance le rendu fixe de nuit. **02 · Rue Laffitte** donne accès aux volumes de la rue et de la butte. **03 · Le boulevard** contient les maillages du décor ajouté, sa caméra et les lumières des vitrines. Les voitures et les piétons sont animés dans la version web. Le mode Solide et la touche 0 du pavé numérique permettent de sortir de la caméra et d’examiner les maillages. Le texte « À lire · Odilon » intégré au fichier donne plus de détails.

La photographie de Tangopaso est projetée sur les surfaces de la ville à partir de la position de référence. Elle impose une perspective téléobjectif. La caméra de premier plan reste à 40 mm et f/5,6. La mise au point se fait à 3,34 m sur l’appui en calcaire. Le garde-corps est supprimé et la focale de la vue lointaine est réduite de 10 %. Odilon peut se tenir sur le bord extérieur ou avancer sur la pierre. La clé interne « fer » correspond désormais au bord extérieur et permet de conserver les anciennes sauvegardes. La projection est faite pour ce plan fixe. Déplacer librement la caméra révèle des étirements et des faces cachées simplifiées. Le mode Solide permet d’étudier ces volumes indépendamment de la photographie.

Le navigateur mélange cinq rendus Cycles du même point de vue. Les gouttes, la pluie, les ombres, les objets, le plumage et le mouvement de la corneille sont pilotés séparément. La lumière de seize appartements varie dans les étages du panorama et les nouvelles façades. Une silhouette peut passer ou un rideau se fermer. Les vues de nuit et d’heure bleue combinent les prises réelles de Luc Viatour et Pierre Blaché. Le projet web contient déjà les rendus nécessaires.

La nuit, le campanile, le grand dôme et une partie du porche viennent de [Paris by night – Basilique du Sacré-Cœur de Montmartre](https://commons.wikimedia.org/wiki/File:Paris_by_night_-_Basilique_du_Sacr%C3%A9-C%C5%93ur_de_Montmartre.jpg) de Luc Viatour, pris le 17 octobre 2009 à 21 h 38 dans l’axe de la rue Laffitte. Le tirage Wikimedia Commons de 1 920 × 2 606 pixels est fourni sous le nom `laffitte-nuit.jpg`, sous [licence CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/). Les immeubles proches masquent la partie droite de la basilique sur cette photo.

Les toits, le ciel et le petit dôme à droite viennent de [Basilica of the Sacred Heart of Paris](https://commons.wikimedia.org/wiki/File:Basilica_of_the_Sacred_Heart_of_Paris,_11_January_2020.jpg) de Pierre Blaché, à l’heure bleue le 11 janvier 2020 à 17 h 46. Le fichier `butte.jpg` mesure 3 840 × 2 160 pixels et relève de la [dédicace CC0](https://creativecommons.org/publicdomain/zero/1.0/).

Les vues sont prises dans des conditions et depuis des hauteurs différentes. Blender recadre chaque image à échelle uniforme, aligne le clocher et le dôme sur le cliché de jour et corrige la couleur et l’exposition. Les adaptations photographiques de la vue nocturne et de l’heure bleue sont diffusées sous [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/). Les droits sur les autres éléments du projet restent ceux de leurs auteurs.

## Refaire les prises fixes

Depuis la racine des sources, avec Node 22.8 ou plus récent et Blender 4.5 disponible dans le chemin de recherche, lancer les commandes ci-dessous. Le dossier de sortie doit rester le même pendant ces opérations. Un processeur graphique OptiX est utilisé s’il est disponible.

```sh
npm ci
node scripts/masques.mjs
blender -b --factory-startup --python-exit-code 1 --python blender/laffitte.py -- --width 2080 --samples 24 --sill --save --sky nuit,jour,soleil,pluie,aurore
node scripts/cycles.mjs
blender -b dist/laffitte/Montmartre.blend --python-exit-code 1 --python blender/atelier.py -- dist/Montmartre.blend
blender -b --factory-startup --python-exit-code 1 --python blender/boulevard.py
node scripts/boulevard.mjs
blender -b dist/Montmartre.blend --python-exit-code 1 --python blender/assemblage.py -- --verifier
npm run offline
```

La dernière commande Blender produit `dist/Montmartre-rue.blend`, livré sous le nom **Montmartre.blend**. Les images du boulevard sont déjà dans le dossier `docs`. La reconstruction de la page seule peut donc se faire sans Blender.

Les [données et relevés](blender/geo/laffitte/README.md) sont fournis pour cette prise. Les scripts de téléchargement IGN ne sont utiles que pour mettre à jour le secteur. La [notice des images](references/plates.md) précise les sources et le rôle de chaque élément.


## À la fenêtre

Le premier clic ou toucher active le son. Odilon ne suit pas le curseur. Le bouton rond en bas à droite ouvre les réglages.

| Touche | Commande |
| --- | --- |
| G ou ? | Ouvrir ou fermer les réglages |
| Échap | Fermer le panneau |
| P ou Espace | Suspendre ou reprendre l’observation |
| S | Activer ou couper le son |
| F | Activer ou quitter le plein écran, selon le navigateur |

L’accessibilité comprend les mouvements réduits, le contraste renforcé et des descriptions pour lecteur d’écran. L’Atelier s’ouvre dans un onglet séparé.

La lumière suit l’heure locale. Le vent et la pluie sont simulés sur l’appareil, sans géolocalisation. Les visites, les trouvailles et les réglages sont conservés dans le stockage local du navigateur. Les anciens souvenirs compatibles sont repris lorsqu’ils sont disponibles sur la même origine. Le carnet peut être effacé depuis **Vie à la fenêtre**.

## Tests et fichier hors ligne

Avec Node.js 22.8 ou plus récent, sans paquet à installer, lancer les commandes suivantes à la racine du dépôt.

```sh
npm test
npm run offline
```

Les tests couvrent les routines, le calendrier, les appuis, les trajectoires, les deux files de voitures, les traversées des piétons, les changements d’écran et la mémoire. La seconde commande rassemble le jeu dans `dist/Odilon.html`. Ce fichier s’ouvre directement dans un navigateur récent. Seuls les liens vers l’Atelier, les photographies et leur licence nécessitent une connexion.

### Vérification dans les navigateurs

Playwright est facultatif. Pour vérifier le site et le fichier autonome avec Chromium, Firefox et WebKit, exécuter les commandes suivantes.

```sh
npm ci
npx playwright install chromium firefox webkit
npm run test:browser
```

Sur un poste Linux sans les bibliothèques nécessaires aux navigateurs, utiliser `npx playwright install --with-deps chromium firefox webkit` pour l’installation.

Le test sert les fichiers locaux à l’adresse simulée du projet et intercepte le lien vers l’Atelier. Il vérifie le son, les gestes tactiles, le clavier, les mouvements réduits, le passage en paysage et la conservation des réglages.

Sous Windows, si le navigateur WebKit de Playwright ne fournit pas `AudioContext`, le test vérifie que le balcon reste utilisable en silence. Chromium et Firefox vérifient le décodage des sons.

Avec `npm run test:browser -- --observe`, Chromium observe aussi le balcon pendant deux minutes sans intervention, puis rouvre la même fenêtre à différents moments. Les contrôles portent sur les départs, les retours, la nuit au dortoir et les souvenirs après un an.

## Contrôles supplémentaires

`node tests/takes.mjs dist/prises --parallel` enregistre huit planches de contrôle pendant deux minutes à vitesse réelle, sans ouvrir les commandes. `node tests/frames.mjs` et `node tests/frames.mjs --canvas` examinent ensuite les contacts et les changements de lumière sur deux formats. Ces scénarios imposent les gestes à observer, y compris au cours de la nuit.

## Crédits

Le balcon est issu de [Laboratoire Humain](https://github.com/berenif/LaboratoireHumain). La corneille est animée en trois dimensions en temps réel, avec un rendu WebGL 2 ou Canvas 2D. Photographie de Paris par Tangopaso, domaine public. Relief et bâti © IGN, BD TOPO®, RGE ALTI® et MNS LiDAR HD, décembre 2026, Licence Ouverte 2.0. Les éléments de chambre ont été adaptés avec OpenAI ImageGen. Les textures de la corneille et les objets proviennent du projet initial. Les cris, les bruits d’ailes et les ambiances de rue et de pluie ont été produits avec OpenAI Sound.

- Three.js r180, [licence MIT](docs/vendor/three-LICENSE.txt).
- Inter, [SIL Open Font License 1.1](docs/vendor/inter-LICENSE.txt).
