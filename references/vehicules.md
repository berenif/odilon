# Rue Laffitte · Voitures et deux-roues

Un observateur indépendant a comparé trois fois les modèles à des films de rues parisiennes. À chaque passage, il a examiné les véhicules de face, de profil et de dos, puis en mouvement dans la rue. Les mêmes angles et les mêmes instants de la simulation servent à juger les corrections. Les séquences accélérées renseignent sur la silhouette et la lumière. Elles ne permettent pas de mesurer la vitesse réelle des véhicules.

## 1. Les volumes

Dans [European style buildings](https://mixkit.co/free-stock-video/european-style-buildings-4352/), de 0 à 4 s, le capot des deux voitures claires reste visible autour du pare-brise sombre. Les premiers modèles avaient de grandes vitres planes et des blocs de couleur en guise de feux. Les [carrosseries](../docs/odilon-vehicules.js) ont maintenant des épaules arrondies, un toit bombé, des roues logées sous les ailes et des optiques qui épousent les extrémités de la caisse.

Dans [A calm street in Paris](https://mixkit.co/free-stock-video/a-calm-street-in-paris-4348/), entre 8,9 et 11,3 s, on distingue la fourche, la jante et le panier des vélos. Dans [Arc de Triomphe roundabout by day](https://mixkit.co/free-stock-video/arc-de-triomphe-roundabout-by-day-4024/), entre 0,3 et 2 s, le tablier du scooter rejoint le guidon. Les [deux-roues](../docs/odilon-cycles.js) ont gagné des rayons, des garde-boue, un pédalier, un plancher et une selle profilée selon le véhicule.

## 2. Le roulement et les détails

Dans [The surroundings of Notre Dame Cathedral](https://mixkit.co/free-stock-video/the-surroundings-of-notre-dame-cathedral-4329/), regarder les vélos vers 5,8 s, le fourgon vers 15,5 s et les deux-roues à moteur vers 18,2 s. Au deuxième examen, les rayons de la simulation conservaient leur orientation pendant la traversée. Leur angle dépend désormais de la distance parcourue divisée par le rayon de la roue. Le cycliste peut cesser de pédaler et continuer en roue libre. Le pneu conserve son point de contact au sol.

Les poignées, joints de portes, pare-chocs et barres de toit précisent la silhouette des voitures. Certains vélos portent un panier et certains scooters un coffre arrière. Pour la trottinette debout, la [photographie d’un trajet à Paris](https://www.pexels.com/photo/urban-commuter-riding-electric-scooter-in-paris-38648434/) sert de référence complémentaire pour la fourche et le guidon.

## 3. Les appuis et les reflets

En reprenant les vues précédentes, l’observateur a relevé deux défauts encore visibles de loin. Le bas de la veste traversait la cuisse du conducteur et une même bande claire barrait les vitres des voitures. La [pose assise](../docs/odilon-passants.js) replie le vêtement vers la taille. Les pieds du conducteur reposent sur le plancher. À vélo, les épaules accompagnent le pédalage et le regard peut se tourner indépendamment des jambes.

Les [reflets](../docs/odilon-phares.js) suivent l’orientation de la vitre et la position du véhicule. Ils approchent le ciel et les façades par des surfaces simplifiées. Les jantes diffèrent selon la carrosserie. Les lentilles et les [reflets sur chaussée mouillée](../docs/odilon-asphalte.js) partagent leurs cotes. Le rendu reste stylisé, surtout en gros plan. Les films et la photographie de référence ne sont pas intégrés au jeu.

## Conduite · Deux observations supplémentaires

**Première observation.** Dans [la circulation autour de l’Arc de Triomphe](https://mixkit.co/free-stock-video/arc-de-triomphe-roundabout-by-day-4024/), entre 0,2 et 4,25 s, les voitures et l’autocar décrivent des courbes continues avec des intervalles différents. Dans la rue simulée, une berline traversait le virage de Lorette à son allure de croisière. La [conduite](../docs/odilon-conduite.js) tient maintenant compte du rayon, de la pluie et du véhicule. La courbure augmente à l’entrée, reste constante au milieu et diminue à la sortie. À l’approche d’un arrêt, le conducteur lève le pied puis relâche progressivement le frein. La reprise conserve le délai de réaction individuel.

**Deuxième observation.** Dans [la rue calme](https://mixkit.co/free-stock-video/a-calm-street-in-paris-4348/), entre 6,2 et 10,4 s, les vélos passent en décalé à côté des voitures en stationnement. Le premier cycliste tourne la tête tout en avançant. En reprenant la scène simulée, le second observateur a repéré une berline qui accélérait derrière un break en train de doubler un vélo. La [file](../docs/odilon-file.js) conserve maintenant le vélo comme repère pendant le dépassement. À une traversée, le conducteur arrêté prend le temps de regarder avant de repartir, ce qui évite une brève avancée entre deux piétons rapprochés. Dans les rues transversales, chaque cycliste retrouve son allure puis passe en roue libre. Le temps réservé couvre la traversée entière, même à faible vitesse.

### Comparer les mouvements

Les valeurs viennent de la simulation. Les films parisiens servent à examiner les trajectoires et les interactions. Le mouvement de caméra et les accélérés limitent la mesure des vitesses réelles.

| Mesure dans la rue simulée | Avant | Première passe | Deuxième passe |
| --- | ---: | ---: | ---: |
| Vitesse à 45° dans le virage de Lorette | 26,1 km/h | 12,9 km/h | 13,1 km/h |
| Décélération maximale derrière un vélo roulant à 3,1 m/s | 7,0 m/s² | 3,3 m/s² | 3,3 m/s² |
| Vitesse maximale de la berline derrière le break qui double | 27,8 km/h | 27,5 km/h | 19,3 km/h |

Les deux premières scènes reprennent les mêmes départs à chaque essai. Pour la troisième, observer la graine 71 129 le 22 mai 2026 à partir de 12 h 05 à Paris, entre les secondes 185 et 193. La berline est le véhicule 2964037376.

Trois fenêtres ordinaires de cinq minutes complètent ces essais. Elles commencent le 22 mai à 12 h 05 et 8 h 12, puis le 17 novembre 2026 à 17 h 30 sous la pluie, avec les graines 71 129, 1 701 et 9 523. Sur la voie principale en amont du virage, les changements de cap supérieurs à 10° en un huitième de seconde passent de huit à quatre, puis à zéro. Les 28 traversées observées dans la dernière version ne présentent aucun chevauchement mesuré entre un piéton qui traverse et un véhicule à ces instants.

## Contrôles

- `node --test tests/odilon-vehicules.test.mjs tests/odilon-cycles.test.mjs` vérifie les maillages, les appuis, le roulement et les optiques.
- `node --test tests/odilon-conduite.test.mjs tests/odilon-file.test.mjs tests/odilon-tournee.test.mjs` vérifie les reprises, le freinage, le virage, les dépassements et les attentes derrière un fourgon.
- `npm run test:rue` vérifie la circulation et les reflets dans le navigateur. `npm run test:voisins` vérifie les prises du carnet sur ordinateur et téléphone.
- `node scripts/rue.mjs dist/calcul` exporte la prise de 72 secondes. Dans [Blender](../blender/rue/animation.py), chaque essieu entraîne les sommets des rayons à partir de la même distance que dans le navigateur.
