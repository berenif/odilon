// Les signes se lisent à partir de la distance réelle entre deux passants.
// Une rencontre manquée n'est jamais rejouée à l'ouverture de la fenêtre.
import {tirage} from './odilon-hasard.js';
import {clamp,smooth} from './odilon-stage.js';
import {attention} from './odilon-regards.js';
import {appuis,attendre} from './odilon-attente.js';
import {saluer} from './odilon-cercle.js';
import {attitude} from './odilon-imprevus.js';
import {section} from './odilon-voie.js';
import {conversation,crossingLook,dogGlance,phoneCheck,waitingGesture} from './shared/npc/social.js';

const encombrant=charge=>charge==='frame'||charge==='crate'||charge==='parcels';
const enveloppe=u=>smooth(0,.24,u)*(1-smooth(.72,1,u));

// La tête s'oriente d'abord. Le buste suit le regard précédent, avec une
// amplitude moindre. La main peut finir la phrase une fois le regard revenu
// sur le trottoir. Ces trois mouvements avancent au pas de la simulation.
export function orienter(p,t,dt){
  const suit=(v,but,rate)=>v+clamp(but-v,-rate*dt,rate*dt);
  const avant=p.headTurn??0;
  const detour=p.gesture==='avert'?.63*p.expression:0;
  // En quittant une vitrine, regarder du côté où l'on va s'engager avant
  // que les chaussures ne pivotent. Le cap absorbe ensuite cette rotation.
  const sortie=p.state==='shop'&&p.end!=null&&!p.courier&&!p.mission?
    smooth(p.commerce?.nom==='pain'?1.04:.72,.18,p.end-t)*p.faceY*p.dir:0;
  const but=1.02*p.look+.62*p.twist+detour+sortie+.61*(p.corner??0);
  p.headTurn=suit(avant,clamp(but,-1.62,1.62),4.4);
  const depart=p.commerce?.nom==='pain'&&p.state==='shop'?.124*sortie:0;
  const poitrine=clamp(.17*avant+.38*p.twist+depart,-.62,.62);
  p.chestTurn=suit(p.chestTurn??0,poitrine,1.36);
  const parler=p.gesture==='talk'?p.expression:0;
  const main=p.speechHand??0;
  p.speechHand=suit(main,parler,parler>main?2.45:1.28);
}

function patienter(p,t,file=false){
  const debut=p.immobile??p.waitingSince;
  const geste=waitingGesture(p.person,p.id,t-debut,file?Infinity:(p.end??Infinity)-t,file);
  if(geste)Object.assign(p,geste);
}
export function lien(p,q){
  if(p.resident||q.resident)return p.ties?.[q.resident]??0;
  // Les petits groupes de passage ont un rendez-vous, sans carnet nominatif.
  return p.group!=null&&p.group===q.group?3:0;
}

function temps(p,t,dt,rain){
  // Une ondée peut monter progressivement. Chacun remarque les premières
  // gouttes à son propre seuil, puis attend une vraie éclaircie.
  if(rain<.12)p.dry=true;
  if(p.dry&&rain>.21+.13*tirage(p.person,640)){
    p.shower=t+.09+.31*tirage(p.person,641);
    p.dry=false;
  }
  const charge=encombrant(p.cargo);
  const wet=smooth(.12,.86,rain)*(p.state==='shelter'||p.state==='threshold'?.1:1);
  const cold=p.outfit==='winter'?.72:p.outfit==='summer'?1:.86;
  p.hunch+=clamp((wet*cold+(charge?.19:0))-p.hunch,-dt*.49,dt*.81);
  p.hunch=clamp(p.hunch);
  const surprise=enveloppe((t-(p.shower??-10))/1.18);
  // Sous une pluie soutenue, le coureur ralentit puis passe à la marche.
  // On change la longueur du cycle sans déplacer l'appui dans le cycle.
  if(p.kind==='run'){
    if(rain>.58)p.downpour??=t;
    else p.downpour=undefined;
    if(p.downpour!=null&&t-p.downpour>2.6+2.8*tirage(p.person,642)&&p.pass==null){
      p.kind='walk';p.abandoned=true;
      const stride=p.profile?.stride??1.13+.52*tirage(p.person,107);
      p.gaitOffset=(p.step/p.stride-p.step/stride)%1;
      p.stride=stride;
      p.lean=p.profile?.lean??-.014+.139*tirage(p.person,110);
      p.speed=p.profile?.speed??1.07+.69*tirage(p.person,108);
    }
  }
  const load=charge?.87:p.cargo?.96:1;
  const rainFactor=p.kind==='run'?.38:p.kind==='shelter'?0:p.hurry&&!charge?-.06:.14;
  p.effort=load*(1-rainFactor*wet)*(1-.32*surprise);
  return surprise;
}

export function reagir(p,walkers,t,dt,rain,cars){
  const surprise=temps(p,t,dt,rain);
  appuis(p,t,dt);
  p.gesture=undefined;p.expression=0;p.look=0;p.twist=0;p.gaze=0;
  if(p.kind==='phone'){
    const lire=p.state==='phone'?1:p.state==='walk'&&!p.turn&&!p.rejoin?
      phoneCheck(t-(p.start??0)+41.54*tirage(p.person,271)):0;
    p.readPhone=clamp(lire,(p.readPhone??0)-1.4*dt,(p.readPhone??0)+1.4*dt);
    if(!p.episode)p.gaze=.353*p.readPhone;
  }
  if(p.commerce?.tache==='balai'&&p.state==='shop'){
    const mouvement=Math.sin((t-p.waitingSince)*2.87);
    p.gesture='sweep';p.expression=smooth(0,.63,t-p.waitingSince)*smooth(0,.68,p.end-t);
    p.look=.57*mouvement*p.expression;p.twist=.43*p.look;
    return;
  }
  if(surprise>0&&!p.episode&&!p.holding){
    p.gesture='flinch';p.expression=surprise;
    return;
  }
  if(p.state==='threshold'){
    p.gesture='look';p.expression=enveloppe((t-p.start)/(p.end-p.start));
    p.look=.76*p.expression*Math.sin((t-p.start)*1.61);
    return;
  }
  if(p.state==='chat'){
    Object.assign(p,conversation(t-p.metAt,p.end-t,p.voice,p.speakers));
    return;
  }
  if(p.cercleActif&&saluer(p,walkers,t))return;
  if((p.reactionRue||p.mission)&&attitude(p,t))return;
  if(attention(p,walkers,cars,t,rain)||p.turn||p.rejoin)return;
  if(p.state==='cross'){
    const half=section(p.x).half;
    const progression=(half+.34-p.side*p.y)/(2*half+.82);
    // La rue est à sens unique. La voiture qui vient de céder le
    // passage a déjà reçu le signe de tête pendant la phase d'intention.
    Object.assign(p,crossingLook(progression,p.side));
    return;
  }
  if(p.state==='intent'&&p.ready!=null&&p.ready-t<.93&&!p.checkBike){
    // Même si personne ne vient, tourner la tête sur l'appui chargé
    // avant de descendre. Un conducteur réellement vu reste prioritaire.
    const voit=smooth(.93,.39,p.ready-t)*smooth(-.36,.065,p.ready-t);
    p.look=p.side*.867*voit;
    p.twist=.204*p.look*smooth(.74,.258,p.ready-t);
    p.expression=voit;p.gesture='glance';
    return;
  }
  if(p.state==='intent'||p.immobile!=null){
    if(!p.cargo&&!p.courier&&!p.receiver&&p.kind!=='dog'&&p.kind!=='phone'&&
       p.kind!=='groceries'&&!attendre(p,t,rain))patienter(p,t,true);
    return;
  }
  if(p.across)return;
  if(p.kind==='dog'){
    const regarde=dogGlance(t-(p.start??0)+41.54*tirage(p.person,271));
    p.gaze=.43*regarde;
    p.look=.386*regarde*clamp((p.y-p.dogY)*p.dir*2,-1,1);
  }
  if(attendre(p,t,rain))return;
  if(p.state==='wait')patienter(p,t);
  else if(p.state==='shop'){
    p.gesture='look';p.expression=enveloppe((t-p.waitingSince)/p.duration);
    const age=t-p.waitingSince;
    const cote=tirage(p.person,658)<.5?-1:1;
    p.look=cote*p.expression*(.37-.71*smooth(1.43,1.91,age)+.27*smooth(3.21,3.54,age));
  }
}
