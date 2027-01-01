import {tirage} from './odilon-hasard.js';
import {clamp,smooth,mix} from './odilon-stage.js';
import {section} from './odilon-voie.js';
import {lieux,fileAttente} from './odilon-adresses.js';
import {queueResponse,weightShift} from './shared/npc/social.js';

// Le poids vient se poser sur une jambe, y demeure, puis change d'appui.
// La durée de la halte ne dépend jamais du nombre de gestes disponibles.
export function appuis(p,t,dt){
  const file=p.state==='walk'&&p.v<.07&&!p.turn&&!p.rejoin&&!p.entering&&(p.feu||p.blocked>.65);
  // La file redémarre parfois au milieu d'un geste. L'avant-bras
  // redescend pendant les premiers appuis, avant le retour du regard.
  if(!file&&p.immobile!=null&&p.idlePhase&&p.expression>.025&&
    ['bag','cheek','sleeve','pocket'].includes(p.gesture)){
    p.finGeste={t,g:p.gesture,k:p.expression,u:p.idlePhase,look:p.look,twist:p.twist};
  }
  if(file)p.immobile??=t;
  else if(p.immobile!=null)p.immobile=undefined;
  const pose=(file||p.state!=='walk'&&p.state!=='cross')&&p.v<.07&&!p.courier&&!p.receiver;
  const date=file?p.immobile:p.state==='threshold'?p.start:p.waitingSince;
  let cible=0;
  if(pose&&date!=null)cible=weightShift(p.person,p.id,t-date,file?Infinity:(p.end??Infinity)-t);
  const poids=p.balance??0;
  if(p.commerce?.nom==='pain'&&p.state==='shop'){
    // Le premier appui de la file peut durer tout le temps de l'attente.
    const avant=p.voisinFile==null&&!p.avanceFile;
    const ancre=avant&&pose?smooth(.09,.71,t-date)*smooth(.21,.89,p.end-t):0;
    cible=clamp(mix(1.261*cible,.763*p.style.dominant,ancre),-.91,.91);
  }
  p.balance=poids+clamp(cible-poids,-dt*1.95,dt*1.95);
  p.idlePhase=0;p.releaseHand=1;
}

// Le pan de façade au droit de la porte verte est assez proche pour
// y appuyer une épaule. On évite les battants, les passages et les vitrines.
function mur(p){
  if(p.side!==-1||p.x<311||p.x>347||p.offset<1.88||Math.abs(p.faceX)<.98||
     Math.abs(p.x-lieux.pain.v)<2.1||Math.abs(p.x-lieux.porche.v)<1.9)return;
  const distance=lieux.porche.u-section(p.x).east-p.offset;
  const echelle=p.height/1.76;
  const epaule=.87*(p.width*.5/echelle+(p.outfit==='winter'?.024:p.outfit==='summer'?-.012:0));
  const appui=distance/echelle-epaule-(p.outfit==='winter'?.095:.079);
  // Réserver au coude la place de se déplier avant le contact.
  if(appui>(p.outfit==='winter'?.113:.078)&&appui<.245)return appui*p.dir;
}

const sacoche=p=>p.lookbook?p.lookbook.bag==='satchel':p.signature?p.signature==='satchel':tirage(p.person,679)<.14;
function choisir(p,i,rain){
  const r=n=>tirage(p.id,7120+i*11+n);
  const abri=p.state==='shelter',vitrine=p.state==='shop',pause=p.state==='wait';
  const pluie=rain>.03&&!abri;
  const murProche=pause&&mur(p);
  const curiosite=p.character?.curiosity??tirage(p.person,683);
  const repos=1-(p.mood?.energy??.58);
  const options=[];
  function option(geste,poids,duree){options.push({geste,poids,duree})}
  option(null,.89,0);
  if(vitrine&&!p.cargo&&p.offset>1.86&&p.faceY===p.side)
    option('backstep',1.25+curiosite,2.4);
  if(murProche&&!p.cargo&&!pluie)option('wall',1.35+repos,3.8);
  if(sacoche(p)&&!pluie)option('bag',2.62,2.11);
  if(!p.cargo&&!pluie&&p.outfit!=='summer')option('sleeve',p.outfit==='winter'?1.26:.73,2.37);
  if(!p.cargo||!pluie){
    option('cheek',.62,1.81);
    option('pocket',.58+.6*(p.mood?.stress??.24),1.68);
  }
  option('upstairs',.54+curiosite*(vitrine?1.31:.65),2.72);
  let k=r(0)*options.reduce((n,a)=>n+a.poids,0);
  const {geste,duree}=options.find(a=>(k-=a.poids)<0);
  const main=geste==='bag'||p.cargo||pluie?-1:geste==='wall'?p.dir:
    tirage(p.person,684)<.68?1:-1;
  return {geste,main,appui:murProche||0,duree:duree*(.88+.25*r(2)),decalage:.22+.55*r(1)};
}

// Une occasion par plage de temps, avec de longs intervalles de repos.
// On garde la montre au début d'un rendez-vous, puis les manies de chacun.
export function attendre(p,t,rain){
  if(p.avanceFile&&(!p.avanceFile.late||t>=p.avanceFile.start))return;
  const debut=p.immobile??p.waitingSince;
  const file=p.immobile!=null||p.state==='intent';
  if(p.courier||p.receiver||p.episode||p.holding||debut==null||
    p.cargo==='frame'||p.cargo==='parcels'||p.cargo==='crate'||p.cargo==='luggage')return;
  if(!file&&p.state!=='wait'&&p.state!=='shop'&&p.state!=='shelter')return;
  const periode=6.9+2.82*tirage(p.person,685);
  const delai=file||p.state==='wait'?2.51:p.state==='shelter'?.72:.1;
  const age=t-debut-delai;
  if(age<0)return;
  const i=Math.floor(age/periode);
  if(p.habitude?.plage!==i||p.habitude.debut!==debut){
    p.habitude={...choisir(p,i,rain),plage:i,debut};
  }
  const {geste,main,appui,duree,decalage}=p.habitude;
  if(!geste)return;
  const ecoule=age-i*periode-decalage;
  const dureeReelle=file?duree:Math.min(duree,(p.end??Infinity)-t+ecoule-.23);
  if(ecoule<0||ecoule>=dureeReelle||dureeReelle<1.47)return;
  // Une conversation ou une alerte a pu interrompre le geste. Éviter
  // de revenir à une pose à demi ouverte après avoir tourné la tête.
  if(ecoule>.16&&!(t-p.dernierRepos<.16))return;
  p.dernierRepos=t;
  const u=ecoule/dureeReelle;
  const k=smooth(0,.29,u)*smooth(1,.72,u);
  const suit=smooth(.03,.31,u)*smooth(1,.79,u);
  p.gesture=geste;p.expression=k;p.idleHand=main;p.idlePhase=u;
  if(geste==='wall'){
    p.wallReach=appui;
    p.look=-p.dir*.49*k;
  }else if(geste==='upstairs'){
    const cote=p.state==='wait'?-p.side*p.dir:main;
    p.look=k*cote*(p.state==='wait'?.88:p.commerce?.nom==='pain'?.673:.26);
    p.twist=k*cote*(p.state==='wait'?.59:.16);
  }else if(geste==='backstep'){
    // Vérifier d'abord l'espace derrière soi puis lever à nouveau la tête.
    const verifie=smooth(0,.12,u)*smooth(.39,.18,u);
    p.twist=main*.58*verifie;
    p.look=main*(.79*verifie-.16*smooth(.48,.65,u)*k);
  }else{
    p.look=main*suit*(geste==='sleeve'?-.2:geste==='cheek'?-.26:.46);
    p.twist=main*k*(geste==='bag'?.39:geste==='pocket'?.28:.12);
  }
  return true;
}

// Le recul est un vrai pas perpendiculaire au trottoir. Un passant ou un
// chien qui arrive par le côté suffit à y faire renoncer. Le même contrôle
// de collision que pendant la marche s'applique à tout le déplacement.
// Seul le départ réel de la personne qui occupait la marque ouvre un
// intervalle. Conserver les horaires, le seuil et le billet d'origine.
export function avancerFile(p,gens,t,dt,move){
  const c=p.commerce;
  if(c?.nom!=='pain'||!c.fin||p.retour||p.decision==='renonce'||p.courier||p.end-t<.26)return false;
  const marques=fileAttente(c.nom,p.dir);
  const rang=marques.findIndex(d=>Math.abs(p.goalX-(c.v-d*p.dir))<.035);
  if(rang<=0)return false;
  const place=c.v-p.dir*marques[rang-1];
  if(!p.avanceFile){
    const avant=gens.find(q=>q!==p&&!q.done&&q.commerce?.nom===c.nom&&
      q.dir===p.dir&&q.side===p.side&&q.state==='shop'&&Math.abs(q.x-place)<.36);
    if(avant){p.voisinFile=avant.id;return false}
    if(p.voisinFile==null||p.end-t<3.12)return false;
    const geste=p.idlePhase>0&&p.gesture!=='backstep';
    const {delay,late}=queueResponse(p.person,p.voisinFile,false,geste);
    p.avanceFile={at:t,start:t+delay,late,from:p.x,place,who:p.voisinFile};
    p.voisinFile=null;
  }
  const a=p.avanceFile;
  const face=p.side*p.dir;
  // Finir la manche ou le regard déjà levé, sans enchaîner un autre tic.
  if(p.idlePhase>0&&a.late&&t<a.start&&p.end-t>2.31){
    p.avanceFile={...a,start:Math.max(t+.39,a.start)};
    return true;
  }
  const avis=smooth(a.start-.54,a.start-.134,t);
  const aFaire=(place-p.x)*p.dir;
  const libre=gens.every(q=>q===p||q.done||q.side!==p.side||
    Math.abs(q.x-place)>.78&&Math.abs(q.x-p.x)>.71||
    q.offset<p.offset-p.radius-q.radius-.09&&q.kind!=='dog');
  const regard=avis*smooth(0,.61,aFaire);
  p.gesture='look';p.expression=regard;
  p.look=face*1.135*regard;p.twist=face*.336*regard;
  if(t<a.start||!libre){
    p.v=0;
    if(p.end-t<1.6){p.avanceFile=null;p.faceX=0;p.faceY=p.side;}
    return true;
  }
  const entree=smooth(0,.35,t-a.start+.11),sortie=smooth(.018,.472,aFaire);
  p.faceX=p.dir*entree*sortie;
  p.faceY=p.side*(1-entree*sortie);
  p.look*=1-.825*entree;
  const vitesse=Math.min(p.speed*.83,(p.v||0)+dt*2.52,Math.sqrt(Math.max(.01,1.92*aFaire)));
  move(p,gens,p.dir*Math.min(aFaire,vitesse*dt),0,dt);
  if(Math.abs(place-p.x)<.005){
    p.goalX=place;p.avanceFile=null;p.faceX=0;p.faceY=p.side;
    p.dernierPas=t;
  }
  return true;
}

export function reprendreFile(p,t){
  if(p.finGeste?.reprise)return t<p.finGeste.reprise;
  if(p.immobile==null||p.v>.069||!p.idlePhase||p.expression<.18||
      !['bag','cheek','sleeve','pocket'].includes(p.gesture))return false;
  p.finGeste={t,g:p.gesture,k:p.expression,u:p.idlePhase,look:p.look,twist:p.twist,
    reprise:t+.304};
  p.immobile=undefined;
  p.gesture=undefined;
  p.blocked=0;
  return true;
}

export function achever(p,t){
  const a=p.finGeste;
  if(!a)return;
  const age=t-a.t;
  if(age>=.55||p.gesture||p.episode||p.holding||p.state!=='walk'||p.turn||
      p.rejoin||p.courier||p.receiver){p.finGeste=null;return}
  p.gesture=a.g;
  p.expression=a.k*smooth(.37,-.087,age);
  p.idlePhase=a.u;
  p.releaseHand=smooth(.37,-.087,age);
  p.twist=a.twist*smooth(.46,.064,age);
  p.look=a.look*smooth(.55,.18,age);
}

export function ajuster(p,gens,t,dt,move){
  if(p.backward){p.v=0;p.backward=false}
  if(p.gesture!=='backstep'||p.state!=='shop'||p.courier)return;
  if(p.recul==null){
    const distance=.223+.076*tirage(p.person,686);
    p.recul={fin:p.offset-distance};
  }
  if(p.recul.stop){p.gesture='look';return}
  if(p.idlePhase<.22||p.idlePhase>.65)return;
  const libre=gens.every(q=>q===p||q.done||
    Math.abs(p.x-q.x)>1.9&&!(q.kind==='dog'&&Math.abs(q.dogX-p.x)<1.6)||
    q.side!==p.side&&!q.across);
  if(!libre){p.recul={stop:true};p.gesture='look';return}
  const progression=smooth(.22,.62,p.idlePhase);
  const cible=p.recul.fin+(.223+.076*tirage(p.person,686))*(1-progression);
  const avance=clamp(p.offset-cible,0,.68*dt);
  if(avance>.00001){
    move(p,gens,0,-p.side*avance,dt);
    p.backward=p.v>.0001;
  }
}

// Déplacements dans le repère du corps, normalisés pour 1,76 m.
export function repos(a){
  const g=a.gesture,k=a.expression??0,u=a.idlePhase??0,s=a.idleHand??1;
  const fixe=a.speed<.07&&a.time!=null&&(a.state!=='walk'||a.immobile!=null);
  const souffle=fixe?Math.sin((a.time+tirage(a.person,695)*6)*(.92+tirage(a.person,694)*.92)):0;
  const appui=a.balance??.48*souffle;
  const sac=g==='bag'?smooth(.27,.49,u)*smooth(.91,.58,u):0;
  const manche=g==='sleeve'?k:0,poche=g==='pocket'?k:0;
  const mur=g==='wall'?k:0,haut=g==='upstairs'?k:0;
  const recul=g==='backstep'?smooth(.25,.68,u)*k:0;
  return {
    roll:.051*appui*(1-mur)+mur*(a.wallReach??0)+s*(.026*poche-.023*manche)-.022*sac,
    lean:.065*poche+.041*manche-.082*haut-.052*recul-.021*sac+.008*souffle,
    bend:.082*poche+.067*manche-.071*haut-.043*recul+.046*sac,
    hip:-.003*Math.abs(appui)-.028*mur-.021*poche+.017*sac,
    bagY:.107*sac,bagZ:.083*sac
  };
}

// La main vise une articulation ou une couture. Le moteur résout le coude
// après le transfert du poids, y compris au moment de tirer sur la manche.
export function viser(a,s,{rock,lean,w,shoulder,hip,head},hand){
  const g=a.gesture,k=a.expression??0,u=a.idlePhase??0;
  if(!k||!a.idleHand)return;
  const actif=s===a.idleHand;
  if(!actif&&g!=='sleeve')return;
  const tremble=Math.sin(38*u)*smooth(.23,.36,u)*smooth(.75,.63,u);
  let cible,poids=k;
  if(g==='cheek')cible=head?head.point(s*.099,.057,-.039+.015*tremble):
    [rock+s*.104,lean+.098,shoulder+.141+.018*tremble];
  if(g==='sleeve'){
    const tire=smooth(.34,.48,u)*smooth(.77,.64,u);
    const poignet=[rock-a.idleHand*(.052+.072*tire),lean+.292,shoulder-.182+.028*tire];
    if(actif){
      cible=[poignet[0]-.053*s,poignet[1]-.018,poignet[2]+.057];
      poids=smooth(.12,.38,u)*smooth(.87,.64,u);
    }else{
      cible=poignet;
      poids=smooth(0,.21,u)*smooth(1,.81,u);
    }
  }
  if(g==='sleeve')poids*=a.releaseHand??1;
  if(g==='pocket')cible=[rock+s*(w+.016+.017*tremble),lean*.32+.093,hip+.018+.013*tremble];
  if(g==='bag'){
    const {bagY,bagZ}=repos(a);
    cible=[-w-.104,.014+bagY,hip+.087+bagZ];
  }
  // Le bras qui longe le mur se déplie avant que l'épaule le touche.
  // Un coude replié vers l'extérieur traverserait la maçonnerie.
  if(g==='wall')cible=[rock+s*w*.87,lean+.124,shoulder-.628];
  if(!cible)return;
  return cible.map((x,i)=>mix(hand[i],x,poids));
}
