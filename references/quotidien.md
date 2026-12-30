# Rue Laffitte · Quartier

Ouvrir **Voisins.html** et choisir **Quartier**. Pour commencer directement par la première prise, ajouter `#quartier/1` à l’adresse. Les flèches du carnet permettent de changer de prise. **Toute la rue** donne l’échelle du balcon. Pour refaire un geste, mettre en pause et ramener la réglette en arrière. Chaque prise a son heure et sa propre durée. Deux prises successives peuvent être séparées de plusieurs jours.

## Trois histoires à suivre

- **1 · Une présentation**. Observer les trois regards à tour de rôle. Rose connaît Félix et Lila. Une présentation effective permet aux deux autres de se saluer plus tard, même en l’absence de Rose.
- **17 à 20 · Le Four du matin**. Repérer le balai de Luc. Lors de la rupture de stock, regarder le paquet de pain qui manque. Neuf minutes plus tard, une nouvelle fournée est disponible. Un client revient chercher son pain.
- **24 à 26 · Le gant**. Retenir la couleur et l’endroit de la chute. Quelqu’un déplace le gant pour le rendre visible. La personne qui l’a perdu peut ensuite le reconnaître et le reprendre.

## Les autres prises

| Numéros | Où regarder |
| --- | --- |
| 2 et 3 | Au seuil, la personne qui revient chercher son cabas. Sur le trajet de l’école, la distance entre l’adulte et l’enfant. |
| 4 à 6 | Sous le store, la place que deux passants se laissent. Au porche, attendre le second départ avec le parapluie. Dans la rue, laisser passer le creux entre deux vagues. |
| 7 à 9 | Au même endroit sur le trottoir, la craie, la barrière puis la reprise du revêtement. |
| 10 à 12 | Sur le vélo, l’étiquette puis la roue manquante. |
| 13 à 16 | Aux étages, l’aération du matin, les gouttes d’eau, les visites puis les fenêtres du côté des travaux. |
| 21 | Devant la galerie, le cadre emporté après la vente. |
| 22 et 23 | Sur la chaussée, la manœuvre du fourgon blanc le matin et son retour le soir. Une autre voiture peut occuper sa place dans l’intervalle. |

## Ce qui relie ces scènes

Les vingt voisins côtoient [112 habitués et visiteurs](../docs/odilon-figures.js) répartis en sept groupes. Les visiteurs de passage se renouvellent. Les vagues de circulation modulent les départs ordinaires. L’école, le travail, une livraison ou un rendez-vous gardent leur horaire.

La place disponible change [la marche](../docs/odilon-trottoir.js). L’urgence, la pluie ou une vitrine changent [la destination](../docs/odilon-imprevus.js). Le passage effectif d’une porte compte pour le retour. [Les présentations](../docs/odilon-cercle.js) et les reconnaissances rejoignent [le carnet](../docs/odilon-souvenirs.js). Une rencontre future ne donne aucune avance sur la familiarité.

[Les commerces](../docs/odilon-commerces.js) tiennent les comptes des fournées, des places et des livraisons. [Les places de stationnement](../docs/odilon-stationnement.js), [les foyers](../docs/odilon-foyers.js) et [les traces dans la rue](../docs/odilon-traces.js) suivent des durées différentes. Certains incidents ne reviennent qu’après plusieurs semaines.

En lecture continue, les marcheurs et les voitures restent dans la même simulation au changement de tranche de trois minutes. Après une longue absence, le calendrier fournit les présences et les stocks estimés avant la reprise. La rue rejoue au moins les sept dernières minutes. Une rencontre fortuite plus ancienne peut donc manquer. Les prises du carnet utilisent une histoire séparée de celle du balcon.

## Refaire les vérifications

Depuis la racine du projet, `npm run voisins` construit le carnet et `npm run test:voisins` vérifie les prises. Les [essais du quotidien](../tests/odilon-quotidien.test.mjs) suivent notamment un retour au seuil, une présentation le lendemain et le passage d’une tranche à l’autre. Les [essais de dégagement](../tests/odilon-degagement.test.mjs) vérifient les croisements difficiles. Les essais des [commerces](../tests/odilon-commerces.test.mjs), du [stationnement](../tests/odilon-stationnement.test.mjs) et des [traces](../tests/odilon-traces.test.mjs) suivent les conséquences sur plusieurs horaires.
