// Expériences sans rendu. Le carnet personnel et le réseau ne sont jamais lus.
import {calendrier,jourLocal} from '../../../docs/odilon-adresses.js';
import {quartier} from '../../../docs/odilon-quartier.js';
import {memoire} from '../../../docs/odilon-voisins.js';
import {normalizeProfile} from '../profile.js';

const week=7*86400;
const origin=Date.UTC(2026,3,28,12)/1000;
const first=Date.UTC(2000,0,1)/1000,last=Date.UTC(2100,0,1)/1000;
const maxSeed=2147483647;

function check(test,field){
  if(!test)throw new RangeError('Invalid experiment value for '+field);
}
function integer(n,min,max,field){
  check(Number.isInteger(n)&&n>=min&&n<=max,field);
}
function median(sorted){
  const n=sorted.length;
  return n?(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2:null;
}
const ascending=(a,b)=>a-b;

// L'historique estimé de Solène et Émile dépend des horaires des 49 jours
// précédents. Évaluer le même calendrier que le jeu évite de dérouler chaque
// seconde, sans interpréter ce niveau comme une amitié observée sur film.
export function bakerySweep({profile,seed=1,since=origin,runs=100,weeks=8}={}){
  profile=normalizeProfile(profile);
  integer(seed,1,maxSeed,'seed');
  integer(runs,1,5000,'runs');
  integer(weeks,1,52,'weeks');
  check(Number.isFinite(since)&&since>=first-52*week&&since<last,'since');
  const at=since+weeks*week,firstDay=jourLocal(since),day=jourLocal(at);
  const levels=[0,0,0,0,0],overlaps=[];
  for(let i=0;i<runs;i++){
    const plan=calendrier(1+(seed-1+i)%maxSeed,day);
    const {niveau,rencontres}=memoire(plan,firstDay,profile);
    levels[niveau]++;
    overlaps.push(rencontres);
  }
  return {profile,seed,since,runs,weeks,at,levels,medianOverlapDays:median(overlaps.sort(ascending))};
}

function windowBounds({at,durationS}){
  check(Number.isFinite(at)&&at>=first&&at<last,'at');
  check(Number.isFinite(durationS)&&durationS>0&&durationS<=180,'durationS');
}

// Une ligne perpendiculaire au trottoir des commerces. On suit le trajet
// (id), pas l'identité du voisin. Une sortie et un retour sont deux trajets.
// La ligne est franchie dans le sens du mouvement, sur l'intervalle (t0,t1].
export function sampleStreet({profile,seed=1,at,since=at-8*week,durationS,onFrame}){
  profile=normalizeProfile(profile);
  integer(seed,1,maxSeed,'seed');
  windowBounds({at,durationS});
  check(Number.isFinite(since)&&since>=first-52*week&&since<=at,'since');
  const gate=profile.gateM,simulate=quartier(seed,undefined,since,undefined,profile);
  const passages=[],counted=new Set(),weather={rain:0,wet:0,road:0};
  let prior=new Map(),t0=at;
  // La météo simulée du quartier s'applique aux déplacements. L'argument
  // weather règle seulement le dessin des parapluies et des devantures.
  for(let i=0;i<=Math.ceil(2*durationS);i++){
    const t=at+Math.min(i*.5,durationS),next=new Map();
    const frame=simulate(t,weather);
    for(const p of frame.actors){
      if(p.type!=='walk'||p.side!==-1||p.across||counted.has(p.id))continue;
      const x0=prior.get(p.id),x=p.x;
      next.set(p.id,x);
      if(!(x0<gate&&gate<=x||x0>gate&&gate>=x))continue;
      const speedMps=Math.abs(x-x0)/(t-t0);
      const time=t0+(t-t0)*(gate-x0)/(x-x0);
      passages.push({at:time,id:p.id,direction:Math.sign(x-x0),speedMps});
      counted.add(p.id);
    }
    prior=next;t0=t;
    onFrame?.(frame);
  }
  passages.sort((a,b)=>a.at-b.at);
  return {profile,seed,since,at,durationS,crossings:passages.length,passages,
    medianSpeedMps:median(passages.map(p=>p.speedMps).sort(ascending))};
}

function measurement(row){
  windowBounds(row);
  check(Number.isSafeInteger(row.crossings)&&row.crossings>=0,'crossings');
  check(row.medianSpeedMps==null||Number.isFinite(row.medianSpeedMps)&&row.medianSpeedMps>=0&&row.crossings>0,
    'medianSpeedMps');
}

// Intervalle descriptif de simulation, jamais une probabilité de réalisme.
// On écarte un dixième entier à chaque extrémité. Avec 3 à 9 graines il ne
// reste que l'étendue observée. Sans franchissement la vitesse est inconnue.
function metric(key,observed,values){
  values.sort(ascending);
  const n=values.length,k=Math.floor(n/10);
  const low=values[k]??null,high=values[n-1-k]??null;
  const status=n<3?'insufficient':observed<low||observed>high?'review':'inside';
  return {key,observed,n,median:median(values),low,high,status};
}

export function compareStreet(observation,samples){
  measurement(observation);
  const seen=new Set(),rates=[],speeds=[];
  const rate=s=>s.crossings*60/s.durationS;
  for(const sample of samples){
    measurement(sample);
    integer(sample.seed,1,maxSeed,'seed');
    check(sample.at===observation.at&&sample.durationS===observation.durationS,'observation window');
    check(sample.since===samples[0].since&&
      ['flowScale','speedScale','gateM','soleneDelaySeconds'].every(k=>sample.profile?.[k]===samples[0].profile?.[k]),
      'simulation settings');
    if(seen.has(sample.seed))continue;
    seen.add(sample.seed);
    rates.push(rate(sample));
    if(sample.medianSpeedMps!=null)speeds.push(sample.medianSpeedMps);
  }
  const metrics=[metric('crossingsPerMinute',rate(observation),rates)];
  if(observation.medianSpeedMps!=null)
    metrics.push(metric('medianSpeedMps',observation.medianSpeedMps,speeds));
  const status=metrics.some(m=>m.status==='review')?'review':
    metrics.some(m=>m.status==='insufficient')?'insufficient':'inside';
  return {status,metrics};
}
