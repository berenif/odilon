# Rue Laffitte · Allures

Dans **Voisins.html**, ouvrir **Allures**. Chaque prise commence à mi-vitesse dans un cadre fixe, depuis le balcon. Pour voir la scène à son échelle habituelle, choisir **Toute la rue** et la vitesse normale. Pour isoler un geste, mettre la lecture en pause puis avancer ou reculer d’un huitième de seconde. **En boucle** permet de revoir toute la prise. Un lien terminé par `#allures/12` ouvre directement la douzième.

## Quatorze instants

| Prises | Où regarder |
| --- | --- |
| 1 et 2 | Les épaules d’Abel libre de ses mains puis les coudes d’Abel chargé de deux cartons. |
| 3 à 5 | Le départ de Luc au seuil du fournil, la barbe blanche d’André qui passe d’un appui sur l’autre, les deux pieds de Nora en l’air entre deux foulées. |
| 6 à 9 | Le carré blanc de Madeleine lorsqu’elle lève les yeux, la sacoche ramenée sur la hanche, les doigts à la joue et la main qui tâte une poche. |
| 10 et 11 | La manche d’André puis, vers la onzième seconde, son épaule contre le mur. Devant la vitrine, un autre passant prend du recul. |
| 12 à 14 | Rose et Félix laissent passer quelqu’un entre eux, se rangent en file puis, un autre soir, échangent leurs places vers la dixième seconde. |

Ces moments sont tirés du calendrier des [voisins](voisins.md). Le carnet reprend les mêmes trajets, les mêmes rencontres et le même relief que la fenêtre. Il choisit une date et un cadrage sans imposer de geste aux personnages. On voit parfois le haut d’un chapeau passer derrière un store ou un marcheur en cacher un autre pendant quelques pas.

## Le mouvement dans la rue

La démarche appartient à la personne. Le pied dominant, l’ouverture des chaussures, l’écart entre les appuis, la rotation des épaules et le mouvement du bassin la suivent d’un jour à l’autre. Le tempo dérive au fil du trajet. À l’approche d’un joint de pierre, le pas raccourcit et le pied se lève un peu plus. Les irrégularités du sol sont une approximation à l’échelle de la chaussure.

La simulation conserve la position et l’orientation de chaque empreinte dans la rue. Entre deux calculs, le talon se pose, la semelle se déroule et le pied pivote autour de la pointe avant de repartir. Les chevilles limitent la hauteur du bassin et les genoux se plient en conséquence. La charge raccourcit la foulée, retient les épaules et modifie l’équilibre même pendant sa remise. À la porte, l’accélération précède le virage.

Les pauses laissent une place au silence et aux mains immobiles. Une manche dépend de la tenue, une sacoche de l’accessoire porté et l’appui contre un mur de la distance à la façade. Avant de reculer, le passant regarde derrière lui. Si un voisin ou un chien approche, il peut renoncer au pas.

Les compagnons ajustent ensemble leur allure selon la place disponible, leur écart, la pluie et les charges. Quand un tiers arrive, ils peuvent se séparer autour de lui ou passer en file. La personne en tête peut ralentir et se retourner. Une fois côte à côte, le regard et le geste reprennent le fil de la conversation.

## Trois comparaisons avec des passants filmés

Chaque fois, un observateur indépendant a comparé les mêmes prises de la rue et les silhouettes de profil aux images de deux films. Les temps ci-dessous renvoient aux films à vitesse normale. La perspective et les occultations limitent la comparaison aux formes et à l’ordre des gestes. Les angles et les amplitudes de la maquette restent des choix d’animation.

1. **Le cou et les épaules.** Au début du [film de démonstration d’OpenCV](https://github.com/opencv/opencv/blob/4.x/samples/data/vtest.avi), entre 0 et 1,1 s, une personne en manteau sombre relève la tête sans interrompre son pas. Dans les prises 1 et 2, le col monte désormais entre les épaules et le menton pivote avec la visière. Le cou amortit une partie du déplacement du buste.
2. **L’appui à l’arrêt.** Entre 10,6 et 13,9 s dans [MOT17-02 de MOTChallenge](https://motchallenge.net/sequenceVideos/MOT17-02-raw.mp4), les personnes qui attendent gardent les pieds décalés et reposent davantage sur une jambe. Regarder les prises 7 et 10. Quand le buste se penche, le bassin recule et le genou libre fléchit. Pendant la marche, le bas du manteau accompagne la cuisse qui avance.
3. **Le regard et la réponse.** Entre 31,4 et 34,4 s dans le film d’OpenCV, un marcheur en rouge tourne la tête, lève la main puis regarde devant lui, le coude encore plié. Il se retourne une seconde fois. Entre 61,1 et 61,8 s, un autre passant regarde de côté avant de pivoter et de repartir. Dans les prises 3 et 14, suivre successivement la tête, les épaules et la main libre. Les trois mouvements ont chacun leur durée.

Le [maillage](../docs/odilon-silhouette.js) reçoit la position des [appuis](../docs/odilon-appuis.js) et l’orientation du [regard](../docs/odilon-gestes.js).

## Trois comparaisons des modèles en volume

Un observateur indépendant a repris les prises 1, 2, 7, 10 et 14 et sept poses agrandies, de face, de trois quarts, de profil et de dos. Après chaque comparaison, les mêmes personnes ont été redessinées au même instant. La lumière neutre des agrandissements aide à distinguer un défaut de forme d’une ombre de la rue.

1. **Les grandes formes.** Dans le film d’OpenCV vers 53,8 s et dans [MOT17-11](https://motchallenge.net/sequenceVideos/MOT17-11-raw.mp4) entre 12 et 19 s, la lumière passe progressivement de l’épaule au dos. Sur les premiers modèles, des triangles sombres traversaient le tissu et les mains disparaissaient dans les cartons. Les surfaces courbes partagent maintenant leurs normales. Dans la prise 2, le pouce reste sur le côté du carton et les doigts passent dessous.
2. **Les raccords.** Dans [MOT17-02](https://motchallenge.net/sequenceVideos/MOT17-02-raw.mp4) entre 11,9 et 16 s, la bandoulière reste visible sur l’épaule. Dans la prise 7, elle traversait la veste quand le buste tournait. Elle suit désormais la coupe du vêtement. La [manche](../docs/odilon-manches.js) se plie sans s’ouvrir au coude. La main se pose sur le rabat du sac.
3. **Les détails visibles du balcon.** Dans MOT17-11 vers 8 s, 22,9 s et de 26,8 à 27,2 s, le nez éclairé sépare les ombres autour des yeux. Les [visages](../docs/odilon-visage.js) varient par le front, les arcades, le menton et l’implantation des cheveux. Regarder aussi le pli du dos dans la prise 1, puis les [doigts](../docs/odilon-mains.js) de Rose et le mouvement de ses cheveux dans la prise 14.

Les cadrages rapprochés calculent quatre échantillons par axe et par pixel du décor, puis subdivisent en quatre chaque échantillon de la silhouette pour adoucir les petits contours. La vue d’ensemble et la fenêtre gardent deux échantillons par axe. Le modelé reste stylisé à cette distance. Les doigts se replient selon la forme de l’objet et les plis suivent les articulations, sans simulation de contact entre chaque surface. Les films de référence ne sont pas inclus dans les versions autonomes.

Les [voitures et deux-roues](vehicules.md) font l’objet de trois comparaisons avec des prises de vues parisiennes, du profil des carrosseries aux appuis des conducteurs.

## Vérification

Depuis la racine du projet, `npm run offline` produit la fenêtre et `npm run voisins` produit le carnet dans `dist`. Les tests de mouvement se trouvent dans `tests/odilon-appuis.test.mjs`, `tests/odilon-attente.test.mjs`, `tests/odilon-duos.test.mjs` et `tests/odilon-silhouette.test.mjs`. Les tests de géométrie et de rendu se trouvent dans `tests/odilon-modeles.test.mjs`, `tests/odilon-mains.test.mjs` et `tests/odilon-relief.test.mjs`. La commande `npm run test:voisins` vérifie les quatorze prises, les commandes de lecture et les cadrages sur ordinateur et téléphone.
