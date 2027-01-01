# Le balcon d’Odilon

[Observer Odilon](https://berenif.github.io/odilon/) · [Le Quartier, Paris](https://berenif.github.io/odilon/le-quartier/) · [Central Park, New York](https://berenif.github.io/odilon/new-york/)

[![Odilon endormi face au Sacré-Cœur](docs/balcon.jpg)](https://berenif.github.io/odilon/)

À la fenêtre du boulevard des Italiens, la rue Laffitte mène le regard jusqu’à Montmartre. La corneille peut descendre sur la pierre, emporter une brindille, quitter le cadre ou s’endormir. La vue reste fixe pendant ses absences.

## Le Quartier, Paris

[Ouvrir la fenêtre sur la boulangerie](https://berenif.github.io/odilon/le-quartier/). Au fil de la journée, la lumière passe d’un appartement à l’autre et les habitués s’arrêtent à la terrasse d’en face. Faites glisser la vue et zoomez avec la molette ou deux doigts. La touche **0** ramène à la boulangerie et **G** ouvre les réglages.

[Voir la construction du quartier, les études Blender et les essais de circulation](le-quartier/).

## Les passants et la circulation des deux rues

Lancer `npm ci`, puis `npm run dev` à la racine. Le même serveur ouvre [la rue Laffitte](http://127.0.0.1:3000/) et [Le Quartier](http://127.0.0.1:3000/le-quartier/). La touche **G** permet de passer d’une fenêtre à l’autre.

| Pour modifier | Source |
| --- | --- |
| La démarche, les articulations, les tenues, les mains et les parapluies | [docs/shared/npc/](docs/shared/npc/) |
| Les échanges de regards, les conversations et les gestes d’attente | [social.js](docs/shared/npc/social.js) |
| La conduite, le braquage des roues et les feux | [driving.js](docs/shared/driving.js), [vehicle.js](docs/shared/vehicle.js) |
| L’heure locale, la pluie, les tirages déterministes et les interpolations | [docs/shared/](docs/shared/) |
| Les trajets et le dessin en perspective de la rue Laffitte | [odilon-quartier.js](docs/odilon-quartier.js), [odilon-passants.js](docs/odilon-passants.js) |
| Les trajets et les personnages articulés du Quartier | [walking.js](docs/le-quartier/app/walking.js), [acting.js](docs/le-quartier/app/acting.js) |
| Les modèles, les calculs de lumière, les outils et les études du Quartier | [le-quartier/](le-quartier/) |

GitHub Pages sert directement `docs/`. Le code, le calendrier, les personnages et les décors du Quartier résident dans [docs/le-quartier/](docs/le-quartier/). Les tests, les ateliers et les deux distributions lisent ces mêmes fichiers. Il n’y a plus de copie à synchroniser.

Pour une nouvelle action, écrire les règles communes dans `docs/shared/npc/`, puis convertir les résultats dans les repères des deux rues. Les [conventions et contrôles](references/paris-partage.md) expliquent comment vérifier les deux rendus.

Pour comparer les personnages au zoom maximal, lancer `npm run test:paris-zoom -- --live --motion` puis `npm run test:paris-zoom -- --motion`. Ouvrir `dist/paris-zoom/index.html` et déplacer le curseur entre la version publiée et la prise locale au même instant. Le symbole ▶ indique les scènes animées.

## Central Park, New York

Ouvrir [la page de New York](https://berenif.github.io/odilon/new-york/) ou [celle de la rue Laffitte](https://berenif.github.io/odilon/). La touche **G** donne accès aux autres vues, dont Le Quartier. Chaque page conserve ses réglages. Le carnet des voisins de la rue Laffitte reste à Paris.

À Manhattan, le soleil et la fréquentation suivent l’heure de New York. Les taxis, les autobus et les vélos longent le parc. Les deux sens de la traversée s’ouvrent pendant le feu rouge. Les bulletins Open-Meteo correspondent à la lisière sud du parc. Sans connexion, la simulation locale prend le relais.

La vue est une interprétation de la lisière du parc. La scène Blender comprend la chaussée, les trottoirs, les immeubles, les arbres, le pont et le plan d’eau. La caméra orthographique est placée à 100 mètres du sol, côté parc. La vue isométrique couvre 84 mètres de largeur avec une inclinaison de 35,26° vers le bas. Les véhicules et les passants suivent les mêmes axes de projection que la maquette et gardent leur échelle sur toute l’avenue. Le tampon de profondeur de la rue Laffitte compare chaque fragment à la distance mesurée par Cycles. La vue de New York s’ouvre directement sur la ville. Glisser ou utiliser les flèches pour explorer le cadre. La molette, le pincement et les touches **+** et **−** règlent le zoom. **0** ou **Début** rétablit le cadrage initial. La caméra reste au même point de vue dans la maquette.

Comme à Paris, Embree trace 255 directions pour chacune des treize déclinaisons du soleil, à la latitude de la scène. Le navigateur interpole les deux courses voisines et développe la lumière du ciel, les ombres, les fenêtres, les lampes et la chaussée mouillée avec le même moteur dans les deux villes.

Cycles calcule la lumière du ciel à 3 840 × 2 160 et les passes des lampes, des logements et des reflets à 3 200 × 1 800. L’échantillonnage adaptatif monte à 256 échantillons par pixel. Open Image Denoise s’appuie sur l’albédo et les normales avant réduction en lumière linéaire à 2 560 × 1 440. Les distances, les indices de matériaux et les horaires d’ensoleillement sont calculés directement à la résolution finale pour préserver les contours.

Ouvrir [le modèle Blender éditable](blender/manhattan/Manhattan.blend) et appuyer sur **0** au pavé numérique pour quitter ou reprendre la vue de la caméra. Pour reconstruire la scène, exécuter les commandes suivantes avec Blender 4.3 équipé d’Open Image Denoise, NumPy, SciPy, Pillow, OpenEXR et embreex. Le modèle reconstruit est dans `dist/manhattan/Manhattan.blend`. Le script de modélisation écrit aussi les axes de prise et les repères métriques du navigateur. Les passants et les véhicules sont animés dans le navigateur.

```sh
blender -b --python-exit-code 1 -P blender/manhattan/scene.py -- modele masques
node scripts/manhattan.mjs --masques
blender -b dist/manhattan/Manhattan.blend --python-exit-code 1 -P blender/manhattan/lumiere.py
python3 blender/manhattan/soleil.py
python3 blender/manhattan/livraison.py
npm run offline
```

Pour tester les deux pages avec Chromium, servir le dépôt en local avec `python3 -m http.server 8093 --bind 127.0.0.1` puis lancer `npm run test:manhattan`. Les variables `ODILON_URL`, `CHROMIUM` et `CAPTURES` permettent de préciser l’adresse du serveur, le navigateur et le dossier de captures.

## Version autonome et études parisiennes

Pour ouvrir la version autonome, lancer **Odilon.html** pour Paris ou **Odilon-New-York.html** pour New York dans un navigateur récent. Depuis les sources, **npm run offline** recrée les deux fichiers dans **dist/** sans lancer Blender.

Pour examiner le [cadrage de la rue Laffitte](blender/cadrage/README.md), lancer **npm run cadrage** puis ouvrir **dist/camera/Cadrage.html**. L’étude superpose la photographie et les contours de la maquette dans la fenêtre d’Odilon, sur ordinateur et sur téléphone. Elle fonctionne hors ligne, indépendamment du calendrier des visites.

Pour examiner [l’architecture et les matières](blender/architecture/README.md) dans ce même cadre, lancer **npm run architecture** puis ouvrir **dist/architecture/Architecture.html**. Cliquer sur la rue pour comparer les ombres, la pierre, le verre et les toits. L’étude inclut la vue en plâtre, le cliché de 2010 et les mesures de contrôle.

Dans **G → Qualité visuelle**, choisir **Performance** pour éviter de tracer les passants et les véhicules entièrement masqués par le relief ou par d’autres objets. Leurs mouvements, leurs ombres et leurs reflets continuent. Le mode conserve la résolution initiale de **Standard** et les détails de la rue. Le choix reste enregistré sur cet appareil.

Pour suivre [la lumière et la météo de Paris](blender/lumiere/README.md), ouvrir le site puis **G → Météo à Paris**. La fenêtre indique l’heure du bulletin, le vent, la visibilité, le lever et le coucher du soleil. L’option **Recevoir la météo de Paris** permet de choisir la simulation locale.

Pour rejouer **Après l’averse**, lancer **npm run lumiere** et ouvrir **dist/lumiere/Lumiere.html**. La réglette traverse une averse, une interruption des bulletins et le retour des éclaircies avant la nuit. **Brume**, **Juin** et **Décembre** permettent de comparer les distances et les ombres sans modifier le carnet. Ces reconstitutions sont indépendantes de la météo en direct.

Dans **Éclaircies**, suivre pendant 70 secondes l’ombre des nuages sur la rue Laffitte. Au départ, le fronton de Notre-Dame-de-Lorette prend le soleil. Au dernier repère, il est à l’ombre et le dôme du Sacré-Cœur s’éclaire. Les quatre chiffres indiquent la part du soleil direct qui traverse les nuages à chaque endroit.

Pour observer [la circulation et les éclairages du soir](blender/rue/README.md), choisir **Rue** dans **Lumiere.html**. La séquence suit les feux, les cyclistes et les piétons pendant 72 secondes sous la pluie. Dans **Odilon.html**, le trafic et les horaires des fenêtres sont simulés à l’heure de Paris. Les phares se reflètent sur la chaussée à mesure qu’elle se mouille.

Pour retrouver [les habitués de la rue Laffitte](references/rue-laffitte.md), regarder le trottoir de droite. Le matin, deux voisins se donnent rendez-vous devant une vitrine. Le soir, un chien s’attarde près d’un potelet. La touche **P** fige la rue. À la reprise, la vue rejoint l’heure présente.

Pour suivre [vingt voisins au fil des semaines](references/voisins.md), lancer **npm run voisins** et ouvrir **dist/Voisins.html**. Aux onze scènes et vingt portraits s’ajoutent les [dix-neuf chroniques](references/chroniques.md) de l’onglet **Au fil des ans**. Un samedi, Pauline tient la porte à Madeleine. Le lendemain, elles se retrouvent devant le fournil. **Voisins.html** fonctionne hors ligne, indépendamment du carnet personnel.

Pour [comparer la rue à des prises fixes](atelier/vie/README.md), lancer **npm run paris** et ouvrir l’adresse locale affichée. L’atelier réunit les relevés, les essais de circulation et les réglages du quartier. **npm run paris:offline** prépare **dist/Paris.html** avec deux exemples fictifs. L’[analyse vidéo locale](scripts/footage/README.md) utilise OpenCV. Les [mesures](references/vie-mesures.md) restent séparées du carnet du balcon.

**G → Réglages → Qualité visuelle** permet de choisir **Ultra** (par défaut, y compris après Auto), **Standard** ou **Performance**. Standard allège d’abord les ombres et les reflets lointains quand le dessin ralentit. Ultra conserve les détails au plus haut niveau pris en charge, y compris pendant l’envol. Ce choix reste sur l’appareil. Les mouvements réduits se règlent séparément.

Le [carnet d’essais](https://berenif.github.io/odilon/controle/) propose une épreuve de deux minutes sur l’appareil utilisé, un contrôle du retour de WebGL et des références pour comparer la lumière à Paris. Le [protocole](references/controle.md) décrit les mesures, la lecture des résultats et les essais hors ligne.

## Les voisins d’Odilon

Les pigeons bisets passent en petits groupes au-dessus de la rue. Un faucon crécerelle peut s’immobiliser face au vent, ouvrir la queue et repartir en oblique. De fin avril à fin août, les martinets noirs décrivent de grandes courbes entre deux séries de battements. D’avril à octobre, une pipistrelle commune peut surgir à la tombée du jour.

Après certaines volées, [un pigeon s’arrête quelques secondes sur le rebord](references/perchoir.md). Il lui faut du jour, une pluie faible ou nulle et assez de place entre Odilon, les trouvailles et les montants. Odilon peut interrompre son guet, se retirer légèrement à l’atterrissage et se pencher ensuite. Il accompagne l’envol du regard avant de reprendre son activité. Les visites sont plus rares dans une fenêtre étroite.

La lumière et la météo de la scène règlent ces apparitions. Le regard d’Odilon peut accompagner le premier oiseau. La pause arrête le vol, le réglage de mouvement réduit masque les passages et les descriptions accessibles annoncent les espèces. Les [observations et prises de contrôle](references/faune.md) permettent de retrouver les quatre vols à heure fixe.

## Le mouvement de la corneille

Les [trois études sur des corneilles filmées](references/corneille.md) détaillent le mouvement de la tête pendant un appel, le transfert du poids à la marche et la position des rémiges au décollage et à la réception.

L’œil, la tête, le cou et les appuis réagissent à des moments différents. Odilon examine un objet en inclinant la tête et suit plus longtemps un oiseau en mouvement. Une série de coups d’œil peut se terminer par une longue période immobile. `docs/odilon-attitude.js` règle ces mouvements indépendamment du calendrier des visites. Un nouveau dessin de la même pose ne fait pas avancer l’horloge.

Au repos, regarder le bas de la poitrine. Le bréchet avance et descend à l’inspiration. Les flancs suivent, puis les couvertures de l’aile. Le retour est plus lent et la pause varie d’un souffle à l’autre. Par moments, Odilon fléchit les jarrets et porte son poids sur une patte. Le cou stabilise le regard, la queue compense le déplacement du bassin. Les huit griffes gardent leur place.

Le vent passe entre les rangs de plumes. Les pointes se soulèvent et s’inclinent dans le sens de la rafale, davantage sur le côté exposé. Les longues rémiges et la queue réagissent plus lentement que les plumes du cou. Une plume mouillée se soulève moins. Ces gestes sont des choix d’animation. En mouvement réduit, la respiration reste discrète, le plumage et les appuis restent au calme.

Pour revoir ces gestes en gros plan, lancer `node scripts/film-odilon.mjs` avec Chromium de Playwright et FFmpeg. Le film **dist/repos/Odilon.mp4** dure 14 secondes à vitesse réelle. Le décor de la rue reste fixe et la mise au point se fait sur Odilon. L’option `--poses` produit huit vues sans encoder le film. Ajouter `--canvas` pour voir le rendu de secours.

Sur la pierre, le corps avance pendant que la tête reste presque fixe, puis le cou se projette vers l’avant. Les doigts prennent appui avant le pas suivant. Pendant la toilette, la pointe du bec suit la courbe d’une plume de l’aile. Si la rue détourne son attention, Odilon reprend la passe là où il l’avait interrompue.

En vol, le bras, le poignet et les extrémités des rémiges fléchissent successivement. L’effort au décollage et le vent modulent la cadence. Le retour tient compte de la place laissée par les objets. Sur les appareils compatibles, le moteur échantillonne trois poses voisines pour rendre le flou des battements rapides. Le mode de rendu léger et le réglage de mouvement réduit conservent une seule pose.

### La corneille sous la pluie

Dans `docs/odilon-abri.js`, la profondeur de l’appui, les montants et la direction du vent déterminent la quantité de pluie qui atteint chaque endroit. Odilon peut gagner un coin protégé et se retourner pour surveiller la rue. Sur la pierre humide, il raccourcit le pas. En chemin vers une noisette, il peut s’arrêter sur ses deux pieds pour l’examiner.

Les plumes, la pierre et la petite cuvette où il boit sèchent séparément. Après une averse, les pointes des plumes se regroupent encore sur la joue et l’épaule. Une secousse chasse une partie de l’eau. La goutte disparaît au contact du bec et la pluie peut reformer une goutte au même endroit.

Par temps d’orage, Odilon renonce à certaines sorties et reste plus souvent à l’abri dans le cadre. Une sortie peut exceptionnellement durer de huit à douze minutes, prolongation comprise. Le carnet conserve l’heure du retour entre les onglets et à la réouverture. Ces durées sont des choix d’animation.

### Comparer deux prises

`node tests/frames.mjs --clips` produit `dist/crow-study/Odilon.html`. La planche montre les mêmes poses à sec et sous l’effet de l’eau, une marche, un atterrissage et une approche interrompue par une rafale. Pour ajouter la comparaison avec une version antérieure, lancer d’abord la même commande avec `ODILON_SOURCE` pointant vers son dossier `docs/` (URL relative au dossier `tests/`), puis relancer sans cette variable. Les deux formats de fenêtre sont simulés sur la machine de test.

`node tests/charge.mjs --quick --auto --detour` force une seconde approche dans le contrôle de charge. Lancer les mesures séparément des captures.

### Repères expérimentaux

- [Itahara et Kano, suivi du regard chez la corneille à gros bec](https://pmc.ncbi.nlm.nih.gov/articles/PMC11007591/). L’orientation de la tête varie selon que la cible est immobile ou en mouvement.
- [Necker, déplacements de la tête pendant la marche des oiseaux](https://pubmed.ncbi.nlm.nih.gov/17987297/). Le modèle alterne stabilisation et avancée rapide en fonction des appuis.
- [Pennycuick, vitesses et battements d’ailes, tableau 2](https://www.pelagicos.net/MARS4040_6040/references/Pennycuick_2001.pdf#page=5). Les 3,84 battements par seconde relevés en vol chez la corneille mantelée donnent un ordre de grandeur pour la croisière.

Ces travaux concernent plusieurs espèces. Les durées, angles et trajectoires sont des choix d’animation pour Odilon. Les mesures servent de repères et les poses sont calculées en temps réel, sans enregistrement de mouvements individuels.

### La toilette de l’aile

Odilon tourne la tête et s’incline. L’aile du côté du bec se détache de la queue tandis que l’autre reste au flanc. Le bec descend sur une plume, la lisse puis se dégage avant que l’aile retombe. Après deux passes, Odilon relève la tête vers les toits. Un bruit de la rue peut suspendre le geste dès la rotation du cou.

La [prise de contrôle de la toilette](references/toilette.md) décrit les observations, les trois contacts et la façon de comparer deux versions avec `node tests/toilette.mjs`.

### La marche et le petit saut

Sur [la marche filmée au parc par Amer Mansour](https://www.pexels.com/video/crow-walking-at-the-park-5065230/), la vue de face permet de suivre le passage du poids d’une patte à l’autre. La [corneille mantelée de profil](https://uppbeat.io/stock-video/asset/hooded-crow-walking-on-green-park-lawn-56120) montre le placement du pied devant la poitrine. Dans [le ralenti de UK Wildlife](https://www.youtube.com/watch?v=RQdbtY4-xgo), vers 2 s, une patte cherche le prochain poteau tandis que l’autre pousse encore. Le [ralenti d’un grand corvidé dans l’herbe](https://uppbeat.io/stock-video/asset/slow-motion-raven-walking-in-grass-56446), vers 5 à 6 s, détaille le passage des doigts sous le corps puis leur extension vers l’avant.

Dans `docs/odilon-life.js`, chaque traversée fixe les appuis et leur durée. Le bassin passe sur la patte porteuse pendant que le cou compense l’avancée et le roulis du corps. Le regard se déplace rapidement autour du changement d’appui. Ce rythme s’inspire des [observations de la tête pendant la marche, notamment chez la corneille noire](https://www.winks-and-blinks.com/blinks-on-head-turns).

Dans `docs/odilon-stride.js`, le pied prend appui sur la griffe médiane avant de se soulever. Les doigts se rapprochent, se recourbent puis se déploient à l’approche du sol. Le point d’appui inclut la perspective de la pierre. Le jarret est calculé à partir du genou et du coussinet pour préserver la longueur des segments pendant le pas.

Au saut, les deux pattes se fléchissent et le corps prend de la vitesse avant de quitter la pierre. Une patte pousse encore quand l’autre s’avance. À la réception la première patte amortit la chute, puis la seconde prend appui. Les [mesures de la marche et du saut chez la pie](https://pubmed.ncbi.nlm.nih.gov/11500573/) ont guidé le décalage entre les pattes. Dans la démonstration, il s’écoule environ 37 ms entre les deux contacts. Cette durée est un choix d’animation pour le petit bond d’Odilon.

### Le repli à l’atterrissage

Trois prises de Birds in Slow Motion ont servi de références visuelles. Le [gros plan](https://birdsinslowmotion.com/footage/clips/bm-c-0022) montre la projection des pieds vers l’avant et l’ouverture des doigts de l’aile. La [vue de côté](https://birdsinslowmotion.com/footage/clips/bm-c-0024), entre 24 et 43 secondes environ, montre le carpe qui se relève alors que les pointes des rémiges restent basses. Dans [le plan plus large](https://birdsinslowmotion.com/footage/clips/bm-c-0026), entre 30 et 51 secondes environ, la corneille s’appuie sur les pattes, bascule vers l’avant et range les ailes avec un décalage visible. Ces temps indiquent des positions dans les aperçus ralentis. La vitesse de prise de vues est inconnue.

Dans `docs/odilon-life.js`, le premier contact des doigts avec la pierre fournit l’origine des temps. Le bassin avance au-dessus des pieds, la tête s’abaisse et la queue remonte pour rétablir l’équilibre. Dans `docs/odilon-fold.js`, le coude rentre vers le flanc et le carpe monte. Les onze rémiges modélisées de chaque main pivotent avec leurs couvertures puis se superposent près de la queue. La fin du geste varie selon le côté et le vent. La pierre impose un dégagement sous les pointes différent de celui d’un rocher isolé.

Le ralenti de démonstration a été recalculé à 400 poses par seconde et se lit à 50 images par seconde. Les aperçus animaliers ont servi à l’observation uniquement. Toutes les images du film proviennent du moteur d’Odilon.

### L’impulsion au décollage

Sur [la branche en forêt](https://birdsinslowmotion.com/footage/clips/bm-c-0001), la corneille s’abaisse, avance la poitrine et relève la queue avant de lâcher prise. Le [gros plan de face](https://birdsinslowmotion.com/footage/clips/bm-c-0002) montre la tête qui plonge en fin de séquence. Sur [le muret filmé par Ami Bornstein](https://uppbeat.io/stock-video/asset/crow-taking-flight-in-slow-motion-53390), on distingue particulièrement bien les ailes encore serrées vers 2,1 s, la poussée sur les deux pieds vers 2,6 s et les doigts pendants pendant le premier battement. Ces repères correspondent à la lecture des ralentis.

Dans `docs/odilon-launch.js`, le temps zéro marque le dernier appui des griffes. La poitrine bascule avant la détente. Pendant les 96 dernières millisecondes d’appui, la vitesse du bassin augmente et se prolonge dans la trajectoire de vol. Le tarse pivote autour de la griffe médiane. Les doigts se recourbent en vol, puis les pieds remontent sous le ventre. Si un montant gêne le départ, Odilon fait deux petits pas pour se tourner vers la rue.

Dans `docs/odilon-fold.js`, le carpe monte pendant que les rémiges pointent encore vers l’arrière. Les pointes décrivent un arc vers l’extérieur et s’écartent à la fin de la remontée. La première descente prend le relais de l’impulsion. La [mesure du transfert d’effort des pattes aux ailes](https://pubmed.ncbi.nlm.nih.gov/22972887/) concerne le diamant mandarin et la géopélie diamant. Les durées et les angles d’Odilon sont des réglages visuels. Les données de ces deux espèces servent à situer les phases du geste.

### Le vol battu et le passage au plané

Sur la [vue de face de Birds in Slow Motion](https://birdsinslowmotion.com/footage/clips/bm-c-0018), vers 10 à 11 s, les poignets remontent alors que les grandes rémiges pendent encore. Vers 17 s, les pointes des plumes externes se recourbent à des hauteurs différentes. La [vue de trois quarts](https://birdsinslowmotion.com/footage/clips/bm-c-0016), entre 14 et 18 s, montre comment l’aile reprend son envergure. Dans [le vol en extérieur filmé par Peter Falkingham](https://www.youtube.com/watch?v=pIF3TxiG-_U), on peut suivre les changements d’inclinaison de la silhouette. Ces temps renvoient à la lecture des vidéos.

Dans `docs/odilon-flight.js`, une courbe périodique commande l’épaule, une autre le poignet. À la remontée, le coude se rapproche du flanc et le poignet passe en avant. Les pointes restent en arrière puis s’écartent pendant la descente. Dans `docs/odilon-remiges.js`, chaque plume se courbe progressivement le long de son axe et pivote sur elle-même. La flexion augmente vers la pointe. Les rémiges du côté du corps suivent davantage le mouvement de l’avant-bras.

Au départ, Odilon peut s’élancer au ras de la pierre ou pivoter et prendre de la hauteur. À l’aller, un vent de face soutenu prolonge le vol battu. Au retour, il peut continuer à battre des ailes ou planer environ une demi-seconde. De petites corrections d’inclinaison et de queue subsistent. Les poignets se relèvent avant la reprise de la battue.

Si une rafale le déporte au-delà de l’appui prévu, Odilon peut interrompre son approche, virer au large et revenir de l’autre côté. Seule la pose effective des pattes déclenche le bruit de contact. Au crépuscule ou avec le mouvement réduit, il privilégie un retour direct.

Les [recherches sur les extrémités d’aile du choucas](https://pmc.ncbi.nlm.nih.gov/articles/PMC5454299/) éclairent le rôle des espaces entre les rémiges en vol battu et en plané. Le passage au plané s’inspire aussi des [observations sur l’hirondelle de fenêtre](https://doi.org/10.1098/rsif.2007.0215). La durée du plané et l’amplitude des flexions sont ajustées à la traversée de la fenêtre. La charge sur les plumes est estimée à partir de la phase de battue. Le modèle ne calcule pas l’écoulement de l’air.

## Le vent à la fenêtre

Le navigateur anime le plan en temps réel. Les nuages défilent derrière la butte. Leur côté éclairé dépend de la direction du soleil. Une même rafale infléchit les branches de l’olivier, soulève la feuille sur la pierre, froisse les plumes et atteint le rideau avec retard. La nuit, Odilon respire dans son aile, se tasse sur ses pattes et entrouvre quelquefois un œil. Ces mouvements viennent des articulations de la corneille.

La touche **P** suspend la scène. L’option de mouvement réduit arrête les gouttes, les déplacements des nuages et le mouvement de la végétation, atténue les gestes de la corneille et conserve le passage des heures. Dans le plan interactif, un premier geste active les sons.

Les [contrôles de lumière](blender/lumiere/README.md) comparent les ombres, la brume et la pluie dans le jeu. **node tests/atmosphere.mjs** conserve le contrôle des animations de la prise d’origine.

## La lumière sur la ville

Le [modèle de la rue Laffitte](blender/architecture/README.md) s’étend depuis les toits proches jusqu’à Montmartre. La caméra calée sur la photographie de Tangopaso ne se déplace pas. Blender prépare le relief, les normales, la lumière réfléchie et les sources du soir. Le navigateur calcule la position du soleil et retrouve les intervalles pendant lesquels chaque surface est exposée. Par temps variable, le vent pousse les ombres des nuages sur les toits. La hauteur et la distance des façades déterminent quand le soleil les atteint. L’appui et le plumage d’Odilon partagent la lumière à la fenêtre. La pierre sous un balcon reçoit moins d’eau qu’une toiture exposée.

Dans **Lumiere.blend**, les images 1 à 2 200 suivent l’après-midi et le soir. Les cinq suivantes comparent les solstices et trois portées de visibilité. Le [mode d’emploi](blender/lumiere/README.md) décrit le rapport entre le rendu de travail sous Cycles et la fenêtre du jeu.

Dans [**Rue.blend**](blender/rue/README.md), la même prise accompagne 69 mobiles et 15 véhicules en stationnement pendant 1 800 images. Les trajectoires, les cycles des feux, les fenêtres et les sources sont modifiables dans Blender.

## Les prises d’origine dans Blender

Les cinq prises ci-dessous servent encore aux montants, au rideau et au calcaire du premier plan. La ville visible entre les montants vient du modèle de la rue Laffitte.

La première vue de Montmartre reprend le cadrage de [la photographie de la rue Laffitte](https://commons.wikimedia.org/wiki/File:Rue_Laffitte_from_Credit_Lyonnais_HQ.jpg). Le [point de vue](https://www.google.com/maps/search/?api=1&query=48.871058,2.336817) est celui de la terrasse du Crédit lyonnais. L’appartement au premier plan est une fiction. La distance calculée au centre du dôme est de 1 795 mètres.

Le fichier **Montmartre.blend**, enregistré dans Blender 4.5.9 LTS, contient deux scènes. **01 · La fenêtre** réunit le calcaire, les lumières, les bords de la fenêtre et la ville. F12 lance le rendu fixe de nuit. **02 · Rue Laffitte** donne accès aux volumes de la rue et de la butte. Le mode Solide et la touche 0 du pavé numérique permettent de sortir de la caméra et d’examiner les maillages. Le texte « À lire · Odilon » intégré au fichier donne plus de détails.

La photographie de Tangopaso est projetée sur les surfaces de la ville à partir de la position de référence. Elle impose une perspective téléobjectif. La caméra de premier plan reste à 40 mm et f/5,6. La mise au point se fait à 3,34 m sur l’appui en calcaire. Le garde-corps est supprimé et la focale de la vue lointaine est réduite de 10 %. Odilon peut se tenir sur le bord extérieur ou avancer sur la pierre. La clé interne « fer » correspond désormais au bord extérieur et permet de conserver les anciennes sauvegardes. La projection est faite pour ce plan fixe. Déplacer librement la caméra révèle des étirements et des faces cachées simplifiées. Le mode Solide permet d’étudier ces volumes indépendamment de la photographie.

Le premier montage du balcon mélangeait cinq rendus Cycles du même point de vue. Les gouttes, la pluie, les ombres, les objets, le plumage et le mouvement de la corneille sont pilotés séparément. Les animations de seize appartements dans les vitres du cliché restent disponibles pour le contrôle des anciennes prises. Les vues de nuit et d’heure bleue combinent les prises réelles de Luc Viatour et Pierre Blaché. Le projet web contient déjà les rendus nécessaires.

La nuit, le campanile, le grand dôme et une partie du porche viennent de [Paris by night – Basilique du Sacré-Cœur de Montmartre](https://commons.wikimedia.org/wiki/File:Paris_by_night_-_Basilique_du_Sacr%C3%A9-C%C5%93ur_de_Montmartre.jpg) de Luc Viatour, pris le 17 octobre 2009 à 21 h 38 dans l’axe de la rue Laffitte. Le tirage Wikimedia Commons de 1 920 × 2 606 pixels est fourni sous le nom `laffitte-nuit.jpg`, sous [licence CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/). Les immeubles proches masquent la partie droite de la basilique sur cette photo.

Les toits, le ciel et le petit dôme à droite viennent de [Basilica of the Sacred Heart of Paris](https://commons.wikimedia.org/wiki/File:Basilica_of_the_Sacred_Heart_of_Paris,_11_January_2020.jpg) de Pierre Blaché, à l’heure bleue le 11 janvier 2020 à 17 h 46. Le fichier `butte.jpg` mesure 3 840 × 2 160 pixels et relève de la [dédicace CC0](https://creativecommons.org/publicdomain/zero/1.0/).

Les vues sont prises dans des conditions et depuis des hauteurs différentes. Blender recadre chaque image à échelle uniforme, aligne le clocher et le dôme sur le cliché de jour et corrige la couleur et l’exposition. Les adaptations photographiques de la vue nocturne et de l’heure bleue sont diffusées sous [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/). Les droits sur les autres éléments du projet restent ceux de leurs auteurs.

## Refaire les prises fixes d’origine

Depuis la racine des sources, avec Node 22.8 ou plus récent et Blender 4.5 disponible dans le chemin de recherche, lancer les commandes ci-dessous. Le dossier de sortie doit rester le même pendant ces opérations. Un processeur graphique OptiX est utilisé s’il est disponible.

```sh
npm ci
node scripts/masques.mjs
blender -b --factory-startup --python-exit-code 1 --python blender/laffitte.py -- --width 2080 --samples 24 --sill --save --sky nuit,jour,soleil,pluie,aurore
node scripts/cycles.mjs
blender -b dist/laffitte/Montmartre.blend --python-exit-code 1 --python blender/atelier.py -- dist/Montmartre.blend
npm run offline
```

Les [données et relevés](blender/geo/laffitte/README.md) sont fournis pour cette prise. Les scripts de téléchargement IGN ne sont utiles que pour mettre à jour le secteur. La [notice des images](references/plates.md) précise les sources et le rôle de chaque élément.


## À la fenêtre

Le premier clic ou toucher active le son. Odilon ne suit pas le curseur. Les jumelles en bas à gauche rapprochent la rue. Le bouton rond en bas à droite ouvre les réglages.

| Touche | Commande |
| --- | --- |
| G ou ? | Ouvrir ou fermer les réglages |
| R | Regarder la rue ou revenir au balcon |
| Échap | Fermer le panneau ou revenir au balcon |
| P ou Espace | Suspendre ou reprendre l’observation |
| S | Activer ou couper le son |
| F | Activer ou quitter le plein écran, selon le navigateur |

L’accessibilité comprend les mouvements réduits, le contraste renforcé et des descriptions pour lecteur d’écran.

La lumière et le rythme d’Odilon suivent **Europe/Paris**, où que se trouve le navigateur. Sur le site avec la météo en direct, les [estimations Open-Meteo](https://open-meteo.com/en/docs) sont demandées pour le toit du 19 boulevard des Italiens. Aucune géolocalisation du visiteur. Les nuages, les rafales, la chute des gouttes et le séchage sont simulés sur l’appareil. Un bulletin qui vieillit laisse progressivement place à une météo locale. Le dernier bulletin et l’humidité sont conservés à part.

Le navigateur conserve les visites, les trouvailles et les réglages dans le stockage local sous la clé `odilon-balcon-v2`. À la première ouverture, le balcon reprend les anciens carnets compatibles d’Odilon disponibles sur la même origine. Le carnet peut être effacé depuis **Vie à la fenêtre**.

### Le regard d’Odilon

Dès le troisième passage d’une même personne dans le carnet, Odilon peut suspendre sa toilette et la suivre des yeux. Les jumelles s’éclairent alors un instant. Appuyer sur **R** ou toucher les jumelles pour voir ce qu’il regarde. À tout autre moment, elles donnent sur le porche de la rue Laffitte. Le cadre reste fixe et la vie au balcon continue. **R**, **Échap** ou la flèche ramènent au balcon.

Après une semaine sans revoir un voisin, Odilon se redresse avant de se pencher. Si une silhouette passe à une heure inhabituelle, il incline la tête. S’il a vu deux voisins ensemble deux fois de suite et que l’un manque leur rendez-vous, il cherche un instant du regard celui qui manque. Ces gestes dépendent des passages observés dans la fenêtre. Avec les mouvements réduits, les jumelles restent disponibles et la rue reste immobile.

### Le carnet des voisins

Dans **Odilon.html**, choisir **G → Les voisins**. Une silhouette entre dans le carnet après un passage suffisamment dégagé. Les passages suivants révèlent son nom puis quelques souvenirs. Une pause, une fenêtre masquée ou un retour après plusieurs jours ne créent aucune observation rétroactive.

**Exporter mon quartier** télécharge un fichier JSON avec la graine, les souvenirs d’Odilon, les événements de la rue et les observations. Avant de déplacer le fichier HTML ou de changer de navigateur, conserver cette copie. **Restaurer mon quartier** vérifie le fichier et demande confirmation avant de remplacer la partie en cours. Fermer les autres onglets du jeu avant de restaurer.

La version 1 du registre recrée les identités à partir de la graine et de la date de départ. IndexedDB conserve les étapes, les souvenirs et les passages dans des catégories distinctes. Les passages et souvenirs sont limités à 48 de chaque sorte par personne. Si IndexedDB est indisponible, le navigateur essaie le stockage local. Sans stockage accessible, exporter avant de fermer la page.

Dans **Voisins.html**, déplier **Répertoire des 1 200 personnes** pour chercher un nom, une activité ou un lieu. Cette étude utilise sa propre graine (71129). Les prises historiques gardent le calendrier original. Les nouvelles scènes utilisent les horaires étendus. Les 20 personnages principaux et les 180 voisins réguliers ont chacun un récit écrit en français, avec un projet, un tournant et deux dénouements. La graine détermine le dénouement. Le registre compose les 1 000 autres biographies à partir de fragments français.

Pour suivre une famille, choisir **Un nouveau-né** ou **Vingt-cinq ans plus tard**, puis sélectionner un portrait dans l’arbre. La date détermine les âges, les études, le métier et la composition du foyer. Le calendrier du répertoire couvre trente ans. Les naissances et les installations sont prévues pour des familles déterminées et ne se répètent pas indéfiniment. Dans le carnet d’Odilon, les liens familiaux se dévoilent au fil des rencontres observées.

Déplier **Garde-robe** et choisir une pastille pour essayer une des quatre nuances de chaque coupe. Dans la rue, la météo, la sortie et le jour orientent le choix des vêtements. Les portraits et les vêtements sont dessinés localement. Les deux fichiers HTML fonctionnent séparément hors ligne.

Le [plan de réalisation](references/mille-vies.md) décrit les objectifs du quartier.

Pour vérifier la recherche, la visibilité, le refus d’une sauvegarde incorrecte et la restauration dans Chromium, lancer `npm run offline`, `npm run voisins` puis `node tests/quartier-offline.mjs`.

## Tests et fichier hors ligne

Avec Node.js 22.12 ou plus récent, lancer les commandes suivantes à la racine du dépôt.

```sh
npm ci
npm test
npm run build
```

Les tests couvrent les deux rues, les routines, le calendrier, les appuis, les trajectoires, les changements d’écran et la mémoire. La commande de construction produit `dist/Odilon.html`, `dist/Odilon-New-York.html` et `le-quartier/dist/Le-Quartier.html`. Ces fichiers s’ouvrent directement dans un navigateur récent et utilisent la météo locale. Le direct reste disponible sur le site. Sur un site HTTPS, un navigateur compatible peut aussi rouvrir le balcon hors ligne après une première visite complète.

### Vérification dans les navigateurs

Pour vérifier le site et le fichier autonome avec Chromium, Firefox et WebKit, exécuter les commandes suivantes.

```sh
npx playwright install chromium firefox webkit
npm run test:paris-pages
npm run test:browser
npm run test:regard
npm run test:lumiere -- --vues
npm run test:rue
npm run test:cache
npm run test:nuages
npm run test:qualite -- --vues
npm run test:gestes
npm run test:gestes -- --canvas
npm run test:heures
npm run test:continuite
npm run test:traversees
npm run test:reflets
npm run test:controle
npm run test:charge -- --bascule
npm run test:charge
npm run epreuve:lumiere
```

Pour mesurer le temps de dessin de la rue à qualité identique, lancer `npm run test:rue -- --mesure`. Après deux tours de chauffe, le test alterne Auto et Performance sur les mêmes 36 instants et compare huit tours par mode. Pour chronométrer la scène complète en paysage et en portrait, lancer `npm run test:charge -- --performance --quick` puis `npm run test:charge -- --ultra --quick`. Vérifier les résolutions dans les rapports avant de comparer les temps.

Après ces vérifications, `npm run bilan` assemble les vues, le graphique des temps de dessin et les mesures dans `dist/controle/Review.html`. Les [tirages facultatifs avec FFmpeg](references/controle.md#refaire-les-prises-sans-service-extérieur) ajoutent les films de la rue et de l’envol, deux minutes de pluie en plan fixe dans chaque format et les deux solstices. `npm run bilan:solstices` vérifie les prises de chaque heure et crée `dist/controle/Solstices.html` pour comparer deux films à la même minute de Paris.

Sur un poste Linux sans les bibliothèques nécessaires aux navigateurs, utiliser `npx playwright install --with-deps chromium firefox webkit` pour l’installation.

Le contrôle des commandes sert les fichiers locaux à l’adresse simulée du projet. Il vérifie le panneau des réglages, le son, les gestes tactiles, le clavier, les mouvements réduits, le passage en paysage et la conservation des réglages.

`npm run test:regard` rejoue les vendredis 22 et 29 mai 2026 à 8 h 39, heure de Paris, avec deux passages antérieurs dans un carnet d’essai. Chromium vérifie la réaction à Madeleine puis l’attente d’André, sur le site et dans le fichier autonome. Les captures se trouvent dans `dist/regard/`. L’option `-- --https` permet de servir le fichier à une adresse simulée lorsque le navigateur interdit les adresses `file://`.

Les essais de météo utilisent des bulletins inventés. Le contrôle du cache arrête la desserte HTTP, rouvre le balcon en septembre et en novembre puis rétablit le réseau. Les vues et planches se trouvent dans `dist/lumiere/`.

Sous Windows, si le navigateur WebKit de Playwright ne fournit pas `AudioContext`, le test vérifie que le balcon reste utilisable en silence. Chromium et Firefox vérifient le décodage des sons.

Avec `npm run test:browser -- --observe`, Chromium observe aussi le balcon pendant deux minutes sans intervention, puis rouvre la même fenêtre à différents moments. Les contrôles portent sur les départs, les retours, la nuit au dortoir et les souvenirs après un an.

## Contrôles supplémentaires

`node tests/takes.mjs dist/prises --parallel` enregistre huit planches de contrôle pendant deux minutes à vitesse réelle, sans ouvrir les commandes. `node tests/frames.mjs` et `node tests/frames.mjs --canvas` examinent ensuite les contacts et les changements de lumière sur deux formats. Ces scénarios imposent les gestes à observer, y compris au cours de la nuit.

## Crédits

[Sources, adaptations et licences des éléments du balcon](references/credits.md)

La corneille est animée en trois dimensions en temps réel, avec un rendu WebGL 2 ou Canvas 2D. Photographie de Paris par Tangopaso, domaine public. Relief et bâti © IGN, BD TOPO®, RGE ALTI® et MNS LiDAR HD, décembre 2026, Licence Ouverte 2.0. Les éléments de chambre ont été adaptés avec OpenAI ImageGen. Les cris, les bruits d’ailes et les ambiances de rue et de pluie ont été produits avec OpenAI Sound.

- [Open-Meteo](https://open-meteo.com/) pour les estimations adaptées au jeu, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Le service gratuit est prévu pour un [usage non commercial](https://open-meteo.com/en/terms).
- Pour la comparaison facultative dans le carnet, [prévisions archivées](https://open-meteo.com/en/docs/historical-forecast-api) et [rayonnement satellitaire DWD, EUMETSAT MTG](https://open-meteo.com/en/docs/satellite-radiation-api) via Open-Meteo. Les calculs de biais et d’écart sont propres à cette étude.
- Ville de Paris, chaussées, signalisation et [éclairage public](https://opendata.paris.fr/explore/dataset/eclairage-public/), [ODbL](https://opendatacommons.org/licenses/odbl/).
- Three.js r180, [licence MIT](docs/vendor/three-LICENSE.txt).
- Inter, [SIL Open Font License 1.1](docs/vendor/inter-LICENSE.txt).
