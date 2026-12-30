# Rue Laffitte · Au fil des ans

Le matin du 29 mai 2026, André attend devant le porche. Madeleine ne descend pas. Il finit par s’en aller. Revenir le samedi à la même heure ne suffit pas pour le retrouver. Il sort plus tard le week-end, et cette fois il entre directement à la boulangerie.

Pour le voir, ouvrir **dist/Voisins.html**. Choisir **Un rendez-vous manqué** dans **Les scènes**, puis **Le lendemain** dans **Au fil des ans**. La deuxième prise reprend le souvenir produit par la première, même quand on y arrive directement. Les dix-neuf chroniques sont des instants du calendrier ordinaire. Le carnet d’étude peut être relu sans effet sur la rue en direct.

## Où regarder

| Prises | Détail à suivre |
| --- | --- |
| Le lendemain | Arrêt d’André devant le store, puis sortie de Madeleine. Le temps d’attente et l’envie de saluer dépendent de ce que chacun a vécu. |
| Avant le jour · Les rideaux | Luc regarde dehors avant de partir au fournil. Le soir, Madeleine ferme les rideaux avant de couper sa lampe. |
| La pomme · Le chemin · Un coup de main | Une pomme s’échappe du cabas. La personne disponible la plus proche peut se baisser. Un téléphone et un regard suffisent parfois à demander son chemin. |
| L’antivol · Le pain du matin | Sam descend, attache son vélo, passe la porte, ressort avec le pain et attend le bon moment pour repartir. |
| Une toile au mur | Le cadre confié à Alma la veille apparaît sur l’enseigne. Comparer avec **La livraison de cadres** dans **Les scènes**. |
| Le taxi de Chiara · Le retour | La valise descend avec la passagère. Le taxi repart puis revient deux heures plus tard. |
| La porte tenue · Le dimanche suivant | Pauline tient le battant à Madeleine. Le remerciement et le souvenir de l’aide font naître une sortie commune. |
| À deux · Toute seule | Iris franchit le porche avec sa mère puis le repasse seule des années plus tard. Sa taille, son pas et son heure de départ ont changé. |
| Après un mois | André revient progressivement à son allure habituelle. |
| L’échafaudage · La reprise | La fermeture suspend les visites et les livraisons. Louise passe à la galerie pendant les travaux. Après la réouverture elle en assure l’accueil. |
| Le carton | Solène déménage dans la cour. Le matin, son trajet vers la boulangerie s’allonge. |

## Ce qui persiste

Dans **Odilon.html**, chaque habitant garde un tempérament, un âge, une histoire, des habitudes et ses propres sentiments envers les autres. Une attente déçue peut peser davantage pour le premier arrivé. L’effet de la fatigue s’atténue en quelques jours. Une averse mémorable décourage Sam de prendre le vélo. Après une place manquée, Inès peut choisir un autre arrêt. L’âge modifie progressivement les allures. Les départs, la relève au travail et le calendrier des baux se calculent depuis l’origine du quartier.

Les décisions de la journée sont prises à la date de Paris. Les événements du jour modifient les prochaines journées. La remise d’une caisse ou l’entrée dans une boutique peut modifier la façade immédiatement. Rejouer la même seconde ne rapproche pas deux voisins. Les visages cachés par un passant ou un fourgon peuvent passer inaperçus.

La simulation conserve les trajectoires pendant la lecture et reconstruit au moins sept minutes de mouvement après une longue absence. Au-delà, les horaires permettent d’estimer les rencontres, les présences intérieures et les livraisons. Les intervalles communs des sept dernières semaines servent à estimer la familiarité. Une observation précise prend le pas sur l’estimation d’un rendez-vous. Pendant une longue fermeture du navigateur, les incidents fortuits sur le trottoir ne sont pas tous rejoués. [Quartier](quotidien.md) montre comment un geste observé peut changer la suite d’une journée.

Le journal local est distinct du carnet d’Odilon. Sa clé commence par `odilon.rue.1/`. Il conserve au plus 1 200 faits, dont 240 premières rencontres ou gestes marquants peuvent traverser les années. Les autres souvenirs couvrent au plus 120 jours. Les enregistrements se limitent à l’heure, au type de fait, au trajet, à l’adresse et aux identifiants fictifs des participants. Les onglets d’une même origine les rapprochent. Le réglage d’effacement du carnet supprime aussi le journal de la rue correspondante. Lorsque le navigateur refuse le stockage, la mémoire reste disponible pendant la séance.

## Ce qui s’entend et ce qui reste caché

**Écouter** active les bruits dans le carnet d’étude. Sur le balcon, ils suivent la commande habituelle du son. La fermeture d’une portière, le frottement des roues et les autres sons sont synthétisés à partir des gestes visibles. Le trajet jusqu’au balcon retarde le son d’environ une seconde. Derrière le coude, les fréquences aiguës s’atténuent. La pause interrompt les sources. La reprise ne rejoue pas les bruits manqués.

Les six devantures ont deux pièces à l’étage. Les logements se rejoignent aussi par le porche et la cour. La projection depuis le balcon masque les étages de la galerie. Son enseigne en saillie rend l’accrochage visible depuis la fenêtre. La chaussée et les seuils sèchent à des rythmes différents. Au fil des saisons les jardinières poussent et des feuilles s’accumulent au bord des trottoirs.

## Vérification

Les [commandes de reconstruction](voisins.md#vérifier-et-reconstruire) produisent les deux fichiers autonomes. Les essais de [chronologie](../tests/odilon-chroniques.test.mjs) relient les faits aux décisions. Les essais de [regards](../tests/odilon-attention-rue.test.mjs), de [trajets](../tests/odilon-trajets.test.mjs) et de [façades](../tests/odilon-facades.test.mjs) contrôlent les gestes, les déplacements et les occultations. Le [contrôle à deux fenêtres](../tests/rue-horloge.mjs) suit André d’un jour à l’autre après rechargement. Le [carnet autonome](../tests/voisins.mjs) vérifie aussi le délai et la position stéréo d’une portière.
