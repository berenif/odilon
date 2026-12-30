# Crédits du balcon d’Odilon

## Prise et architecture

Le projet vient du [Laboratoire Humain](https://github.com/berenif/LaboratoireHumain). La vue de la rue Laffitte est une reconstitution depuis le toit du 19 boulevard des Italiens. L’intérieur de l’appartement est fictif.

- Tangopaso, [Rue Laffitte depuis le Crédit Lyonnais](https://commons.wikimedia.org/wiki/File:Rue_Laffitte_from_Credit_Lyonnais_HQ.jpg) et [vue large de Montmartre](https://commons.wikimedia.org/wiki/File:Sacr%C3%A9-Coeur_from_Credit_Lyonnais_HQ.jpg), 25 novembre 2010. Domaine public. Repères de caméra, alignement, relevés de grain et de teinte.
- © IGN, [BD TOPO®](https://www.data.gouv.fr/datasets/bd-topo-r), [RGE ALTI®](https://www.data.gouv.fr/datasets/rge-alti-r), [MNS LiDAR HD](https://www.data.gouv.fr/datasets/mns-lidar-hd) et [nuages de points LiDAR HD](https://www.data.gouv.fr/datasets/nuages-de-points-lidar-hd). Mission 22LHDKE des 2 et 3 mars 2023, extraction du 29 décembre 2026, [Licence Ouverte 2.0](https://www.data.gouv.fr/pages/legal/licences/etalab-2-0). Emprises, altitudes, relief et visibilité recalés dans le repère du toit. Voir la [notice géographique](https://github.com/berenif/odilon/blob/main/blender/geo/laffitte/README.md).
- © Ville de Paris, Direction de la voirie et des déplacements. [Chaussées](https://opendata.paris.fr/explore/dataset/plan-de-voirie-chaussees/), [signalisation tricolore](https://opendata.paris.fr/explore/dataset/signalisation-tricolore/) et [éclairage public](https://opendata.paris.fr/explore/dataset/eclairage-public/) sous [ODbL](https://opendatacommons.org/licenses/odbl/). Les [sections de chaussée](https://github.com/berenif/odilon/blob/main/blender/cadrage/prise.json) et [24 sources reprojetées](https://github.com/berenif/odilon/blob/main/blender/lumiere/lampes.json) accompagnent les sources.
- [Références architecturales de Notre-Dame-de-Lorette et du Sacré-Cœur](https://github.com/berenif/odilon/blob/main/blender/architecture/README.md#sources), dont Art, Culture et Foi, la Fondation Avenir du Patrimoine à Paris et la basilique du Sacré-Cœur. Les photographies complémentaires ont été consultées comme références visuelles.

## Images d’origine, corneille et son

Les premières prises Cycles de la fenêtre servent aux montants, au rideau et à la pierre de l’appui. La ville centrale provient des maillages de la rue et de la butte.

- Luc Viatour, [Paris by night, basilique du Sacré-Cœur de Montmartre](https://commons.wikimedia.org/wiki/File:Paris_by_night_-_Basilique_du_Sacr%C3%A9-C%C5%93ur_de_Montmartre.jpg), 17 octobre 2009, [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/).
- Pierre Blaché, [Basilica of the Sacred Heart of Paris](https://commons.wikimedia.org/wiki/File:Basilica_of_the_Sacred_Heart_of_Paris,_11_January_2020.jpg), 11 janvier 2020, [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
- Recadrage, alignement et étalonnage des adaptations photographiques de nuit et d’heure bleue sous [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/). Les autres éléments gardent leurs propres attributions.
- Les éléments de chambre ont été adaptés avec OpenAI ImageGen. Les textures d’Odilon et les objets viennent du projet initial. Cris, bruits d’ailes et ambiances de rue et de pluie produits avec OpenAI Sound. Les films de contrôle sont silencieux.
- La corneille est un modèle articulé en temps réel. Les véhicules, cyclistes, passants et parapluies sont construits dans les [sources de la rue](https://github.com/berenif/odilon/blob/main/blender/rue/README.md). Les déplacements, les phases des feux, les foyers allumés et l’éclairage des monuments suivent des hypothèses d’animation.

## Soleil, météo et vérifications facultatives

- Contrôles de l’horloge solaire pour les 21 juin et 21 décembre 2026. [IMCCE, Observatoire de Paris](https://promenade.imcce.fr/fr/pages6/852.html) pour le passage au méridien et le crépuscule civil. Time and Date pour la durée du jour à Paris en [juin](https://www.timeanddate.com/sun/france/paris?month=06) et en [décembre](https://www.timeanddate.com/sun/france/paris?month=12). Ces tables sont indépendantes des bulletins de nébulosité.
- Calcul de la position solaire d’après les [équations de Meeus présentées par la NOAA](https://gml.noaa.gov/grad/solcalc/calcdetails.html). Extinction atmosphérique d’après la convention de portée de l’[Organisation météorologique mondiale](https://www.weather.gov/media/epz/mesonet/CWOP-WMO8.pdf#page=214).
- [Open-Meteo](https://open-meteo.com/en/docs) pour les estimations de modèle utilisées à l’adresse fixe du toit. Interpolation du vent, de la visibilité et des flux solaires, simulation du mouillage et du séchage. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) et [conditions du service](https://open-meteo.com/en/terms).
- [Relevés de Paris-Montsouris diffusés par MeteObs](https://meteobs.fr/station.php?id=75114001), station 75114001, 30 décembre 2026 de 7 h à 12 h, heure de Paris. [Météo-France, données horaires sous Licence Ouverte 2.0](https://www.data.gouv.fr/datasets/donnees-climatologiques-de-base-horaires). Comparaison avec la simulation locale sans bulletin aux mêmes heures. Les hauteurs de pluie absentes sont laissées vides. La scène ne consulte pas cette station.
- [METAR de Paris-Le Bourget, LFPB, diffusé par Aerobreak](https://map.aerobreak.com/aerodrome-LFPB.html?ct=basesulm%7Caerodromes&d=1795819474&jumpfrom=LFPT&lg=2.0338888888889&lt=49.092222222222&z=12), le 30 décembre 2026 à 13 h UTC. Comparaison ponctuelle du ciel, de la visibilité et des précipitations avec la simulation locale. La page affiche le dernier message disponible et peut changer.
- Pour l’essai séparé, [prévisions archivées](https://open-meteo.com/en/docs/historical-forecast-api) et [rayonnement satellitaire DWD SIS v4, EUMETSAT MTG](https://open-meteo.com/en/docs/satellite-radiation-api) via Open-Meteo. Les données demandées à l’initiative du lecteur sont rapprochées par seconde UTC et résumées localement. Les prises de référence emploient des bulletins de synthèse.
- Liens de visionnage manuel de Skyline Webcams, [tour Eiffel et Invalides](https://www.skylinewebcams.com/fr/webcam/france/ile-de-france/paris/tour-eiffel.html) et [Sacré-Cœur](https://www.skylinewebcams.com/fr/webcam/france/ile-de-france/paris/le-sacre-coeur-de-montmartre.html). Aucun extrait, flux ou relevé de caméra dans le projet. Respecter les [conditions de Skyline](https://www.skylinewebcams.com/en/terms-of-use.html) et du fournisseur d’origine de tout autre flux.

## Logiciels et polices

- [Three.js r180](https://github.com/berenif/odilon/blob/main/docs/vendor/three-LICENSE.txt), licence MIT.
- [Inter](https://github.com/berenif/odilon/blob/main/docs/vendor/inter-LICENSE.txt), SIL Open Font License 1.1.
- Les textes complets des deux licences figurent dans `docs/vendor/` et dans les pages autonomes qui les utilisent. Les scènes de travail ont été préparées dans Blender 4.5.9 LTS avec Cycles. Les contrôles utilisent Playwright, Chromium, Sharp et FFmpeg.
