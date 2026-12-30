import {cle,tirage} from './odilon-hasard.js';
import {jourLocal,lieux,ouvert} from './odilon-adresses.js';
import {voisinage} from './odilon-voisins.js';

// Les heures intérieures relient l'entrée et la sortie. Un salarié venu
// de la cour repart de son lieu de travail. Un livreur retourne au fourgon.
const cache=new Map();
export function programme(seed,sec,since){
  const day=jourLocal(sec),memo=seed+'/'+day+'/'+(since==null?'':jourLocal(since));
  if(cache.has(memo))return cache.get(memo);
  const {plan,people,histoire}=voisinage(seed,sec,since);
  const {key,base,weekday:j,weekend,ranges:r,parti}=plan;
  const heure=(n,h,spread=800)=>base+Math.round(h*3600+spread*(tirage(key,n)-.5));
  const chance=(n,p)=>tirage(key,n)<p;
  const list=[];
  const point=lieu=>lieux[lieu]?.v??lieu;
  function trajet(slug,leg,at,de,vers,options={}){
    const who=people[slug],x=point(de),exitX=point(vers);
    const id=leg?cle(who.id,leg):who.id;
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
    trajet('nora',0,heure(712,weekend?8.7:7.43,2220),260,488.9,{kind:'run'});
  const cafe=heure(713,weekend?10.4:8.56,1440);
  const rdv={group:cle(key,714),until:cafe+116,kind:'meet',goalX:342.4,
    together:j===3||j===6,togetherDir:1,togetherExit:415.7};
  if(!parti(2))trajet('andre',0,cafe,260,'cour',rdv);
  if(!parti(3)&&!chance(715,.16))trajet('madeleine',0,cafe+42+Math.floor(12*tirage(key,716)),
    'porche',279,{...rdv,index:1,togetherExit:433.61});
  if(!parti(3)&&r.pain.length&&j!==0&&j!==4){
    const t=heure(724,16.12);
    trajet('madeleine',1,t,'porche','pain');
    trajet('madeleine',2,t+213,'pain','porche',{cargo:'bread'});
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
    trajet('lila',2,classe,555,'porche',{...musique,index:1});
  }
  if(r.bureau.length){
    const staff=['yan','pauline'].filter((slug,i)=>!parti(9+i)&&
      !(slug==='yan'&&j===5)&&!(slug==='pauline'&&j===3&&plan.conges));
    for(const slug of staff){
      const yan=slug==='yan',home=yan?302:'porche';
      trajet(slug,1,heure(yan?740:741,yan?8.92:9.12,1250),home,'bureau');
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
  const accord=niveau>=3&&proche;
  const sortie=accord?Math.max(courses.emile[1],courses.solene[1]):0;
  if(day===arrival)trajet('solene',5,heure(757,14.07),260,'porche',{cargo:'parcels'});
  if(day>arrival&&!parti(15)&&r.cour.length){
    trajet('solene',3,heure(758,9.72),'porche','cour');
    trajet('solene',4,heure(759,17.12),'cour','porche',{cargo:j===2?'frame':undefined});
  }
  for(const [slug,[a,b]] of Object.entries(courses)){
    const index=Number(slug==='solene'),home=index?'porche':'cour';
    const approach=index?22:142;
    trajet(slug,1,a-approach,home,'pain',{insideUntil:b});
    const options={cargo:'bread'};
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
      trajet('rose',1,depart,302,'cour',{...musique,cargo:'shopping'});
    }else{
      paire(1,['felix','rose'],t,302,'cour');
    }
    paire(2,['rose','felix'],t+2690,'cour',302,[undefined,j===6?'shopping':undefined]);
  }

  function livreur(slug,place,at,stopV,cargo,colour){
    const {id,...driver}=people[slug];
    const accueil=place==='galerie'?(!parti(6)?people.alma:undefined):
      (!parti(7)?people.samir:undefined);
    const receiver=accueil&&{...accueil,id:cle(accueil.id,81)};
    list.push({id,at,type:'van',speed:7.1,stopV,colour,
      delivery:{...driver,place,door:point(place),cargo,receiver}});
  }
  if(!parti(19)&&r.galerie.length&&(j===2||j===5||plan.vernissage))
    livreur('marcel','galerie',r.galerie[0][0]-447,496,'frame',4);
  if(!parti(20)&&r.table.length&&j!==4)
    livreur('ines','table',r.table[0][0]-2280+Math.round(tirage(key,777)*720),524,'crate',2);
  if(j===1&&!parti(19))trajet('marcel',2,heure(778,10.48),260,'cour',{cargo:'parcels'});
  if(j===0&&!parti(20))trajet('ines',2,heure(779,10.94),302,'porche',{cargo:'flowers'});

  list.sort((a,b)=>a.at-b.at||a.id-b.id);
  const result={plan,people,histoire,list};
  if(cache.size>=12)cache.delete(cache.keys().next().value);
  cache.set(memo,result);
  return result;
}
