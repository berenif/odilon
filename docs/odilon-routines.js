import {cle,tirage} from './odilon-hasard.js';
import {jourLocal,lieux,ouvert} from './odilon-adresses.js';
import {voisinage} from './odilon-voisins.js';
import {trajets} from './odilon-trajets.js';
import {eleve} from './odilon-annees.js';

// Les heures intérieures relient l'entrée et la sortie. Un salarié venu
// de la cour repart de son lieu de travail. Un livreur retourne au fourgon.
const cache=new Map();
export function programme(seed,sec,since,events,settings){
  const day=jourLocal(sec);
  // Seul le décalage des courses modifie ici le calendrier des habitants.
  const memo=[seed,day,since==null?'':jourLocal(since),settings?.soleneDelaySeconds??0].join('/');
  if(cache.has(memo)&&cache.get(memo).events===events)return cache.get(memo);
  const {plan,people,histoire}=voisinage(seed,sec,since,events,settings);
  const {key,base,weekday:j,weekend,ranges:r,parti}=plan;
  const heure=(n,h,spread=800)=>base+Math.round(h*3600+spread*(tirage(key,n)-.5));
  const chance=(n,p)=>tirage(key,n)<p;
  const list=[];
  const point=lieu=>lieux[lieu]?.v??lieu;
  function trajet(slug,leg,at,de,vers,options={}){
    const who=people[slug],x=point(de),exitX=point(vers);
    const id=leg?cle(who.id,leg):who.id;
    const retard=who.routes[vers]??0;
    if(retard&&!options.group&&!options.insideUntil&&leg===1)at-=Math.min(96,Math.round(retard*48));
    list.push({...who,id,at,leg,de,vers,x,exitX,side:-1,dir:Math.sign(exitX-x),kind:'walk',
      fromDoor:x!==260&&x!==555,...options});
  }
  function paire(n,slugs,at,de,vers,cargos=[]){
    const group=cle(key,9200+n);
    slugs.forEach((slug,index)=>trajet(slug,n,at+index*2,de,vers,{index,group,cargo:cargos[index]}));
  }
  // Les premiers habitués ont conservé leurs horaires. Madeleine peut
  // manquer André. Le mercredi et le samedi ils remontent ensemble.
  if(!parti(1)&&!chance(711,.13))
    trajet('nora',0,heure(712,weekend?8.7:7.43,2220),260,
      (people.nora.routes.rue??0)>.54?'cour':488.9,{kind:'run'});
  const cafe=heure(713,weekend?10.4:8.56,1440);
  const rdv={group:cle(key,714),until:cafe+116,kind:'meet',goalX:342.4,
    together:j===3||j===6,togetherDir:1,togetherExit:415.7};
  const detour=people.andre.memory.madeleine.resentment>.45&&ouvert(plan,'pain',cafe+210);
  if(!parti(2)&&detour){
    trajet('andre',0,cafe-16,260,'pain');
    trajet('andre',1,cafe+210,'pain','cour',{cargo:'bread'});
  }else if(!parti(2))trajet('andre',0,cafe,260,'cour',{...rdv,partner:'madeleine'});
  if(!parti(3)&&!chance(715,.16))trajet('madeleine',0,cafe+42+Math.floor(12*tirage(key,716)),
    'porche',279,{...rdv,index:1,togetherExit:433.61,partner:'andre'});
  if(!parti(3)&&r.pain.length&&j!==0&&j!==4){
    const t=heure(724,16.12);
    trajet('madeleine',1,t,'porche','pain');
    trajet('madeleine',2,t+213,'pain','porche',{cargo:'bread'});
  }
  // Le marchand de papier passe près de la cour le samedi après-midi.
  // Pauline peut croiser Madeleine qui rentre du fournil. L'heure de la
  // tournée les rapproche, seuls leurs pas décident qui tient la porte.
  if(j===6&&!parti(10)&&r.pain.length&&chance(781,.74)){
    const papeterie=heure(724,16.12)+227+Math.floor(6*tirage(key,784))-2;
    trajet('pauline',7,papeterie,'porche',425.5);
    trajet('pauline',8,papeterie+1060,425.5,'porche',{cargo:'parcels'});
  }
  const tour=heure(717,19.42,2860);
  if(!parti(4)){
    trajet('sam',0,tour,260,'cour',{kind:'dog'});
    if(j!==0)trajet('sam',1,heure(718,7.15),'cour',260,{kind:'dog'});
  }
  if(!parti(13)){
    // Le second chien arrive souvent pendant le même tour, parfois trop tard.
    trajet('mado',1,tour+27+Math.round(86*tirage(key,719)),'cour',302,{kind:'dog',goalX:320.474});
    if(j%2===0)trajet('mado',2,heure(720,11.38),302,'cour',{kind:'dog'});
  }

  // Les boutiques peuvent rester ouvertes grâce à un remplaçant.
  if(r.pain.length){
    const [a,b]=r.pain[0];
    if(!parti(5)){
      trajet('luc',1,a-4480,'porche','pain');
      trajet('luc',2,b+1020,'pain','porche',{cargo:'bread'});
    }
    if(!parti(8)&&j%2)trajet('chiara',1,a+1100,'cour','pain',{cargo:'flowers'});
    if(!parti(8)&&j%2)trajet('chiara',2,a+1490,'pain','cour',{cargo:'bread'});
  }
  if(r.galerie.length){
    const [a,b]=r.galerie[0],end=r.galerie[1][1];
    if(!parti(6)){
      trajet('alma',1,a-1370,'porche','galerie',{cargo:plan.vernissage?'flowers':undefined});
      trajet('alma',2,end+920,'galerie','porche');
    }
    if(!parti(16)){
      trajet('louise',1,a-700,'cour','galerie',{cargo:j===2?'frame':undefined});
      trajet('louise',2,end+914,'galerie','cour');
      if(!parti(6)&&r.table.length&&(j===4||j===6)){
        paire(3,['alma','louise'],b+52,'galerie','table');
        paire(4,['alma','louise'],r.galerie[1][0]-144,'table','galerie');
      }
    }
    if(!parti(8)&&plan.vernissage){
      trajet('chiara',3,heure(7190,17.35),'cour','galerie',{cargo:'flowers'});
      trajet('chiara',4,heure(7191,19.12),'galerie','cour');
    }
  }
  if(r.table.length&&!parti(7)){
    trajet('samir',1,r.table[0][0]-3550,302,'table');
    trajet('samir',2,r.table[1][1]+635,'table',302);
  }
  if(r.cour.length&&!parti(11)){
    trajet('abel',1,r.cour[0][0]-325,260,'cour');
    trajet('abel',2,r.cour[0][1]+108,'cour',260,{cargo:j===3?'parcels':undefined});
  }
  const classe=heure(731,j===3?12.62:16.84);
  const musique=histoire.permanence&&people.lila.ties.rose>=3?
    {kind:'meet',goalX:349,group:cle(key,768),until:classe+221}:{};
  if(plan.scolaire&&!parti(12)){
    trajet('lila',1,heure(730,7.91),'porche',555,{cargo:j===2?'parcels':undefined});
    trajet('lila',2,classe,555,'porche',{...musique,index:1,partner:'rose'});
  }
  if(r.bureau.length){
    const staff=['yan','pauline'].filter((slug,i)=>!parti(9+i)&&
      !(slug==='yan'&&j===5)&&!(slug==='pauline'&&j===3&&(plan.conges||day>=plan.life.associee)));
    for(const slug of staff){
      const yan=slug==='yan',home=yan?302:'porche';
      trajet(slug,1,heure(yan?740:741,yan?8.92:day>=plan.life.associee?8.45:9.12,1250),home,'bureau');
      const out=heure(yan?743:744,yan?18.28:17.81,1220);
      if(!yan&&j===4&&ouvert(plan,'pain',out+240)){
        trajet(slug,3,out,'bureau','pain');
        trajet(slug,4,out+370,'pain',home,{cargo:'shopping'});
      }else trajet(slug,3,out,'bureau',home,{kind:yan&&j===1?'phone':'walk',goalX:yan&&j===1?408:undefined});
    }
    if(r.table.length&&staff.length&&j!==3){
      const midi=heure(742,12.41,1040);
      paire(5,staff,midi,'bureau','table');
      paire(6,staff,midi+2270,'table','bureau');
    }
  }

  // Même boutique, horaires indépendants. D'abord le retour est solitaire.
  // Une fois liés, ils peuvent attendre l'autre devant la porte, puis
  // marcher ensemble. Un rendez-vous manqué laisse deux trajets ordinaires.
  const {arrival,niveau,courses}=histoire;
  const duo=courses.emile&&courses.solene;
  const proche=duo&&Math.abs(courses.emile[1]-courses.solene[1])<150;
  const accord=niveau>=3&&people.emile.ties.solene>=3&&proche;
  const sortie=accord?Math.max(courses.emile[1],courses.solene[1]):0;
  if(day===arrival)trajet('solene',5,heure(757,14.07),260,'porche',{cargo:'parcels'});
  if(day===plan.life.depart&&!parti(15))trajet('solene',5,heure(757,14.07),'porche','cour',{cargo:'parcels'});
  if(day>arrival&&day<plan.life.depart&&!parti(15)&&r.cour.length){
    trajet('solene',3,heure(758,9.72),'porche','cour');
    trajet('solene',4,heure(759,17.12),'cour','porche',{cargo:j===2?'frame':undefined});
  }
  for(const [slug,[a,b]] of Object.entries(courses)){
    const index=Number(slug==='solene'),home=index&&day<=plan.life.depart?'porche':'cour';
    const approach=home==='porche'?22:142;
    trajet(slug,1,a-approach,home,'pain',{insideUntil:b});
    const options={cargo:'bread',partner:index?'emile':'solene'};
    if(accord)Object.assign(options,{kind:'meet',group:cle(key,754),index,goalX:334.6,
      until:sortie+70,together:niveau===4,togetherDir:1,togetherExit:point(home)});
    const simultane=proche&&Math.abs(courses.emile[1]-courses.solene[1])<92;
    const reprise=simultane?Math.max(courses.emile[1],courses.solene[1])+index*3:b;
    trajet(slug,2,accord?sortie+index*(chance(755,.13)?39:5):reprise,'pain',home,options);
  }
  if(!parti(17)&&!parti(18)){
    const t=heure(765,weekend?11.27:18.44,1390);
    if(j===2||j===5){
      trajet('felix',1,t-917,302,'cour');
      const depart=histoire.permanence?classe+93+cle(key,769)%54:t;
      trajet('rose',1,depart,302,'cour',{...musique,cargo:'shopping',partner:'lila'});
    }else{
      paire(1,['felix','rose'],t,302,'cour');
    }
    paire(2,['rose','felix'],t+2690,'cour',302,[undefined,j===6?'shopping':undefined]);
    // Certains soirs de permanence Lila rapporte des affaires chez elle.
    // L'heure du retour des autres donne un créneau, sans fixer la rencontre.
    if(plan.scolaire&&!parti(12)&&histoire.permanence&&chance(8931,.52)){
      trajet('lila',3,t+1780,'porche',302);
      trajet('lila',4,t+2735+Math.round(26*tirage(key,8932)),302,'porche',{cargo:'shopping'});
    }
  }

  function livreur(slug,place,at,stopV,cargo,colour){
    const {id:personId,...driver}=people[slug];
    const id=slug==='ines'&&place==='galerie'?cle(personId,889):personId;
    const accueil=place==='galerie'?(plan.life.relais&&!parti(16)?people.louise:!parti(6)?people.alma:undefined):
      (!parti(7)?people.samir:undefined);
    const receiver=accueil&&{...accueil,id:cle(accueil.id,81),sender:slug,place};
    list.push({id,at,type:'van',speed:7.1,stopV,colour,
      delivery:{...driver,place,door:point(place),cargo,receiver,recipient:accueil?.resident}});
  }
  if(!parti(19)&&r.galerie.length&&(j===2||j===5||plan.vernissage))
    livreur('marcel','galerie',r.galerie[0][0]-447,496,'frame',4);
  if(day>=plan.life.retraite&&!parti(20)&&r.galerie.length&&(j===2||j===5||plan.vernissage))
    livreur('ines','galerie',r.galerie[0][0]-447,496,'frame',4);
  if(!parti(20)&&r.table.length&&j!==4){
    const premier=list.find(a=>a.delivery?.resident==='ines');
    const depot=r.table[0][0]-2280+Math.round(tirage(key,777)*720);
    livreur('ines','table',Math.max(depot,premier?premier.at+540:0),524,'crate',2);
  }
  if(plan.life.works==='refit'&&j>0&&j<6&&!parti(16)){
    trajet('louise',7,heure(782,9.3),'cour','galerie',{cargo:'parcels'});
    trajet('louise',8,heure(783,16.3),'galerie','cour');
  }
  if(j===1&&!parti(19))trajet('marcel',2,heure(778,10.48),260,'cour',{cargo:'parcels'});
  if(j===0&&!parti(20))trajet('ines',2,heure(779,10.94),302,'porche',{cargo:'flowers'});

  trajets({plan,people,histoire,list});
  // Le dimanche après un service rendu, on propose une promenade à la
  // personne qui a pris le temps de s'arrêter. Aucun nouvel engagement
  // pendant un service, un voyage ou en l'absence de réponse.
  if(j===0&&r.pain.length){
    const t=heure(786,11.86),libre=slug=>{
      const p=people[slug];
      if(!p?.home||parti(Object.keys(people).indexOf(slug)+1))return false;
      const sorties=list.filter(a=>(a.delivery??a).resident===slug).sort((a,b)=>a.at-b.at);
      if(sorties.some(a=>Math.abs(a.at-t)<1240))return false;
      const avant=sorties.filter(a=>a.at<t).at(-1);
      return !avant||avant.vers===p.home||slug==='madeleine'&&avant.leg===0&&t-avant.at>3420;
    };
    for(const e of events??[]){
      if(e.kind!=='thanks'||!e.other||e.day>=day||day-e.day>7||!libre(e.who)||!libre(e.other))continue;
      if(!people[e.other].memory[e.who]?.favors||people[e.who].memory[e.other].resentment>.25)continue;
      const invites=[e.who,e.other],group=cle(key,9299);
      invites.forEach((slug,index)=>{
        const home=people[slug].home;
        const arrivee=t-Math.round((point(home)-334)/people[slug].profile.speed);
        trajet(slug,11,arrivee+index*3,home,'pain',{index,group,kind:'meet',goalX:334,until:t+62,
          partner:invites[1-index],invitation:true,ties:{...people[slug].ties,[invites[1-index]]:3}});
        trajet(slug,12,t+490+index*3,'pain',home,{index,group,cargo:index?undefined:'flowers'});
      });
      histoire.invitation=invites;
      break;
    }
  }
  const visitors=eleve(plan,people,list);
  list.sort((a,b)=>a.at-b.at||a.id-b.id);
  const result={plan,people,histoire,list,visitors,events};
  if(cache.size>=12)cache.delete(cache.keys().next().value);
  cache.set(memo,result);
  return result;
}
