import {clamp,hideout,objects,place,rail} from './odilon-stage.js';
import {hash,sun} from './odilon-paris.js';
import {goods,routines} from './odilon-intentions.js';

export const worldKey='laboratoire-humain/odilon-balcon-v2';
export const formerKey='laboratoire-humain/odilon-v1';
export const firstKey='laboratoire-humain/presence-v1';
const count=n=>Number.isSafeInteger(n)?clamp(n,0,1e6):0;
const date=n=>Number.isSafeInteger(n)&&n>=0&&n<=8.64e15?n:0;
const num=(n,base,lo=0,hi=1)=>Number.isFinite(n)?clamp(n,lo,hi):base;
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
// Un même oiseau a le même emploi du temps dans deux onglets. On retrouve
// la tranche en cours directement, sans rejouer les jours manqués.
export function whereabouts(w,now){
  const day=sun(now);
  const {h,yearDay,dawn,dusk}=day;
  if(h<dawn-.22||h>dusk+.46){
    const stays=hash(w.seed+restDate(day)*97)<.93;
    return stays?'repos':'absent';
  }
  if(h<dawn+.51||h>dusk-.63||!w.firstDay)return 'balcon';
  const base=(h-dawn)*3600+hash(w.seed+yearDay)*529;
  const slot=Math.floor(base/791);
  const a=hash(w.seed+yearDay*463+slot*127);
  const b=hash(w.seed+yearDay*31+slot*157);
  const t=base-slot*791,planned=204+245*a;
  // Si une limite coupe la sortie, calculer la durée restante dans le
  // même repère que le départ. Odilon renonce aux allers-retours éclair.
  const earliest=t+(.51+dawn-h)*3600;
  const first=now>=w.firstDay?t+145-(now-w.firstDay)/1000:0;
  const start=Math.max(planned,earliest,first);
  const end=Math.min(planned+92+226*b,t+(dusk-.63-h)*3600);
  return end-start>=92&&t>=start&&t<end?'absent':'balcon';
}
export function landingSpot(w,now,roost=false){
  const day=sun(now);
  const n=hash(w.seed+(roost?restDate(day):day.yearDay)*17);
  if(roost)return {x:-.32+.25*n,z:-.23,site:'pierre',face:1};
  return {x:.49*(n-.5),z:.06,site:'pierre',face:n>.74?-1:1};
}
export function createWorld(now){
  const w={version:2,seed:seedOf(now),saved:now,paused:false,firstDay:0,
    settings:{motion:'auto',quality:'auto',sound:true,contrast:false,descriptions:false},
    bond:{visits:1,trust:.16,first:now,last:now,history:[]},
    items:defaults(),recent:[],pending:null,cache:null,preferred:1,bird:null,mode:'balcon'};
  w.mode=whereabouts(w,now);
  if(w.mode==='balcon')w.firstDay=now;
  w.bird=landingSpot(w,now,w.mode==='repos');
  return w;
}
function settings(w,raw){
  // L'absence de préférence dans les anciens carnets suit le temps de Paris.
  if(raw?.localWeather===true)w.settings.localWeather=true;
  if(['auto','oui','non'].includes(raw?.motion))w.settings.motion=raw.motion;
  if(raw?.quality==='ultra')w.settings.quality='ultra';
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
    ['visite','regard','caresse','main','salut','geste'].includes(p.kind)).map(({kind,at})=>({kind,at}));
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
// Seules les rencontres et les préférences compatibles traversent la fenêtre.
// Les deux carnets d'origine restent intacts, y compris après un effacement.
function inherit(w,data,old){
  if(data?.version===1&&data.bond&&date(data.saved)){
    bond(w,data.bond);
    settings(w,data.settings);
    w.preferred=sign(data.bond.side);
    if(data.items?.noix){
      const o=w.items.noisette;
      Object.assign(o,placeOf(data.items.noix,o));
    }
  }else if(old&&date(old.saved)&&count(old.visits)){
    const map={stroke:'caresse',palm:'main',handshake:'salut',lift:'geste'};
    const history=list(old.moments,15).map(m=>({kind:map[m?.kind],at:m?.at}));
    bond(w,{visits:old.visits,history,first:history.at(-1)?.at,
      trust:Math.max(w.bond.trust,num(old.relationship?.confidence,0),num(old.traits?.trust,0))});
    w.preferred=old.lesson?.body===16||old.traits?.preference<0?-1:1;
  }else return;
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
export function arrive(w,now){
  const next=whereabouts(w,now);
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
export function absence(w,now){
  const previous=w.saved;
  const seconds=w.paused?0:Math.max(0,(now-previous)/1000);
  w.saved=now;
  if(w.paused)return 0;
  if(seconds>=60){
    w.bond.visits=Math.min(1e6,w.bond.visits+1);
    remember(w,'visite',now);
    w.bond.last=now;
  }
  const next=arrive(w,now);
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
      const saved=readWorld(this.raw,now);
      if(saved){
        // À la réouverture, retrouver l'heure de Paris, même après une nuit.
        saved.paused=false;
        this.absent=absence(saved,now);
        this.world=saved;
      }else if(this.raw===null)inherit(this.world,parse(db.getItem(formerKey)),parse(db.getItem(firstKey)));
    }catch{this.persistent=false}
  }
  refresh(now,{playing=false}={}){
    try{
      const raw=this.storage().getItem(worldKey);
      if(raw===this.raw)return false;
      const w=readWorld(raw,now);
      if(!w&&raw!==null)return false;
      // Deux fenêtres ouvertes ne doivent pas réinitialiser chaque pas
      // en recevant les écritures périodiques de leur voisine.
      const last=parse(this.raw);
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
