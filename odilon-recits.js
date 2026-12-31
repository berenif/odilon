// Numéro historique, lieu, souvenir, projet, tournant et deux dénouements.
// Les textes restent indépendants des noms et des dates tirés par le carnet.
const lignes=`
0|cour|Nora apprenait les rues en livrant les journaux de son père.|tracer une tournée sans escaliers|Un fauteuil bloque le passage du matin.|Elle fait ouvrir la cour aux livreurs.|Le détour devient sa piste de course.
1|pain|André composait les menus du quartier en plomb.|réimprimer celui du premier café|Luc retrouve un tarif taché de beurre.|Les prix en francs reviennent en vitrine.|Madeleine garde le seul exemplaire.
2|livre|Madeleine glissait des poèmes dans les livres rendus en retard.|retrouver une lectrice anonyme|Une réponse arrive au dos d’une ordonnance.|Deux tasses attendent à la bibliothèque.|Les billets passent désormais par André.
3|cour|Sam sortait de garde quand les jardiniers ouvraient le square.|ménager un coin de repos aux équipes de nuit|Une voisine prête deux chaises pliantes.|Le porche accueille le petit déjeuner.|Les chaises repartent à l’hôpital.
4|pain|Luc a gardé le levain de sa première patronne.|sauver une recette de seigle|La première fournée ne lève pas.|Le jeudi sent de nouveau le seigle.|Il confie le levain à Samir.
5|art|Alma accrochait ses premiers dessins avec des pinces à linge.|céder un mur aux enfants|Louise reçoit cinquante enveloppes.|La cimaise descend à hauteur d’enfant.|Les dessins occupent les fenêtres de la cour.
6|pain|Samir pelait les fèves avec sa tante les soirs de fête.|servir un dîner à prix libre|Inès apporte des légumes dépareillés.|Une grande table traverse la salle.|Des portions partent vers le foyer voisin.
7|fleur|Chiara pressait les fleurs invendues entre deux dictionnaires.|composer un bouquet sans rien couper|Une cliente apporte des branches tombées.|Les balcons fournissent le dimanche.|Le bouquet sec rejoint la galerie.
8|art|Yan traçait à la craie les ombres de ses camarades.|mesurer le recul du soleil en hiver|Pauline lui prête une boussole.|Le plan éclaire un projet de verrière.|Une frise bleue marque le solstice.
9|cour|Pauline a grandi au-dessus d’une cour toujours fermée.|rouvrir le passage entre les ateliers|Un plan de cave révèle une seconde porte.|La clé circule entre artisans.|Un banc prend place devant le mur.
10|art|Abel a appris à dorer sur les chutes de son premier atelier.|encadrer un prix de concours oublié|Une inscription apparaît sous la feuillure.|Le cadre retourne à la lauréate.|Solène expose le dos du cadre.
11|livre|Lila racontait le trajet de l’école à sa petite sœur.|inventer un alphabet des enseignes|Sa classe cherche encore le W.|Une vitrine de wagons complète le cahier.|Les élèves dessinent une enseigne imaginaire.
12|cour|Mado cousait des poches secrètes dans les vestes de scène.|rendre un médaillon trouvé dans une doublure|Un ancien machiniste reconnaît le costume.|Le bijou retrouve sa chaîne.|La troupe le porte le soir des premières.
13|livre|Émile reliait les factures de sa mère avec du fil rouge.|sauver le registre mouillé de la cour|Les signatures déteignent sur le buvard.|Une reliure neuve rejoint le porche.|Il distribue les feuillets aux familles.
14|art|Solène taillait des tampons dans des gommes d’école.|signer son premier cadre|Abel lui laisse les clés un samedi.|Une petite étoile marque ses angles.|Elle choisit un timbre à sec au revers.
15|art|Louise notait les questions des visiteurs timides.|ouvrir la galerie avant les bureaux|Trois personnes attendent sous le store.|Le café du mardi se tient parmi les toiles.|Les visites passent à la pause de midi.
16|art|Félix a hérité d’un appareil dont le retardateur se coince.|prendre une photo où il figure aussi|Rose tend une ficelle jusqu’au déclencheur.|Le couple accroche le tirage au café.|Le flou devient une carte de vœux.
17|livre|Rose traduisait les cartes de sa grand-mère à voix haute.|restituer un mot intraduisible|Chiara croit reconnaître un nom de fleur.|Une anémone illustre la traduction.|Le mot garde ses deux langues en marge.
18|cour|Marcel reconnaît chaque pavé depuis sa première tournée.|transmettre ses raccourcis à Inès|Une borne condamne son virage préféré.|Ils livrent à deux au petit matin.|Il lègue un carnet de plans pliés.
19|fleur|Inès vendait des bottes de radis à côté de son père.|réserver les fanes aux cuisines du passage|Samir teste un potage vert vif.|Des cageots séparés arrivent chaque jeudi.|Les fanes nourrissent le compost de la cour.
20|art|À huit ans, les plans de métro couvraient un mur de la chambre.|dessiner les stations à pied|Le compteur de pas tombe en panne.|Le parcours se mesure en chansons.|Une règle de géomètre remplace le compteur.
21|cour|Une chute sur un seuil a laissé une cicatrice au genou.|inventorier les ressauts du quartier|La pluie révèle une marche invisible.|Une rampe en bois apparaît.|Une bande claire souligne le bord.
22|livre|Le premier atlas venait d’une brocante scolaire.|rendre leur nom aux impasses|Deux plaques se contredisent.|La mairie confirme l’ancien tracé.|Les deux noms restent sur la carte.
23|art|Un oncle faisait des bateaux avec ses calques rejetés.|monter une flottille en papier|Le bureau met de côté ses grands formats.|Les coques flottent au bassin.|La flotte pend au plafond de l’atelier.
24|cour|Les étés se passaient sous une marquise en verre armé.|reconstituer un abri disparu|Un ferronnier retrouve le moule.|Une seule travée renaît.|La maquette reste sous le porche.
25|art|Les cahiers de vacances finissaient remplis de fenêtres.|compter les volets encore peints à la main|Deux façades passent au gris.|Un nuancier rejoint le syndic.|Les couleurs survivent sur des cartes.
26|livre|Un déménagement a mélangé toutes les photos de famille.|dater les clichés grâce aux corniches|Un balcon manque sur un tirage.|Le puzzle tient sur une double page.|Une promenade remplace les légendes.
27|fleur|À la maison, un lierre indiquait la hauteur des enfants.|faire grimper une plante au bureau|La corde casse au troisième étage.|Les boutures gagnent chaque fenêtre.|Une treille basse habille la cour.
28|cour|Le grand-père savait reconnaître une fuite à l’oreille.|retrouver une canalisation enterrée|Une flaque persiste par beau temps.|Le plombier ouvre le bon regard.|La source alimente un bac à fleurs.
29|art|Une ancienne boîte de compas contient un minuscule miroir.|dessiner le plafond du passage|Le reflet inverse toutes les lettres.|Le relevé sert aux peintres.|Un livre accordéon se lit à rebours.
30|livre|Les trajets d’école se faisaient en comptant les réverbères.|publier une carte de la nuit|Une lampe s’éteint toujours à minuit.|Le gardien explique la minuterie.|La promenade commence une heure plus tôt.
31|art|Les premières économies ont payé un stylo à encre blanche.|redessiner la ville sur papier noir|Un collègue renverse son café.|La tache devient la Seine.|Le dessin repart sur une vitre fumée.
32|pain|Un goûter partagé a scellé la première amitié de bureau.|retrouver le goût d’un chausson aux poires|Luc propose une pâte salée.|Les collègues votent pour le cumin.|La recette revient au sucre roux.
33|cour|Une enfance près des rails a donné le goût des ponts.|franchir deux tables sans appui|Les baguettes de balsa ploient.|Une arche tient sous les dossiers.|Les plans passent à la classe de Lila.
34|art|La première chambre donnait sur un mur aveugle.|ouvrir une fenêtre en trompe-l’œil|Une voisine demande une vue de mer.|Un phare se dresse en plein Paris.|La fresque donne sur une autre cour.
35|livre|Une règle d’écolier porte encore les initiales de quatre cousins.|retrouver les bureaux de leur apprentissage|Un magasin a remplacé la salle des plans.|La famille s’y donne rendez-vous.|Le récit prend la forme d’un dépliant.
36|fleur|Le premier bureau sentait le bois de cèdre.|parfumer les tiroirs sans essence|Une chute de bois voyage dans la poche.|Des copeaux remplissent des sachets.|Un horticulteur conseille la lavande.
37|art|Les dimanches commençaient par une visite de chantier.|dessiner une grue en mouvement|Le chantier s’arrête trois semaines.|Les poses deviennent un petit film.|Un héron de métal remplace la grue.
38|cour|Un voisin malvoyant racontait la rue par ses textures.|graver un itinéraire tactile|Un essai en plâtre casse en chemin.|Une plaque de bronze prend le relais.|La carte tient sur du tissu brodé.
39|livre|Une tante gardait les talons de ses billets de train.|cartographier ses escales|Un tampon révèle un départ de nuit.|La carte part à la gare.|Un album circule par la poste.
40|art|Le dessin industriel a commencé avec des patrons de couture.|habiller une colonne de papier|Le vent déchire la première manche.|Le patron passe en toile cirée.|Les bandes décorent une vitrine.
41|cour|Le premier salaire a financé un tabouret bancal.|construire un siège sans vis|Une traverse se déboîte au café.|Les apprentis testent la deuxième série.|Le prototype devient porte-plante.
42|fleur|Un jardin ouvrier longeait le chemin du collège.|repérer les toits cultivables|La concierge ouvre une lucarne.|Trois bacs montent sur la terrasse.|Les semis déménagent au rez-de-chaussée.
43|art|À l’école, les ombres des arbres servaient de cadran.|corriger l’heure peinte sur une façade|Une photo ancienne montre un chiffre effacé.|Le midi solaire retrouve sa ligne.|Une plaque explique le décalage.
44|cour|La première boîte à outils pesait plus que le cartable.|alléger la tournée des serrures|Une clé de cave résiste au nouveau trousseau.|Un apprenti prend les doubles.|Une armoire à clés reste au porche.
45|art|Une étagère brûlée a révélé le dessin du chêne.|réparer une table de bistrot|Sous le vernis apparaît un damier.|La table accueille les joueurs du soir.|Son plateau rejoint la salle de dessin.
46|cour|Le bruit des sabots résonnait dans la boutique familiale.|faire taire une porte battante|Une cliente regrette le vieux grincement.|Un grelot annonce les entrées.|Un ressort adoucit la fermeture.
47|fleur|Un vase fêlé servait de tirelire.|recoller la faïence du fleuriste|Une anse manque dans la caisse.|Un ruban de cuivre la remplace.|Le vase couché devient jardinière.
48|livre|Une imprimerie prêtait ses chutes pour les devoirs.|fabriquer un papier sans colle|La pulpe sèche sur des torchons.|Émile commande des gardes marbrées.|La pâte sert à mouler des masques.
49|cour|La forge familiale chauffait aussi la cuisine.|refaire un heurtoir en fonte|Le premier tirage sonne faux.|Le marteau reprend sa place.|La poignée sert de presse-papiers.
50|art|Un éclat de vitrail colorait autrefois la cage d’escalier.|réunir les morceaux de verre bleu|La dernière pièce vient d’un soupirail.|La lumière bleuit le palier.|Un mobile tourne dans la galerie.
51|pain|La farine couvrait les sabots du premier patron.|réparer la pelle du four|Le frêne livré est encore vert.|Luc adopte un manche plus court.|La pelle attend son tour près du feu.
52|cour|La machine à coudre de la maison marchait au pied.|remettre en route un vieux pédalier|Une courroie de cuir arrive à midi.|La machine reprend les ourlets.|Le pied devient support de lavabo.
53|art|Un peintre en lettres offrait ses pinceaux usés aux enfants.|refaire le numéro du porche|Un neuf se cache sous le six.|Le facteur choisit les chiffres émaillés.|Le numéro se lit désormais en toutes lettres.
54|cour|Une roue voilée a longtemps ralenti les sorties du dimanche.|ouvrir une permanence de réparation|Le premier vélo arrive sans selle.|Les cyclistes se relaient dans la cour.|Une remorque devient atelier ambulant.
55|livre|Un manuel de radio a survécu à trois déménagements.|réparer le poste de la loge|Une station étrangère traverse les parasites.|La loge diffuse le bulletin de midi.|Le poste rejoint une collection sonore.
56|fleur|Les premières poupées avaient des cheveux de raphia.|tresser un panier de livraison|Une poignée blesse la main.|Le cuir de Mado protège les doigts.|Deux petits paniers équilibrent la charge.
57|cour|Une grande horloge rythmait les repas de famille.|synchroniser les pendules des boutiques|La plus petite avance de quatre minutes.|Toutes sonnent ensemble un dimanche.|Le boulanger conserve son avance.
58|art|Les boutons de nacre servaient de monnaie dans la cour.|orner une veste de parade|Une poche cache un bouton militaire.|La veste ouvre le défilé.|Les boutons dessinent une constellation.
59|cour|Un établi pliant suivait la famille en vacances.|réparer les volets sans échafaudage|La corde du premier étage glisse.|Un voisin prête sa passerelle.|Les volets descendent par l’escalier.
60|fleur|Chez la tante du sixième, il y avait toujours un bouquet sans vase.|lui rapporter des pivoines|Le marchand annonce une fin de saison précoce.|Une brassée arrive avant le déjeuner.|Des fleurs de papier passent l’hiver chez elle.
61|pain|Les cousins partageaient la croûte du pain du dimanche.|réunir la tablée dispersée|Deux adresses reviennent barrées.|Le déjeuner déborde sur le palier.|Une miche part chaque mois par colis.
62|livre|Trois générations ont annoté le même livre de cuisine.|déchiffrer une recette au crayon|Une grand-tante reconnaît son écriture.|Les mesures retrouvent leurs unités.|Une enveloppe de recettes remplace la page.
63|cour|Un cousin n’a jamais quitté la chambre des vacances.|aider à trier vingt ans de cartons|Un train miniature occupe le dernier carton.|Le circuit fait le tour de la cour.|Un collectionneur emporte les rails.
64|art|Un profil découpé aux ciseaux reste dans le portefeuille.|identifier le modèle de la silhouette|Deux sœurs revendiquent le même nez.|Le portrait retrouve son cadre ovale.|Un diptyque met fin au débat.
65|fleur|La famille se retrouvait sous un marronnier aujourd’hui coupé.|replanter un arbre du souvenir|Un neveu apporte un marron germé.|Les racines prennent au square.|Le jeune arbre retourne à la campagne.
66|pain|Une voisine gardait les enfants pendant le marché.|lui rendre ses paniers garnis|Son nom disparaît de la sonnette.|La visite se poursuit à la maison de repos.|Sa fille reprend la tradition.
67|livre|Les lettres du frère aîné arrivaient toujours le mardi.|classer le courrier par saison|Une carte porte une adresse inconnue.|La famille découvre un ancien logement.|La carte rejoint la boîte des mystères.
68|cour|Le canapé de la cousine servait de lit aux arrivants.|installer un vrai lit de passage|Le sommier ne tourne pas dans l’escalier.|Un artisan le monte en deux parties.|Un hamac traverse la petite chambre.
69|fleur|Un pied de menthe a voyagé dans un pot de confiture.|partager les racines entre les cousins|Le froid noircit les feuilles.|La serre du quartier sauve trois pousses.|Le thé se prépare désormais à la verveine.
70|art|Les fêtes de famille finissaient devant un drap de projection.|montrer les films muets aux enfants|La lampe du projecteur grille.|La séance a lieu chez Félix.|Des photogrammes tapissent le couloir.
71|pain|Une sœur apportait autrefois son goûter sous un torchon brodé.|inverser les rôles pour son anniversaire|La boulangerie ferme le lundi.|Un gâteau maison monte au quatrième.|Le dimanche devient jour de fête.
72|livre|Le grand-père racontait des histoires en changeant la fin.|enregistrer les versions de chacun|La plus jeune invente un dragon.|Le dragon entre dans le recueil.|Chaque branche garde sa conclusion.
73|cour|Deux frères se disputaient jadis la clé du grenier.|ouvrir enfin la malle commune|Le cadenas cède avant la serrure.|Des jouets rejoignent la crèche.|Les deux frères reprennent leurs parties de billes.
74|pain|Un croissant payé à crédit a marqué la première semaine à Paris.|offrir le petit déjeuner suivant|Luc trouve une pièce sous une tasse.|Un carnet de cafés suspendus apparaît.|Un plateau part au comptoir voisin.
75|livre|La lecture du journal commençait toujours par la dernière page.|retrouver un feuilleton interrompu|Le kiosque reçoit un numéro dépareillé.|La suite arrive sur microfilm.|Le café écrit son propre dénouement.
76|fleur|Une violette séchée marque la page du premier roman.|retrouver le parfum du papier|Chiara ouvre une boîte de pétales.|Le marque-page retrouve son odeur.|Une nouvelle fleur accompagne chaque lecture.
77|art|Un appareil jetable a donné douze photos de trottoir.|refaire les cadrages à hauteur de genou|Une terrasse masque le douzième angle.|Le serveur déplace deux chaises.|La photo manquante reste blanche.
78|cour|Une chute de neige a jadis bloqué la porte du café.|organiser une entraide les jours de gel|Un seau de sable apparaît trop tôt.|La liste des volontaires remplit la vitre.|Le gardien garde seul le double.
79|pain|Un vieux moulin à café dort dans la cuisine.|retrouver le mélange de la gare|Un torréfacteur propose deux moutures.|Le matin commence par une dégustation.|Le moulin sert aux épices de Samir.
80|livre|Les mots croisés occupaient les attentes chez le dentiste.|créer une grille de noms de rues|Une impasse dépasse de deux cases.|Le journal publie la grille agrandie.|Une promenade donne les solutions.
81|fleur|Un rayon de soleil passait entre deux pots de basilic.|réserver cette table à une amie|La terrasse change de propriétaire.|Une ardoise indique la réservation.|Le rendez-vous glisse au jardin.
82|cour|Le quartier semblait immense depuis la poussette du petit frère.|refaire le parcours en roue libre|Une bordure coupe la descente.|Une rampe facilite la traversée.|Le trajet contourne le carrefour.
83|art|Une pancarte peinte de travers faisait rire toute la classe.|photographier les enseignes bancales|Un alignement parfait menace la série.|Une exposition sauve les anciennes lettres.|Les reflets déforment les nouvelles.
84|pain|Les restes du marché finissaient en soupe à la maison.|faire goûter un bouillon du matin|Le café prête des tasses minuscules.|Le service commence dès sept heures.|La soupe devient une entrée du midi.
85|livre|Une main inconnue soulignait les mêmes passages à la bibliothèque.|retrouver cette personne au café|Un trait violet apparaît sur le menu.|Une lecture à deux commence.|Le dialogue continue au crayon.
86|cour|Le premier bus passait avant le lever du soleil.|convaincre le café d’ouvrir plus tôt|Trois habitués signent une pétition.|Le rideau monte avec le bus.|Un thermos circule à l’arrêt.
87|fleur|Le premier jardin tenait dans une boîte à thé.|cultiver des fraisiers au balcon|Des moineaux volent les premiers fruits.|Un filet protège la seconde récolte.|Les oiseaux gardent le balcon.
88|art|Sur les serviettes du café naissaient des visages anonymes.|dessiner tous les habitués de dos|Un chapeau fait reconnaître André.|Les portraits entourent le miroir.|Un jeu de devinettes reste au comptoir.
89|pain|La tartine du mercredi portait une fine couche de miel gris.|retrouver la ruche d’origine|Une étiquette indique le mauvais village.|Un apiculteur apporte un rayon.|Le café adopte le miel des toits.
90|livre|Une valise oubliée contenait des guides de Paris périmés.|vérifier les conseils d’autrefois|La pension recommandée existe encore.|Une visite réunit les anciens clients.|Un guide des lieux disparus paraît.
91|cour|La file du fournil servait de club de conversation.|apprendre à dire bonjour en dix langues|Un client propose une onzième formule.|Le rituel gagne tout le trottoir.|Les salutations remplissent un carnet.
92|cour|Le premier jour de classe, le portail semblait trop lourd.|laisser une petite main ouvrir seule|La poignée tourne à peine.|Un marchepied reste près du seuil.|Le gardien baisse la poignée.
93|livre|Le portail de l’école ressemble à la gueule d’un géant.|apprivoiser le géant vert|Un œil en papier tient sur la serrure.|La classe lui donne un nom.|Le géant devient la couverture du cahier.
94|fleur|Un pot de lentilles poussait sur la fenêtre de l’école.|recommencer l’expérience en famille|La cuisine manque de soleil.|Les pousses voyagent en classe.|Un pot s’installe chez la voisine.
95|fleur|Une lentille a germé dans du coton mouillé.|faire une forêt pour les fourmis|Les tiges se couchent sous la pluie.|Des allumettes servent de tuteurs.|Une mousse du square remplace les arbres.
96|art|Une photo de classe manque entre deux albums.|reconstituer la rangée du fond|Un ancien camarade envoie son tablier.|Les adultes reprennent la pose.|Les enfants jouent leurs parents.
97|art|Sur les photos des grands, personne ne montre les dents.|faire rire toute la classe à la fois|Un nez rouge roule sous le bureau.|Le photographe garde le fou rire.|Un autoportrait tire la langue.
98|pain|La cantine servait une tarte dont personne ne savait le nom.|organiser un goûter des anciens élèves|Un moule en forme de poisson ressort.|La tarte retrouve sa place en juin.|Les familles échangent des moules.
99|pain|Une tarte en forme de poisson a disparu en cinq minutes.|en partager une sans jaloux|Les nageoires font des parts minuscules.|Chacun reçoit deux petits poissons.|Les parts se tirent au sort.
100|livre|Une dyslexie longtemps ignorée a rendu les dictées redoutables.|lire à deux sans chronomètre|Un album sans texte arrive par erreur.|Le récit inventé remplit trois pages.|La lecture se poursuit avec des images.
101|livre|Un renard sans nom traverse un livre sans texte.|lui inventer une voix|Une camarade préfère le faire chanter.|Le renard passe au spectacle.|Une marionnette raconte la suite.
102|cour|Le chemin de l’école passait par un feu très court.|sécuriser la traversée du matin|La classe mesure le temps du vert.|Un adulte accompagne le premier groupe.|Le cortège emprunte le passage suivant.
103|cour|Le bonhomme vert court trop vite pour les petites jambes.|compter les pas jusqu’au trottoir|La pluie oblige à en faire trois de plus.|Un jeu de marelle reproduit la rue.|La classe adopte les pas de géant.
104|art|Une institutrice prêtait sa boîte d’aquarelles le mercredi.|offrir la même chance aux enfants|Il manque le bleu outremer.|Une collecte remplit deux palettes.|Les élèves fabriquent des encres.
105|art|Le ciel du premier tableau est jaune faute de bleu.|peindre la nuit sans noir|Un mélange vire au violet.|La lune se lève sur un ciel prune.|Les toits brillent sur du papier d’argent.
106|fleur|Une sortie au jardin a éveillé le goût des oiseaux.|installer une mangeoire avec la classe|Le premier emplacement attire les chats.|La mangeoire monte au premier étage.|Le jardinier prête un arbre isolé.
107|livre|Un merle a dérobé le goûter pendant la récréation.|reconnaître le voleur à son chant|Deux merles répondent en même temps.|Le cahier distingue enfin les voisins.|Une carte indique leurs cachettes.
108|cour|Les sorties d’école se terminaient chez un cordonnier.|faire découvrir son établi aux élèves|La boutique est trop petite pour trente.|Les groupes se relaient le samedi.|Le cordonnier emporte ses outils à l’école.
109|cour|Une chaussure couine à chaque troisième pas.|trouver le ressort invisible|Le cordonnier retire un petit gravier.|Le trajet redevient silencieux.|Le gravier rejoint la boîte aux trésors.
110|livre|Une correspondance scolaire a duré plus de vingt ans.|relancer les échanges entre deux classes|La première enveloppe revient sans timbre.|Le facteur raconte sa tournée.|Les lettres partent en colis groupé.
111|livre|Une enveloppe est arrivée avec un dessin de montagne.|envoyer Paris à plat|La tour dépasse de la feuille.|Un pli cache la pointe.|Un panorama se déplie sur trois pupitres.
112|cour|La loge abritait jadis une collection de parapluies perdus.|rendre le dernier parapluie jaune|Un prénom apparaît sur une baleine.|Un voisin le reprend avant l’averse.|La loge le prête aux étourdis.
113|fleur|Un géranium a survécu à l’incendie du palier.|reverdir les escaliers|Le syndic refuse les pots au sol.|Les fenêtres reçoivent des jardinières.|Le jardin descend dans la cour.
114|pain|La soupe refroidissait autrefois en montant six étages.|organiser une livraison de repas chauds|Une boîte isotherme reste bloquée dans la cabine.|Un panier monte par la rampe.|Les voisins mangent ensemble en bas.
115|livre|Un bottin de quartier servait de marchepied.|retrouver le métier du premier locataire|Une annonce mentionne des éventails.|Une plaque rappelle l’atelier.|Le musée reçoit le bottin annoté.
116|art|Le miroir du vestibule dédoublait les visiteurs.|sauver son cadre piqué|Abel découvre du bois fruitier.|Une dorure fine revient sur les angles.|Le bois nu garde ses taches.
117|cour|Un piano droit a monté la façade par la fenêtre.|le faire redescendre pour un concert|Le loueur refuse la grue.|Le concert se joue fenêtres ouvertes.|Un clavier de prêt attend dans la cour.
118|fleur|Un jasmin cachait la vue sur les poubelles.|retrouver une variété qui fleurit tard|Le pépiniériste propose un échange.|Le passage embaume en septembre.|Une clématite gagne la grille.
119|livre|Des comptes d’épicerie courent au dos du bail.|raconter le prix d’une semaine autrefois|Un chiffre reste illisible.|Une vitrine compare deux paniers.|Le boulanger affiche le prix du pain seul.
120|cour|La cave a servi de refuge pendant une inondation.|remonter les archives sur une étagère sèche|La dernière caisse sent le moisi.|Émile sauve le registre des clés.|Une copie part aux archives municipales.
121|art|Un dessin au charbon a traversé trois couches de peinture.|retrouver la main derrière le dessin|Un monogramme apparaît près du sol.|Le peintre revient finir le cheval.|Un verre protège la ligne inachevée.
122|pain|Les nouveaux locataires recevaient un pot de confiture.|relancer le comité d’accueil|Deux emménagements tombent le même jour.|Les voisins montent un plateau commun.|Un petit déjeuner réunit les arrivants.
123|fleur|Les étés commençaient avec la première rose trémière.|faire passer les graines sous les portes|Une enveloppe germe dans la loge.|Une rangée borde le mur sud.|Les sachets partent dans une autre rue.
124|valise|Un billet de train déchiré rappelle un départ précipité.|retrouver le banc des adieux|La gare a changé de mobilier.|Le banc réapparaît chez un antiquaire.|Une nouvelle photo marque le quai.
125|livre|Un guide de poche porte les notes d’un voyage de noces.|rejouer une journée heure par heure|La brasserie a disparu.|Un café voisin reprend le menu.|Le parcours se termine par un pique-nique.
126|art|Une carte postale montre un toit sans antennes.|retrouver la chambre du photographe|Le dernier étage est en travaux.|Un couvreur prête sa vue.|Le dessin se fait depuis la rue.
127|valise|La première visite à Paris s’est faite avec une valise empruntée.|la rendre à son propriétaire|Une ancienne étiquette donne une piste.|La valise rentre par le train de nuit.|Elle reste chez le bagagiste du passage.
128|fleur|Un mariage pluvieux a laissé un bouquet intact.|retrouver la boutique des mariés|La devanture porte un autre nom.|Chiara refait le bouquet sur photo.|Une fleur du square suffit au souvenir.
129|pain|Les séjours de jeunesse commençaient par une brioche tiède.|rapporter la brioche sans l’écraser|Le train impose un bagage unique.|Une boîte à chapeau sauve le goûter.|La brioche se partage sur le quai.
130|cour|Une ancienne pension prêtait des bicyclettes rouges.|refaire la boucle des grands boulevards|Une roue crève devant le bureau.|Un coursier accompagne la fin du trajet.|Le retour se fait à pied par les passages.
131|valise|Une erreur de chambre a jadis créé une amitié.|revoir la personne du numéro douze|Le registre donne une date différente.|Les deux voyageurs prolongent leur séjour.|Un mot attend dans la case des clés.
132|art|Après une enfance à Rouen et des études de restauration, Élodie a rejoint Paris. Elle a commencé à travailler avec Alma et a accueilli son frère cadet.|restaurer une collection de tableaux|Un premier panneau arrive sous papier de soie.|Élodie ouvre tôt pour recevoir les caisses.|Les grands formats passent par la cour des ateliers.
133|livre|Mathieu a quitté Rouen pour chercher du travail à Paris. Sa sœur lui a prêté sa chambre d’amis.|retrouver un emploi|Une librairie propose un essai à l’inventaire.|Le poste du matin libère un mercredi sur deux.|Le rayon jeunesse lui réserve les samedis.
134|cour|Un banc de pierre servait de tribune aux discussions du soir.|rendre une assise au coin de la rue|La première planche gêne les poussettes.|Deux strapontins se rabattent contre le mur.|La réunion migre sous le porche.
135|art|Une boîte de pastels a gardé la poussière de la première école.|dessiner la brume de Montmartre|Le blanc casse au premier trait.|Le papier déchiré fait apparaître la butte.|Le dessin se termine sur une ardoise.
136|fleur|La première plante offerte a fleuri après sept ans.|dater les floraisons du quartier|Un hiver doux brouille le calendrier.|Un cahier circule entre les balcons.|Des étiquettes datées pendent aux pots.
137|pain|Un boulanger réservait les quignons aux enfants du passage.|faire revivre le pain perdu du lundi|Le fournil est fermé ce jour-là.|Luc met les restes de côté la veille.|Le goûter passe au mardi.
138|livre|Une collection de timbres a commencé par une lettre sans adresse.|retrouver le destinataire du pli|Un cachet laisse deviner une école.|Le directeur accroche la lettre au préau.|La famille du facteur la conserve.
139|cour|Les repas de noces avaient lieu dans un garage vidé pour la fête.|organiser un bal sur le même sol|Les portes ne ferment plus.|Des guirlandes traversent la cour.|Le café pousse ses tables après le dîner.
140|art|Une première pellicule entière a été exposée deux fois.|superposer deux saisons de la rue|Un échafaudage coupe la vue.|Les barres deviennent les lignes du montage.|Le cadrage descend sur les pavés.
141|livre|Un dictionnaire bilingue a servi à la première conversation amoureuse.|traduire les expressions du marché|Trois marchands contestent le mot choisi.|Une édition à trois voix paraît.|Les clients ajoutent leurs mots sur une ardoise.
142|fleur|Les graines de tournesol séchaient sur le journal du soir.|faire pousser une horloge jaune|Les têtes se tournent toutes du même côté.|Le jardin indique le levant.|Les graines nourrissent les mésanges.
143|cour|Une clé rouillée pendait au cou du premier chien de la maison.|identifier la grille qu’elle ouvrait|La serrure tourne dans un passage privé.|Une visite annuelle devient possible.|Une empreinte en cire conserve le secret.
144|pain|Une balance de cuisine a toujours pesé vingt grammes de trop.|refaire un gâteau avec cette erreur|Le premier essai déborde du moule.|Un pâtissier adapte la recette.|La famille adopte les petits formats.
145|art|Le papier peint du salon représentait une forêt de bouleaux.|en sauver une bande avant les travaux|La colle résiste à la vapeur.|Un paravent cache la porte de service.|Les arbres deviennent des marque-pages.
146|livre|Une lettre de refus a longtemps servi de signet.|envoyer un second manuscrit|Un lecteur réclame le chapitre coupé.|Le chapitre paraît en revue.|Une lecture publique clôt le cahier.
147|cour|Le premier déménagement s’est fait sur un diable à bras.|mutualiser les outils du voisinage|Deux perceuses arrivent sans mèches.|Une permanence ouvre le samedi.|Un tableau de prêts remplit la loge.
148|fleur|Un rameau de saule a pris racine dans un verre.|trouver une terre assez humide|Un jardinier propose les bords du bassin.|Le saule gagne le parc.|Les boutures voyagent vers la Seine.
149|pain|Le riz au lait refroidissait sur la fenêtre du palier.|retrouver la peau dorée du dessert|Un plat en grès arrive de province.|Le four de Luc dore quatre pots.|La cuisson lente revient à la maison.
150|livre|Les noms de bateaux remplissaient les marges des cahiers.|baptiser les péniches d’un conte|Le premier nom existe déjà.|Un marin accepte de prêter le sien.|Les lecteurs inventent un port entier.
151|cour|Le bruit de la pluie sur le zinc berçait la maison.|enregistrer les averses depuis les combles|Le micro capte surtout les gouttières.|Le concert accompagne une projection.|Un plombier localise la fuite à l’écoute.
152|art|Une gravure de cheval a échappé au tri du grenier.|retrouver la planche originale|Le cuivre porte une rayure profonde.|La rayure figure un éclair au tirage.|Un frottage remplace la gravure.
153|fleur|Un pot de thym a traversé la ville sur un guidon.|créer une halte pour les abeilles|Les fleurs arrivent avant les insectes.|Des bourdons adoptent la fenêtre.|Un apiculteur déplace les pots en hauteur.
154|pain|La première recette apprise tenait en quatre mots.|transmettre le geste du pétrissage|La pâte colle aux doigts des débutants.|Une leçon mensuelle commence.|Un film muet circule entre voisins.
155|valise|Des étiquettes d’hôtel tapissaient la malle des vacances.|faire le tour des pensions familiales|Une pension est devenue école.|Une classe visite la dernière chambre.|Les souvenirs restent dans une valise miniature.
156|livre|Une pièce radiophonique perdait sa fin à chaque rediffusion.|retrouver la bobine entière|Un régisseur apporte une bande muette.|Une équipe enregistre les voix manquantes.|Le silence inspire une fin collective.
157|cour|La roue libre du vélo sonnait comme une crécelle.|construire un carillon de pièces usées|Un pignon produit une note juste.|Le vent joue sur la terrasse.|La porte du local donne le départ.
158|art|Les florins d’un jeu ancien portaient des profils d’empereurs.|frapper une médaille de quartier|La première matrice inverse le texte.|Les enfants choisissent une corneille.|Le revers ne porte que la date.
159|fleur|Un mouchoir brodé représente cinq fleurs inconnues.|identifier la dernière corolle|Une botaniste hésite entre deux espèces.|Une ancolie termine la série.|Le dessin rejoint les fleurs imaginaires.
160|cour|Une boîte à musique ralentissait à la fin de chaque tour.|retrouver la vitesse du mécanisme|Un ressort de montre s’adapte au cylindre.|La boîte ouvre le bal des poupées.|Un horloger expose les rouages.
161|livre|Une armoire pleine de romans cachait une porte condamnée.|écrire l’histoire de la pièce murée|Une facture mentionne un studio photo.|Les portraits du studio rejoignent le livre.|La chambre devient le décor d’un polar.
162|pain|Une fête d’école a laissé un souvenir de sucre brûlé.|refaire les pommes rouges de la kermesse|Le caramel blanchit sous la pluie.|La fête passe sous un auvent.|Les pommes finissent au four.
163|art|Un miroir de poche déformait les immeubles du boulevard.|peindre une ville incurvée|La toile refuse de tenir dans le cadre.|Abel fabrique une bordure ronde.|Le tableau habille un abat-jour.
164|fleur|La confiture de roses venait d’un jardin interdit aux enfants.|cultiver une rose comestible|La première récolte tient dans la paume.|Un pot unique attend le solstice.|Les pétales parfument un thé partagé.
165|cour|Une voisine entendait le courrier tomber depuis sa cuisine.|réparer la fente de sa porte|Un catalogue reste coincé.|Un bac de cuivre reçoit les lettres.|Le facteur sonne deux fois.
166|valise|Le premier voyage en car s’est achevé sous les arcades.|refaire le trajet sans moteur|Des travaux ferment une étape.|La marche se divise en trois dimanches.|Deux vélos prennent la relève.
167|livre|Une grand-mère notait chaque rêve sur un calendrier.|remettre les feuillets dans l’ordre|Il existe deux premiers avril.|Un carnet parallèle accueille les doublons.|La famille lit les rêves au hasard.
168|art|Un peintre de décors laissait sécher ses nuages dans la rue.|reconstituer un ciel de théâtre|Le bleu vire au vert sous les lampes.|Un orage entre en scène.|Le ciel devient le fond d’un aquarium.
169|pain|Une boîte de biscuits gardait autrefois les économies du foyer.|remplir la boîte pour une voisine isolée|La voisine demande une place en cuisine.|Les deux tabliers travaillent le jeudi.|Le goûter devient une sortie au café.
170|cour|Une marelle à neuf cases a disparu sous le bitume.|retrouver la dixième case des grands|Une photo montre un croissant de lune.|La lune revient sur le trottoir.|La marelle se déroule sur une toile.
171|fleur|Un parterre de soucis bordait les rails du train de banlieue.|semer une ligne orange entre deux portes|Le vent emporte les graines.|Des fleurs surgissent au pied du mur.|Des pots lestés jalonnent le chemin.
172|livre|Des comptines apprises dans deux langues se mélangent encore.|les séparer pour un recueil|Une rime n’existe que dans le mélange.|Le livre se lit dans les deux sens.|La rime ouvre un atelier de traduction.
173|art|La première affiche de cinéma a été sauvée des poubelles.|recoller ses huit fragments|Le visage principal manque.|Une silhouette au fusain prend sa place.|Le blanc du papier attire les regards.
174|cour|La corde à linge traversait autrefois la cour de part en part.|faire circuler des messages par poulie|La première enveloppe tombe au milieu.|Un panier suspendu dessert deux fenêtres.|Le gardien installe un panneau commun.
175|pain|La soupe à l’oignon marquait le retour du bal.|retrouver les bols à deux anses|La brocante en fournit cinq dépareillés.|Chaque convive choisit sa couleur.|Une soupière remplace les bols.
176|valise|Un sac de voyage attendait toujours près de la porte.|partir une journée sans destination|Le premier train affiche complet.|Une ligne de tram devient aventure.|Le voyage commence le lendemain à l’aube.
177|art|Les cubes de bois servaient à reconstruire le salon.|reproduire la perspective de la rue|La maquette dépasse la table.|Le boulevard se replie sur charnières.|Un miroir double la profondeur.
178|livre|Un vieux cahier de dettes contient aussi des devinettes.|retrouver les réponses du dernier client|Un indice apparaît sous la couverture.|La solution se cache dans les additions.|Le café offre un prix pour une réponse neuve.
179|fleur|Une couronne de lierre se passait entre frères et sœurs.|en faire une pour la nouvelle génération|Les feuilles sèchent trop vite.|Un fil de laine garde leur dessin.|La couronne prend racine dans un pot.
180|cour|Une passerelle de chantier a servi de scène à un premier spectacle.|organiser un théâtre de cinq minutes|Le rideau se bloque à mi-hauteur.|La troupe joue à genoux.|Les ombres suffisent derrière le tissu.
181|pain|Le fromage blanc du mercredi arrivait dans une faisselle bleue.|retrouver le potier du marché|La signature ressemble à un oiseau.|La fille du potier reprend la commande.|Le moule revient à l’atelier municipal.
182|livre|Un almanach prédisait la pluie les jours de lessive.|comparer ses dictons aux averses|Trois semaines démentent les prévisions.|Le relevé devient une chronique comique.|Un calendrier de nuages remplace les dictons.
183|art|Des empreintes de feuilles décoraient le seuil de la maison.|imprimer les arbres du boulevard sur tissu|La pluie dilue les nervures.|Une nappe garde les contours flous.|Les feuilles sèches donnent une seconde série.
184|fleur|Un ancien professeur offrait un cactus à chaque départ.|faire fleurir le dernier de la classe|Un bourgeon se forme pendant les vacances.|Le gardien photographie la floraison.|Une bouture repart vers le professeur.
185|cour|La lumière de la loge signalait la fin des jeux dehors.|installer une lanterne pour les soirées de lecture|Une batterie s’épuise au premier chapitre.|Une manivelle passe de main en main.|Les lectures avancent au crépuscule.
186|valise|Une vieille boussole indique le nord seulement loin des murs.|guider une promenade sans téléphone|Les grilles affolent l’aiguille.|Le groupe se fie au soleil.|Une carte brodée sert de secours.
187|livre|Une étagère basse accueillait les livres sans propriétaire.|remettre les exemplaires en circulation|Le premier revient couvert de notes.|Les marges deviennent un courrier collectif.|Une boîte séparée reçoit les commentaires.
188|art|Le rideau du salon filtrait la rue en petits carreaux.|composer une mosaïque de fenêtres|Un carreau rouge manque au centre.|Une pièce de verre capte le couchant.|Un trou laisse voir la vraie fenêtre.
189|pain|Le pain de fête portait les initiales de chaque enfant.|commander une miche pour les voisins|Luc manque de place pour les lettres.|Les initiales courent sur deux couronnes.|Une empreinte de clé représente la maison.
190|cour|Une collection de sonnettes a commencé après un déménagement.|retrouver le timbre de l’ancien appartement|Une cloche de vélo donne la bonne note.|Le vélo annonce les retrouvailles.|Le timbre revient sur une porte neuve.
191|fleur|Les iris du jardin portaient des noms de planètes.|reconstituer le système solaire en pots|Saturne refuse de fleurir.|Une bague de cuivre distingue le pot.|Un enfant propose une planète inconnue.
192|livre|Un journal intime se terminait toujours au mois de mars.|écrire une année entière à plusieurs mains|Deux voisins racontent la même averse.|Le journal conserve les récits en regard.|Un dessin occupe les jours sans texte.
193|art|Une lanterne magique projetait jadis une baleine au plafond.|ramener la baleine dans la cour|La plaque se fend près de la queue.|La fissure devient un jet d’eau.|Une ombre découpée nage sur les murs.
194|pain|Des oranges enveloppées de soie arrivaient chaque hiver.|confire les écorces pour le quartier|Le sirop cristallise pendant la nuit.|Les éclats décorent les brioches.|Un second bain rend les zestes souples.
195|cour|Un petit escalier de service menait au toit des vacances.|retrouver une vue sur les cheminées|La dernière marche est condamnée.|La fenêtre du palier offre le bon angle.|Un voisin invite le groupe sur sa terrasse.
196|valise|Une mallette de représentant contenait des échantillons de tissus.|retracer la dernière tournée de la maison|Le dernier client a changé d’adresse.|La tournée finit dans une école de mode.|Les coupons repartent chez une ancienne cliente.
197|fleur|Un bouquet de mariage a laissé des graines au fond d’une poche.|faire pousser une seconde cérémonie|Une seule graine lève.|La fleur orne une boutonnière.|Le jeune plant devient cadeau de noces.
198|livre|Un carnet de bal ne contient que des prénoms.|retrouver les partenaires du dernier quadrille|Une invitation revient avec un croquis.|Le bal reprend dans la salle du passage.|La chorégraphie rejoint les archives.
199|art|Le reflet de la lune dans une vitrine a inspiré un premier dessin.|suivre cette lumière pendant douze mois|Une toile masque la vitre en automne.|La série se termine dans le reflet du café.|Un cercle de papier marque le mois absent.
`;
export const recits=lignes.trim().split('\n').map((line,i)=>{
  const [numero,theme,past,project,turn,...ends]=line.split('|');
  if(+numero!==i||ends.length!==2)throw Error('Récit incomplet '+i);
  return {theme,past,project,turn,ends};
});
export const motifs={
  pain:['bread',328.2],cour:['shopping',415.7],livre:['parcels',433.61],
  art:['frame',488.9],valise:['luggage',539.5],fleur:['flowers',346.6]
};
