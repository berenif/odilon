# Rue Laffitte · Les voisins

Dans **Odilon.html**, regarder le trottoir à droite du clocher. Le store rayé marque la boulangerie. Sous le même porche, on peut voir quelqu’un partir au travail le matin et rentrer avec un sac de courses le soir. Une livraison peut retarder un rendez-vous. La rue garde l’heure de Paris entre les visites. Aucun repère ne vient désigner un personnage dans la fenêtre.

**Voisins.html** est un carnet d’observation autonome. On peut parcourir onze scènes, choisir l’un des vingt habitants ou suivre les [dix-neuf chroniques](chroniques.md) avec **Au fil des ans**. La réglette permet de reprendre un geste au ralenti. **Toute la rue** conserve le même point de vue et **Écouter** active les bruits de la rue. Les prises utilisent le calendrier de la simulation, avec la graine **71129**, un carnet commencé le 28 avril 2026 à 14 h à Paris et la météo locale simulée. La lumière de chaque prise est celle de sa première image. Cet atelier ne lit ni ne modifie les souvenirs du visiteur.

Dans [**Allures**](allures.md), quatorze prises suivent les pas, les gestes d’attente et les détours à deux. On peut les regarder au quart de la vitesse ou avancer d’un huitième de seconde à la fois.

Dans [**Quartier**](quotidien.md), vingt-six prises relient les passants, les commerces et les étages. Ajouter `#quartier/1` à l’adresse de **Voisins.html** pour commencer par une présentation à trois.

## Qui passe sous la fenêtre ?

Les habitants, les adresses et les horaires sont fictifs. Les six seuils occupent les positions des vitrines de la maquette. La stature et les traits dépendent du carnet. Un accessoire, une posture et une façon de marcher permettent de reconnaître un habitué quand il change de tenue.

| Voisin | Repère | Habitude |
| --- | --- | --- |
| Nora | Boucles noires hautes | Court le matin, plus tard le week-end. Une averse persistante écourte sa course. |
| André | Barbe blanche et lunettes | Retrouve Madeleine devant la vitrine. Si elle tarde, il repart seul. |
| Madeleine | Carré blanc et lunettes | Part de la porte verte. Certains après-midi, elle revient avec du pain. |
| Sam | Barbe noire et épaules larges | Attend son chien au potelet. Le soir, tous deux croisent Mado. |
| Luc | Moustache brune et coupe courte | Arrive bien avant l’ouverture du Four du matin. Le lundi, la boutique reste fermée. |
| Alma | Ondulations cuivrées | Reçoit les cadres à la galerie. Un jeudi de vernissage, elle apporte des fleurs. |
| Samir | Tempes rasées et lunettes | Prépare les deux services de la Table du passage et rentre après la fermeture. |
| Chiara | Chignon gris et lunettes | Descend avec un bouquet et remonte avec du pain. |
| Yan | Mèches noires et lunettes | Les jours de bureau, il déjeune parfois avec Pauline. Le vendredi, elle y va seule. |
| Pauline | Carré brun très net | Fait ses courses en rentrant le jeudi. |
| Abel | Barbe poivre et sel | Rapporte des colis de la cour des ateliers le mercredi. |
| Lila | Queue de cheval noire et lunettes | Suit la semaine scolaire. Le mercredi, elle revient plus tôt. |
| Mado | Boucles blanches | Son chien tire sur la laisse avant qu’elle ne salue Sam. |
| Émile | Moustache rousse et lunettes | Descend chercher du pain depuis la cour. Il finit par attendre Solène. |
| Solène | Carré blond | Emménage quelques jours après le début du carnet. Elle se rend ensuite à l’atelier. |
| Louise | Cheveux ras et lunettes | Transporte parfois un cadre. Le samedi, elle peut sortir déjeuner avec Alma. |
| Félix | Chignon brun et barbe courte | Ralentit pour Rose. Certains soirs, il la rejoint directement dans la cour. |
| Rose | Ondulations blondes et lunettes | Les permanences du mardi et du vendredi la rapprochent de Lila. |
| Marcel | Moustache grise et carrure large | Porte un cadre à la galerie, fait demi-tour et revient les mains libres. |
| Inès | Queue de cheval cuivrée | Livre les provisions du restaurant. La circulation se réorganise pendant son arrêt. |

## Quatre matins au Four du matin

| Date de 2026 | Heure de Paris | Ce qui se voit |
| --- | --- | --- |
| 7 mai | 08 h 13 min 52 s | Les deux clients sortent à quelques secondes d’intervalle et continuent leur chemin. |
| 17 mai | 09 h 40 min 13 s | Solène reconnaît Émile et le salue de la main. |
| 22 mai | 08 h 07 min 45 s | Émile s’arrête. Ils se font face et prennent la parole à tour de rôle. |
| 29 mai | 08 h 12 min 46 s | Ils repartent ensemble. Solène entre chez elle et Émile continue. |

Les [visites prévues à la boulangerie](../docs/odilon-voisins.js) permettent de reconstituer les liens, même si le navigateur est resté fermé. Le modèle compte les périodes de présence commune prévues à l’intérieur, à partir de 42 secondes. Les trois dernières semaines comptent davantage, et une longue absence atténue la familiarité. La mémoire porte sur 49 jours. Les permanences de Lila et Rose suivent le calendrier scolaire fictif du quartier. Les amitiés plus anciennes et le couple de Félix et Rose sont déjà établis.

L’historique intérieur reste une estimation. Un retard sur le trottoir peut faire manquer la rencontre du jour sans réécrire les semaines précédentes. Les habitants ne se mettent en marche ensemble que s’ils se sont effectivement retrouvés. Dans le balcon en direct, le [journal de la rue](../docs/odilon-souvenirs.js) conserve les événements vécus. Il ne contient aucun dialogue.

## Au passage d’un fourgon

Le 22 mai vers 10 h 32, Marcel descend du fourgon. Si l’un des côtés de la porte est dégagé, Alma sort, prend le cadre et rentre. Sinon, il le laisse à l’intérieur. Vers 11 h 12, la livraison d’Inès crée une autre situation. Une voiture ralentit, une autre vérifie son déport et un passant profite de la trouée pour changer de passage. Le fourgon attend le retour de la livreuse et la libération de la voie. Ces décisions se prennent à chaque passage à partir des distances et des gestes visibles.

## Vérifier et reconstruire

Depuis la racine du projet, avec les dépendances et les navigateurs Playwright installés, les commandes suivantes reconstruisent et vérifient les deux fichiers autonomes.

```sh
npm test
npm run test:browser
npm run test:voisins
node tests/rue-horloge.mjs
node tests/atmosphere.mjs
node tests/rue.mjs
node tests/rue-vues.mjs
```

Pour reconstruire uniquement les fichiers autonomes, utiliser `npm run offline` et `npm run voisins`. Les captures de contrôle se trouvent dans `dist/visites/` et `dist/rue/`.

Les tests contrôlent notamment un an de départs, les vingt portraits, les deux changements d’heure, la météo, la remise des colis, les traversées et les reprises après une absence. Les premières secondes d’une visite demandent davantage de calcul pour reconstituer la file et les trajets en cours. L’historique physique est borné à quelques minutes. Une congestion exceptionnellement longue ou le remplacement du bulletin météo peut modifier la reprise. La caméra fixe laisse parfois les façades, les stores ou les voitures masquer une partie d’un geste.
