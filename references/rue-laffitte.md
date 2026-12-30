# Les habitués de la rue Laffitte

Regarder en bas à droite, sur le trottoir qui remonte vers Notre-Dame-de-Lorette. Un voisin attend devant une vitrine. À l’arrivée de son amie, il se retourne. S’il attend trop longtemps, il repart seul. Le soir, un chien s’arrête au pied d’un potelet et son maître attend que la laisse se détende.

Le cadre, les bâtiments et le comportement d’Odilon sont ceux de [dd21c02](https://github.com/berenif/odilon/commit/dd21c0275ebb86eea29cce288c162734c598b563). La touche **P** fige la circulation, y compris les clignotants. Au retour, le balcon rejoint l’heure présente. La réduction des animations conserve elle aussi une vue fixe de la rue.

## Quatre extraits de la première étude

Les repères et les chiffres ci-dessous décrivent la version [9ac72f5](https://github.com/berenif/odilon/commit/9ac72f50f5cdb81815b112b7e668fb65b49d2582). Les nouveaux horaires, gestes, vitrines et délais de marche peuvent décaler ces passages. [Les voisins](voisins.md) présente la version actuelle et ses observations reproductibles.

Le dossier `dist/rue/` contient les extraits WebP à 20 images par seconde. Ils agrandissent le bas de la même prise de vue, sans Odilon au premier plan. La graine du carnet est **71129**. Les heures indiquées sont celles de Paris en mai 2026, soit UTC + 2. Les trois derniers extraits suivent les départs ordinaires avec la météo simulée.

| Fichier | Début à Paris | Durée | À observer |
| --- | --- | --- | --- |
| `allures.webp` | 20 mai, 08 h 57 min 20 s | 6 s | Essai contrôlé avec trois manteaux bleu marine, les mains libres et 17 m d’écart au départ. |
| `rencontre.webp` | 22 mai, 08 h 39 min 31 s | 10 s | Sous les parapluies, une personne attend en retrait. La seconde la rejoint et tous deux se tournent l’un vers l’autre. |
| `circulation.webp` | 22 mai, 12 h 07 min 48 s | 11 s | La compacte arrêtée laisse passer une trottinette électrique. Son clignotant gauche annonce sa réinsertion. |
| `potelet.webp` | 23 mai, 19 h 21 min 36 s | 12 s | Le chien renifle le potelet, puis le promeneur reprend sa marche. |

Dans **Allures**, la personne la plus proche fait de petits pas rapides, avec un grand balancement des bras, environ 2,7 pas par seconde. Celle du milieu parcourt presque la même distance en allongeant le pas, à 2 pas par seconde. La plus éloignée garde les bras près du corps et avance à 1,4 pas par seconde. Changer de manteau conserve les appuis et la posture.

Pour retrouver un dépassement, suivre le break et le vélo le 22 mai entre 12 h 08 min 06 s et 12 h 08 min 12 s. La façade de gauche et les véhicules en stationnement masquent une partie du geste. Le sens unique du modèle permet de doubler à gauche lorsque la largeur et la distance de rabattement le permettent. Les autres flux arrivent des rues transversales.

## Un carnet et une horloge

- [Les départs](../docs/odilon-departs.js) suivent l’heure de Paris, comme le soleil de cette version du balcon. Le carnet donne une identité durable aux habitués. La date et le trajet déterminent l’horaire et la tenue. Effacer le carnet renouvelle la distribution. Si le navigateur refuse le stockage, la continuité se limite à la séance.
- [Le quartier](../docs/odilon-quartier.js) avance par pas de 125 ms et interpole les positions entre deux pas. En lecture continue, les files et les gestes en cours se poursuivent d’une tranche de trois minutes à la suivante. Après une longue absence ou un retour en arrière, la rue reconstruit au moins sept minutes d’activité antérieure. Un embouteillage qui dépasserait cet historique ou un bulletin météo remplacé entre deux visites peut modifier la reconstitution.
- [Les piétons](../docs/odilon-trottoir.js) gardent de la place pour les sacs, les chiens et les sorties de passage. [La file](../docs/odilon-file.js) réagit au mouvement visible vers le bord. Un conducteur vérifie à nouveau la place avant de se déporter. Le freinage et les clignotants ont des feux distincts.
- [L’étude de lumière](../blender/rue/README.md) conserve son cycle de 72 secondes pour comparer les rendus.

## Vérification

Après installation des dépendances et des navigateurs Playwright, lancer les commandes depuis la racine du projet.

```sh
npm test
npm run test:browser
node tests/atmosphere.mjs
node tests/rue.mjs
node tests/rue-horloge.mjs
node tests/rue-vues.mjs --extraits
```

Les 143 tests unitaires sont passés. Les contrôles du site et de `dist/Odilon.html` ont réussi sous Chromium, Firefox et WebKit. Le port Windows de WebKit a utilisé le mode silencieux. Dans deux onglets Chromium hors ligne, les effectifs et les feux concordent à l’ouverture, après rechargement et à la reprise. La comparaison des pixels de la rue donne zéro différence en pause, en mouvement réduit avec changement de qualité et au retour au même instant.

Les essais contrôlés comparent les positions à 12 et 60 Hz, les passages à minuit, les deux changements d’heure, les croisements et le freinage en file. Sur les 30 minutes simulées à partir du 22 mai à 12 h 05, aucun contact détecté entre véhicules de la file ou avec les piétons, aucun saut de position ni blocage durable. Cet échantillon ne couvre pas toutes les combinaisons de trafic.

Les six vues PNG montrent le 22 mai à 12 h 05, 15 h 05 sous la pluie et 23 h 05. Le test utilise un écran d’ordinateur et une fenêtre aux dimensions d’un téléphone dans Chromium. Il mesure le premier dessin après chargement des images, puis 100 dessins avec lecture d’un pixel après 10 images de chauffe. Les valeurs sont en millisecondes, pour une exécution successive des deux versions sur la même machine.

| Fenêtre | Version | Premier dessin | Médiane | 95e centile |
| --- | --- | ---: | ---: | ---: |
| 1 672 × 941 | dd21c02 | 208,9 | 20,7 | 33,3 |
| 1 672 × 941 | Rue Laffitte | 618,1 | 25,6 | 37,8 |
| 390 × 844 | dd21c02 | 197,2 | 18,6 | 24,4 |
| 390 × 844 | Rue Laffitte | 371,5 | 17,1 | 22,3 |

La reconstitution initiale est le surcoût le plus visible. La charge de la machine fait varier les temps de dessin, en particulier sur la petite fenêtre. Ces chiffres ne prédisent pas la cadence sur un téléphone physique.
