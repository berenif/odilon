# Rue Laffitte depuis le boulevard des Italiens

La [photographie de Tangopaso](rue-laffitte.jpg) donne le point de vue.
Son horodatage indique le 25 novembre 2010 à 10 h 56 min 55 s. La
[seconde vue prise plus à l’ouest](https://commons.wikimedia.org/wiki/File:Sacr%C3%A9-Coeur_from_Credit_Lyonnais_HQ.jpg)
montre le retour des toits derrière le mur-rideau et le revers des enseignes.
Les deux clichés ont été placés dans le domaine public par leur auteur.
Pour superposer le premier cliché et le modèle, ouvrir **Architecture.html**,
choisir **Photo**, puis **Superposer**.

![De gauche à droite, la photographie de 2010, le modèle initial et le troisième tirage](facades.webp)

## Trois comparaisons successives

Chaque examen indépendant a porté sur le dernier tirage disponible. Les
séquences au niveau du trottoir renseignent les menuiseries et les ouvrages
en saillie. Pour les silhouettes et les hauteurs relatives, la photographie
depuis le toit garde la priorité.

1. **Toits et cours.** Dans [Paris rooftops](https://mixkit.co/free-stock-video/paris-rooftops-4354/),
   les solins épousent les différentes pentes. Les conduits partagent des
   souches de largeurs inégales. La [vue des immeubles parisiens](https://mixkit.co/free-stock-video/european-style-buildings-4352/)
   montre la succession des pignons, croupes et terrasses. Sept emprises ont
   été redécoupées en ailes dans [cours.py](../blender/architecture/cours.py).
   La rive est retrouve ses groupes de mitrons et ses paraboles. À l’ouest,
   les tasseaux du retour en cuivre changent de direction à l’arêtier.
2. **Rotonde et bureaux.** Dans [Rue Laffitte, de 2 min 13 s à 2 min 41 s](https://www.youtube.com/watch?v=8yNSzQXZ2k0&t=133s),
   on distingue la coquille dans le cintre, le balcon arrondi et un étage
   de balustres de pierre entre les ferronneries. Le [pan coupé](../blender/architecture/angle.py)
   reprend cet ordre. Sur le boulevard, les vitres reflètent le bâtiment
   opposé. Le [contrechamp](../blender/architecture/pavillon.py) fournit
   les volumes réfléchis et les stores sont réglés par pièce. Le
   [plan rapproché de bureaux](https://mixkit.co/free-stock-video/huge-building-covered-by-windows-shot-from-below-40680/)
   sert à distinguer les stores des reflets.
3. **Façades en enfilade et ombres.** [À partir de 3 min 05 s](https://www.youtube.com/watch?v=8yNSzQXZ2k0&t=185s),
   des persiennes ivoire passent sous un balcon court, puis les garde-corps
   redeviennent étroits. Les profils de la [rive est](../blender/architecture/quartier.py)
   différencient ainsi les travées, consoles, lucarnes et lignes de balcon.
   La croupe en zinc de la rue Pillet-Will et les potelets de la terrasse
   reprennent le cliché de 2010. Au soleil rasant, la modélisation du bord
   des ardoises et les [visées supplémentaires](../blender/lumiere/rayons.py)
   réduisent les pointillés d’ombre sur les toits.

## Ce que vérifient les mesures

- Dans le [rapport du tirage](../atelier/architecture/mesures.json), les
  14 repères comparent un point du cliché au bord visible le plus proche
  de la pièce attendue. Les autres contrôles vérifient les 17 ouvrants de
  l’attique, les 243 visées de chaussée et les contacts avec les toitures.
  Les huit souches sont sondées aux deux bouts et au milieu, les trois
  mâts à leur pied. Le test ignore les accessoires eux-mêmes.
- Le [test d’éclairement](../tests/lumiere.test.mjs) rejoue le 21 mars 2026
  à 16 h 24, heure de Paris. Il compte les points d’ardoise où le canal vert
  se trouve au moins 18 niveaux au-dessous des deux voisins verticaux, sur
  trois pixels d’ardoise. Le pignon passe de 404 à 1 point isolé sur
  13 509 points observés dans la dernière version, la rotonde de 641 à 2
  sur 9 139. Il s’agit d’un indicateur de crénelage à cet instant précis.
  Les trois éclairages de l’atelier servent en parallèle
  à vérifier les ombres, les reflets et l’invariance des matières.

Les occultations de la vue aérienne, les rénovations depuis 2010 et le
décalage de date avec le relevé IGN de 2023 limitent la précision. Les
parties cachées, le détail des sculptures, les intérieurs et les réglages
des stores restent des interprétations. La fourchette de 3,5 à 5 mm vient
des [épaisseurs usuelles d’ardoise](https://www.cupapizarras.com/fr/ardoise-naturelle-couverture/ardoises/).
L’épaisseur exacte sur place est inconnue. Les vidéos ont servi à
l’observation et ne sont pas incluses dans le jeu.
