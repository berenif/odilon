// Une réservation garde sa place dans la file quand on change de fenêtre
// d'observation. Le registre journalier est partagé en lecture seule. La
// simulation garde à part les heures de passage réellement observées.
import {cle,tirage} from './odilon-hasard.js';
import {jourLocal,lieux,ouvert,fileAttente} from './odilon-adresses.js';
import {clamp,smooth} from './odilon-stage.js';
import {familiers,figures} from './odilon-figures.js';

const registres=new WeakMap();
const choix=(a,u)=>a[Math.floor(u*a.length)];
const couleurs=[0x394b59,0x76504d,0x92704e,0x566751,0x566572,0x9a6f53];
const portes={
  pain:[302,302,346.6,346.6,260,425.5,415.7,433.61],
  galerie:[415.7,425.5,433.61,460,539.5,555],
  table:[433.61,433.61,415.7,425.5,460,539.5,555],
  bureau:[302,346.6,415.7,539.5,460]
};
const adresse=new Map(Object.entries(lieux).map(([k,p])=>[p.v,k]));
const accessible=(plan,x,t)=>!adresse.has(x)||ouvert(plan,adresse.get(x),t);
function origine(plan,nom,t,u){
  return choix(portes[nom].filter(x=>accessible(plan,x,t)),u);
}
function demande(plan,nom,h,m){
  // Les deux pointes de la journée n'ont pas la même durée. Une longue
  // accalmie peut être suivie d'un groupe de commandes rapprochées.
  const onde=tirage(plan.key,17600+Math.floor(m/14));
  const pointe=(debut,fin)=>h>debut&&h<fin;
  const soiree=plan.vernissage&&h>17;
  const vernissage=tirage(plan.key,17689)<.24?.043:.42;
  const flux=nom==='pain'?pointe(7.25,9.25)||pointe(11.65,13.4)?.49:pointe(17,19)?.41:.22:
    nom==='table'?pointe(12,13.5)||pointe(19,21.5)?.42:.18:
    nom==='galerie'?soiree?vernissage:.096:.066;
  return Math.min(.95,flux*(onde<.14?.28:.59+.93*onde));
}
function intentions(plan,nom,a,b){
  const v=lieux[nom].v,liste=[];
  for(let m=Math.floor(a/60);m*60<b;m++){
    const person=cle(cle(plan.seed,m),1300+Math.round(v));
    const r=n=>tirage(person,n);
    const at=m*60+Math.floor(60*r(34));
    if(at<a||r(33)>demande(plan,nom,(at-plan.base)/3600,m))continue;
    const x=origine(plan,nom,at,r(51));
    const vitesse=1.07+.69*r(108);
    const arrivee=at+Math.ceil(Math.abs(x-v)/vitesse)+3;
    if(arrivee>=b-28)continue;
    liste.push({nom,person,at,x,v,arrivee,patience:28+Math.floor(201*r(52)**1.5),
      demande:nom==='pain'?1+(r(53)<.34)+(r(53)<.09):nom==='table'?1+(r(53)<.4)+(r(53)<.12):1});
  }
  return liste.sort((a,b)=>a.arrivee-b.arrivee);
}

// Une tête déjà croisée au porche connaît l'heure du pain chaud. Le même
// amateur revient voir les tableaux de l'exposition à plusieurs reprises.
function habitue(plan,liste,nom,i,arrivee,appel=arrivee){
  const qui=familiers(plan.seed)[i];
  if(figures(plan).some(p=>p.person===qui.person&&Math.abs(p.at-arrivee)<2800))return;
  const x=nom==='pain'?(i%2===0?346.6:302):460,v=lieux[nom].v;
  const at=arrivee-Math.ceil(Math.abs(x-v)/qui.profile.speed)-3;
  liste.push({nom,person:qui.person,habitue:qui,x,v,at,arrivee,appel,patience:218,demande:1});
  liste.sort((a,b)=>a.arrivee-b.arrivee);
}

function fournil(plan,registre,liste,a,b){
  // Les pains promis aux habitués sont préparés à part. Les autres sont
  // vendus dans l'ordre des demandes, sans remplacer le stock à chaque heure.
  const {fournees}=registre;
  const h=(a-plan.base)/3600;
  for(const heure of [h-.12,8.05,9.47,11.38,12.77,15.18,17.04,18.42]){
    const i=fournees.length;
    const at=plan.base+Math.round(heure*3600+530*(tirage(plan.key,17640+i)-.5));
    if(at>b-600)break;
    const n=[53,53,43,51,47,38,44,22][i];
    fournees.push({at,quantite:Math.round(n*(.72+.54*tirage(plan.key,17650+i)))});
    if(i>=3&&tirage(plan.key,17691+i)<.58)
      habitue(plan,liste,'pain',51+i,at-19-Math.floor(63*tirage(plan.key,17713+i)),at);
  }
  // Celui qui attend une fournée précise laisse les autres passer.
  liste.sort((a,b)=>(a.appel??a.arrivee)-(b.appel??b.arrivee));
  let lot=0,stock=0,libre=a;
  for(let i=0;i<liste.length;i++){
    const c=liste[i],r=n=>tirage(c.person,n);
    const entree=Math.max(libre,c.appel??c.arrivee);
    while(lot<fournees.length&&fournees[lot].at<=entree)stock+=fournees[lot++].quantite;
    const prochain=fournees[lot]?.at??Infinity;
    const debut=stock?entree:Math.max(entree,prochain);
    const duree=26+Math.floor(49*r(54))+11*c.demande;
    const delai=debut-c.arrivee;
    if(delai>c.patience||debut+duree>b){
      c.raison=stock?'file':'rupture';
      // Il reste le temps d'un détour avant la prochaine fournée. Un
      // seul nouvel essai, avec les mêmes habits, depuis la porte rejointe.
      if(!stock&&!c.essai&&prochain-c.arrivee>260&&prochain-c.arrivee<1800&&r(57)<.58){
        const x=c.x<c.v?346.6:302;
        const at=prochain+Math.round(34*r(58));
        const vitesse=c.habitue?.profile.speed??1.07+.69*r(108);
        const suite={...c,at,x,arrivee:at+Math.ceil(Math.abs(c.v-x)/vitesse)+3,
          essai:true,raison:undefined,appel:undefined};
        c.detour=x;
        let j=i+1;
        while(j<liste.length&&(liste[j].appel??liste[j].arrivee)<suite.arrivee)j++;
        liste.splice(j,0,suite);
      }
      continue;
    }
    if(!stock)stock+=fournees[lot++].quantite;
    c.pris=Math.min(stock,c.demande);
    stock-=c.pris;
    c.raison=c.pris<c.demande?'partiel':'achat';
    c.debut=debut;
    c.fin=libre=debut+duree;
    c.cargo='bread';
    c.attente=Math.max(0,delai-11);
  }
  liste.sort((a,b)=>a.arrivee-b.arrivee);
}

function salle(registre,liste,a,b){
  // Les tables ne se libèrent pas toutes en même temps. Le temps de
  // débarrasser précède l'installation du groupe suivant.
  const tables=[2,2,2,2,3,4,4].map(places=>({places,dispo:a}));
  const cuisine=registre.cuisine;
  for(const c of liste){
    const r=n=>tirage(c.person,n);
    const table=tables.filter(q=>q.places>=c.demande).sort((u,v)=>
      Math.max(c.arrivee,u.dispo)-Math.max(c.arrivee,v.dispo)||u.places-v.places)[0];
    const ami=c.demande>1?Math.floor(65*r(56)):0;
    const debut=Math.max(c.arrivee+ami,table.dispo);
    const repas=1450+Math.floor(1900*r(55))+224*c.demande;
    const fin=Math.min(b-8,debut+repas);
    if(debut-c.arrivee>c.patience||fin-debut<1060||c.demande>cuisine.reste){
      c.raison=c.demande>cuisine.reste?'rupture':'complet';
      continue;
    }
    c.pris=c.demande;
    c.raison='repas';
    c.attente=debut-c.arrivee;
    c.debut=debut;c.fin=fin;
    if(cuisine.livraison&&c.arrivee<cuisine.livraison+4200){
      c.livraison=cuisine.livraison;
      c.preparation=1120+cle(c.person,17762)%310;
    }
    cuisine.reste-=c.pris;
    table.dispo=fin+79+Math.floor(172*r(62));
  }
}

function visite(plan,registre,liste,a,b){
  const jour=plan.weekday;
  if(registre.nom==='galerie'&&a-plan.base>13*3600&&(jour===2||jour===4||jour===6)){
    const amateur=62+Math.floor((plan.day+3)/28)%10;
    habitue(plan,liste,'galerie',amateur,a+5080+Math.floor(2300*tirage(plan.key,17722)));
  }
  for(const c of liste){
    const r=n=>tirage(c.person,n);
    const galerie=c.nom==='galerie';
    const duree=galerie?120+Math.floor(2090*r(55)**2):540+Math.floor(2550*r(55));
    const arret=c.habitue?49:galerie&&r(56)<.45?5+Math.floor(34*r(57)):0;
    const debut=c.arrivee+arret,fin=Math.min(debut+duree,b-6);
    if(fin-debut<90){c.raison='fermeture';continue}
    c.raison=galerie?'visite':'rendezVous';
    c.debut=debut;c.fin=fin;c.attente=arret;
    // Un seul tableau en vitrine. Si une vente a eu lieu, les suivants
    // peuvent encore visiter l'exposition mais repartent les mains libres.
    if(galerie&&!registre.vente&&fin-debut>620&&r(61)<(plan.vernissage?.071:.023)){
      registre.vente=c;
      c.raison='vente';c.cargo='frame';
    }
  }
}

function inscrire(minute,a){
  const m=Math.floor(a.at/60);
  if(!minute.has(m))minute.set(m,[]);
  minute.get(m).push(a);
}
function portesDuJour(plan,minute,c){
  const {person,x,v,at,nom}=c;
  const dir=Math.sign(v-x),passe=!!c.fin;
  const cleJour=c.habitue?cle(person,plan.day):person;
  const id=cle(cleJour,c.essai?39:37);
  const vers=dir>0?(v<346?346.6:539.5):(v>418?425.5:302);
  c.id=id;
  c.alternative=c.detour??vers;
  const commun={person,side:-1,visit:nom,commerce:c,coat:choix(couleurs,tirage(person,38)),...c.habitue};
  inscrire(minute,{...commun,id,at,dir,x,exitX:passe?v:c.alternative,kind:'walk',fromDoor:x!==260&&x!==555});
  if(!passe)return;
  const retour=tirage(person,59)<.54&&accessible(plan,x,c.fin)?x:origine(plan,nom,c.fin,tirage(person,60));
  // Le soir, un convive peut venir de l'autre bout de la rue. Un seul
  // couvert collectif est débité. À la sortie, ils repartent ensemble.
  const ensemble=nom==='table'&&at>=plan.base+19.75*3600&&c.demande>1&&c.attente>=21;
  const group=ensemble?cle(person,17751):undefined;
  if(ensemble){
    const ami=cle(person,17752),origine=x<v?539.5:460;
    const arrivee=c.debut-3;
    const depart=arrivee-Math.ceil(Math.abs(origine-v)/(1.07+.69*tirage(ami,108)))-3;
    const commerce={id:cle(ami,37),nom,person:ami,v,at:depart,x:origine,arrivee,
      raison:'invite',debut:c.debut,fin:c.fin+2,partenaire:c.person,attente:0,patience:280};
    c.partenaire=ami;
    const convive={person:ami,commerce,visit:nom,side:-1,fromDoor:true,kind:'walk',
      coat:choix(couleurs,tirage(ami,38))};
    inscrire(minute,{...convive,id:commerce.id,x:origine,exitX:v,dir:Math.sign(v-origine),at:depart});
    inscrire(minute,{...convive,id:cle(ami,36),x:v,exitX:retour,dir:Math.sign(retour-v),
      at:commerce.fin,retour:true,group,index:1});
  }
  inscrire(minute,{...commun,id:cle(cleJour,c.essai?40:36),at:c.fin,dir:Math.sign(retour-v),
    x:v,exitX:retour,kind:'walk',fromDoor:true,retour:true,cargo:c.cargo,group});
}

// Une personne au travail peut prendre l'air ou s'occuper de la devanture.
// Les jours de congé, de rendez-vous et de sortie, le seuil reste libre.
function personnel(book,minute){
  const {plan,list,people}=book;
  function sortie(slug,nom,tache,at,dir,duree,cargo){
    const qui=people?.[slug];
    if(!qui)return;
    const trajets=list.filter(a=>a.resident===slug);
    const dernier=trajets.filter(a=>a.at<at).at(-1);
    if(dernier?.vers!==nom||trajets.some(a=>Math.abs(a.at-at)<duree+170))return;
    const x=lieux[nom].v,id=cle(qui.id,17730);
    const commerce={id,nom,tache,duree,v:x};
    inscrire(minute,{...qui,commerce,id,at,dir,x,goalX:x+dir*(tache==='balai'?3.26:2.52),cargo,fromDoor:true,
      side:-1,kind:'shop',visit:nom});
  }
  const {ranges:r,key}=plan;
  if(r.pain.length&&tirage(key,17731)<.86){
    const at=r.pain[0][0]-340-Math.floor(350*tirage(key,17732));
    sortie('luc','pain','balai',at,1,38+cle(key,17733)%29);
  }
  if(r.table.length&&tirage(key,17734)<.72){
    const at=r.table[1][0]-2130-Math.floor(2170*tirage(key,17735));
    sortie('samir','table','pause',at,1,39+cle(key,17736)%77);
  }
  if(r.galerie.length&&(plan.vernissage||tirage(key,17737)<.27)){
    const at=r.galerie[0][0]-198;
    sortie('alma','galerie','accrochage',at,1,34+cle(key,17738)%49,'frame');
  }
}

// Le coût du calcul des réservations est payé une fois par journée,
// indépendamment de la fréquence des images et de la durée d'absence.
export function commerces(book){
  const {plan}=book;
  if(registres.has(book))return registres.get(book);
  const minute=new Map(),res={minute};
  personnel(book,minute);
  for(const nom of Object.keys(portes)){
    const reg=res[nom]={nom,visites:[],fournees:[]};
    if(nom==='table'){
      const livraison=book.list.find(a=>a.delivery?.place==='table');
      const quantite=livraison?134+cle(plan.key,17682)%31:83+cle(plan.key,17683)%25;
      reg.cuisine={livraison:livraison?.at,quantite,reste:quantite};
    }
    for(const [a,b] of plan.ranges[nom]){
      const liste=intentions(plan,nom,a,b);
      if(nom==='pain')fournil(plan,reg,liste,a,b);
      else if(nom==='table')salle(reg,liste,a,b);
      else visite(plan,reg,liste,a,b);
      for(const c of liste)portesDuJour(plan,minute,c);
      reg.visites.push(...liste);
    }
  }
  registres.set(book,res);
  return res;
}
export function clientsDuJour(book,minute,put){
  const visites=commerces(book).minute.get(minute);
  if(visites)for(const visite of visites)put(visite);
}

// Le temps au comptoir commence au franchissement de la porte, même
// si le client est en retard. Une seconde entrée ne vaut jamais deux achats.
export function admettre(state,p,t){
  const c=p.commerce;
  if(!state.comptoir||p.retour||!p.entering||p.exitX!==c.v||!c.fin)return;
  const cours=state.comptoir;
  if(cours.entrees.has(c.id))return;
  const debut=Math.max(t,c.debut,c.nom==='pain'?cours.libre:0);
  const fin=debut+c.fin-c.debut;
  cours.entrees.set(c.id,{debut,fin});
  if(c.nom==='pain')cours.libre=fin;
}

function regarder(p,state,t){
  const {walkers}=state;
  if(p.retour)return;
  if(p.state==='shop'&&p.commerce.partenaire){
    const ami=walkers.find(q=>q.person===p.commerce.partenaire&&Math.abs(q.x-p.x)<3);
    if(ami){
      p.faceX=Math.sign(ami.x-p.x);p.faceY=p.side*.35;
      p.end=Math.min(p.end,t+2);
    }
  }
  if(p.decision||p.state!=='walk'||p.rejoin||p.turn||p.episode||p.holding)return;
  const c=p.commerce,d=(c.v-p.x)*p.dir;
  if(d>5.5||d<1.6)return;
  p.decision=c.raison;
  const voisins=walkers.filter(q=>q!==p&&!q.done&&q.side===p.side&&
    q.commerce?.nom===c.nom&&!q.retour&&Math.abs(q.x-c.v)<4.4&&(q.entering||q.state==='shop'));
  let attente=c.fin?Math.max(0,Math.min(c.attente,c.debut-t-2)):0;
  if(c.livraison){
    // Au premier service, une caisse réellement déchargée en retard
    // repousse la mise en place. Le visiteur pressé peut y renoncer.
    const livree=e=>e.kind==='delivery'&&e.place==='table'&&e.at>=c.livraison&&e.at<=t;
    const depot=[...state.events.values()].find(livree)??state.history?.find(livree);
    if(depot)attente=Math.max(attente,depot.at+c.preparation-t);
  }
  if(!c.fin||attente>c.patience||voisins.length>=3&&c.patience<100){
    // Continuer tout droit après un regard à la vitrine. Le retour par
    // la boutique sera supprimé si la personne n'y est jamais entrée.
    if(c.fin)p.decision='renonce';
    p.exitX=c.alternative;p.toDoor=true;p.thresholdX=undefined;
  }else if(attente<2.1)return;
  // Attendre contre la façade en laissant le battant et la file de
  // marche libres. Chercher une place plus loin si on a déjà un voisin.
  for(const distance of fileAttente(c.nom,p.dir)){
    const x=c.v-p.dir*distance;
    if(d<distance+.17||voisins.some(q=>Math.abs(q.x-x)<.96))continue;
    p.goalX=x;p.visited=false;p.kind='shop';
    p.duration=p.decision==='renonce'||!c.fin?2.65:Math.min(83,attente);
    return;
  }
}

function devanture(p,rain){
  const c=p.commerce;
  if(c.tache==='balai'&&rain>.35&&p.state==='walk'&&!p.visited)
    p.commerce={...c,tache:'pause',duree:7};
  const balai=p.commerce.tache==='balai',bande=p.bande??0;
  if(!p.visited){
    p.duration=p.commerce.duree*(balai?[.21,.34,.45][bande]:1);
    return;
  }
  if(p.toDoor)return;
  // Luc dégage le seuil, passe sous le store puis pousse les feuilles
  // au-delà de la vitrine. Quelques pas de marche entre les balayages.
  if(balai&&bande<2&&Math.abs(p.goalX-p.x)<.12){
    p.bande=bande+1;
    p.goalX=c.v+(bande?10.32:7.54);p.visited=false;
    return;
  }
  // Repartir du dernier appui et gagner la même porte, même s'il n'y
  // avait pas assez de place pour effectuer le geste devant la vitrine.
  p.exitX=c.v;p.toDoor=true;p.dir=Math.sign(c.v-p.x)||-p.dir;
  p.faceX=p.dir;p.faceY=0;p.kind='walk';
}

// Une sortie dont l'entrée précède la fenêtre de reconstruction garde
// l'estimation du registre. Dans la fenêtre, attendre la vraie admission
// au lieu de créer un second exemplaire de la personne sur le trottoir.
export function servir(state,t){
  // Le dernier service finit avant minuit à Paris, y compris les jours
  // de changement d'heure. Les anciennes commandes peuvent être oubliées.
  if(!state.comptoir||t%3600===0&&state.comptoir.jour!==jourLocal(t))
    state.comptoir={jour:jourLocal(t),debut:t,entrees:new Map(),libre:0};
  const cours=state.comptoir;
  const {walkers,pending}=state;
  for(const p of walkers)if(p.commerce){
    if(p.commerce.tache)devanture(p,state.flow.rain);
    else regarder(p,state,t);
  }
  let tri=false;
  for(let i=0;i<pending.length&&pending[i].at<=t;i++){
    const a=pending[i],c=a.commerce;
    if(!c||!a.retour||c.at<cours.debut)continue;
    const entree=cours.entrees.get(c.id);
    if(entree){
      if(entree.fin<=t)continue;
      a.at=entree.fin;
    }else if(walkers.some(p=>p.id===c.id&&p.exitX===c.v)||pending.some(p=>p.id===c.id)){
      a.at=t+1;
    }else{
      pending.splice(i--,1);
      continue;
    }
    tri=true;
  }
  if(tri)pending.sort((a,b)=>a.at-b.at||a.id-b.id);
}

export function comptoir(book,nom,t,actors,livre,cours){
  const reg=commerces(book)[nom];
  let service=0,file=0,vendus=0,vendu=false,changement=false;
  for(const c of reg.visites){
    if(c.arrivee>t)break;
    if(!c.fin)continue;
    const mesure=cours&&c.at>=cours.debut?cours.entrees.get(c.id):c;
    if(!mesure||mesure.debut>t)continue;
    if(mesure.fin>t)service+=nom==='table'?c.demande:1;
    const achat=nom==='pain'?mesure.fin:mesure.debut;
    if(t>=achat)vendus+=c.pris??0;
    if(nom==='galerie'&&c===reg.vente&&mesure.fin<=t){
      vendu=true;changement=t-mesure.fin<790;
    }
  }
  for(const p of actors)if(p.commerce?.nom===nom&&!p.retour&&p.state==='shop'&&p.commerce.fin)file++;
  const ouvertIci=ouvert(book.plan,nom,t);
  if(nom==='galerie'){
    for(const [a] of book.plan.ranges.galerie)if(t>=a-860&&t<a)changement=true;
    return {service,file,vendu,changement};
  }
  let quantite=0,fournee=0,stock,plateau;
  if(nom==='pain'){
    for(const lot of reg.fournees){
      if(lot.at<=t){
        // La vente est comptée à l'heure exacte. Le plateau qui arrive
        // du four met encore un peu de temps à sortir du passe-plat.
        if(t-lot.at<2.11){
          const avant=Math.round(6*clamp((quantite-vendus)/52));
          plateau={avant,course:Math.round(48*smooth(.06,2.1,t-lot.at))};
        }
        quantite+=lot.quantite;
      }
      else if(lot.at-t<860)fournee+=lot.quantite;
    }
    quantite=Math.max(0,quantite-vendus);
    stock=clamp(quantite/52);
  }else{
    const provisions=reg.cuisine;
    const rempli=provisions.livraison?.23+.77*smooth(23,78,t-livre):1;
    quantite=Math.max(0,Math.floor(provisions.quantite*rempli)-vendus);
    stock=quantite/provisions.quantite;
  }
  return {stock,quantite,fournee,plateau,file,service,complet:ouvertIci&&
    (!quantite||nom==='table'&&service>=17||nom==='pain'&&file>=3)};
}
