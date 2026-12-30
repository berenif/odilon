# Rue Laffitte · Allures

Dans **Voisins.html**, ouvrir **Allures**. Chaque prise commence à mi-vitesse dans un cadre fixe, depuis le balcon. Pour voir la scène à son échelle habituelle, choisir **Toute la rue** et la vitesse normale. Pour isoler un geste, mettre la lecture en pause puis avancer ou reculer d’un huitième de seconde. **En boucle** permet de revoir toute la prise. Un lien terminé par `#allures/12` ouvre directement la douzième.

## Quatorze instants

| Prises | Où regarder |
| --- | --- |
| 1 et 2 | Les épaules d’Abel libre de ses mains puis les coudes d’Abel chargé de deux cartons. |
| 3 à 5 | Le départ de Luc au seuil du fournil, le chapeau d’André qui passe d’un appui sur l’autre, les deux pieds de Nora en l’air entre deux foulées. |
| 6 à 9 | L’écharpe rouge de Madeleine lorsqu’elle lève les yeux, la sacoche ramenée sur la hanche, les doigts à la joue et la main qui tâte une poche. |
| 10 et 11 | La manche d’André puis, vers la onzième seconde, son épaule contre le mur. Devant la vitrine, un autre passant prend du recul. |
| 12 à 14 | Rose et Félix laissent passer quelqu’un entre eux, se rangent en file puis, un autre soir, échangent leurs places vers la dixième seconde. |

Ces moments sont tirés du calendrier des [voisins](voisins.md). Le carnet reprend les mêmes trajets, les mêmes rencontres et le même relief que la fenêtre. Il choisit une date et un cadrage sans imposer de geste aux personnages. On voit parfois le haut d’un chapeau passer derrière un store ou un marcheur en cacher un autre pendant quelques pas.

## Le mouvement dans la rue

La démarche appartient à la personne. Le pied dominant, l’ouverture des chaussures, l’écart entre les appuis, la rotation des épaules et le mouvement du bassin la suivent d’un jour à l’autre. Le tempo dérive au fil du trajet. À l’approche d’un joint de pierre, le pas raccourcit et le pied se lève un peu plus. Les irrégularités du sol sont une approximation à l’échelle de la chaussure.

La simulation conserve la position et l’orientation de chaque empreinte dans la rue. Entre deux calculs, le talon se pose, la semelle se déroule et le pied pivote autour de la pointe avant de repartir. Les chevilles limitent la hauteur du bassin et les genoux se plient en conséquence. La charge raccourcit la foulée, retient les épaules et modifie l’équilibre même pendant sa remise. À la porte, l’accélération précède le virage.

Les pauses laissent une place au silence et aux mains immobiles. Une manche dépend de la tenue, une sacoche de l’accessoire porté et l’appui contre un mur de la distance à la façade. Avant de reculer, le passant regarde derrière lui. Si un voisin ou un chien approche, il peut renoncer au pas.

Les compagnons ajustent ensemble leur allure selon la place disponible, leur écart, la pluie et les charges. Quand un tiers arrive, ils peuvent se séparer autour de lui ou passer en file. La personne en tête peut ralentir et se retourner. Une fois côte à côte, le regard et le geste reprennent le fil de la conversation.

## Vérification

Depuis la racine du projet, `npm run offline` produit la fenêtre et `npm run voisins` produit le carnet dans `dist`. Les tests de mouvement se trouvent dans `tests/odilon-appuis.test.mjs`, `tests/odilon-attente.test.mjs` et `tests/odilon-duos.test.mjs`. La commande `npm run test:voisins` vérifie les quatorze prises, les commandes de lecture et les cadrages sur ordinateur et téléphone.
