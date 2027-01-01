// Une présentation naît du croisement de trois trajets. Les souvenirs ne
// se propagent ni à travers les murs ni à quelqu'un qui a quitté la rue.
import {tirage} from './odilon-hasard.js';
import {smooth,clamp} from './odilon-stage.js';
import {visible} from './odilon-regards.js';
import {jourLocal} from './odilon-adresses.js';

const acteur=p=>p.resident??p.neighbor??(p.figure&&p.figure!=='guest'?
  'hab'+String.fromCharCode(97+Math.floor(p.i/26),97+p.i%26):null);
const marche=p=>!p.episode&&!p.holding&&!p.done&&!p.turn&&!p.rejoin&&!p.entering&&
  !p.courier&&!p.across&&p.kind==='walk'&&p.state==='walk'&&p.pass==null&&
  p.side===-1&&p.blocked<.25&&Math.abs((p.exitX??600)-p.x)>3;
const large=p=>p.x>310&&p.x<346||p.x>474&&p.x<540;
const lien=(p,q)=>p.ties?.[q.resident]??0;
const proches=(p,q)=>p.side===q.side&&Math.abs(p.x-q.x)<4.4;

function connaissance(p,q){
  if(lien(p,q)>=2)return true;
  if(p.contacts?.includes(acteur(q))||q.contacts?.includes(acteur(p)))return true;
  if(p.neighbor&&q.neighbor)return p.cercle===q.cercle;
  if(p.figure&&q.figure)return p.cercle===q.cercle&&p.figure!=='guest'&&q.figure!=='guest';
  const habitant=p.resident?p:q,tiers=p.resident?q:p;
  return ({dessin:['pauline','yan'],atelier:['abel','louise'],ecole:['rose','lila'],
    matin:['luc','madeleine','emile'],voisinage:['sam','mado']})[tiers.cercle]?.includes(habitant.resident);
}
function inscrire(state,p,q,t,kind){
  const who=acteur(p),other=acteur(q);
  if(!who||!other||who===other)return;
  const key=[p.id,kind,other].join('/');
  if(!state.events.has(key))state.events.set(key,{who,other,trip:p.id,day:jourLocal(t),kind,at:t,place:null});
}
function seSouvenir(state,p,q,t){
  const a=acteur(p),b=acteur(q);
  if(!a||!b)return false;
  // Lors d'un retour en arrière, le carnet peut déjà contenir la scène
  // courante. Elle ne doit pas provoquer sa propre répétition.
  const appris=e=>e.at<t&&e.trip!==p.id&&e.who===a&&e.other===b&&
    (e.kind==='introduce'||e.kind==='recognize');
  if(state.history?.some(appris))return true;
  for(const e of state.events.values())if(appris(e))return true;
  return false;
}
function role(p,q,t,action,delai,duree,retenue){
  p.cercleActif={at:t+delai,fin:t+delai+duree,id:q.id,action,retenue};
  p.dernierCercle=t;
}

// Le couple ralentit par degrés. La personne qui marche un peu devant
// a le temps de faire deux ou trois pas avant de tourner la tête.
export function croiser(state,t){
  const {walkers,cars,flow}=state;
  if(flow.rain>.63)return;
  let dispo;
  for(const p of walkers){
    if(!(p.figure||p.resident||p.neighbor)||!marche(p)||t-p.dernierCercle<28||!large(p))continue;
    (dispo??=[]).push(p);
  }
  if(!dispo||dispo.length<2)return;
  for(const p of dispo){
    if(p.group==null||t-p.dernierCercle<28)continue;
    const b=dispo.find(q=>q!==p&&q.group===p.group&&proches(p,q)&&Math.abs(p.x-q.x)<1.9);
    if(!b)continue;
    for(const q of dispo){
      if(q.group!=null||t-q.dernierCercle<28||!proches(p,q)||!connaissance(p,q)||
         (q.x-p.x)*p.dir<1.6||q.dir===p.dir||!visible(p,q,walkers,cars)||
         !visible(b,q,walkers,cars)||p.mood?.stress>.71||q.mood?.stress>.71)continue;
      const libre=!walkers.some(w=>w!==p&&w!==b&&w!==q&&!w.done&&w.side===p.side&&Math.abs(w.x-p.x)<5.2);
      const ensemble=libre&&flow.rain<.29&&Math.min(p.mood?.openness??.6,q.mood?.openness??.6)>.27;
      role(p,q,t,'wave',0,1.34,ensemble?.32:.83);
      role(q,p,t,'nod',.29,1.23,ensemble?.36:.87);
      role(b,q,t,'glance',.65,1.2,ensemble?.46:.93);
      if(ensemble){
        const scene={at:t,a:p.id,b:b.id,c:q.id};
        p.presentation=scene;
      }
      break;
    }
  }
  for(const p of dispo){
    if(p.group!=null||t-p.dernierCercle<28)continue;
    for(const q of dispo){
      if(q===p||q.group!=null||q.dir===p.dir||!proches(p,q)||(q.x-p.x)*p.dir<1||
          t-q.dernierCercle<28||!(q.figure||p.figure||q.neighbor||p.neighbor)||!visible(p,q,walkers,cars))continue;
      const connu=seSouvenir(state,p,q,t);
      if(!connu&&!connaissance(p,q))continue;
      const ouverture=q.mood?.openness??tirage(q.person,3716);
      role(p,q,t,connu?'wave':'nod',0,1.19,.88);
      if(ouverture>.24){
        role(q,p,t,connu?'nod':'glance',.33,1.06,.92);
        inscrire(state,p,q,t,'recognize');inscrire(state,q,p,t,'recognize');
      }else role(q,p,t,'avert',.41,.84,1);
      break;
    }
  }
}

export function presenter(state,t){
  for(const p of state.walkers){
    const c=p.presentation;
    if(!c||t-c.at<1.25)continue;
    p.presentation=null;
    const b=state.walkers.find(q=>q.id===c.b),q=state.walkers.find(q=>q.id===c.c);
    if(!b||!q||!marche(p)||!marche(b)||!marche(q)||!proches(p,q)||!proches(b,q)||
        !visible(b,q,state.walkers,state.cars))continue;
    role(p,b,t,'point',0,1.09,.34);
    role(b,q,t,'nod',.27,1.68,.46);
    role(q,b,t,'talk',.54,1.79,.48);
    inscrire(state,b,q,t,'introduce');inscrire(state,q,b,t,'introduce');
  }
}

export function saluer(p,gens,t){
  const c=p.cercleActif;
  if(!c||t<c.at)return false;
  if(t>c.fin||!marche(p)){p.cercleActif=null;return false}
  const q=gens.find(a=>a.id===c.id&&!a.done);
  if(!q||Math.abs(q.x-p.x)>6.5)return false;
  const u=(t-c.at)/(c.fin-c.at),k=smooth(0,.24,u)*smooth(1,.7,u);
  p.gesture=c.action;p.expression=k;
  p.look=clamp(p.dir*(p.y-q.y)*2+(p.id<q.id?.4:-.4),-1,1)*k*(c.action==='avert'?-1:1);
  p.twist=p.look*.62;
  p.effort*=1-(1-c.retenue)*k;
  return true;
}
