# Rue Laffitte · Mesurer une prise

## Deux minutes à retrouver

Les deux extraits de démonstration sont **inventés**. Ils vérifient que le [laboratoire](../atelier/vie/lab/index.js) sait retenir une prise à revoir. Les horaires sont ceux de Paris, en mai 2026. Pour retrouver les résultats, garder le profil initial, la ligne à 334 m et cinq graines consécutives à partir de 71 129.

| Prise de 60 s | Passages fictifs | Médiane simulée | Étendue | Graine centrale | Graine la plus éloignée de la prise |
| --- | ---: | ---: | ---: | ---: | ---: |
| 22 mai à 08 h 07 min 30 s | 8 | 7 | 3 à 12 | 71 131 | 71 132 |
| 23 mai à 12 h 15 min 00 s | 21 | 6 | 6 à 8 | 71 132 | 71 129 |

Le matin, les deux mesures tombent dans la plage simulée. À midi, seul le débit dépasse cette plage. Avant de modifier la fréquentation, vérifier le côté de la rue, la position de la ligne, les personnes masquées et les doubles comptages.

## Suivre le même trottoir

La [rue](../docs/odilon-quartier.js) tourne sans dessin, avec la météo simulée et un carnet commencé 56 jours avant chaque prise. Sur le trottoir des commerces, une ligne coupe la marche dans les deux sens. La distance en mètres suit l’axe de la maquette. La ligne se trouve initialement entre la boulangerie et le porche.

Le laboratoire relève les positions toutes les demi-secondes et à la fin de l’extrait. Il interpole l’heure du premier franchissement de chaque trajet. Le retour compte séparément. La vitesse en m/s est le déplacement le long de la rue, en valeur absolue, divisé par le temps entre les deux relevés. Pour la comparer à un film, il faut une échelle locale fiable près de la ligne. Sans passage, la vitesse reste inconnue.

Le débit est le nombre de passages ramené à une minute. Chaque graine fournit un débit et, si possible, une vitesse médiane. Pour chaque mesure, le [contrôle](../atelier/vie/lab/review.js) trie les valeurs et retire à chaque bout un dixième de l’effectif arrondi à l’entier inférieur. Entre trois et neuf valeurs, la plage va donc du minimum au maximum. Moins de trois valeurs donnent un résultat insuffisant. Une seule mesure hors plage suffit pour signaler la prise. Cette plage décrit les variations du modèle. Même un très court extrait peut y entrer par hasard.

## Ajuster les habitudes

Seuls les relevés manuels ou filmés, confirmés et affectés au réglage, servent à l’ajustement. Réserver des enregistrements entiers au contrôle.

Sur les trois premières graines au plus, le laboratoire compare la médiane simulée à chaque mesure. Il divise l’écart absolu par la mesure observée, avec un minimum d’un passage par extrait ou de 0,1 m/s au dénominateur. Une vitesse mesurée sans équivalent simulé vaut un écart de 1. La moyenne des écarts de chaque extrait, puis la moyenne entre extraits, donnent un score à réduire.

Le rapport entre observation et médiane simulée guide le réglage. Pour le débit, on ajoute un passage aux deux comptages avant la division. Le laboratoire suit le rapport médian des extraits et essaie au plus un changement de fréquentation (±0,50), puis un changement d’allure (±0,15) si la vitesse est connue. Il conserve chaque changement si le score baisse d’au moins 5 % et de 0,01. Le profil retenu est ensuite évalué sur toutes les graines demandées et sur toutes les prises. La graine centrale s’approche des médianes simulées. L’autre s’écarte le plus des observations.

## Huit semaines à la boulangerie

Avec un carnet ouvert le 28 avril 2026 à 14 h et les graines 1 à 100, Émile et Solène atteignent le niveau maximal de familiarité dans 94 cas. En décalant chacune des visites de Solène de cinq minutes, on retrouve 22 cas. Le calcul reprend les [présences prévues](voisins.md) des 49 derniers jours, sans rejouer les rencontres dans la rue. Un film peut montrer deux départs simultanés. La relation reste un choix de fiction.
