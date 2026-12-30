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
  const waiting=p.state==='wait';
  if(waiting){
    const cycle=(t-p.waitingSince)/(6.4+2.3*tirage(p.person,646));
    const watch=cycle%1<.36;
    p.gesture=watch?'watch':'look';
    p.expression=enveloppe(watch?(cycle%1)/.36:(cycle%1-.36)/.64);
    if(!watch)p.look=(Math.floor(cycle)%2?1:-1)*p.expression;
  }else if(p.state==='shop'){
    p.gesture='look';p.expression=enveloppe((t-p.waitingSince)/p.duration);
    p.look=p.expression*Math.sin((t-p.waitingSince)*1.13);
  }
}
