// Heures de départ réelles du calendrier de contrôle. Les repères ne
// changent aucun choix de la simulation. Les durées sont en secondes.
import {programme} from '../../docs/odilon-routines.js';
import {habitants} from '../../docs/odilon-voisins.js';

export const seed=71129,since=Date.UTC(2026,3,28,12)/1000;
const heure=s=>Date.parse('2026-'+s+'Z')/1000;
const scene=(titre,date,duree,texte,haut=0)=>({titre,at:heure(date),duree,texte,haut});
export const prises=[
  scene('Deux inconnus','05-07T06:13:52',21,'Émile sort du Four du matin. Solène, qui vient d’emménager, le suit de quelques pas. Chacun poursuit son chemin.'),
  scene('Un signe de la main','05-17T07:40:13',20,'Elle le reconnaît maintenant. Regardez la main libre de Solène, juste après la sortie de la boulangerie.'),
  scene('Le premier arrêt','05-22T06:07:45',33,'Émile attend à quelques pas du store rayé. Les voisins se font face et prennent la parole à tour de rôle.'),
  scene('Un bout de chemin','05-29T06:12:46',37,'Au bout de quelques semaines, les deux voisins reprennent la route ensemble. Solène s’arrête à sa porte, Émile continue vers la cour.'),
  scene('Sous les parapluies','05-22T06:39:28',36,'Madeleine consulte sa montre. André approche, la reconnaît puis s’arrête près de la vitrine.'),
  scene('La livraison de cadres','05-22T08:32:10',30,'Le fourgon bleu s’arrête devant la galerie. Alma sort à la rencontre de Marcel, prend le cadre et rentre. Il revient les mains libres.',2),
  scene('Une trouée dans la file','05-22T09:11:47',35,'Inès porte une caisse à Samir. Un passant profite de la file ralentie pour traverser. La camionnette repart après le retour de la livreuse.',2),
  scene('Les chiens se reconnaissent','05-22T17:11:10',15,'Deux laisses se tendent avant que Mado et Sam se saluent sur le trottoir de droite.',1),
  scene('Un jeudi de décembre','12-17T16:50:34',22,'À la tombée du jour, Pauline sort avec ses courses. Les devantures sont éclairées et les manteaux ont changé.'),
  scene('Un rendez-vous manqué','05-29T06:38:51',39,'Une semaine après la rencontre sous les parapluies, André revient au même endroit. Cette fois, Madeleine ne passe pas. Il finit par repartir seul.'),
  {titre:'La fin de la course',at:Date.parse('2028-05-04T05:27:09Z')/1000,duree:22,haut:0,
    texte:'Deux printemps ont passé. Au bas du trottoir, on retrouve les boucles noires de Nora. La pluie redouble. La coureuse raccourcit sa foulée et finit en marchant.'}
];

const reperes={
  nora:[23,0,15,0,'Le week-end, Nora court plus tard. Une averse soutenue peut la faire passer à la marche.'],
  andre:[22,0,55,0,'Il est parti à pied du boulevard. Ce matin, Madeleine est déjà là.'],
  madeleine:[23,0,5,0,'Le samedi, elle peut attendre André puis remonter la rue à ses côtés.'],
  sam:[22,0,41,0,'Le soir, son chien inspecte le même potelet avant de repartir vers la cour.'],
  luc:[22,2,0,0,'Le boulanger rentre avec du pain après la fermeture du fournil.'],
  alma:[22,1,1,0,'Alma rejoint la galerie avant l’ouverture. Le soir du vernissage, elle rentre plus tard.'],
  samir:[22,1,5,0,'Le restaurateur se rend en cuisine avant la livraison du matin. Il ressort après le service du soir.'],
  chiara:[22,1,66,0,'Chiara descend de la cour avec des fleurs pour le fournil. À la sortie, le bouquet aura fait place au pain.'],
  yan:[28,5,0,1,'Quand les deux collègues travaillent au bureau, Yan part déjeuner avec Pauline.'],
  pauline:[28,4,0,0,'Le jeudi, Pauline fait un détour à son retour du bureau. Elle repart avec ses courses.'],
  abel:[22,1,34,0,'Abel remonte la rue vers l’atelier. Le mercredi, on le retrouve en fin de journée avec des colis.'],
  lila:[22,1,0,0,'Son départ suit la semaine scolaire. Le mercredi, le trajet de retour a lieu à midi.'],
  mado:[22,1,12,1,'Le chien de Mado reconnaît parfois celui de Sam sur le chemin du soir.'],
  emile:[29,2,3,0,'Émile ralentit à la sortie du fournil. Il attend Solène, son pain à la main.'],
  solene:[29,2,12,0,'La nouvelle voisine retrouve Émile. Quand ils repartent, elle règle son pas sur le sien.'],
  louise:[23,3,0,2,'Le samedi à la pause, Louise et Alma quittent la galerie pour le restaurant voisin.'],
  felix:[23,1,2,0,'Félix modère sa grande foulée pour marcher avec Rose. Le vendredi, ils font le trajet séparément.'],
  rose:[22,1,5,0,'Rose rejoint Félix plus tard ce vendredi. Elle porte son sac de courses d’une seule main.'],
  marcel:[22,undefined,61,2,'Marcel décharge un cadre devant la galerie avant l’ouverture. Il retourne au même fourgon.'],
  ines:[22,undefined,87,2,'Avec sa caisse de provisions, Inès a les deux mains prises. La circulation se réorganise autour du fourgon.']
};
const moment=(titre,date,duree,texte,haut=0,apres)=>({titre,at:Date.parse(date+'Z')/1000,duree,texte,haut,apres});
export const chroniques=[
  moment('Le lendemain','2026-05-30T08:19:12',43,'Hier, André a attendu Madeleine en vain. Ce matin, il s’arrête à la boulangerie. Quand elle sort de la porte verte, c’est à son tour de regarder sa montre.',0,9),
  moment('Avant le jour','2026-05-29T03:19:18',70,'Une silhouette se penche au premier étage, au-dessus du fournil. La lumière se coupe. Quelques secondes plus tard, Luc sort par la porte verte pour aller préparer le pain.',4),
  moment('La pomme','2026-05-22T07:46:45',11,'Un fruit roule hors d’un cabas. Suivez le regard du passant, puis sa main quand il se baisse pour le ramasser.'),
  moment('Le chemin','2026-05-27T16:05:21',10,'Près de la boulangerie, quelqu’un s’arrête avec son téléphone. Un passant lui indique la direction avant de repartir.'),
  moment('Un coup de main','2026-05-27T13:28:10',10,'Cette fois, une autre personne est à portée de main. Sous la pluie, elle se baisse pour ramasser le fruit tombé du sac.'),
  moment('L’antivol','2026-05-22T07:33:58',32,'Sam descend de vélo. Il se penche pour l’attacher au bord du trottoir, puis fait les derniers mètres vers la boulangerie à pied.'),
  moment('Le pain du matin','2026-05-22T07:35:51',44,'Le vélo est resté là. Sam revient avec du pain, se baisse à nouveau et attend une trouée pour rejoindre la file.'),
  moment('Une toile au mur','2026-05-23T09:18:45',16,'La veille, Alma a reçu un cadre de Marcel. Le tableau est maintenant exposé. On en voit la couleur sur l’enseigne qui dépasse de la vitrine.',2,5),
  moment('Le taxi de Chiara','2026-05-22T13:14:45',19,'Le taxi s’arrête devant la galerie. Chiara en descend avec sa valise et le chauffeur repart sans elle.',2),
  moment('Le retour','2026-05-22T15:20:09',26,'Deux heures plus tard, le même taxi vient reprendre Chiara. La valise suit le chemin inverse.',2),
  moment('Les rideaux','2026-05-29T19:31:48',39,'Au-dessus de la porte verte, Madeleine vient à sa fenêtre. Les rideaux se rejoignent. Sa lampe reste allumée un peu plus longtemps.',3),
  moment('La porte tenue','2027-01-02T15:15:46',17,'Madeleine revient avec son pain. Au moment où elle approche de la porte verte, Pauline sort et retient le battant pour lui laisser le passage.',4),
  moment('Le dimanche suivant','2027-01-03T10:57:07',42,'Madeleine invite Pauline à la boulangerie pour la remercier. Elles sortent à quelques secondes d’intervalle et s’arrêtent pour parler sous le store.',0,'La porte tenue'),
  moment('À deux','2027-06-02T05:58:31',30,'Iris a cinq ans. Elle sort derrière Lila avec son petit sac. Sa mère ralentit pour l’attendre.',4),
  moment('Après un mois','2027-06-12T08:16:47',54,'Pendant un mois, André n’est plus venu du boulevard. Il revient ce samedi, avec des pas plus courts. Il lui faudra plusieurs semaines pour retrouver son allure.'),
  moment('L’échafaudage','2028-01-13T10:52:15',15,'La galerie a fermé à la fin de décembre. Derrière les poteaux de chantier, les vitrines sont occultées. Aucun livreur ne vient déposer de cadre.',2),
  moment('La reprise','2028-02-10T09:55:32',62,'Louise arrive de la cour pour préparer la réouverture. C’est elle qui tient la galerie désormais. Les couleurs de la façade ont changé.',2),
  moment('Le carton','2028-10-21T11:59:27',61,'Solène transporte ses affaires de la porte verte à la cour des ateliers. Désormais, elle partira du même endroit qu’Émile pour chercher le pain.',1),
  moment('Toute seule','2034-05-29T05:56:30',28,'Iris a grandi. Elle passe la même porte, avec son sac sur le dos. Sa mère ne descendra que quelques minutes plus tard.',4)
];
export const portraits=habitants.map(({slug,nom,repere})=>{
  const [day,leg,delay,haut,texte]=reperes[slug];
  const {list}=programme(seed,Date.UTC(2026,4,day,10)/1000,since);
  const a=list.find(v=>(v.resident??v.delivery?.resident)===slug&&v.leg===leg);
  return {titre:nom,slug,texte:repere+'. '+texte,at:a.at+delay,haut,duree:slug==='madeleine'?46:30};
});

// Recadrages fixes dans le capteur de la rue. Chaque extrait commence
// à l'heure du calendrier, sans déplacer ni isoler les passants.
const allure=(titre,date,duree,x,y,texte,k=3)=>({
  titre,at:heure(date),duree,cadre:[x,y,k],texte
});
export const allures=[
  allure('Les mains libres','05-18T06:33:44',9,1753,1320,'Abel remonte la rue, épaules larges et barbe poivre et sel. Suivez ses épaules puis ses hanches. Quand le pied droit avance, le bras gauche passe devant.'),
  allure('Les deux colis','05-13T17:32:52',9,1732,1309,'On retrouve Abel de face, chargé de deux cartons. Ses coudes restent près du corps. Regardez la longueur de ses pas et la façon dont il tient la pile en équilibre.'),
  allure('Au sortir du fournil','05-10T11:40:41',7,1750,1315,'Luc sort de la boulangerie avec son pain. Il franchit le seuil, tourne vers la rue puis prend son allure de marche. Essayez le quart de vitesse pour voir les premiers appuis.'),
  allure('Le pas d’André','05-17T08:35:57',9,1753,1320,'La barbe blanche d’André oscille légèrement. En suivant son menton, on voit le poids passer d’une jambe à l’autre. Les deux pas de la foulée ont chacun leur durée.'),
  allure('L’élan','05-23T06:31:33',8,1752,1320,'Aux boucles noires, on reconnaît Nora. Suivez le pied qui quitte le sol, puis l’autre qui se pose. Entre les deux, son corps est un instant en l’air.'),
  allure('Aux fenêtres','05-17T08:36:08',6,1761,1308,'Repérez le carré blanc de Madeleine. Elle baisse le poignet, tourne la tête vers la façade et lève les yeux aux étages. Puis son regard revient à la rue.',4),
  allure('La sacoche','05-20T13:48:30',6,1772,1309,'La sacoche repose contre la hanche. Une main la soulève et la ramène vers l’avant. Suivez le petit mouvement de l’épaule au moment de la lâcher.',4),
  allure('Un geste furtif','05-22T06:02:32',5,1761,1308,'Près du porche, une main monte jusqu’à la joue. Au ralenti, on la voit gratter deux ou trois fois avant de retomber.',4),
  allure('La poche','05-27T16:44:28',5,1772,1307,'Après un coup d’œil à sa montre, le passant près du mur se penche pour tâter sa poche. Son autre bras pend le long du corps.',4),
  allure('Le temps d’attendre','05-29T06:38:58',16,1772,1309,'André rajuste sa manche. Il attend encore, consulte sa montre. Vers la onzième seconde, sa tête bascule vers la droite. Il vient de poser l’épaule contre le mur.',4),
  allure('Un pas de recul','05-22T06:03:41',6,1776,1320,'Devant la vitrine, un passant vérifie d’un coup d’œil qu’il a de la place derrière lui. Il recule d’un pas et relève la tête.',4),
  allure('Le croisement','05-26T17:22:29',11,1754,1320,'Un passant arrive en face. Rose se range contre la façade et laisse un passage entre Félix et elle. Dès que Félix revient à sa hauteur, Rose reprend la parole.'),
  allure('L’un derrière l’autre','05-20T17:00:51',12,1749,1320,'Les deux silhouettes se confondent un instant. Félix reparaît à droite de Rose. Cette fois, c’est lui qui parle.'),
  allure('Changer de côté','05-26T17:22:17',18,1748,1304,'Au début, Rose est à gauche de l’image, dans sa veste lie-de-vin. Après avoir salué Lila, elle traverse en biais derrière Félix. La conversation reprend.')
];

// Le même emplacement peut s'observer à plusieurs dates. Le repère sert
// à la planche de contrôle, il ne déplace personne dans la simulation.
const instant=(slug,titre,date,duree,pos,cadre,texte)=>({
  slug,titre,at:Date.parse(date+'Z')/1000,duree,pos,cadre,texte
});
const pave=[1757,1350,4],velo=[1753,1325,5],fenetre=[1774,1215,5];
export const quotidien=[
  instant('trois','Une présentation','2026-05-26T17:22:13',18,8.5,[1746,1302,3],
    'Rose reconnaît Lila qui arrive en face. Elle ralentit, puis se tourne vers Félix. Regardez sa main, la réponse de Lila et le petit signe de tête de Félix avant qu’ils se séparent.'),
  instant('oubli','Le cabas oublié','2026-05-21T11:15:15',44,33,[1751,1312,3],
    'À peine sorti près du store, un passant fait demi-tour et disparaît par la même porte. Attendez une vingtaine de secondes. Il reprend enfin son chemin, un cabas à la main.'),
  instant('ecole','Sur le chemin de l’école','2026-05-22T06:10:40',19,6,[1746,1303,3],
    'Deux silhouettes de tailles différentes descendent depuis la porte verte. Suivez le petit sac à dos. Les pas de l’enfant sont plus courts et l’adulte se laisse rattraper.'),
  instant('abri','Sous le même store','2026-05-27T13:26:30',24,6.25,[1768,1324,4],
    'Deux personnes se rangent de part et d’autre de la porte du fournil. Les parapluies se replient. Un regard, quelques mots, puis chacune attend son moment pour repartir.'),
  instant('averse','Le parapluie','2026-05-27T13:27:00',68,58,[1743,1303,3],
    'Au porche, un passant fait quelques pas sous la pluie, puis rentre. Il faut presque une minute pour le revoir sortir du même immeuble. Cette fois il a son parapluie.'),
  instant('silence','Un moment de répit','2026-05-22T12:21:50',54,23,[1704,1270,2],
    'En début d’après-midi le trottoir se vide entre le store et la porte verte. Sur la chaussée, les feux continuent de régler le passage. Combien de temps avant la prochaine silhouette ?'),
  instant('marque','À la craie','2026-11-11T09:10:30',7,3,pave,
    'Sur la bordure du trottoir, cherchez le petit rectangle orange. Quelques traits de peinture délimitent la pierre à reprendre. Gardez cet endroit en vue pour les deux prises suivantes.'),
  instant('barriere','Cinq jours après','2026-11-16T09:10:30',9,4,pave,
    'Le dessin a laissé place à deux tréteaux rayés. Les travaux occupent la bande étroite des potelets, entre les voitures et le passage des piétons.'),
  instant('raccord','Le raccord','2026-11-28T09:10:30',7,3,pave,
    'Il ne reste que trois dalles sombres et leurs joints. La teinte du raccord va se rapprocher de celle des vieilles pierres au fil des saisons.'),
  instant('velo','Le vélo oublié','2026-07-14T09:10:30',9,4,velo,
    'Juste après la boulangerie, un vélo est attaché au bord du trottoir. Dans cette perspective, les roues paraissent presque alignées. Suivez la selle et le guidon.'),
  instant('etiquette','Une étiquette','2026-07-24T09:10:30',9,4,velo,
    'Dix jours après, le pneu arrière est à plat. Un rectangle clair pend maintenant au cadre. À côté, la file des voitures continue de changer.'),
  instant('roue','Une roue en moins','2026-08-03T09:10:30',9,4,velo,
    'Le vélo est toujours là, attaché au même endroit. On lui a pris la roue avant. Seule la fourche dépasse encore sous le guidon.'),
  instant('air','L’air du matin','2026-04-29T05:04:09',18,8,fenetre,
    'Au-dessus de la porte verte, Madeleine s’approche du garde-corps. Elle ouvre les deux battants à quelques secondes d’intervalle. Les montants sombres s’écartent vers les bords de la baie.'),
  instant('arrosoir','Quelques gouttes','2026-04-29T05:16:54',18,10,[1782,1180,5],
    'À l’étage au-dessus de Luc, Lila arrose sa jardinière. Vers la dixième seconde, quelques gouttes débordent et filent devant la fenêtre du dessous.'),
  instant('visite','De la visite','2026-04-29T16:12:34',44,29,fenetre,
    'C’est la même fenêtre que ce matin. Une lumière passe dans la pièce du fond. Quelques secondes plus tard, une seconde silhouette vient rejoindre Madeleine au bord du rideau.'),
  instant('bruit','Le bruit des travaux','2026-06-03T05:24:21',25,13,[1715,1163,5],
    'En bas du bureau de dessin, les premiers tréteaux viennent d’être installés. Pauline ouvre un battant et se penche pour voir ce qui se passe malgré l’averse.'),
  instant('balai','Avant le premier pain','2026-05-22T04:22:35',28,8,[1766,1318,4],
    'Luc balaie les dernières dalles en direction de la porte verte. Une partie du geste se cache derrière la façade. Sur le chemin du retour, il relève le balai pour repasser le seuil.'),
  instant('rupture','Le dernier pain est parti','2026-05-24T05:53:25',22,11,[1758,1320,4],
    'Regardez la veste vert olive près du store. Le comptoir est vide. Après une courte hésitation, le client continue les mains libres en direction du porche.'),
  instant('fournee','Neuf minutes plus tard','2026-05-24T06:02:31',22,14,[1758,1320,4],
    'Une nouvelle fournée arrive sur les étagères. La veste verte revient du porche. Le client longe la façade et disparaît sous le store pour attendre son tour.'),
  instant('baguettes','Le paquet de pain','2026-05-24T06:04:35',12,7,[1758,1320,4],
    'Le même client ressort et remonte le trottoir. Un paquet de papier clair dépasse maintenant de son bras.'),
  instant('vendu','Le tableau emporté','2026-05-29T15:26:24',22,18,[1698,1185,4],
    'Au coude de la rue, une veste bleu sombre se détache de la galerie. D’abord caché par la façade, le cadre apparaît entre les deux mains du client. L’œuvre quitte la vitrine.'),
  instant('depart-fourgon','La place du fourgon','2026-05-22T05:02:46',13,7.625,[1674,1305,3],
    'Sur la droite, juste après la boulangerie, un utilitaire blanc a passé la nuit le long du trottoir. Les feux s’allument. Un clignotant à gauche et le fourgon quitte sa place.'),
  instant('retour-fourgon','Le retour du soir','2026-05-22T16:17:12',19,6.875,[1674,1305,3],
    'Une berline s’est garée ici entre midi et trois heures. La place est libre à nouveau. Le fourgon blanc du matin ralentit, se range contre la bordure et éteint ses feux.'),
  instant('gant-perdu','Le gant perdu','2026-12-09T08:20:42',8,3.375,[1726,1241,6],
    'Cherchez la petite tache rouge près de la poche. Trois secondes après le début de la prise, le gant glisse et tombe au pied du potelet. La personne à l’écharpe sombre poursuit son chemin.'),
  instant('gant-releve','À hauteur de main','2026-12-09T08:32:24',9,4.625,[1726,1241,6],
    'Douze minutes plus tard, une autre personne s’arrête au même endroit. Elle se baisse et, en se redressant, pose le gant bien en vue sur le potelet.'),
  instant('gant-repris','Le gant retrouvé','2026-12-09T10:21:40',9,4.375,[1726,1241,6],
    'Près de deux heures ont passé. On reconnaît l’écharpe sombre. Cette fois, la main va droit au potelet, puis le gant disparaît dans la poche.'),
];
