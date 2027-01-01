import {tirage} from './odilon-hasard.js';
import {clamp,smooth,mix} from './odilon-stage.js';
import {section} from './odilon-voie.js';
import {lieux} from './odilon-adresses.js';

// Le poids vient se poser sur une jambe, y demeure, puis change d'appui.
// La durée de la halte ne dépend jamais du nombre de gestes disponibles.
export function appuis(p,t,dt){
  const file=p.state==='walk'&&p.v<.07&&!p.turn&&!p.rejoin&&!p.entering&&p.blocked>.65;
  if(file)p.immobile??=t;
  else if(p.immobile!=null)p.immobile=undefined;
  const pose=(file||p.state!=='walk'&&p.state!=='cross')&&p.v<.07&&!p.courier&&!p.receiver;
  const date=file?p.immobile:p.state==='threshold'?p.start:p.waitingSince;
  let cible=0;
  if(pose&&date!=null){
    const duree=2.8+2.7*tirage(p.person,681);
    const u=(t-date)/duree,i=Math.floor(u);
    const appui=n=>{
      const cote=(n%2===0?1:-1)*(tirage(p.person,682)>.5?1:-1);
      return cote*(.46+.49*tirage(p.id,689+n));
    };
    const libre=file?1:smooth(0,.82,(p.end??Infinity)-t);
    const passage=.18+.19*tirage(p.id,697+i);
    cible=mix(i?appui(i-1):0,appui(i),smooth(0,passage,u-i))*libre;
  }
  const poids=p.balance??0;
  p.balance=poids+clamp(cible-poids,-dt*1.95,dt*1.95);
  p.idlePhase=0;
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
  if(p.courier||p.receiver||p.episode||p.holding||p.waitingSince==null||
    p.cargo==='frame'||p.cargo==='parcels'||p.cargo==='crate'||p.cargo==='luggage')return;
  if(p.state!=='wait'&&p.state!=='shop'&&p.state!=='shelter')return;
  const periode=6.9+2.82*tirage(p.person,685);
  const delai=p.state==='wait'?2.51:p.state==='shelter'?.72:.1;
  const age=t-p.waitingSince-delai;
  if(age<0)return;
  const i=Math.floor(age/periode);
  if(p.habitude?.plage!==i||p.habitude.debut!==p.waitingSince){
    p.habitude={...choisir(p,i,rain),plage:i,debut:p.waitingSince};
  }
  const {geste,main,appui,duree,decalage}=p.habitude;
  if(!geste)return;
  const ecoule=age-i*periode-decalage;
  const dureeReelle=Math.min(duree,(p.end??Infinity)-t+ecoule-.23);
  if(ecoule<0||ecoule>=dureeReelle||dureeReelle<1.47)return;
  // Une conversation ou une alerte a pu interrompre le geste. Éviter
  // de revenir à une pose à demi ouverte après avoir tourné la tête.
  if(ecoule>.16&&!(t-p.dernierRepos<.16))return;
  p.dernierRepos=t;
  const u=ecoule/dureeReelle;
  const k=smooth(0,.29,u)*smooth(1,.72,u);
  p.gesture=geste;p.expression=k;p.idleHand=main;p.idlePhase=u;
  if(geste==='wall'){
    p.wallReach=appui;
    p.look=-p.dir*.49*k;
  }else if(geste==='upstairs'){
    const cote=p.state==='wait'?-p.side*p.dir:main;
    p.look=k*cote*(p.state==='wait'?.88:.26);
    p.twist=k*cote*(p.state==='wait'?.59:.16);
  }else if(geste==='backstep'){
    // Vérifier d'abord l'espace derrière soi puis lever à nouveau la tête.
    const verifie=smooth(0,.12,u)*smooth(.39,.18,u);
    p.twist=main*.58*verifie;
    p.look=main*(.79*verifie-.16*smooth(.48,.65,u)*k);
  }else{
    p.look=main*k*(geste==='sleeve'?-.2:geste==='cheek'?-.26:.46);
    p.twist=main*k*(geste==='bag'?.39:geste==='pocket'?.28:.12);
  }
  return true;
}

// Le recul est un vrai pas perpendiculaire au trottoir. Un passant ou un
// chien qui arrive par le côté suffit à y faire renoncer. Le même contrôle
// de collision que pendant la marche s'applique à tout le déplacement.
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
  const fixe=a.speed<.07&&a.time!=null&&a.state!=='walk';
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
