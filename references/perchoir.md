# Un biset sur le rebord

Odilon regarde les toits. Un pigeon arrive de biais et se pose à quelques longueurs de tête de lui. Le mouvement des yeux précède la rotation de la tête. Odilon se retire légèrement au dernier battement, puis incline la tête pour examiner le voisin de côté. À l’envol, il suit la remontée de l’oiseau avant de revenir à son guet. Ses deux pieds restent au même endroit.

## Ce que montrent les prises

| Prise et point de vue | Repères visibles |
|---|---|
| [Bisets sur une clôture](https://commons.wikimedia.org/wiki/File:Rock_doves_%28Columba_livia%29_on_a_fence.webm), Tokyo, trois quarts arrière, 24 images/s | De 10,95 à 11,10 s, un pigeon abaisse la poitrine, lève les ailes et quitte la barre, les pattes encore pendantes. Sur deux arrivées, les pieds se portent en avant et la queue descend. Les ailes sont hautes au premier appui, à 12,39 et 13,52 s environ. Elles sont rangées à 12,68 et 13,68 s. Le premier oiseau fait un pas. Le second se stabilise plus vite. |
| [BM-P-0004](https://birdsinslowmotion.com/footage/clips/bm-p-0004), face, caméra fixe, ralenti du diffuseur | Vers 9,25 s, les pointes des ailes se rapprochent au-dessus du dos et la queue est en éventail. À 10,25 s, les ailes sont étalées. Entre 11,25 et 13,25 s les poignets avancent, les pointes remontent et les doigts roses s’écartent. L’appui sort du cadre. Ces temps sont ceux de la lecture ralentie. |
| [Corvidés et pigeons sur un trottoir](https://www.istockphoto.com/fr/vid%C3%A9o/bataille-entre-corbeaux-et-pigeons-gm1198733568-342703849), Tokyo, profil oblique, 29,97 images/s | De 0 à 0,96 s, le pigeon descend à environ une longueur de corvidé en projection. Le voisin garde les pieds sur le même joint de pavé et termine son geste vers le sol. À 11,63–12,60 s, une autre arrivée est suivie d’un relèvement du bec puis d’une rotation du tronc. À 18,17–18,48 s, les deux becs montent avant que les pigeons ouvrent les ailes. Espèce des corvidés incertaine. |
| [Paris, W070](https://www.youtube.com/watch?v=Si2ajlWdMgw&t=156s), vue oblique au sol | À 2 min 36–48 s, rapprochement près d’un arbre, aile écartée, bec noir abaissé puis relevé. Seules les vignettes espacées de deux secondes ont été examinées. La présence de nourriture limite la comparaison. |
| [Itahara et Kano, film 1](https://movie.biologists.com/video/10.1242/jeb.246514/video-1), vue de dessus | De 29,57 à 29,67 s, le bec pivote tandis que le tronc reste dans l’axe des barres, puis conserve sa direction jusqu’à environ 30,10 s. Le sujet est un corbeau à gros bec et la cible un objet lancé. |

Les deux arrivées sur la clôture ont été alignées sur le premier contact visible, incertain d’une image environ. La caméra suit les oiseaux, comme le montre le déplacement des poteaux. Le repli dure environ 0,29 et 0,16 s. Le mouvement dans le cadre ne donne pas directement une vitesse au sol. Le freinage sur les derniers battements s’appuie aussi sur les vols entre perchoirs de [Berg et Biewener](https://doi.org/10.1242/jeb.038109).

La distance réelle entre les animaux, la cause du premier regard et l’intention du corvidé restent incertaines. Le délai de 0,17 à 0,36 s après le début de la trajectoire, le recul proportionnel à la proximité et le séjour de quelques secondes sont des choix d’animation. Les deux oiseaux utilisent le vent de la scène. Les pieds du pigeon ne suivent ni les oscillations du corps ni les rafales.

## Prise de contrôle

Le 15 juin 2026 à 14 h, cadre de 1 600 × 900, caméra fixe, sans pluie. Tirage d’Odilon 71129, graine du monde 76616. Une seconde de préparation à 240 pas/s. Les deux plans commencent à la même seconde de l’horloge de la scène, sans modifier la vitesse. Seul le plan avec visite déclenche une arrivée au départ du film. En fonctionnement normal, l’occasion se présente après certaines volées, pendant une brève disponibilité du rebord.

| Temps dans le film | Mouvement |
|---|---|
| 0,35 s | Début du déplacement du regard. La tête suit environ 38 ms plus tard. |
| 1,65 s | Premier appui. Le second pied se pose environ 29 ms plus tard. |
| 1,74–1,94 s | Flexion, reprise de hauteur et fin du repli des ailes. |
| 2,47–3,21 s | Inspection du pigeon, puis redressement. |
| 5,36 s | Fin de la poussée. Le biset s’élève, passe derrière Odilon et s’éloigne. |
| 7,28 s | Fin de la visite. Le guet se poursuit. |

À 5,68 s du premier essai animé, la tête passait brusquement d’une limite de rotation à l’autre quand l’angle traversait π. Le calcul du regard se fait maintenant dans l’axe du corps. Le plus grand déplacement de la pointe du bec sur une image entre 5,35 et 7,20 s passe de **37,7 à 12,5 px** à 60 images/s. Le dernier battement bas a aussi été relevé pour dégager la pierre.

De 1,32 à 1,72 s, la tête d’Odilon s’écarte du point d’appui du pigeon de **18,3 px** horizontalement, contre moins de **0,1 px** dans la prise sans visite. Les griffes d’Odilon se déplacent de **0 px** sur les 600 images de chaque plan. Les deux griffes centrales du pigeon dérivent de **0 px** entre 1,683 et 5,317 s. Ces mesures portent sur les points du modèle projetés dans le cadre, indépendamment du lissage de l’image.

## Refaire les mesures

Avec Chromium pour Playwright et FFmpeg dans le chemin de recherche ou dans la variable `FFMPEG`, lancer à la racine du projet les commandes suivantes.

```sh
node --test tests/odilon-visite.test.mjs
node tests/perchoir.mjs --avant --source docs
node tests/perchoir.mjs --ralenti --comparaison
```

Le témoin sans visite peut aussi être rendu depuis une copie antérieure du dossier `docs` en la donnant à `--source`. La comparaison conserve les deux plans entiers et un même recadrage. Le ralenti montre 1,45 s autour du toucher, échantillonnées à 240 images/s et lues à 60 images/s. Les fichiers vidéo muets et les positions projetées sont dans `dist/perchoir/`.

Les essais changent de côté, inversent le vent, redimensionnent le cadre et comparent les poses à 30, 60 et 120 images/s. Le cas en portrait réserve une place plus étroite de trois quarts. Si le redimensionnement supprime toute place du côté choisi, la visite prend fin.
