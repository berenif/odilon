# Examiner le balcon

Le [carnet d’essais](https://berenif.github.io/odilon/controle/) fonctionne à part du [balcon](https://berenif.github.io/odilon/). Il reprend sa caméra, ses cartes de lumière, ses voyageurs et sa corneille. Il n’ouvre ni le carnet de visites ni les réglages enregistrés. Pour en faire une copie autonome, lancer `npm run controle` et ouvrir `dist/controle/Controle.html`. Sur téléphone, le lien HTTPS permet de l’utiliser sans gestionnaire de fichiers.

## Comparer les toits autour de Notre-Dame-de-Lorette

Lancer `npm run test:heures -- --pilote`. Par défaut, les prises vont dans `dist/pilote/apres/`. Pour conserver une série témoin, définir `ODILON_RESULTATS` avec un autre dossier terminé par une barre oblique. `ODILON_SITE` permet de viser une copie complète de `docs/`. Les deux chemins partent de la racine du projet.

Le navigateur dessine deux fois chaque vue en Ultra à densité 1 et vérifie que les PNG sont identiques. Les dix vues couvrent le ciel couvert, le soleil rasant, la pluie, le crépuscule et la nuit en 1 600 × 900 et 390 × 844. Les recadrages suivent les repères de `blender/architecture/controle.py`. Dans `prises.json`, une zone nulle signale un sujet hors champ. La lucarne de droite disparaît en portrait. Conserver cette ouverture pour comparer les versions.

La [Ville de Paris](https://www.paris.fr/pages/les-travaux-se-poursuivent-a-notre-dame-de-lorette-30750) documente la fin de la restauration des quatre façades et du clocher en décembre 2026. La photographie de la façade principale permet de comparer le fronton et les colonnes. Elle ne donne pas une mesure de la couleur de la pierre depuis le balcon. Sur la prise couverte, contrôler séparément la corniche du clocher et le relief du fronton, en partie masqué par les immeubles voisins. Garder la photographie de 2010 pour le cadrage.

## Deux minutes sur l’appareil

Relever le modèle de l’appareil, le navigateur, la version du système, l’orientation, l’alimentation et la température de départ. Conserver cette orientation, la page au premier plan et les mêmes applications ouvertes. Lancer **Standard**, exporter les mesures, laisser l’appareil retrouver son état thermique de départ puis recommencer en **Ultra**. Pour comparer à froid, recharger entièrement la page entre deux passages. Si possible, inverser ensuite l’ordre.

La rue se situe à Paris, le lundi 19 octobre 2026 à 19 h 18. Le bulletin de pluie et la fréquentation sont fixes pour chaque essai. Les départs ont lieu après 4, 28, 52, 76 et 100 secondes. Les retours commencent huit secondes plus tard. Suivre la remontée des ailes, la silhouette sur les toits et les traînées des feux sur la chaussée. Noter les arrêts visibles et leur seconde. Les battements du modèle et la marche des passants conservent leur horloge lorsque la cadence de dessin baisse.

| Réglage | Quand le dessin prend du retard | Quand l’appareil retrouve de la marge |
| --- | --- | --- |
| Standard | Les détails des ombres de contact et des reflets lointains se fondent progressivement. Ensuite, le nombre de prises pendant un battement, le plumage et le mouvement du rideau peuvent s’alléger. | Les détails lointains reviennent en 1,8 s après une période stable. Le retour au plumage détaillé tient compte du coût de dessin de l’oiseau. |
| Ultra | Le calcul conserve les contours de toit, les ombres, les reflets et le plumage détaillés. Il peut demander davantage de mémoire et allonger les intervalles entre les images. | Aucun changement de niveau lié à la charge. |

Les deux modes utilisent le même soleil, la même brume, la même architecture, les mêmes trajectoires et le même comportement. Le budget de pixels de l’image finale est plafonné à 3,55 millions en Standard et 8,3 millions en Ultra, pour les tailles courantes. Les deux modes gardent tout le champ. La densité d’écran peut limiter la différence. Sans choix explicite de Standard, le balcon s’ouvre en Ultra. Le réglage des mouvements réduits garde sa propre valeur.

**Tester la reprise** fait une autre prise, de 18 s. Pendant le départ, elle choisit Ultra, demande une perte du contexte WebGL du balcon d’essai, puis sa restauration. Elle revient en Standard au retour de l’oiseau. Cette manipulation dépend de l’extension `WEBGL_lose_context`. Elle ne coupe pas le matériel du téléphone. Sur le balcon, **Réglages** indique le secours Canvas 2D et conserve le choix. Si WebGL a été refusé dès l’ouverture, le changement de qualité et le retour dans l’onglet donnent une nouvelle occasion de l’obtenir.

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

## Horloge solaire des deux journées

Le [tableau 2026 de l’IMCCE, Observatoire de Paris](https://promenade.imcce.fr/fr/pages6/852.html) exprime le passage au méridien au dixième de minute et le crépuscule civil à la minute, en temps universel. Le contrôle utilise le centre du Soleil à −6° pour les deux limites du crépuscule civil. Le balcon définit le lever et le coucher par la hauteur −0,833° du centre, avec le bord supérieur et une réfraction usuelle. Les [conventions de lever et de coucher](https://promenade.imcce.fr/fr/pages3/367.html) changent légèrement les horaires. La durée du jour est confrontée aux tables de Time and Date pour Paris en [juin](https://www.timeanddate.com/sun/france/paris?month=06) et [décembre](https://www.timeanddate.com/sun/france/paris?month=12).

| Jour de 2026 | Midi solaire du balcon, heure de Paris | Écart au passage publié | Hauteur calculée | Écart de durée du jour |
|---|---|---|---|---|
| 21 juin | 13 h 52 min 29 s | −1,4 s | 64,57° | +15,5 s |
| 21 décembre | 12 h 48 min 44 s | +1,6 s | 17,69° | −9,3 s |

Les quatre limites de crépuscule civil sont à moins d’une minute des horaires tabulés. Les écarts indiquent l’accord entre calcul et tables arrondies. La brume, la couverture nuageuse, le rayonnement et l’allumage réel des monuments demandent des observations distinctes.

## Bulletin actuel et rayonnement passé

Le carnet interroge Open-Meteo uniquement à la demande. **Lire le bulletin du toit** utilise la même station, les mêmes contrôles de date et d’unités et la même adresse fixe que le jeu. Une réponse manquante ou trop ancienne ne produit aucun relevé en direct. La page du jeu conserve son mécanisme de transition entre bulletin récent, dernière estimation disponible et simulation locale.

Le 30 décembre 2026 à 10 h à Paris (09 h UTC), [Météo-France à Paris-Montsouris, via MeteObs](https://meteobs.fr/station.php?id=75114001), indiquait 9,4 °C, 95 % d’humidité et 0,2 mm de pluie sur l’heure écoulée. Sans bulletin ni cache, la simulation locale donnait au même instant 5,2 °C, 76,8 % et 0,4 mm. La pluie simulée est intégrée par pas de dix secondes sur l’heure précédente. Cette station distante de 5,5 km permet d’illustrer les limites du mode hors ligne. Elle ne permet pas de vérifier la réception du bulletin du toit ni le rayonnement.

À 14 h à Paris le même jour (13 h UTC), le [METAR de Paris-Le Bourget](https://map.aerobreak.com/aerodrome-LFPB.html?ct=basesulm%7Caerodromes&d=1795819474&jumpfrom=LFPT&lg=2.0338888888889&lt=49.092222222222&z=12) signalait un ciel couvert, une faible pluie et 9 km de visibilité. Sans bulletin, le balcon donnait à la même seconde un ciel couvert et de la pluie, avec une visibilité de 3,21 km. L’aéroport et le toit occupent des sites différents. Ce rapprochement ne fixe aucun paramètre du balcon.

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
| `npm run test:reflets` | 3 000 paires d’images du seul film d’eau. Les deux modes suivent la même rue pendant cinq départs et cinq retours, sans compression vidéo. |
| `npm run test:nuages` | Même nuage sur les toits, la pierre et le plumage dans les deux moteurs. Profils de pénombre et huit détails sans perte. |
| `npm run test:gestes` | Perché, en marche, en saut, en vol et absent. Ajouter `-- --canvas` pour le secours ou `-- --film` pour un tirage silencieux à 25 i/s avec FFmpeg. |
| `npm run test:gestes -- --pointe` | Deux minutes de pluie en plan fixe dans chaque format, avec les cinq départs et les cinq retours de l’essai de charge. Ajouter `--bureau` ou `--mobile` pour une seule taille. |
| `npm run test:qualite -- --vues` | Choix, tampons, conservation du carnet, perte et retour de WebGL, ouverture sans accélération. |
| `npm run test:controle` | Liens manuels, gestion des erreurs, reprise et export du carnet d’essais. |
| `npm run test:charge -- --bascule` | Même instant du départ avant et après chaque changement de mode et de moteur. |
| `npm run test:charge -- --reprises` | Cinq changements vers Ultra au départ, pertes et retours du contexte WebGL, puis cinq passages en Standard pendant le vol de retour. Deux minutes par format, séparées des mesures de cadence de chaque mode. |
| `npm run test:charge` | Quatre passages de deux minutes dans Chromium. Sur Linux, la somme des mémoires proportionnelles des processus du navigateur est échantillonnée toutes les 2,5 s. |
| `npm run test:browser -- --chromium --observe` | Commandes tactiles, son, raccourcis et deux minutes d’observation autonome, suivies de visites à différentes dates. |
| `npm run test:lumiere -- --quick --vues` | Bulletin simulé, coupure, rétablissement, météo locale, deux changements d’heure et études en continu. |

Les 96 prises horaires gardent une température de 14 °C, une humidité de 59 %, 22 % de nuages dont 11 % bas, une visibilité de 28,5 km, un vent de 3,1 m/s, des surfaces sèches et la même pose. La position solaire, les flux calculés pour cette atmosphère et les horaires civils suivent chaque date. La circulation est observée à la seconde 51. Les quatre témoins de jour, sous les nuages, au crépuscule pluvieux et de nuit sont à part.

Le test des nuages compare séparément deux instants du vent simulé à position solaire constante. Le 21 juin à 8 h 36, la lumière directe atteint l’appui de la fenêtre et le toit en zinc. À midi solaire elle éclaire le pilier de droite, tandis que l’oiseau reçoit la lumière réfléchie. Sur chaque profil vertical, les six premières et les six dernières lignes servent de références. Le contraste rapporte l’écart entre les deux moyennes à la plus grande. La largeur de transition mesure la distance entre 10 % et 90 % de cet écart, en pixels de l’image finale. Elle comprend l’inclinaison du bord. Comparer les deux états du même endroit. Les valeurs et les coordonnées se trouvent dans `dist/lumiere/controle-nuages.json`.

Dans les deux formats, `test:heures` reprend aussi les quatre témoins à la même seconde en Standard et Ultra. Sur un écran de densité 1, le PNG en Standard doit retrouver exactement le PNG Ultra dès le départ et après récupération. Entre les deux, le test donne au contrôleur 13 puis 6 intervalles de 50 ms, avec 42 ms de dessin dont 14 pour l’oiseau. Les fichiers `niveaux/fond-*` et `niveaux/plumage-*` montrent les deux étapes. La reprise utilise 210 intervalles à 60 Hz. Ces durées sont imposées pour isoler les détails qui changent. Les mesures de cadence réelles sont dans `charge/`.

Le fichier `niveaux.json` donne le nombre de pixels différents, l’écart maximal sur un canal (0 à 255) et le rectangle qui les contient. Ses deux dernières coordonnées sont les premières colonnes et lignes exclues. Dans l’album, la troisième vignette multiplie l’écart maximal de chaque pixel par 16 pour aider à le repérer. Les deux autres vignettes gardent les couleurs du rendu, sans perte.

Les films des solstices reprennent les mêmes conditions à raison d’une minute par image. Chaque séquence dure 57,6 secondes à 25 images par seconde. Le fichier JSON associé conserve les mesures des 1 440 vues et l’empreinte SHA-256 du PNG avant compression à chaque heure entière. La pose d’Odilon et la seconde de la rue restent fixes pour distinguer l’évolution de la lumière. La densité des déplacements suit l’horaire.

Le relevé `rooms` compte les circuits intérieurs dont l’intensité simulée dépasse 0,1 à cet instant. `homeCircuits` dénombre les 669 identifiants distincts inscrits dans la carte de la ville, hors fond diffus. Les deux tailles mesurent le panorama entier. Une lampe peut éclairer plusieurs carreaux et les petites fenêtres peuvent sortir du recadrage.

Après les prises horaires, les gestes, la continuité, les nuages et les essais de charge et de reprise, `npm run bilan` assemble les vues et les mesures dans `dist/controle/Review.html`. Ce document permet de parcourir les 96 vues horaires en dehors du jeu. Une fois les deux films de mouvement produits, `npm run bilan -- --films` intègre aussi l’envol et le détail de la rue. Le graphique `FrameTimes.svg` indique les ralentissements et les passages hauts des ailes manqués. Vérifier l’album avec `npm run test:bilan` et ajouter `-- --films` pour tester la lecture. Les essais placent les mesures sous `dist/controle/` ou `dist/lumiere/`.

Après les 96 vues, la continuité et les quatre films des solstices, lancer `npm run bilan:solstices`. La comparaison vérifie les dates des 5 760 images et l’identité des 96 prises horaires avant compression. `Solstices.html` contient les quatre vidéos. `Compare.html` lit les MP4 du dossier voisin `solstices/`. Dans les deux cas, mettre en pause pour recaler exactement les deux lecteurs à la même minute. La touche Maj avec une flèche horizontale déplace le curseur d’une heure hors des champs de saisie. `npm run test:bilan -- --solstices` vérifie les deux versions de cette comparaison dans Chromium.

Les films `Pluie-1600x900.mp4` et `Pluie-390x844.mp4` donnent les deux minutes de référence en Ultra à 25 images par seconde. Chaque tirage suit le même exercice que `test:charge`. Sa durée de calcul dépend de la machine. Pour mesurer les ralentissements, utiliser les fichiers de charge horodatés. Exécuter les tirages vidéo séparément des mesures de performance.

Les deux films, les essais de charge et le contrôle des reflets utilisent [le quartier du carnet](rue-laffitte.md), avec la graine 71129. L’horloge avance depuis 17 h 18 UTC, soit 19 h 18 à Paris. Le bulletin simulé de 19 h 08 couvre aussi les trajets commencés avant l’ouverture. Les feux changent neuf fois en deux minutes, le premier à 25 s et le dernier à 111 s. Le cycle court de l’atelier reste disponible pour les études de lumière et la scène Blender.

L’album vérifie les changements de feux dans les quatre mesures de charge et écrit `Signals.json`. Le délai de chaque feu est mesuré depuis sa commutation prévue jusqu’au premier dessin de son nouvel état. Une fois les deux films de pluie calculés, `npm run bilan -- --films --pointe` vérifie également les feux, les instants de la rue et les effectifs des véhicules, passants et deux-roues des 3 000 paires d’images.

Cette dernière commande crée aussi `Rain.html` autonome et `Flight.html` à ouvrir à côté des deux films `Pluie-*.mp4`. Les deux vues présentent les poses détaillées à 25 images/s. Les graphiques proviennent des quatre mesures en temps réel. Choisir un pic pour retrouver sa pose de référence ou parcourir les battements manqués. Les flèches déplacent la lecture d’une image, Maj et une flèche d’une seconde. Pour vérifier les deux pages, lancer `npm run test:bilan -- --pointe`. Si les pages légères sont servies en HTTP, le serveur doit prendre en charge les requêtes de plage pour que les films puissent se recaler à la demande.

Dans `Reflets.json`, la contribution du film d’eau est lue sur fond noir juste avant la superposition des véhicules et des halos. Les statistiques portent sur les 256 × 352 pixels du rectangle de rue. `step` mesure la plus grande variation de luminance moyenne, `mae` le plus grand écart absolu moyen entre deux images consécutives, et `hot` le nombre maximal de pixels dont les écarts additionnés des trois canaux dépassent 96. `between` compare les deux réglages au même instant. Pendant 2,8 s à chaque départ et retour, le test donne au contrôleur 36 ms de travail par intervalle de 40 ms, puis 11 ms par intervalle de 20 ms. Les retards réels de la machine sont mesurés à part.

Le relevé `headlights` de `npm run test:rue` suit les phares de la voiture qui traverse de droite à gauche entre 33,12 et 33,68 secondes. Le disque de mesure de huit pixels de rayon accompagne l’avant de la voiture. On y additionne, sur le calque de rue, les excédents de luminance au-delà de 95 sur 255. Le test vérifie l’absence d’extinction brève et les écarts d’une image à la suivante. L’angle de vue laisse les phares en partie derrière la carrosserie.

Un navigateur qui interdit `file:` peut exécuter `test:browser`, `test:lumiere`, `test:voisins` et `node tests/rue-horloge.mjs` avec l’option supplémentaire `--https`. Celle-ci sert les mêmes octets autonomes depuis une origine de test isolée. `ODILON_SITE` accepte le répertoire extrait d’une publication, avec barre oblique finale. La taille téléphone dans Chromium est une émulation. Il reste nécessaire d’observer la fluidité et la mémoire sur un appareil physique.
