# Deux fenêtres sur Paris

Chaque rue conserve sa caméra, son relief, ses commerces et les trajets qui relient ses portes. La rue Laffitte construit ses passants dans le repère du corps. Le Quartier applique des transformations aux articulations des modèles Blender. Les deux vues importent directement les règles de [docs/shared/](../docs/shared/). Ces modules restent indépendants du DOM, de WebGL et des données d’une rue.

## Ajouter ou corriger un geste

1. Décrire le mouvement en mètres et en radians. Utiliser l’identité du personnage pour sa démarche et le jour civil de Paris pour sa tenue. Un dessin supplémentaire ou un retour dans le temps doit donner la même pose.
2. Dans [npc/gait.js](../docs/shared/npc/gait.js), un cycle couvre deux pas. Le côté droit vaut `+1`. Le maillage de la rue Laffitte avance selon Y. Les modèles du Quartier avancent selon X et leur côté gauche vaut `+1`. La conversion se fait à l’entrée de [gait.js](../docs/le-quartier/app/gait.js).
3. Pour saisir un objet, choisir la main libre avant de calculer le coude. [npc/limbs.js](../docs/shared/npc/limbs.js) traite la portée et la flexion. Le point fixe dépend de l’action, par exemple la main sur le guidon ou l’épaule contre le mur.
4. Les deux rues convertissent les précipitations en intensité de 0 à 1 avec [weather.js](../docs/shared/weather.js). Le Quartier conserve aussi les mm/h pour le sol mouillé. [npc/umbrella.js](../docs/shared/npc/umbrella.js) coordonne les achats, la levée de la main et le déploiement des baleines. Chaque modèle fournit les dimensions de sa toile.
5. Pour les conversations, l’attente et les traversées, [npc/social.js](../docs/shared/npc/social.js) calcule l’alternance des voix et la direction du regard. Les deux personnes d’un groupe partagent l’horloge de l’échange. Chaque rue garde la responsabilité de la rencontre et de la disponibilité des mains.
6. Ajouter une vérification qui observe les deux vues, comme dans [shared-motion.test.mjs](../tests/shared-motion.test.mjs) et [shared-social.test.mjs](../tests/shared-social.test.mjs). [shared-paris.test.mjs](../tests/shared-paris.test.mjs) vérifie les imports dans les deux distributions.

## Les portraits au premier plan

Les deux rues utilisent l’[étude anatomique du Quartier](../le-quartier/docs/credits.md). Pour la rue Laffitte, [scripts/anatomie.py](../scripts/anatomie.py) réduit le maillage de la tête en conservant davantage de points autour des yeux et des lèvres. Exécuter le script avec Python et NumPy après une modification de `le-quartier/model/anatomy.npz` pour régénérer `docs/odilon-anatomie.js`. Les coiffures, les coutures et les accessoires suivent les articulations du personnage. La touche **R** ouvre le gros plan depuis le balcon. Dans Le Quartier, la molette ou le pincement permettent de grossir la scène jusqu’à 3×.

## La circulation

[driving.js](../docs/shared/driving.js) exprime les vitesses en mètres par seconde, les distances en mètres et les temps de réaction en secondes. Les files, la distance avant une traversée et le freinage sous la pluie dépendent du même profil dans les deux rues. Chaque plan conserve ses voies, ses virages et ses priorités. [vehicle.js](../docs/shared/vehicle.js) convertit la courbure et la distance parcourue en mouvement des roues et règle les feux et le regard du conducteur. Les essais [shared-driving](../tests/shared-driving.test.mjs) et [shared-vehicle](../tests/shared-vehicle.test.mjs) vérifient les deux adaptations.

## Construire et vérifier

| Commande à la racine | Résultat |
| --- | --- |
| `npm run dev` | Aperçu des pages depuis `docs/` |
| `npm test` | Tests des deux simulations, des personnages et des liens |
| `npm run build` | Fichiers autonomes et contrôle des ressources du Quartier |
| `npm run test:paris-pages` | Avec Chromium, comparaison d’une averse sur le site commun, le site exporté et le fichier local, puis vérification du retour au balcon |
| `node tests/paris-pages.mjs --live` | Vérification des deux pages publiées, des personnages et des coins du décor au zoom maximal dans les deux résolutions |
| `npm run test:paris-zoom -- --live` | Prises de référence des deux pages publiées avec Chromium, au zoom maximal |
| `npm run test:paris-zoom` | Reprise locale aux mêmes instants et création de `dist/paris-zoom/index.html` si les références sont disponibles |
| `npm run test:cache` | Réouverture du balcon sans réseau et reprise de la connexion |

Pour examiner une conversation devant le fournil et les gestes de deux amis en marche, ajouter `--motion` aux deux prises de référence et locale (`npm run test:paris-zoom -- --live --motion` puis `npm run test:paris-zoom -- --motion`). Chaque séquence contient 40 poses du moteur espacées de 80 ms. Le curseur de lecture permet de comparer un même geste image par image.

Le site intégré utilise les modules ES publiés et les workers de chaque rue. Les fichiers autonomes embarquent les workers avec leurs dépendances. Les modules partagés emploient des imports nommés relatifs et des exports nommés directs pour rester compatibles avec [la construction autonome du Quartier](../le-quartier/scripts/modules.mjs).

La commande commune vérifie les 40 tuiles de détail du Quartier dans les deux résolutions. Le [guide de production](../le-quartier/docs/build.md) décrit le calcul des tuiles dans Blender. Les études et les essais de poses restent dans `le-quartier/`. Les fichiers produits dans les dossiers `dist/` ne sont pas des sources.
