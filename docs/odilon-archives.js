import {jourLocal} from './odilon-adresses.js';
import {generation,population} from './odilon-population.js';
import {journal,reunis} from './odilon-souvenirs.js';
import {readWorld,worldKey} from './odilon-world.js';

const namespace=w=>'odilon.vies.'+generation+'/'+w.seed+'/'+w.bond.first;
const index=e=>e.type==='vue'?[e.type,e.who,e.day,e.trip].join('/'):
  [e.type,e.day,e.who,e.trip,e.kind,e.other,e.place].join('/');
const range=key=>IDBKeyRange.bound([key,''],[key,'\uffff']);
function ouvrir(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('odilon-voisins',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('faits');
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(Error('Base occupée'));
    req.onsuccess=()=>resolve(req.result);
  });
}
function transaction(db,mode,run){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('faits',mode);
    tx.onabort=()=>reject(tx.error);
    tx.onerror=()=>reject(tx.error);
    tx.oncomplete=()=>resolve();
    try{run(tx.objectStore('faits'))}catch(error){tx.abort();reject(error)}
  });
}
function lireLocal(key){
  try{return JSON.parse(localStorage.getItem(key))??[]}catch{return []}
}
function verifier(message){
  if(!message)throw Error('Sauvegarde invalide ou incompatible.');
}
export function decoder(data,now){
  verifier(data?.format==='odilon-quartier'&&data.generation===generation);
  const world=readWorld(JSON.stringify(data.world),now);
  verifier(world&&world.seed===data.world.seed&&world.bond.first===data.world.bond.first&&
    world.bond.first<=world.saved&&world.saved<253402300800000&&Array.isArray(data.records)&&Array.isArray(data.street));
  const {members:byId}=population(world.seed,jourLocal(world.bond.first/1000));
  const known=id=>id==='iris'||byId.has(id);
  const records=data.records.map(e=>{
    verifier(e&&known(e.who)&&Number.isSafeInteger(e.day)&&Number.isSafeInteger(e.trip));
    if(e.type==='famille'){
      verifier(e.day<=jourLocal(world.saved/1000)&&byId.get(e.who)?.timeline[e.trip]?.day===e.day);
      return {type:'famille',who:e.who,day:e.day,trip:e.trip};
    }
    if(e.type==='vie'){
      verifier(e.day<=jourLocal(world.saved/1000)&&[1,2].includes(e.trip)&&byId.get(e.who)?.stages[e.trip-1]===e.day);
      return {type:'vie',who:e.who,day:e.day,trip:e.trip};
    }
    verifier(Number.isFinite(e.at)&&e.at>0&&e.at<=world.saved/1000+1&&jourLocal(e.at)===e.day);
    if(e.type==='souvenir'){
      const [event]=reunis(e.day,[e]);
      verifier(event);
      return {...event,type:e.type};
    }
    verifier(e.type==='vue'&&Number.isInteger(e.coat)&&e.coat>=0&&e.coat<=0xffffff&&
      Number.isFinite(e.v)&&e.v>=250&&e.v<570&&(!e.other||known(e.other)));
    return {type:'vue',day:e.day,at:e.at,who:e.who,trip:e.trip,v:e.v,coat:e.coat,
      ...(Number.isInteger(e.code)&&e.code>=0&&e.code<48?{code:e.code}:{}),
      ...(['winter','summer','mid'].includes(e.outfit)?{outfit:e.outfit}:{}),other:e.other||null};
  });
  const street=reunis(jourLocal(world.saved/1000),data.street);
  verifier(street.length===data.street.length);
  return {world,street,records};
}

// Une ligne par fait immuable. Deux onglets qui voient le même trajet
// écrivent sous la même clé, sans remplacer le reste de la journée.
export class Archives {
  constructor(world){
    this.key=namespace(world);
    this.registry=population(world.seed,jourLocal(world.bond.first/1000));
    this.rows=new Map();
    this.pending=new Map();
    this.histories=new Map();
    this.last=new Map();
    this.since=world.bond.first/1000;
    this.mode='session';
    this.queue=Promise.resolve();
    this.ready=this.load();
  }
  async load(){
    let rows=lireLocal(this.key);
    if(!Array.isArray(rows))rows=[];
    try{
      this.db=await ouvrir();
      await transaction(this.db,'readonly',s=>{
        const req=s.getAll(range(this.key));
        req.onsuccess=()=>{rows=rows.concat(req.result)};
      });
      this.mode='IndexedDB';
    }catch{
      this.db?.close();this.db=null;
      try{localStorage.getItem(this.key);this.mode='localStorage'}catch{}
    }
    for(const e of rows)if(e&&!this.rows.has(index(e)))this.add(e,false);
  }
  add(e,dirty=true){
    const id=index(e);
    if(this.rows.has(id))return;
    this.rows.set(id,e);
    if(dirty)this.pending.set(id,e);
    if(e.type==='vie'||e.type==='famille')return;
    // Garder les premières rencontres et les passages récents séparément
    // des faits de carrière et de famille, qui ne sont jamais élagués.
    const group=e.who+'/'+e.type;
    if(!this.histories.has(group))this.histories.set(group,[]);
    const rows=this.histories.get(group);
    rows.push(e);
    if(rows.length<=48)return;
    rows.sort((a,b)=>a.at-b.at);
    const keep=new Set([rows[0],...rows.slice(-32)]);
    const first=new Set();
    for(const r of rows){
      const k=r.other+'/'+r.kind;
      if(r.other&&!first.has(k)&&keep.size<48){keep.add(r);first.add(k)}
    }
    for(const r of rows)if(!keep.has(r)){
      this.rows.delete(index(r));this.pending.set(index(r),null);
    }
    this.histories.set(group,rows.filter(r=>keep.has(r)));
  }
  advance(day){
    if(this.day===day)return;
    this.day=day;
    for(const p of this.registry.members.values()){
      for(const [i,d] of p.stages.entries())if(d<=day&&d<p.departure)this.add({type:'vie',who:p.id,day:d,trip:i+1});
      for(const [i,e] of p.timeline.entries())if(e.day<=day)this.add({type:'famille',who:p.id,day:e.day,trip:i});
    }
  }
  remember(events){
    for(const e of events)if(e.at>=this.since&&(this.registry.members.has(e.who)||e.who==='iris'))
      this.add({...e,type:'souvenir'});
  }
  observe(time,visible,events){
    const day=jourLocal(time);
    this.advance(day);
    const next=new Map();
    for(const p of visible){
      const old=this.last.get(p.trip);
      const start=old&&time-old.time<1.6&&time>=old.time?old.start:time;
      next.set(p.trip,{start,time});
      if(time-start<.8)continue;
      const interaction=events.find(e=>e.trip===p.trip&&e.who===p.who&&e.at>=start&&e.at<=time&&
        e.other&&e.kind!=='missed'&&visible.some(q=>q.who===e.other));
      const {group,...sighting}=p;
      const companion=group==null?null:visible.find(q=>q.group===group&&q.who!==p.who&&
        Math.abs(p.v-q.v)<5&&this.registry.members.has(q.who)&&this.last.has(q.trip));
      const row={...sighting,type:'vue',day,at:time,other:interaction?.other??companion?.who??null};
      const id=index(row),prev=this.rows.get(id);
      if(!prev)this.add(row);
      else if(!prev.other&&row.other){Object.assign(prev,row);this.pending.set(id,prev)}
    }
    this.last=next;
  }
  flush(){
    this.queue=this.queue.then(async()=>{
      await this.ready;
      if(!this.pending.size)return;
      const batch=this.pending;
      this.pending=new Map();
      if(this.db)try{
        await transaction(this.db,'readwrite',s=>{
          for(const [id,row] of batch){
            if(row)s.put(row,[this.key,id]);
            else s.delete([this.key,id]);
          }
        });
        return;
      }catch{this.db.close();this.db=null}
      try{
        const all=new Map(lireLocal(this.key).map(e=>[index(e),e]));
        for(const [id,row] of batch)if(!row)all.delete(id);
        for(const [id,row] of this.rows)all.set(id,row);
        localStorage.setItem(this.key,JSON.stringify([...all.values()]));
        this.mode='localStorage';
      }catch{this.mode='session'}
    });
    return this.queue;
  }
  async erase(){
    await this.flush();
    try{localStorage.removeItem(this.key)}catch{}
    if(this.db){
      await transaction(this.db,'readwrite',s=>s.delete(range(this.key)));
      this.db.close();
    }
  }
  async backup(world,now){
    const street=reunis(jourLocal(now/1000),journal(world.seed,world.bond.first/1000,now/1000).events,
      [...this.rows.values()].filter(e=>e.type==='souvenir'));
    this.remember(street);
    this.advance(jourLocal(now/1000));
    await this.flush();
    const data={format:'odilon-quartier',generation,world:{...world,saved:now},street,records:[...this.rows.values()]};
    decoder(data,now);
    return data;
  }
}

// Conserver l'ancienne sauvegarde tant que l'import n'a pas abouti.
export async function restaurer(data,now){
  const {world,records,street}=decoder(data,now),key=namespace(world);
  const rue=journal(world.seed,world.bond.first/1000,now/1000).key;
  const before=[key,rue,worldKey].map(k=>[k,localStorage.getItem(k)]);
  let db;
  try{db=await ouvrir()}catch{}
  try{
    if(!db)localStorage.setItem(key,JSON.stringify(records));
    else localStorage.removeItem(key);
    localStorage.setItem(rue,JSON.stringify(street));
    localStorage.setItem(worldKey,JSON.stringify(world));
    if(db)await transaction(db,'readwrite',s=>{
      s.delete(range(key));
      for(const row of records)s.put(row,[key,index(row)]);
    });
  }catch(error){
    for(const [k,v] of before.reverse())if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);
    throw error;
  }finally{db?.close()}
}
