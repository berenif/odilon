# Odilon · Les mille vies de la rue Laffitte

Plan de réalisation proposé à partir de la révision `edcaf2f`. Les critères ci-dessous restent à vérifier.

**Premier objectif** — Depuis le balcon, reconnaître Élodie sous la pluie, remarquer qu’elle arrive plus tôt et comprendre pourquoi elle ne déjeune plus tous les mercredis avec son frère. La caméra reste fixe. Aucun nom, marqueur ou dialogue obligatoire ne vient expliquer la scène.

## Étapes et conditions de passage

| Étape | Travail à livrer | Vérification avant de poursuivre |
|---|---|---|
| 1 · Référence et distribution | Archiver des carnets anciens, les scènes actuelles et les mesures de fréquentation et de rendu. Produire une édition strictement hors ligne des deux fichiers HTML. | Les deux fichiers démarrent seuls, à froid, sans requête HTTP, même si le navigateur se déclare connecté. Les scènes historiques restent lisibles. |
| 2 · Registre de 50 personnes | Rattacher les 20 voisins et 30 figures familières à des identités stables. Inclure des familles entières et choisir deux adultes compatibles avec Élodie et son frère. | Deux chargements restituent les mêmes identités, liens et foyers. Les 82 autres figures gardent leurs trajets existants. Iris apparaît toujours sous ses conditions d’origine. |
| 3 · Apparence et emploi du temps | Habiller les 50 personnes, programmer leurs sorties et intégrer leurs trajets à la rue. | Chaque personne a au moins 12 tenues compatibles, trois habitudes et un rituel. Comparer les silhouettes depuis le balcon en été, en hiver et sous la pluie. Aucun rendez-vous incompatible. |
| 4 · Histoires et relations | Écrire les 50 parcours, relier les changements de vie aux déplacements et faire évoluer les relations lors des rencontres. | Pour chaque personne, reproduire trois étapes visibles et forcer les deux issues en test. Rejouer une absence de plusieurs mois sans inventer de souvenirs de rencontre. |
| 5 · Carnets et validation du pilote | Livrer G → Les voisins et la recherche dans Voisins.html pour le groupe pilote. Simuler cinq ans et tester la reconnaissance en conditions réelles. | Les scènes témoins ci-dessous passent, sans révélation prématurée. Une personne découvrant les scènes peut reconnaître Élodie et décrire ce qui a changé avant d’ouvrir le carnet. |
| 6 · Extension progressive | Atteindre 200 portraits écrits individuellement, puis 550, 850, 1 100 et 1 200 personnes. Contrôler chaque lot avec les mêmes tests. | Toute personne active dispose d’une apparition réalisable pendant l’année. Les contrôles de cohérence et de diversité couvrent tous les dossiers. |
| 7 · Livraison | Refaire les mesures sur ordinateur et téléphone, tester les sauvegardes et les deux distributions, documenter les résultats et les limites. | Sur chaque configuration comparable, le temps moyen par image augmente de moins de 10 %. Les tests existants et les nouveaux scénarios passent. |

**Décision à la fin de l’étape 5** — Si les personnes restent difficiles à reconnaître, revoir d’abord la silhouette, les horaires et les gestes. Reporter la production des 150 autres portraits écrits jusqu’à validation de ces indices.

## Scènes témoins du pilote

Utiliser une graine fixe, une date d’origine et des bulletins locaux reproductibles. Conserver pour chaque scène l’heure de Paris, les personnes attendues, le cadrage et les faits que le carnet peut révéler.

| Scène | Ce que montre la rue | Ce que le carnet peut apprendre |
|---|---|---|
| Lundi à 8 h 40 | Élodie longe la galerie avec son portefeuille de cuir. Sous la pluie, elle s’abrite et ajuste ses lunettes. | Première silhouette, tenue, lieu et heure. Son nom reste inconnu. |
| Mercredi à 12 h 15 | Son frère la rejoint. Dans une seconde prise, il manque le rendez-vous et elle repart seule. | Une marche commune si les deux sont visibles. Dans la seconde prise, seule l’attente est observable. La parenté demande davantage de preuves. |
| Vendredi à 18 h 20 | Elle rentre avec des fleurs. Une voiture cache le début du trajet. | Aucune observation pendant l’occultation. Une seule fiche de passage après le dégagement. |
| Commande de restauration | Si la galerie est disponible, Élodie arrive plus tôt et reçoit des caisses. Pendant les travaux, elle change d’adresse. | Le nouveau chapitre dépend des indices observés. La fermeture suit le calendrier existant de la galerie. |
| Retour après une absence | Son frère a retrouvé du travail. Le déjeuner a changé de jour. | Le calendrier a avancé. Le joueur ne reçoit aucune observation rétroactive. |
| Deux habitués de la boulangerie | Un croisement, un service rendu, puis une promenade commune. Rejouer aussi une version où les horaires divergent. | La fréquentation du même lieu ne suffit jamais à établir une rencontre. |

## Contrats de données et sauvegarde

| Objet | Données et invariants |
|---|---|
| `Person` | Identifiant stable, ancienne clé, naissance, histoire, traits, métier et horaires, apparence, habitudes, projets. Calculer l’âge à la date anniversaire à Paris. |
| `Household` | Adresse, membres et intervalles de résidence. Distinguer parenté et cohabitation. Vérifier les âges, les liens réciproques et l’absence de cycles de filiation. |
| `Relationship` | Source, cible, nature, confiance, affection, ressentiment, services et dernière rencontre. Une consultation ne crée aucun lien. |
| `Wardrobe` | Pièces compatibles, palette, signe distinctif et historique récent. Choisir selon météo, activité, métier et tenues précédentes. |
| `LifeEvent` | Clé unique, date, rôles, conditions, conséquences et origine du fait. Appliquer une seule fois les effets sur le foyer, le travail et les habitudes. |
| `DailyPlan` | Jour local, trajets, horaires, destinations, compagnons et solution de repli. Réserver les créneaux de tous les participants ensemble. |
| `Observation` | Personne, passage, instant, lieu, tenue et indices réellement visibles. Séparer cette trace des événements du monde et des souvenirs individuels. |

- Conserver la graine, la date d’origine, les identifiants historiques et le journal `odilon.rue.1/`. Versionner séparément le générateur et le format de stockage. Tester une migration répétée et interrompue sans écraser les données sources.
- Régénérer les données fixes par graine, identifiant et domaine de tirage avec `odilon-hasard.js`. Une nouvelle couleur ne doit jamais changer une carrière. Conserver les anciens générateurs ou figer les identités avant une mise à niveau.
- Enregistrer dans IndexedDB les changements, relations, étapes franchies et découvertes. Prévoir un repli local compact, puis un mode de session signalé si tout stockage est refusé. Tester l’export et la restauration locaux, notamment après déplacement du fichier HTML.
- À la réouverture, reprendre au dernier état validé, traiter les échéances dans l’ordre et reconstruire la journée. Comparer à une simulation continue sans témoin. Aucun calcul de rattrapage ne remplit le carnet du joueur.

## Intégration dans Odilon

**Vie sociale.** Adapter en JavaScript les [rôles et conditions](https://github.com/ShiJbey/neighborly/blob/1303cee0b8c404b1e3cf439e5c1a4b74d5e4ffe3/src/neighborly/life_event.py#L288-L331), les [relations orientées](https://github.com/ShiJbey/neighborly/blob/1303cee0b8c404b1e3cf439e5c1a4b74d5e4ffe3/src/neighborly/helpers/relationship.py#L18-L71) et les [lieux partagés](https://github.com/ShiJbey/neighborly/blob/1303cee0b8c404b1e3cf439e5c1a4b74d5e4ffe3/src/neighborly/systems.py#L838-L889) de Neighborly. Conserver la [licence MIT](https://github.com/ShiJbey/neighborly/blob/1303cee0b8c404b1e3cf439e5c1a4b74d5e4ffe3/LICENSE) pour toute reprise substantielle. Aucune dépendance Python ou IA à l’exécution.

- Indexer les habitués par lieu et plage horaire. Proposer des rencontres selon leurs habitudes, puis vérifier leur présence dans `odilon-cercle.js`. Étendre `odilon-souvenirs.js` aux liens orientés des figures familières. Autoriser des semaines sans changement majeur.
- Réserver à `odilon-annees.js` et au calendrier parisien les anniversaires, changements d’école, autonomie, emplois, foyers, retraites et départs. Conserver les histoires existantes et leurs conditions en priorité. Chaque changement doit modifier un trajet, un horaire, un geste, une tenue ou un compagnon.
- Dans `odilon-routines.js` et `odilon-departs.js`, mettre en cache le jour et indexer les départs par minute. Remplacer la majorité des occasions anonymes à volume comparable. Garder les scènes établies prioritaires. Limiter la simulation fine aux personnes proches et réutiliser géométries et tampons.
- Dans `odilon-passants.js` et `odilon-visage.js`, varier coupes, coiffures, accessoires, proportions et démarche. Préserver un signe distinctif à travers les saisons et adapter progressivement l’allure à l’âge.
- Dans `odilon-rue.js`, mesurer la visibilité après rendu avec le tampon de profondeur de `odilon-relief.js`. Vérifier le cadrage réel, la durée de visibilité et l’état de la page. Éviter les doublons en pause, en mouvement réduit et lors des échanges avec le worker.
- Dans le carnet personnel, révéler successivement silhouette, nom et habitudes, activité partagée, chapitre, puis âge exact et histoire. Ajouter recherche, tenues, dernière observation, chronologie, arbre familial, relations et souvenirs illustrés. Dans `atelier/voisins/`, donner accès aux dossiers complets, horaires et scènes reproductibles sans lire ni modifier les découvertes du joueur.

## Production des 1 200 biographies

| Groupe | Effectif | Travail éditorial |
|---|---:|---|
| Personnages principaux | 20 | Prolonger les récits existants sur plusieurs années |
| Voisins récurrents | 180 | Écrire chaque biographie et chaque parcours individuellement |
| Habitants et familles | 350 | Relier foyers, écoles, générations et déménagements |
| Travailleurs et clientèle | 300 | Relier horaires, commerces, métiers et collègues |
| Visiteurs réguliers | 250 | Motiver les retours et les absences |
| Visiteurs occasionnels | 100 | Prévoir des passages rares et des circonstances changeantes |

Répartir les 112 figures historiques dans ces effectifs une seule fois. Préserver les clés des voyageurs dont le séjour varie. Convention proposée pour Iris et les naissances futures — partir de 1 200 identités de base, activer les arrivées conditionnelles à la date prévue et ajuster les prochaines arrivées ordinaires au fil des départs pour maintenir la cible. Archiver les anciens identifiants sans les réattribuer. Distinguer le nombre de dossiers et la population active.

Pour les 1 000 biographies générées, écrire 60 familles narratives en français avec variantes liées à l’âge, au métier et aux relations. Valider chaque récit après retrait des noms, lieux, dates et autres identifiants. Rejeter les doublons, signaler les textes trop proches et relire les cas ambigus. Vérifier pour chacun deux liens significatifs au minimum, une enfance, une expérience formatrice, une préoccupation, une ambition et deux issues ayant des effets distincts.

## Protocole de livraison

1. **Régression.** Exécuter `npm test`, `npm run test:voisins`, `npm run test:browser`, `npm run test:cache`, `npm run test:rue`, `npm run test:continuite` et `npm run test:qualite`. Vérifier les prises existantes, la corneille, la caméra fixe, le son et le mouvement réduit.
2. **Calendrier.** Couvrir cinq années incluant le 29 février, les deux changements d’heure, congés, fêtes et saisons. Comparer plusieurs graines, rechargements et longues absences. Contrôler les départs par minute et rejouer les cas limites de visibilité, y compris les personnages conditionnels après activation.
3. **Charge.** Lancer `npm run test:charge` avant et après sur les mêmes appareils, avec graine, heure, météo, résolution et qualité identiques. Répéter trois fois par configuration, comparer les médianes des temps moyens et publier aussi le 95e centile, la mémoire, le démarrage et le rattrapage. Comparer la densité par heure. Distinguer téléphone réel et émulation.
4. **Hors ligne.** Construire avec `npm run offline` et `npm run voisins`. Dans l’édition autonome, désactiver la station distante dès l’initialisation, même avec un ancien réglage, utiliser la météo locale et imposer `connect-src 'none'`. Intercepter les tentatives réseau au démarrage, après reprise et lors du renouvellement météo. Vérifier séparément le site installé et son service worker après mise en cache.
