# Examiner le balcon

Le [carnet d’essais](https://berenif.github.io/odilon/controle/) fonctionne à part du [balcon](https://berenif.github.io/odilon/). Il reprend sa caméra, ses cartes de lumière, ses voyageurs et sa corneille. Il n’ouvre ni le carnet de visites ni les réglages enregistrés. Pour en faire une copie autonome, lancer `npm run controle` et ouvrir `dist/controle/Controle.html`. Sur téléphone, le lien HTTPS permet de l’utiliser sans gestionnaire de fichiers.

## Deux minutes sur l’appareil

Relever le modèle de l’appareil, le navigateur, la version du système, l’orientation, l’alimentation et la température de départ. Conserver cette orientation, la page au premier plan et les mêmes applications ouvertes. Lancer **Auto**, exporter les mesures, laisser l’appareil retrouver son état thermique de départ puis recommencer en **Ultra**. Pour comparer à froid, recharger entièrement la page entre deux passages. Si possible, inverser ensuite l’ordre.

La rue se situe à Paris, le lundi 19 octobre 2026 à 19 h 18. Le bulletin de pluie et la fréquentation sont fixes pour chaque essai. Les départs ont lieu après 4, 28, 52, 76 et 100 secondes. Les retours commencent huit secondes plus tard. Suivre la remontée des ailes, la silhouette sur les toits et les traînées des feux sur la chaussée. Noter les arrêts visibles et leur seconde. Les battements du modèle et la marche des passants conservent leur horloge lorsque la cadence de dessin baisse.

| Réglage | Quand le dessin prend du retard | Quand l’appareil retrouve de la marge |
| --- | --- | --- |
| Auto | Les détails des ombres de contact et des reflets lointains se fondent progressivement. Ensuite, le nombre de prises pendant un battement, le plumage et le mouvement du rideau peuvent s’alléger. | Les détails lointains reviennent en 1,8 s après une période stable. Le retour au plumage détaillé tient compte du coût de dessin de l’oiseau. |
| Ultra | Le calcul conserve les contours de toit, les ombres, les reflets et le plumage détaillés. Il peut demander davantage de mémoire et allonger les intervalles entre les images. | Aucun changement de niveau lié à la charge. |

Les deux modes utilisent le même soleil, la même brume, la même architecture, les mêmes trajectoires et le même comportement. Le budget de pixels de l’image finale est plafonné à 3,55 millions en Auto et 8,3 millions en Ultra, pour les tailles courantes. Les deux modes gardent tout le champ. La densité d’écran peut limiter la différence. Un ancien carnet sans préférence s’ouvre en Auto. Le réglage des mouvements réduits garde sa propre valeur.

**Tester la reprise** fait une autre prise, de 18 s. Pendant le départ, elle choisit Ultra, demande une perte du contexte WebGL du balcon d’essai, puis sa restauration. Elle revient en Auto au retour de l’oiseau. Cette manipulation dépend de l’extension `WEBGL_lose_context`. Elle ne coupe pas le matériel du téléphone. Sur le balcon, **Réglages** indique le secours Canvas 2D et conserve le choix. Si WebGL a été refusé dès l’ouverture, le changement de qualité et le retour dans l’onglet donnent une nouvelle occasion de l’obtenir.

Les fichiers JSON exportés restent sur l’appareil. `initial.load` mesure la préparation du moteur jusqu’aux deux premiers rappels de dessin après la vue initiale. Il exclut le téléchargement préalable de la page. `initial.navigation` inclut le temps éventuel passé à choisir un bouton. Pour la mémoire, `maxHeap` est le maximum des relevés du tas JavaScript, si le navigateur les fournit. La mesure de mémoire totale sur téléphone nécessite un outil système. Les intervalles `wall` en millisecondes vont du début d’un dessin au début du suivant. `draw` couvre le travail synchrone. Les intervalles supérieurs à 100 et 250 ms sont comptés séparément. `missedAt` indique les sommets d’aile dans le champ sans pose haute dessinée, d’après un parcours de référence échantillonné à 100 Hz. Ce proxy ne mesure ni les images effectivement présentées par la dalle ni la perception humaine.

La cadence d’ensemble et celle des passants sont mesurées séparément. `summary.street` donne les intervalles réels entre deux instants distincts dessinés dans la rue. Un nouveau dessin des ailes devant la même rue ne compte pas comme un nouveau passage. `summary.lag` indique l’ancienneté, en millisecondes, de la pose des véhicules par rapport à l’horloge de la prise.

## Regarder Paris à la même heure

Afficher l’heure dans **Réglages → Météo à Paris**. La source et l’ancienneté du bulletin comptent autant que l’heure. Garder la fenêtre visible. Dans leurs lecteurs d’origine, ouvrir [tour Eiffel et Invalides](https://www.skylinewebcams.com/fr/webcam/france/ile-de-france/paris/tour-eiffel.html) et [Sacré-Cœur de Montmartre](https://www.skylinewebcams.com/fr/webcam/france/ile-de-france/paris/le-sacre-coeur-de-montmartre.html). Relever la date et l’heure de Paris dans chaque vue et signaler tout retard visible.

- Pour le ciel, estimer la part de nuages et la distance à laquelle les bâtiments se confondent avec l’horizon.
- Comparer la largeur des bords d’ombre sur une même façade avant et après le passage d’un nuage.
- Autour du coucher, relever dans chaque vue l’instant où l’éclairage du dôme devient perceptible puis stable. Les horaires du balcon sont une proposition d’animation.
- La direction de visée et l’exposition automatique diffèrent. Aucune valeur de luminosité du lecteur ne règle directement la rue Laffitte.

Dans **Comparer les trois vues à la main**, le bouton **Marquer cet instant** fixe la date, la seconde UTC et l’heure de Paris communes au relevé. Reporter séparément les heures affichées, la couverture du ciel visible, la brume, les ombres et l’état du dôme. Laisser vides les éléments hors champ ou indécidables. Ajouter un relevé avant l’allumage, un au premier signe de lumière et un autre une fois l’éclairage établi. Exporter le JSON avant de quitter la page. Aucun relevé manuel ne déclenche de connexion ou de modification du jeu.

Ces liens sont destinés à une personne. Les [conditions de Skyline](https://www.skylinewebcams.com/en/terms-of-use.html) réservent l’extraction automatisée à une autorisation écrite. Vérifier les conditions du fournisseur d’origine avant tout recours à une autre caméra. Aucun lecteur, flux, cliché de webcam ou outil de capture de ces pages ne fait partie du balcon ou des essais.

## Bulletin actuel et rayonnement passé

Le carnet interroge Open-Meteo uniquement à la demande. **Lire le bulletin du toit** utilise la même station, les mêmes contrôles de date et d’unités et la même adresse fixe que le jeu. Une réponse manquante ou trop ancienne ne produit aucun relevé en direct. La page du jeu conserve son mécanisme de transition entre bulletin récent, dernière estimation disponible et simulation locale.

**Comparer les archives** interroge les [prévisions passées](https://open-meteo.com/en/docs/historical-forecast-api) et le [produit satellitaire DWD SIS v4 issu de MTG](https://open-meteo.com/en/docs/satellite-radiation-api) aux coordonnées 48,870943° N et 2,336815° E. D’après Open-Meteo, la maille DWD est d’environ 2,5 km, avec un pas de dix minutes et environ vingt minutes de retard. Cette comparaison porte sur avril 2026 et ne pilote jamais l’exposition en cours.

Chaque point associe les flux instantanés à la même seconde UTC. Le rayonnement direct normal et le diffus horizontal restent séparés, en W/m². Le premier épisode d’au moins trois relevés horaires consécutifs avec soleil à 20° ou plus est retenu pour chaque classe de couverture nuageuse, au plus 15 % ou au moins 90 %. Le modèle du balcon reçoit le bulletin de prévision correspondant. Les valeurs absentes, hors plage ou décalées sont écartées. Le biais signé vaut balcon moins satellite. L’export donne la moyenne, le biais, l’erreur absolue moyenne et la racine de l’erreur quadratique moyenne pour chaque premier épisode et pour tous les épisodes admissibles. Cette comparaison de deux estimations atmosphériques ne mesure pas l’éclairement d’un trottoir au pied des immeubles.

En ligne de commande, avec Node 24, `npm run controle:paris` lance les deux vérifications séparément. Les sorties validées sont placées dans `dist/controle/paris/`. Pour comparer des téléchargements existants, y déposer les deux réponses JSON sous les noms `prevision.json` et `satellite.json`, puis lancer `npm run controle:paris -- --fichiers`. Les [adresses](../docs/controle/paris.js) indiquent les variables attendues. Sources des données interrogées © Open-Meteo, DWD et EUMETSAT, via Open-Meteo sous [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Les rapprochements et résumés sont réalisés localement.

## Refaire les prises sans service extérieur

Après `npm ci` et `npx playwright install chromium`, lancer les essais de charge seuls, sans autre rendu lourd.

| Commande | Contrôle |
| --- | --- |
| `npm run test:heures` | 24 heures civiles du 21 juin puis du 21 décembre 2026, à 1 600 × 900 et 390 × 844, avec les quatre planches et les PNG en taille réelle. |
| `npm run test:heures -- --film` | Avec FFmpeg, une image par minute de Paris dans `dist/controle/solstices/`. Ajouter `--bureau` ou `--mobile` pour une taille, `--juin` ou `--decembre` pour une date. |
| `npm run test:continuite` | Échantillons du même capteur toutes les 30 s autour du lever et du coucher, côté éclairé, pierre du dôme, zones masquées, humidité après une averse. |
| `npm run test:traversees` | 3 000 images du rectangle de rue, feux et variations de luminosité à 25 i/s. Ajouter `-- --film` pour enregistrer le détail du capteur avec FFmpeg. |
| `npm run test:nuages` | Même nuage sur les toits, la pierre et le plumage dans les deux moteurs. |
| `npm run test:gestes` | Perché, en marche, en saut, en vol et absent. Ajouter `-- --canvas` pour le secours ou `-- --film` pour un tirage silencieux à 25 i/s avec FFmpeg. |
| `npm run test:qualite -- --vues` | Choix, tampons, conservation du carnet, perte et retour de WebGL, ouverture sans accélération. |
| `npm run test:controle` | Liens manuels, gestion des erreurs, reprise et export du carnet d’essais. |
| `npm run test:charge -- --bascule` | Même instant du départ avant et après chaque changement de mode et de moteur. |
| `npm run test:charge` | Quatre passages de deux minutes dans Chromium. Sur Linux, la somme des mémoires proportionnelles des processus du navigateur est échantillonnée toutes les 2,5 s. |
| `npm run test:browser -- --chromium --observe` | Commandes tactiles, son, raccourcis et deux minutes d’observation autonome, suivies de visites à différentes dates. |
| `npm run test:lumiere -- --quick --vues` | Bulletin simulé, coupure, rétablissement, météo locale, deux changements d’heure et études en continu. |

Les 96 prises horaires gardent une température de 14 °C, une humidité de 59 %, 22 % de nuages dont 11 % bas, une visibilité de 28,5 km, un vent de 3,1 m/s, des surfaces sèches et la même pose. La position solaire, les flux calculés pour cette atmosphère et les horaires civils suivent chaque date. La circulation est observée à la seconde 51. Les quatre témoins de jour, sous les nuages, au crépuscule pluvieux et de nuit sont à part.

Les films des solstices reprennent les mêmes conditions à raison d’une minute par image. Chaque séquence dure 57,6 secondes à 25 images par seconde. Le fichier JSON associé conserve les mesures des 1 440 vues et l’empreinte SHA-256 du PNG avant compression à chaque heure entière. La pose d’Odilon et la seconde de la rue restent fixes pour distinguer l’évolution de la lumière. La densité des déplacements suit l’horaire.

Après les prises horaires, les gestes, la continuité et les deux essais de charge, `npm run bilan` assemble les vues et les mesures dans `dist/controle/Review.html`. Ce document permet de parcourir les 96 vues horaires en dehors du jeu. Une fois les deux films de mouvement produits, `npm run bilan -- --films` intègre aussi l’envol et le détail de la rue. Les essais placent les mesures sous `dist/controle/` ou `dist/lumiere/`.

Un navigateur qui interdit `file:` peut exécuter `test:browser` et `test:lumiere` avec l’option supplémentaire `--https`. Celle-ci sert les mêmes octets autonomes depuis une origine de test isolée. `ODILON_SITE` accepte le répertoire extrait d’une publication, avec barre oblique finale. La taille téléphone dans Chromium est une émulation. Il reste nécessaire d’observer la fluidité et la mémoire sur un appareil physique.
