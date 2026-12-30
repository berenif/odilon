// Une seule écriture par fait, même si deux fenêtres ont assisté à la scène.
// Le journal ne contient que les personnages fictifs et l'heure de la rue.
import {cle,tirage} from './odilon-hasard.js';
import {jourLocal,points} from './odilon-adresses.js';

const borne=n=>Math.min(1,Math.max(0,n));
const genres=new Set(['met','missed','together','help','thanks','greet','return','snub','guide','ask',
  'yield','talk','farewell','door','delivery','receive','soaked','delay','home','park','ride','drop',
  'introduce','recognize']);
const slug=s=>typeof s==='string'&&/^[a-z]{2,16}$/.test(s)&&s!=='constructor';
const id=e=>[e.day,e.who,e.trip,e.kind,e.other,e.place].join('/');
const horizon=120,limite=1200;
const marquant=e=>e.other&&['met','help','thanks','together','guide','talk','introduce'].includes(e.kind);
const valide=e=>e&&Number.isInteger(e.trip)&&Number.isFinite(e.at)&&e.at>0&&e.at<1e11&&
  Number.isInteger(e.day)&&Math.abs(e.day-e.at/86400)<2&&slug(e.who)&&genres.has(e.kind)&&
  (!e.other||slug(e.other))&&(!e.place||points.includes(e.place));
const cleJournal=(seed,since)=>'odilon.rue.1/'+seed+'/'+(since??'');
export function oublierRue(world){
  try{globalThis.localStorage?.removeItem(cleJournal(world.seed,world.bond.first/1000))}catch{}
}

export function reunis(day,...sources){
  const tous=new Map();
  for(const src of sources)if(Array.isArray(src))for(const e of src){
    if(!valide(e)||day-e.day>horizon&&!marquant(e)||e.day>day+1)continue;
    const k=id(e);
    if(!tous.has(k)||e.at<tous.get(k).at)
      tous.set(k,{trip:e.trip,who:e.who,kind:e.kind,at:e.at,day:e.day,other:e.other||null,place:e.place||null});
  }
  const tries=[...tous.values()].sort((a,b)=>a.at-b.at||id(a).localeCompare(id(b)));
  // Séparer les premières fois des incidents ordinaires. Même des années
  // plus tard on se rappelle qui a aidé, tout en oubliant le retard du bus.
  const premiers=new Map();
  for(const e of tries)if(marquant(e)){
    const k=e.who+'/'+e.other+'/'+e.kind;
    if(!premiers.has(k)&&premiers.size<240)premiers.set(k,e);
  }
  const garde=new Set(premiers.values());
  const recents=tries.filter(e=>day-e.day<=horizon&&!garde.has(e)).slice(garde.size-limite);
  for(const e of recents)garde.add(e);
  return tries.filter(e=>garde.has(e));
}

export function journal(seed,since,t,storage){
  const key=cleJournal(seed,since);
  let day=jourLocal(t),events=[],known=new Set(),revision=0;
  try{storage??=globalThis.localStorage}catch{}
  function lire(){
    try{return JSON.parse(storage?.getItem(key)??'[]')}catch{return []}
  }
  function fusion(extra,save){
    const disk=lire(),all=reunis(day,events,disk,extra);
    const raw=JSON.stringify(all);
    if(save&&raw!==JSON.stringify(disk))try{storage?.setItem(key,raw)}catch{}
    if(raw===JSON.stringify(events))return;
    events=all;known=new Set(all.map(id));revision++;
  }
  fusion([],false);
  return {key,get events(){return events},get revision(){return revision},
    sync(now){day=jourLocal(now);fusion([],false)},
    update(now,raw){
      if(raw===null){events=[];known.clear();revision++;return}
      // L'autre onglet peut avoir repris plusieurs jours avant celui-ci.
      // Ne pas effacer son avance si ce balcon est resté en pause.
      day=Math.max(day,jourLocal(now));
      const disk=lire();
      if(Array.isArray(disk))for(const e of disk)if(valide(e))day=Math.max(day,e.day);
      fusion([],true);
    },
    note(batch,now){
      if(!batch?.length)return;
      const fresh=batch.filter(e=>valide(e)&&e.at<=now&&e.at>=(since??0)&&!known.has(id(e)));
      if(!fresh.length)return;
      day=jourLocal(now);
      fusion(fresh,true);
    }
  };
}

// Une marche dure parfois plusieurs centaines de pas de simulation. Le
// premier instant de chaque action appartient au pas qui vient de finir.
export function relever(events,p,t){
  if(!p.resident)return;
  function fait(kind,other,place){
    if(!genres.has(kind))return;
    const key=[p.id,kind,other,place].join('/');
    if(!events.has(key))events.set(key,{at:t,day:jourLocal(t),who:p.resident,trip:p.id,kind,
      other:slug(other)?other:null,place:points.includes(place)?place:null});
  }
  if(p.metAt!=null)fait('met',p.metWith);
  if(p.leftTogether)fait('together',p.metWith);
  if(p.missed&&p.partner)fait('missed',p.partner);
  const c=p.encounter;
  if(c)fait(c.kind,c.other??c.with??c.target);
  if(p.deliveredAt!=null)fait('delivery',p.recipient,p.place);
  if(p.receivedAt!=null)fait('receive',p.sender,p.place);
  if(p.abandoned||p.hunch>.83&&p.state==='walk')fait('soaked');
  if(p.blocked>5)fait('delay',null,p.vers);
  if(p.done&&p.toDoor&&points.includes(p.vers))fait('home',null,p.vers);
  if(p.ride!=null)fait(p.fromDoor?'ride':'park',null,p.visit);
}

const traits=['sociability','patience','punctuality','curiosity','confidence','stamina','caution','kindness'];
export function temperament(person){
  return Object.fromEntries(traits.map((k,i)=>[k,.08+.84*tirage(person,2160+i)]));
}

// Les heures manquées sont reconstituées par intervalles. Une observation
// précise de l'un des deux témoins remplace toujours l'approximation.
export function souvenirs(people,plan,episodes,events=[]){
  const {day,key}=plan;
  const vecu=events.filter(e=>e.day<day&&Object.hasOwn(people,e.who));
  const pair=e=>[e.day,...[e.who,e.other].sort()].join('/');
  const vus=new Set(vecu.filter(e=>e.kind==='met'||e.kind==='missed').map(pair));
  for(const p of Object.values(people)){
    p.memory={};p.past=[];p.routes={};p.character=temperament(p.person);p.milestones=[];
    p.fatigue=0;p.relief=0;p.anxiety=0;
    for(const [who,n] of Object.entries(p.ties))if(n>0)lien(p,who);
  }
  function lien(p,who){
    const c=p.character,n=p.ties[who]??0;
    return p.memory[who]??={trust:.09+.134*n+.12*c.confidence,
      affection:.06+.148*n+.1*c.sociability,resentment:0,met:0,missed:0,favors:0};
  }
  const tous=episodes.filter(e=>!vus.has(pair(e))).concat(vecu).sort((a,b)=>a.day-b.day||a.at-b.at);
  for(const e of tous){
    const p=people[e.who],c=p.character,d=day-e.day;
    if(!e.estimated&&marquant(e)&&!p.milestones.some(a=>a.kind===e.kind&&a.other===e.other)){
      p.milestones.push(e);
      if(Object.hasOwn(people,e.other)){
        const m=lien(p,e.other);
        m.trust+=.034;m.affection+=.038;
      }
    }
    if(d>horizon)continue;
    const poidsDate=e.estimated?.23:1;
    const frais=Math.exp((1-d)/3)*poidsDate,ancien=Math.exp((1-d)/37)*poidsDate;
    p.past.push(e);
    if(['soaked','delay','drop'].includes(e.kind)){
      p.fatigue+=frais*.2;
      p.anxiety+=frais*.17;
      const lieu=e.place??'rue';
      p.routes[lieu]=(p.routes[lieu]??0)+Math.exp((1-d)/6);
    }
    if(!e.other||!Object.hasOwn(people,e.other)||e.other===e.who){
      if(['help','thanks','guide','talk'].includes(e.kind))p.relief+=frais*.19;
      continue;
    }
    const m=lien(p,e.other);
    if(e.kind==='missed'||e.kind==='snub'){
      const grave=e.kind==='missed'?1:.45;
      if(e.kind==='missed')m.missed++;
      m.resentment+=poidsDate*grave*(.22+.24*c.punctuality)*Math.exp((1-d)/(4+10*(1-c.patience)));
      m.trust-=grave*.14*ancien;
      m.affection-=grave*.085*ancien;
      p.anxiety+=grave*.23*frais;
    }else{
      const aide=['thanks','receive','guide','help','door'].includes(e.kind);
      const poids=aide?1.6:e.kind==='met'?1:e.kind==='introduce'?.91:e.kind==='together'?.65:.27;
      if(e.kind==='introduce')m.presentations=(m.presentations??0)+1;
      if(e.kind==='met')m.met++;
      if(aide)m.favors++;
      m.resentment*=1-.31*poids*poidsDate;
      m.trust+=poids*ancien*(.05+.037*c.kindness)*(1-m.trust);
      m.affection+=poids*ancien*(.042+.043*c.sociability)*(1-m.affection);
      m.last=e.day;
      p.relief+=poids*frais*.08;
    }
  }
  for(const p of Object.values(people)){
    const c=p.character;
    for(const m of Object.values(p.memory)){
      m.trust=borne(m.trust);m.affection=borne(m.affection);m.resentment=borne(m.resentment);
      if(m.last&&day-m.last>10)m.affection*=.68+.32*Math.exp(-(day-m.last-10)/20);
    }
    const hasard=cle(key,p.person);
    const energy=borne(.39+.28*c.stamina+.32*tirage(hasard,11)-p.fatigue);
    const stress=borne(.14+.24*tirage(hasard,12)+p.anxiety-.65*p.relief+.16*(1-energy));
    const openness=borne(.15+.65*c.sociability+.17*energy+.4*p.relief-.52*stress);
    p.mood={energy,stress,openness};
    p.past=p.past.slice(-12);
    delete p.fatigue;delete p.relief;delete p.anxiety;
  }
  // Les deux personnes doivent consentir à un trajet commun. Les sentiments,
  // eux, restent privés. Deux inconnus peuvent faire connaissance en chemin.
  for(const a of Object.values(people))for(const [name,m] of Object.entries(a.memory)){
    const b=people[name],n=a.ties[name]??0;
    if(!b||a.resident>=name&&b.memory[a.resident])continue;
    const other=b.memory[a.resident],froid=Math.max(m.resentment,other?.resentment??0);
    const affection=Math.min(m.affection,other?.affection??0);
    let relation=froid>.56?Math.max(1,n-2):froid>.31?Math.max(1,n-1):n;
    if(!n&&other&&affection>.13&&froid<.25)relation=affection>.34?2:1;
    if(n<2&&m.presentations&&other?.presentations&&froid<.25)
      relation=m.presentations>=2||n===1?2:1;
    if(n>0&&n<4&&froid<.15&&m.favors&&other?.favors&&affection>.59)relation++;
    if(relation!==n)a.ties[name]=b.ties[a.resident]=relation;
  }
}
