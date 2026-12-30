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

## Contrôles

- `node --test tests/odilon-vehicules.test.mjs tests/odilon-cycles.test.mjs` vérifie les maillages, les appuis, le roulement et les optiques.
- `npm run test:rue` vérifie la circulation et les reflets dans le navigateur. `npm run test:voisins` vérifie les prises du carnet sur ordinateur et téléphone.
- `node scripts/rue.mjs dist/calcul` exporte la prise de 72 secondes. Dans [Blender](../blender/rue/animation.py), chaque essieu entraîne les sommets des rayons à partir de la même distance que dans le navigateur.
