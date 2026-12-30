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
    texte:'Deux printemps ont passé. Au bas du trottoir, on retrouve la casquette jaune de Nora. La pluie redouble. La coureuse raccourcit sa foulée et finit en marchant.'}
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
  emile:[29,2,3,0,'Sa sacoche et sa longue foulée le distinguent. Il attend Solène, son pain à la main.'],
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
  moment('Le chemin','2026-05-22T08:53:45',10,'Près de la boulangerie, quelqu’un s’arrête avec son téléphone. Un passant lui indique la direction avant de repartir.'),
  moment('Un coup de main','2026-05-27T16:26:48',10,'Cette fois, une autre personne est à portée de main. Près de la galerie, elle se baisse pour ramasser le fruit tombé du sac.',2),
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
export const portraits=habitants.map(({slug,nom})=>{
  const [day,leg,delay,haut,texte]=reperes[slug];
  const {list}=programme(seed,Date.UTC(2026,4,day,10)/1000,since);
  const a=list.find(v=>(v.resident??v.delivery?.resident)===slug&&v.leg===leg);
  return {titre:nom,slug,texte,at:a.at+delay,haut,duree:slug==='madeleine'?46:30};
});

// Recadrages fixes dans le capteur de la rue. Chaque extrait commence
// à l'heure du calendrier, sans déplacer ni isoler les passants.
const allure=(titre,date,duree,x,y,texte,k=3)=>({
  titre,at:heure(date),duree,cadre:[x,y,k],texte
});
export const allures=[
  allure('Les mains libres','05-18T06:33:44',9,1753,1320,'Abel remonte la rue, casquette verte et veste ocre. Suivez ses épaules puis ses hanches. Quand le pied droit avance, le bras gauche passe devant.'),
  allure('Les deux colis','05-13T17:32:52',9,1732,1309,'On retrouve Abel de face, chargé de deux cartons. Ses coudes restent près du corps. Regardez la longueur de ses pas et la façon dont il tient la pile en équilibre.'),
  allure('Au sortir du fournil','05-10T11:40:41',7,1750,1315,'Luc sort de la boulangerie avec son pain. Il franchit le seuil, tourne vers la rue puis prend son allure de marche. Essayez le quart de vitesse pour voir les premiers appuis.'),
  allure('Le pas d’André','05-17T08:35:57',9,1753,1320,'Le chapeau d’André oscille légèrement. En suivant son bord, on voit le poids passer d’une jambe à l’autre. Les deux pas de la foulée ont chacun leur durée.'),
  allure('L’élan','05-23T06:31:33',8,1752,1320,'À la casquette jaune, on reconnaît Nora. Suivez le pied qui quitte le sol, puis l’autre qui se pose. Entre les deux, son corps est un instant en l’air.'),
  allure('Aux fenêtres','05-17T08:36:08',6,1761,1308,'Repérez l’écharpe rouge de Madeleine. Elle baisse le poignet, tourne la tête vers la façade et lève les yeux aux étages. Puis son regard revient à la rue.',4),
  allure('La sacoche','05-20T13:48:30',6,1772,1309,'La sacoche repose contre la hanche. Une main la soulève et la ramène vers l’avant. Suivez le petit mouvement de l’épaule au moment de la lâcher.',4),
  allure('Un geste furtif','05-29T06:36:30',5,1772,1308,'Près du porche, une main monte jusqu’à la joue. Au ralenti, on la voit gratter deux ou trois fois avant de retomber.',4),
  allure('La poche','05-27T16:44:28',5,1772,1307,'Après un coup d’œil à sa montre, le passant près du mur se penche pour tâter sa poche. Son autre bras pend le long du corps.',4),
  allure('Le temps d’attendre','05-29T06:38:58',16,1772,1309,'André rajuste sa manche. Il attend encore, consulte sa montre. Vers la onzième seconde, son chapeau bascule vers la droite. Il vient de poser l’épaule contre le mur.',4),
  allure('Un pas de recul','05-27T16:28:49',6,1768,1302,'Devant la vitrine, un passant vérifie d’un coup d’œil qu’il a de la place derrière lui. Il recule d’un pas et relève la tête.',4),
  allure('Le croisement','05-24T10:11:07',11,1736,1291,'Un passant arrive en face. Félix se range contre la façade et l’homme passe entre Rose et lui. Dès que Félix revient à sa hauteur, Rose reprend la parole.'),
  allure('L’un derrière l’autre','05-24T10:11:29',12,1749,1320,'Un peu plus bas, les deux silhouettes se confondent un instant. Félix reparaît à droite de Rose. Cette fois, c’est lui qui parle.'),
  allure('Changer de côté','05-26T17:22:12',18,1739,1304,'Au début, Rose est à gauche de l’image, dans sa veste lie-de-vin. Un silence, quelques pas en biais et la voilà de l’autre côté de Félix. La conversation reprend.')
];
