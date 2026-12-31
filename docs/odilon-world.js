import {localKey} from './odilon-ville.js';
import {clamp,hideout,objects,place,rail} from './odilon-stage.js';
import {hash,sun} from './odilon-paris.js';
import {goods,routines} from './odilon-intentions.js';
import {previousEntry} from './odilon-stockage.js';

export const worldKey=localKey('odilon-balcon-v2');
export const formerKey=localKey('odilon-v1');
const count=n=>Number.isSafeInteger(n)?clamp(n,0,1e6):0;
const date=n=>Number.isSafeInteger(n)&&n>=0&&n<=8.64e15?n:0;
const num=(n,base,lo=0,hi=1)=>Number.isFinite(n)?clamp(n,lo,hi):base;
const fraction=n=>Number.isFinite(n)&&n>=0&&n<=1;
const parse=s=>{
  if(typeof s==='string'&&s.length<32768)try{return JSON.parse(s)}catch{}
};
const list=(val,num)=>Array.isArray(val)?val.slice(0,num):[];
const sign=n=>n===-1?-1:1;
const holds=(o,k)=>Object.hasOwn(o,k);
const seedOf=now=>Math.floor(1+hash(now/1000)*999998);
const item=(x,z,active=true)=>({x,z,active});
const defaults=()=>({
  noisette:item(.236,-.06),brindille:item(-.69,.13),plume:item(.68,-.44,false),
  feuille:item(.72,.66,false),cerneau:item(-.32,-.38,false)
});
const placeOf=(o,p)=>({x:num(o?.x,p.x,-.92,.92),z:num(o?.z,p.z,-.92,.92)});
const birdOf=(o,p)=>({...placeOf(o,p),face:sign(o?.face),site:rail(o??p)?'fer':'pierre'});

function restDate({yearDay,yesterday,h,dawn}){
  return h<dawn?yesterday:yearDay;
}
// La date est celle de Paris. Les bornes absolues évitent de décaler une
// sortie d'une heure au changement d'heure ou d'un pas selon la cadence.
const period=791000,minute=60000;
const origin=(w,day)=>day.sunrise-hash(w.seed+day.yearDay)*529000;
const cutoff=day=>day.sunset-.63*3600000;
function planned(w,day,slot){
  const {yearDay}=day;
  const at=Math.round(origin(w,day)+slot*period+204000+245000*hash(w.seed+yearDay*463+slot*127));
  const first=w.firstDay<day.sunset?w.firstDay+145000:0;
  const start=Math.max(at,day.sunrise+.51*3600000,first);
  const end=Math.min(at+92000+Math.round(226000*hash(w.seed+yearDay*31+slot*157)),cutoff(day));
  return {yearDay,slot,start,end,kind:'usual'};
}

// Seuils de mise en scène, en mm/h et m/s. Un coup de vent isolé ne
// constitue pas un orage. Ne pas extrapoler une averse pendant une absence.
const thunder=m=>m.code===95||m.code===96||m.code===99;
export const stormWeather=m=>!!m&&(thunder(m)||m.rate>=5&&m.gust>=11&&(m.snow??0)<=.2);
const showers=new WeakMap();
function sustained(w,now,m){
  if(!stormWeather(m)){
    showers.delete(w);
    return false;
  }
  let front=showers.get(w);
  if(!front||now<front.at||now-front.at>65000){
    front={since:now,at:now};
    showers.set(w,front);
  }
  front.at=now;
  return thunder(m)||now-front.since>=minute;
}

// Les tirages dépendent de la sortie, jamais du nombre d'images ni de la
// fréquence à laquelle un bulletin est reçu. Une seule durée, départ inclus.
const chance=(w,p,n)=>hash(w.seed+p.yearDay*181+p.slot*1031+n*3571);
function stormTrip(w,p,day,caught){
  const end=Math.min(cutoff(day),p.start+8*minute+Math.floor(chance(w,p,2)*4*minute));
  if(end-p.start>=8*minute&&chance(w,p,1)<.12){
    return {...p,end,kind:caught?'extended':'long'};
  }
  return {...p,kind:'storm'};
}
function readOuting(w,p,now){
  if(!p||!Number.isInteger(p.slot)||p.slot<0||p.slot>90)return null;
  const day=sun(now);
  if(day.yearDay!==p.yearDay)return null;
  const plan=planned(w,day,p.slot);
  if(p.start!==plan.start||plan.end-plan.start<92000)return null;
  if(p.kind==='extended'||p.kind==='long'){
    const trip=stormTrip(w,plan,day,p.kind==='extended');
    return trip.kind===p.kind&&trip.end===p.end?trip:null;
  }
  return ['skip','usual','storm'].includes(p.kind)&&plan.end===p.end?{...plan,kind:p.kind}:null;
}

// Le premier choix enregistré fait foi. Un onglet qui a vu l'orage arriver
// pendant une sortie ordinaire peut encore en préciser le retour, une fois.
function sharedOuting(local,saved){
  if(!saved)return local;
  if(!local)return saved;
  if(local.slot===saved.slot){
    if(saved.kind==='usual'&&['extended','storm'].includes(local.kind))return local;
    return saved;
  }
  const [early,late]=local.slot<saved.slot?[local,saved]:[saved,local];
  return early.kind!=='skip'&&late.start<early.end+90000?early:late;
}

// Sans météo, la lecture est pure (réouverture, sondage des jours passés).
// Seule une observation réelle ou simulée peut engager une nouvelle décision.
function schedule(w,now,weather){
  const day=sun(now),storm=weather&&sustained(w,now,weather);
  const {h,yearDay,dawn,dusk}=day;
  if(h<dawn-.22||h>dusk+.46){
    const stays=hash(w.seed+restDate(day)*97)<.93;
    return stays?'repos':'absent';
  }
  if(h<dawn+.51||h>dusk-.63||!w.firstDay)return 'balcon';
  const previous=w.outing?.yearDay===yearDay?w.outing:null;
  if(previous&&now>=previous.start&&now<previous.end){
    if(storm&&w.mode==='absent'&&previous.kind==='usual'){
      w.outing=stormTrip(w,previous,day,true);
    }
    return previous.kind==='skip'?'balcon':'absent';
  }
  const slot=Math.floor((now-origin(w,day))/period);
  const p=planned(w,day,slot);
  if(now<p.start||now>=p.end||p.end-p.start<92000)return 'balcon';
  // Une longue sortie peut empiéter sur la tranche suivante. Au retour,
  // renoncer au départ trop proche, même si sa durée restante serait viable.
  if(previous&&previous.slot<slot&&previous.kind!=='skip'&&p.start<previous.end+90000)return 'balcon';
  if(!weather)return 'absent';
  const rough=weather.rain>.55||weather.snow>.2||weather.gust>=11;
  const skip=storm ? .80 : rough ? .38 : 0;
  if(chance(w,p,0)<skip)p.kind='skip';
  w.outing=storm&&p.kind!=='skip'?stormTrip(w,p,day,false):p;
  return p.kind==='skip'?'balcon':'absent';
}
export function whereabouts(w,now){
  return schedule(w,now);
}
export function landingSpot(w,now,roost=false){
  const day=sun(now);
  const n=hash(w.seed+(roost?restDate(day):day.yearDay)*17);
  if(roost)return {x:-.32+.25*n,z:-.23,site:'pierre',face:1};
  return {x:.49*(n-.5),z:.06,site:'pierre',face:n>.74?-1:1};
}
export function createWorld(now){
  const w={version:2,seed:seedOf(now),saved:now,paused:false,firstDay:0,
    settings:{motion:'auto',quality:'ultra',sound:true,contrast:false,descriptions:false},
    bond:{visits:1,trust:.16,first:now,last:now,history:[]},
    items:defaults(),recent:[],pending:null,cache:null,preferred:1,bird:null,mode:'balcon',outing:null};
  w.mode=whereabouts(w,now);
  if(w.mode==='balcon')w.firstDay=now;
  w.bird=landingSpot(w,now,w.mode==='repos');
  return w;
}
function settings(w,raw){
  // L'absence de préférence dans les anciens carnets suit le temps de Paris.
  if(raw?.localWeather===true)w.settings.localWeather=true;
  if(['auto','oui','non'].includes(raw?.motion))w.settings.motion=raw.motion;
  if(raw?.quality==='standard'||raw?.quality==='performance')w.settings.quality=raw.quality;
  w.settings.sound=raw?.sound!==false;
  w.settings.contrast=raw?.contrast===true;
  w.settings.descriptions=raw?.descriptions===true;
}
function bond(w,raw){
  const b=w.bond;
  b.visits=Math.max(1,count(raw?.visits));
  b.trust=num(raw?.trust,b.trust);
  b.first=date(raw?.first)||b.first;
  b.last=date(raw?.last)||b.last;
  b.history=list(raw?.history,18).filter(p=>date(p?.at)&&
    ['visite','regard'].includes(p.kind)).map(({kind,at})=>({kind,at}));
}
function remember(w,kind,now){
  const b=w.bond;
  b.history.unshift({kind,at:now});
  b.history.length=Math.min(18,b.history.length);
}
export function notice(w,now){
  remember(w,'regard',now);
  w.bond.trust+=.042*(1-w.bond.trust);
}
// Reprendre les souvenirs compatibles du premier carnet d’Odilon sans le modifier.
function inherit(w,data){
  if(data?.version!==1||!data.bond||!date(data.saved))return;
  bond(w,data.bond);
  settings(w,data.settings);
  w.preferred=sign(data.bond.side);
  if(data.items?.noix){
    const o=w.items.noisette;
    Object.assign(o,placeOf(data.items.noix,o));
  }
  w.bond.visits++;
  w.bond.last=w.saved;
  remember(w,'visite',w.saved);
}
const name=s=>typeof s==='string'&&/^[a-z]{3,18}$/.test(s);
export function readTask(p){
  if(!name(p?.kind)||!holds(routines,p.kind)||(goods[p.kind]??null)!==(p.id??null))return null;
  const res={kind:p.kind,id:objects.includes(p.id)?p.id:null,alt:count(p.alt)%4,
    miss:p.miss===true,at:date(p.at)};
  if(res.id&&['cache','transport','reprise'].includes(res.kind)&&
    Number.isFinite(p.dest?.x)&&Number.isFinite(p.dest.z)){
    res.dest=placeOf(p.dest,place(0,0));
    if(p.carrying===true)res.carrying=true;
  }
  if(['reprise','transport','cache'].includes(res.kind)&&!res.dest)return null;
  return res;
}
export function readWorld(raw,now){
  const data=parse(raw);
  if(data?.version!==2||!date(data.saved)||!data.bird||!data.bond||!data.items)return;
  const w=createWorld(now);
  w.saved=data.saved;
  w.seed=count(data.seed)||w.seed;
  w.paused=data.paused===true;
  w.firstDay=date(data.firstDay);
  w.outing=readOuting(w,data.outing,now);
  const f=data.feathers;
  if(date(f?.at)&&fraction(f.wet)&&fraction(f.water)){
    w.feathers={at:f.at,wet:f.wet,water:f.water};
  }
  for(const id of objects){
    const o=data.items[id],base=w.items[id];
    if(o&&holds(o,'active'))w.items[id]={...placeOf(o,base),active:o.active===true};
  }
  w.cache=data.cache&&Number.isFinite(data.cache.x)&&Number.isFinite(data.cache.z)?
    placeOf(data.cache,w.items.noisette):null;
  if(w.cache)w.items.noisette.active=false;
  w.preferred=sign(data.preferred);
  w.bird=birdOf(data.bird,w.bird);
  w.mode=['balcon','absent','repos'].includes(data.mode)?data.mode:'balcon';
  w.pending=w.mode==='balcon'?readTask(data.pending):null;
  if(w.pending?.carrying&&(rail(w.bird)||w.items[w.pending.id].active||w.pending.id==='noisette'&&w.cache))w.pending=null;
  // Rattraper une écriture incomplète sans créer de doublon dans le bec.
  for(const id of ['noisette','brindille']){
    if(id==='noisette'&&w.cache)continue;
    w.items[id].active=!(w.pending?.carrying&&w.pending.id===id);
  }
  w.recent=list(data.recent,6).filter(k=>name(k)&&holds(routines,k));
  bond(w,data.bond);
  settings(w,data.settings);
  return w;
}
export function track(w,task){
  w.recent=[task.kind,...w.recent.filter(name=>name!==task.kind)].slice(0,6);
}
export function settle(w,task){
  const o=w.items[task.id];
  if(!o||!task.dest)return;
  Object.assign(o,task.dest,{active:true});
  if(task.id==='noisette'){
    w.cache=task.kind==='cache'?place(task.dest.x,task.dest.z):null;
    o.active=!w.cache;
  }
  if(!w.cache)w.preferred=Math.sign(o.x)||w.preferred;
  task.carrying=false;
}
export function arrive(w,now,weather){
  const next=schedule(w,now,weather);
  if(next==='balcon'&&!w.firstDay)w.firstDay=now;
  return next;
}
// Chercher une plage active dans chaque tranche, sans parcourir le
// calendrier. Un échantillonnage à intervalles de plusieurs jours peut
// sinon retomber exactement sur la même heure de nuit.
function whileHome(w,lo,hi){
  const window=Math.min(hi-lo,24*3600000);
  const mid=lo+(hi-lo)*.5;
  const start=mid-window*.5;
  const probes=Math.min(96,Math.ceil(window/300000));
  const index=Math.floor(hash(w.seed+Math.floor(mid/60000))*probes);
  for(let n=0;n<probes;n++){
    const at=Math.round(start+window*(((index+n)%probes)+.5)/probes);
    if(whereabouts(w,at)==='balcon')return at;
  }
}
export function absence(w,now,weather){
  const previous=w.saved;
  const seconds=w.paused?0:Math.max(0,(now-previous)/1000);
  w.saved=now;
  if(w.paused)return 0;
  if(seconds>=60){
    w.bond.visits=Math.min(1e6,w.bond.visits+1);
    remember(w,'visite',now);
    w.bond.last=now;
  }
  const next=arrive(w,now,weather);
  // Le passage de minuit ne change pas le perchoir choisi au coucher.
  if(next==='repos'&&w.mode==='repos'&&restDate(sun(previous))===restDate(sun(now)))return seconds;
  const moved=w.mode!==next;
  if(moved||seconds>=90){
    if(w.pending?.dest&&w.pending.carrying){
      settle(w,w.pending);
      track(w,w.pending);
    }
    w.pending=null;
    w.mode=next;
    if(moved||seconds>=900)w.bird=landingSpot(w,now,next==='repos');
  }
  if(seconds<900)return seconds;
  // Au plus cinq traces, même après plusieurs années. Aucune interaction
  // avec le visiteur n'est déduite du temps passé hors de la pièce.
  const span=Math.min(5,Math.ceil(seconds/5400));
  for(let i=0;i<span;i++){
    const step=seconds*1000/span;
    const at=whileHome(w,now-(span-i)*step,now-(span-i-1)*step);
    if(at==null)continue;
    const k=hash(w.seed+Math.floor(at/900000)),b=w.items;
    if(w.cache&&k>.56){
      w.cache=null;
      Object.assign(b.noisette,{active:true,...place(w.preferred*.49,-.13)});
      track(w,{kind:'reprise'});
    }else if(!w.cache&&k<.27){
      w.cache={...hideout};
      Object.assign(b.noisette,w.cache,{active:false});
      track(w,{kind:'cache'});
    }else{
      const id=k>.64?'feuille':'brindille';
      Object.assign(b[id],{active:true,...place(.59-k*1.17,.37-.68*hash(i+at))});
      track(w,{kind:id==='feuille'?'feuille':'transport'});
    }
    b.plume.active=k>.64;
    // Un fragment de noix peut rester sur la pierre après un passage.
    // Les trouvailles ne se renouvellent jamais au simple rechargement.
    if(k>.82)Object.assign(b.cerneau,{active:true,...place(.41+hash(at)*.31,-.34)});
    else if(k<.34&&b.cerneau.active){
      b.cerneau.active=false;
      track(w,{kind:'picorage'});
    }
  }
  return seconds;
}

export class BalconyMemory {
  constructor(now,storage=()=>localStorage){
    this.storage=storage;
    this.raw=null;
    this.persistent=true;
    // null à la première ouverture, zéro en cas de rechargement immédiat.
    this.absent=null;
    this.world=createWorld(now);
    // Seulement lors de la toute première ouverture de jour. La lecture
    // du carnet, les retours de vol et le dortoir gardent leurs propres lieux.
    // « fer » reste la clé enregistrée du bord extérieur de l'appui.
    if(this.world.mode==='balcon')this.world.bird={x:-.54,z:0,site:'fer',face:1};
    try{
      const db=storage();
      this.raw=db.getItem(worldKey);
      // Garder dans raw la valeur de la clé actuelle pour détecter les écritures concurrentes.
      const saved=readWorld(this.raw??previousEntry(db,worldKey),now);
      if(saved){
        // À la réouverture, retrouver l'heure de Paris, même après une nuit.
        saved.paused=false;
        this.absent=absence(saved,now);
        this.world=saved;
      }else if(this.raw===null)inherit(this.world,parse(db.getItem(formerKey)??previousEntry(db,formerKey)));
    }catch{this.persistent=false}
  }
  refresh(now,{playing=false}={}){
    try{
      const db=this.storage();
      let raw=db.getItem(worldKey);
      if(raw===this.raw)return false;
      const w=readWorld(raw,now);
      if(!w&&raw!==null)return false;
      // Deux fenêtres ouvertes ne doivent pas réinitialiser chaque pas
      // en recevant les écritures périodiques de leur voisine.
      const last=parse(this.raw);
      if(w&&w.seed===this.world.seed){
        const shared=sharedOuting(readOuting(this.world,this.world.outing,now),w.outing);
        this.world.outing=shared;
        // L'onglet qui reçoit les écritures périodiques ne sauvegarde pas
        // tant que l'autre écrit. Lui transmettre uniquement la décision.
        if(shared!==w.outing&&db.getItem(worldKey)===raw){
          w.outing=shared;
          raw=JSON.stringify({...parse(raw),outing:shared});
          db.setItem(worldKey,raw);
        }
      }
      this.raw=raw;
      if(playing&&w&&last&&last.seed===w.seed&&
        JSON.stringify(last.settings)===JSON.stringify(w.settings)&&
        JSON.stringify(last.bond)===JSON.stringify(w.bond))return false;
      this.world=w??createWorld(now);
      return true;
    }catch{this.persistent=false;return false}
  }
  save(now,paused=false){
    this.world.saved=now;
    this.world.paused=paused;
    try{
      if(this.storage().getItem(worldKey)!==this.raw)return false;
      const raw=JSON.stringify(this.world);
      this.storage().setItem(worldKey,raw);
      this.raw=raw;
      this.persistent=true;
      return true;
    }catch{this.persistent=false;return false}
  }
}
