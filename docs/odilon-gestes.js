// Les signes se lisent à partir de la distance réelle entre deux passants.
// Une rencontre manquée n'est jamais rejouée à l'ouverture de la fenêtre.
import {tirage} from './odilon-hasard.js';
import {clamp,smooth} from './odilon-stage.js';
import {attention} from './odilon-regards.js';
import {appuis,attendre} from './odilon-attente.js';
import {saluer} from './odilon-cercle.js';
import {attitude} from './odilon-imprevus.js';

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
    smooth(.72,.18,p.end-t)*p.faceY*p.dir:0;
  const but=1.02*p.look+.62*p.twist+detour+sortie+.61*(p.corner??0);
  p.headTurn=suit(avant,clamp(but,-1.62,1.62),4.4);
  const poitrine=clamp(.17*avant+.38*p.twist,-.62,.62);
  p.chestTurn=suit(p.chestTurn??0,poitrine,1.36);
  const parler=p.gesture==='talk'?p.expression:0;
  const main=p.speechHand??0;
  p.speechHand=suit(main,parler,parler>main?2.45:1.28);
}

// On vérifie l'heure en arrivant. Une seconde vérification est possible
// après quelques secondes. Entre les gestes, le regard se pose puis revient.
function patienter(p,t){
  const age=t-p.waitingSince,patience=tirage(p.person,646);
  const periode=6.4+2.3*patience,i=Math.floor(age/periode),u=age-i*periode;
  const duree=1.32+.77*tirage(p.person,653);
  const fin=smooth(.04,.44,(p.end??Infinity)-t);
  const montre=u-.23;
  if((i===0||i===1&&patience<.32)&&montre>=0&&montre<duree){
    p.gesture='watch';p.expression=enveloppe(montre/duree)*fin;
    return;
  }
  const debut=2.28+1.6*tirage(p.id,654+3*i);
  const regard=(u-debut)/(.94+1.47*tirage(p.id,655+3*i));
  if(regard>0&&regard<1){
    const cote=2*tirage(p.id,656+3*i)-1;
    p.gesture='look';p.expression=enveloppe(regard)*fin;
    p.look=Math.sign(cote)*(.26+.53*Math.abs(cote))*p.expression;
  }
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
  p.gesture=undefined;p.expression=0;p.look=0;p.twist=0;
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
    const left=p.end-t;
    if(left<1.6){
      p.gesture='farewell';p.expression=enveloppe(1-left/1.6);
      return;
    }
    // Chacun laisse l'autre finir sa phrase avant de reprendre la parole.
    const phrase=(t-p.metAt)/3.18;
    p.gesture=Math.floor(phrase)%p.speakers===p.voice?'talk':'listen';
    p.expression=enveloppe(phrase%1);
    p.look=.24*p.expression*Math.sin(phrase*3.1);
    return;
  }
  if(p.cercleActif&&saluer(p,walkers,t))return;
  if((p.reactionRue||p.mission)&&attitude(p,t))return;
  if(attention(p,walkers,cars,t,rain)||p.across||p.turn||p.rejoin)return;
  if(attendre(p,t,rain))return;
  if(p.state==='wait')patienter(p,t);
  else if(p.state==='shop'){
    p.gesture='look';p.expression=enveloppe((t-p.waitingSince)/p.duration);
    const age=t-p.waitingSince;
    const cote=tirage(p.person,658)<.5?-1:1;
    p.look=cote*p.expression*(.37-.71*smooth(1.43,1.91,age)+.27*smooth(3.21,3.54,age));
  }
}
