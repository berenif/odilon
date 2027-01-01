# Deux fenêtres sur Paris

Chaque rue conserve sa caméra, son relief, ses commerces et les trajets qui relient ses portes. La rue Laffitte construit ses passants dans le repère du corps. Le Quartier applique des transformations aux articulations des modèles Blender. Les deux vues importent directement les règles de [docs/shared/](../docs/shared/). Ces modules restent indépendants du DOM, de WebGL et des données d’une rue.

## Ajouter ou corriger un geste

1. Décrire le mouvement en mètres et en radians. Utiliser l’identité du personnage pour sa démarche et le jour civil de Paris pour sa tenue. Un dessin supplémentaire ou un retour dans le temps doit donner la même pose.
2. Dans [npc/gait.js](../docs/shared/npc/gait.js), un cycle couvre deux pas. Le côté droit vaut `+1`. Le maillage de la rue Laffitte avance selon Y. Les modèles du Quartier avancent selon X et leur côté gauche vaut `+1`. La conversion se fait à l’entrée de [gait.js](../docs/le-quartier/app/gait.js).
3. Pour saisir un objet, choisir la main libre avant de calculer le coude. [npc/limbs.js](../docs/shared/npc/limbs.js) traite la portée et la flexion. Le point fixe dépend de l’action, par exemple la main sur le guidon ou l’épaule contre le mur.
4. Les deux rues convertissent les précipitations en intensité de 0 à 1 avec [weather.js](../docs/shared/weather.js). Le Quartier conserve aussi les mm/h pour le sol mouillé. [npc/umbrella.js](../docs/shared/npc/umbrella.js) coordonne les achats, la levée de la main et le déploiement des baleines. Chaque modèle fournit les dimensions de sa toile.
5. Ajouter une vérification qui observe les deux vues, comme dans [shared-motion.test.mjs](../tests/shared-motion.test.mjs). [shared-paris.test.mjs](../tests/shared-paris.test.mjs) vérifie que chaque module commun des passants entre dans les deux distributions.

## Construire et vérifier

| Commande à la racine | Résultat |
| --- | --- |
| `npm run dev` | Aperçu des pages depuis `docs/` |
| `npm test` | Tests des deux simulations, des personnages et des liens |
| `npm run build` | Fichiers autonomes et contrôle des ressources du Quartier |
| `npm run test:paris-pages` | Avec Chromium, comparaison d’une averse sur le site commun, le site exporté et le fichier local, puis vérification du retour au balcon |
| `node tests/paris-pages.mjs --live` | Vérification des deux pages publiées, des personnages et des coins du décor au zoom maximal dans les deux résolutions |
| `npm run test:cache` | Réouverture du balcon sans réseau et reprise de la connexion |

Le site intégré utilise les modules ES publiés et les workers de chaque rue. Les fichiers autonomes embarquent les workers avec leurs dépendances. Les modules partagés emploient des imports nommés relatifs et des exports nommés directs pour rester compatibles avec [la construction autonome du Quartier](../le-quartier/scripts/modules.mjs).

La commande commune vérifie les 40 tuiles de détail du Quartier dans les deux résolutions. Le [guide de production](../le-quartier/docs/build.md) décrit le calcul des tuiles dans Blender. Les études et les essais de poses restent dans `le-quartier/`. Les fichiers produits dans les dossiers `dist/` ne sont pas des sources.
