# Rue Laffitte · La rue au crépuscule

Dans **Odilon.html**, regarder en bas de la rue, à droite du clocher. Les
voitures remontent vers Notre-Dame-de-Lorette. Sur la chaussée mouillée,
les reflets rouges se rapprochent des roues quand un véhicule tourne. Les
feux de freinage se détachent des feux de position. En fin de soirée, les
bureaux s’éteignent et quelques appartements restent éclairés sur la butte.

Pour comparer les passages sans attendre la nuit, lancer **npm run lumiere**
et ouvrir **dist/lumiere/Lumiere.html**, puis **Rue**. La scène rejoue le
19 octobre 2026 à partir de 19 h 18, sous une pluie fictive. La lecture
suit un cycle de 72 secondes. **Espace** interrompt ou reprend le mouvement,
les flèches changent de repère, **O** masque Odilon et **F** isole la vue.
Le carnet et le service météo restent à l’écart de ces essais.

Dans **Odilon.html**, [les habitants et la file de la rue Laffitte](../../references/rue-laffitte.md)
suivent le calendrier du carnet. La séquence de 72 secondes reste disponible
dans l’étude pour comparer les rendus à un instant précis.

## Ce qui suit Paris

Le soleil et les bulletins restent ceux de
[l’étude de lumière](../lumiere/README.md). La circulation, les occupants,
les horaires des monuments et les phases des feux sont des choix d’animation.
Aucun flux vidéo, suivi de véhicule ou relevé de présence n’intervient.

- [La voie](../../docs/odilon-voie.js) reprend la position, les axes, la
  courbure et les 18 sections du [relevé](../cadrage/prise.json). La caméra,
  les maillages des bâtiments, les optiques et l’ouverture de fenêtre sont
  communs aux versions de jour et de nuit. Les boîtiers et les passages
  peints sont ceux du [quartier](../architecture/quartier.py).
- [La circulation de l’étude](../../docs/odilon-trafic.js) fait avancer une file à
  pas de 125 ms et interpole la position de chaque véhicule. Les freins
  tiennent compte de la distance disponible et de la vitesse du précédent.
  Les deux feux ont un décalage de 25 secondes. Les rues transversales et
  les traversées piétonnes disposent de créneaux réservés. La fréquentation
  varie avec l’heure de Paris et le jour de la semaine. La pluie et la neige
  réduisent les vitesses de croisière.
- Les [carrosseries](../../docs/odilon-vehicules.js) et les
  [passants](../../docs/odilon-passants.js) sont construits en mètres.
  Les pédales et les articulations suivent la distance parcourue. Les
  façades, potelets et ferronneries occultent les voyageurs grâce au
  [tampon de profondeur](../../docs/odilon-relief.js). L’activité de la
  rue ne consomme aucun tirage aléatoire du calendrier d’Odilon.
- Les [phares et feux](../../docs/odilon-phares.js) répondent à la hauteur
  du soleil, aux précipitations et à la visibilité. Le halo suit la part
  visible de la lentille. Quand le capot passe devant son centre de profil,
  le reste de la lentille continue de briller. Une occlusion complète
  éteint le halo. [Sur l’asphalte](../../docs/odilon-asphalte.js), la
  rétention d’eau calculée dans Cycles fragmente le reflet mobile. Elle
  disparaît plus vite sur les aspérités. Les ombres de contact ne passent
  pas sur les murs en pierre. Les reflets des sources mobiles et les
  pénombres sont des approximations locales pour ce seul point de vue.
- En pause, l’horloge de la circulation s’arrête avec Odilon. Le réglage
  de mouvement réduit conserve une pose de rue. Le navigateur développe
  les véhicules et leurs ombres sur un fil séparé quand il le permet.
  Le calcul synchrone conserve les mêmes trajectoires et les mêmes modèles.

## Circuits du soir

Les [horaires](../../docs/odilon-horaires.js) utilisent le jour civil de
Paris. Après minuit, une pièce suit encore le programme de la veille. Les
bureaux ont des horaires différents des cuisines et des salons. Les lampes
de rue restent allumées quand la terrasse et les monuments baissent
d’intensité. La couleur des sources et les rebonds sur la pierre proviennent
des deux [passes d’émission](../lumiere/soir.py) de Cycles.

Pour refaire la carte des circuits après un nouveau rendu des passes,
lancer **node scripts/circuits.mjs**. Le script regroupe les carreaux des
grandes baies, repère les autres foyers par composantes connexes et prolonge
les indices sur la lumière indirecte. La carte sans perte conserve deux
indices par pixel, dans les canaux rouge et vert pour les logements, bleu
pour les sources de veille. Le relevé actuel distingue 669 groupes du soir,
116 groupes tardifs et cinq circuits particuliers. Un groupe peut réunir
plusieurs fenêtres proches. Ces nombres ne donnent pas un décompte de foyers
réels. Aucune lumière n’est ajoutée aux pixels de ciel.

## Rue.blend · 72 secondes à 25 images par seconde

Le fichier se lit dans Blender 4.5.9 LTS, sans exécuter de script à
l’ouverture. La vue caméra montre le capteur entier. Les deux tracés de
la collection 08 définissent les ouvertures ordinateur et téléphone.
L’image 1 correspond à 19 h 18 à Paris, l’image 1 276 au passage des
reflets à 51 secondes. La dernière image est 1 800.

La collection 10 contient les sources du soir, la 11 les véhicules garés,
la 12 la file et le trafic transversal et la 13 les piétons. Les 69 mobiles
ont chacun leurs courbes de déplacement. Les clés de forme animent les
pas et le pédalage. Pour isoler le passage d’un phare, suivre le véhicule
dans la collection 12, puis ses deux sources et les matériaux de ses feux.
Les 96 surfaces vitrées animées se rattachent aux circuits par projection.
Les six lentilles reprennent les phases des deux feux de la rue.

Le tirage Cycles utilise AgX. Les rebonds, la brume et la réponse du verre
diffèrent du compositing Web. L’encadrement intérieur, l’oiseau et les
gouttes au premier plan vivent dans le navigateur. Les deux versions
partagent les positions de la rue, les courbes de lumière et la caméra.

Partir du [fichier architectural](../architecture/README.md) dans
`dist/architecture/` et de la passe `interieurs.exr` préparée par
[pieces.py](../lumiere/pieces.py) dans `dist/calcul/`. Si la passe est
déjà présente, commencer à la deuxième ligne.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python blender/lumiere/pieces.py -- dist/calcul
node scripts/rue.mjs dist/calcul
blender -b --factory-startup --disable-autoexec dist/architecture/Architecture.blend --python-exit-code 1 --python blender/rue/animation.py -- dist/calcul dist/rue/Rue.blend
blender -b --factory-startup --disable-autoexec dist/rue/Rue.blend --python-exit-code 1 --python blender/rue/verifier_rue.py -- dist/calcul --detail
```

Le contrôle rouvre la scène, vérifie l’empreinte des bâtiments et du
capteur, les deux fenêtres de cadrage, les positions dans le temps,
les poses articulées et les images embarquées. Il écrit ses mesures dans
`dist/calcul/controle-rue.json`. L’option `--detail` produit le tirage
rapproché de la chaussée à l’image 1 276.

## Vérification et provenance

**npm test** compare la projection au modèle photographique, les distances
entre véhicules, la séquence des feux, la cadence et les horaires de part
et d’autre de minuit. **npm run test:rue** mesure les pixels aux six
lentilles des feux et sur la chaussée, à sec puis après la pluie.
**npm run test:cache** contrôle la réouverture sans
réseau. **npm run test:lumiere -- --vues** vérifie aussi le passage au
rouge et la traversée dans les deux formats.

La photo de [Tangopaso](https://commons.wikimedia.org/wiki/File:Rue_Laffitte_from_Credit_Lyonnais_HQ.jpg),
domaine public, sert de repère visuel. Les [sources de l’architecture](../architecture/README.md)
et les [sources de lumière](../lumiere/README.md) restent inchangées.
Chaussées, signalisation et [éclairage public](https://opendata.paris.fr/explore/dataset/eclairage-public/)
© Ville de Paris, [ODbL](https://opendatacommons.org/licenses/odbl/).
Les [24 positions et flux](../lumiere/lampes.json) servent à la ville.
Les 16 foyers du tronçon visible éclairent aussi les mobiles. Un seul
support a une hauteur renseignée, 7 m. Les autres sont estimés à 6,4 m.
