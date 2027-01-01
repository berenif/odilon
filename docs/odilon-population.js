// Version 1. Les clés des trajets et les clés des personnes sont distinctes.
import {cle,tirage} from './odilon-hasard.js';
import {habitants,liens} from './odilon-voisins.js';
import {vies} from './odilon-annees.js';
import {familiers} from './odilon-figures.js';
import {temperament} from './odilon-souvenirs.js';

export const generation=1;
export const groupes=['Personnages principaux','Voisins réguliers','Habitants','Travail et commerces','Visiteurs','De passage'];
const prenoms='Camille Jules Nadia Sacha Danièle Karim Élise Thomas Ali Jeanne Pierre Jeanne-Lou Anna Sana Éric Léo Lucie Léa Hélène Farid Aïcha Hugo Chloé Milo Mathieu Marine Andréa Isabelle Romain Emma Louise Naël Claude Jean Inès Diane Dominique Bruno Lina Mehdi Jade Morgan Lou Victor Simon Maxime Paul Lola Adèle Yanis Manon Louis Claire Mona Célia Arthur Fatou Rachel Marc Justine Mai David Axel Myriam Tom Lucile Éliane Côme Sofiane Léo-Paul Chantal Aya Raphaël Romy Jules-Marie Julie Margot Aliénor Mathis'.split(' ');
const noms='Martin Bernard Petit Garnier Dupont Morel Benali Mercier Boulanger Garcia Cohen Nguyen Diallo Leclerc Bernardin Aubry Costa Rey Gauthier David Brun Lemoine Caron Roy Durand Vidal Leroy Perrin Moreau Girard Faure Diallo Lopez Robert Laurent Simon Louis Thomas Muller Leroy Blanc Fontaine Legrand Roux Bertrand Chevalier Giraud Nicolas Fernandes Pelletier Traoré Dubois Robin Renaud Lopez Rivière Lefèvre Haddad Renard Legrand Henry Li Mendes Dupuis Roche Tessier Fontaine Dumas Ramos Kim André Guérin Masson Cohen Vincent'.split(' ');
const villes='Paris Paris Paris Paris Paris Pantin Montreuil Créteil Saint-Denis Clichy Nanterre Ivry-sur-Seine Lyon Lille Tours Nantes Rouen Marseille Brest Rennes Dijon Alger Dakar Lisbonne Tunis Bruxelles Strasbourg'.split(' ');
const metiers='reliure|architecture|enseignement|photographie|pâtisserie|menuiserie|fleuristerie|traduction|comptabilité|accueil|imprimerie|soins infirmiers|scénographie|restauration|librairie|journalisme|couture|musique'.split('|');
const enfance='les quais du canal|une cour pleine de vélos|les loges du théâtre|la petite gare|le marché couvert|une maison de garde-barrière|le jardin de son grand-père|les serres municipales|la bibliothèque du mercredi|les ateliers du port|les gradins du stade|le café de sa tante'.split('|');
const souvenirs='un premier voyage en train|une visite dans les coulisses d’un cinéma|la découverte du dessin au fusain|un concours de lecture|la rencontre d’un artisan|une chorale de quartier|un déménagement en hiver|une panne de courant pendant la fête des voisins|le sauvetage d’un chat|une sortie en forêt|la visite d’un moulin|la naissance d’une cousine'.split('|');
const projets=`relier les carnets de famille|dessiner les façades disparues|retrouver un ancien voisin|restaurer une commode|organiser une exposition de rue|monter une chorale|sauver le jardin de la cour|apprendre la gravure|préparer une course solidaire|retrouver une photo perdue
créer un club de lecture|enregistrer les bruits de la rue|faire pousser des dahlias|rassembler des recettes|apprendre la langue des signes|retrouver une partition|réparer le vélo du grenier|adopter un chien|organiser une fête des voisins|préparer un premier voyage en Italie
fabriquer un théâtre de papier|lancer une collecte de livres|reconstituer un arbre familial|reprendre le piano|restaurer une enseigne|dresser une carte des passages|filmer le quartier à l’aube|suivre un cours de danse|préparer un spectacle|se remettre à la natation
composer un herbier parisien|décorer la vitrine du fournil|classer de vieilles lettres|fabriquer un cerf-volant|réunir les anciens de l’école|trouver un atelier partagé|écrire un conte|ouvrir une boîte à livres|fabriquer des marionnettes|peindre les toits
photographier les portes cochères|construire une maquette du passage|collectionner les cartes postales|essayer la poterie|apprendre à reconnaître les oiseaux|planter un rosier|échanger des graines|organiser un vide-grenier|confectionner des costumes|restaurer un cadre doré
préparer une randonnée|découvrir les échecs|sauver un vieux figuier|repeindre le hall|apprendre le violon|retrouver une librairie oubliée|rassembler des témoignages|monter un album de quartier|organiser une promenade historique|écrire une pièce radiophonique`.split(/[|\n]/);
const rites=['s’arrêter devant la galerie','regarder les étages','longer la vitrine du fournil','attendre sous le porche','faire un détour par la cour'];
const couleurs=[0x434d5b,0x77574d,0x586752,0x695a64,0x4d635e,0x384551,0x867969,0x604847];
const cache=new Map();
const lettres=i=>String.fromCharCode(97+Math.floor(i/26),97+i%26);
export const identite=i=>i<20?habitants[i].slug:i<132?'hab'+lettres(i-20):'rue'+lettres(Math.floor(i/26))+lettres(i%26)[1];
import {recits} from './odilon-recits.js';
import {age,dateJour,generations,carriere} from './odilon-generations.js';
export {age,dateJour};

export function population(seed,origin){
  const key=seed+'/'+origin;
  if(cache.has(key))return cache.get(key);
  const old=familiers(seed),names=new Set(),stories=new Set(),byId=new Map(),people=[];
  for(let i=0;i<1200;i++){
    const source=habitants[i]??old[i-20];
    const id=identite(i),person=source?.person??cle(seed,i<20?8102+i:20000+i);
    const n=(k,len)=>cle(person,k)%len,pick=(values,k)=>values[n(k,values.length)];
    const family=source?.figure==='family',child=family&&i%2===1;
    const unit=i>=200&&i<550?200+Math.floor((i-200)/3)*3:i;
    const home=child?i-1:i===133?132:unit;
    const [years,,job]=vies[id]??[];
    const initial=years??(i===132?38:i===133?29:child?6+n(8,5):family?34+n(8,13):
      i>=550&&i<850||source?.figure==='commuter'?22+n(8,38):19+n(8,65));
    const birthday=new Date((origin-n(94,365))*86400000);
    birthday.setUTCFullYear(birthday.getUTCFullYear()-initial);
    const birth=birthday.toISOString().slice(0,10);
    const surname=i===132||i===133?'Marchand':child?people[home].surname:pick(noms,10);
    let first=source?.nom??(i===132?'Élodie':i===133?'Mathieu':pick(prenoms,11));
    for(let k=0;names.has(first+' '+surname);k++)first=prenoms[(k+n(11,prenoms.length))%prenoms.length];
    const name=first+' '+surname;
    names.add(name);
    const project=i===132?'restaurer une collection de tableaux':i===133?'retrouver un emploi':pick(projets,14);
    const city=i===132||i===133?'Rouen':pick(villes,12);
    // Résoudre les collisions sur le récit, indépendamment du nom et de la ville.
    let pair=n(15,enfance.length)*souvenirs.length+n(16,souvenirs.length);
    while(stories.has(project+'/'+pair))pair++;
    stories.add(project+'/'+pair);
    const memory=enfance[Math.floor(pair/souvenirs.length)%enfance.length]+' et '+souvenirs[pair%souvenirs.length];
    const past=i===132?'Après une enfance à Rouen et des études de restauration, Élodie a rejoint Paris. Elle travaille avec Alma et héberge son frère cadet.':
      i===133?'Mathieu a quitté Rouen pour chercher du travail à Paris. Sa sœur lui prête sa chambre d’amis.':
      'De son enfance, '+first+' retient '+memory+'.';
    const coat=source?.coat??(i===132?0x354d41:pick(couleurs,22));
    const signature=source?.signature??(i===132?'satchel':pick(['cap','hat','pack','satchel','bun','scarf'],21));
    const stages=[origin+25+n(31,90),origin+170+n(32,240)];
    const outcome=n(33,2);
    const p={i,id,person,name,first,surname,birth,city,home:identite(home),initial,child,project,past,
      group:groupes[[20,200,550,850,1100,1200].findIndex(x=>i<x)],stages,outcome,
      job:job??(i===132?'restauratrice de tableaux':i===133?'recherche d’emploi':child?'école primaire':
        source?.figure==='commuter'?'dessin technique':source?.figure==='trade'?'artisanat':pick(metiers,13)),
      signature,coat,accent:source?.accent??pick(couleurs,23),profile:source?.profile??{
        height:1.54+.34*tirage(person,24),width:.36+.12*tirage(person,25),speed:1.12+.48*tirage(person,26),
        stride:1.16+.38*tirage(person,27),lean:.08*tirage(person,28)},
      traits:temperament(person),ties:new Map(),ritual:i===132?'ajuster ses lunettes':pick(rites,19),
      minute:430+n(34,730),wardrobe:[coat, ...[1,3,5].map(x=>couleurs[(couleurs.indexOf(coat)+x)%8])]};
    if(recits[i]){
      p.story=recits[i];
      p.past=p.story.past;p.project=p.story.project;
    }
    people.push(p);byId.set(id,p);
  }
  function link(a,b,kind,reverse=kind){
    byId.get(a).ties.set(b,kind);byId.get(b).ties.set(a,reverse);
  }
  for(const p of people){
    const base=p.i<20?0:20,end=base?1200:20;
    link(p.id,identite(p.i+1===end?base:p.i+1),'connaissance');
    if(p.i>=200&&p.i<550&&p.home!==p.id)link(p.id,p.home,'colocation');
    if(p.child)link(p.id,p.home,'parent','enfant');
  }
  const staff=new Map();
  for(const p of people.slice(550,850)){
    if(staff.has(p.job))link(p.id,staff.get(p.job),'collègue');
    staff.set(p.job,p.id);
  }
  for(const [a,b] of liens)link(a,b,'proche');
  link(identite(132),identite(133),'frère','sœur');
  link('alma',identite(132),'collaboration');
  if(cache.size>=3)cache.delete(cache.keys().next().value);
  const registry={seed,origin,people,byId};
  generations(registry);
  cache.set(key,registry);
  return registry;
}

export function chapitre(p,day){
  return day<p.stages[0]?0:day<p.stages[1]?1:2;
}
export function situation(p,day){
  const years=age(p,day),stage=chapitre(p,day);
  const job=carriere(p,day);
  const text=p.story?[p.project,p.story.turn,p.story.ends[p.outcome]][stage]:
    stage===0?'Projet en préparation':stage===1?'Premières démarches':
    p.outcome?'Projet partagé avec le voisinage':'Projet mené en solo';
  return {years,stage,job,text};
}
