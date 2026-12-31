import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BalconyMemory,absence,arrive,createWorld,formerKey,notice,readTask,readWorld,
  settle,whereabouts,worldKey
} from '../docs/odilon-world.js';
import {frameOf,objects,place} from '../docs/odilon-stage.js';
import {intention} from '../docs/odilon-intentions.js';
import {sun} from '../docs/odilon-paris.js';

const hour=3600000,at=(day,h,m=0)=>Date.UTC(2026,1,day,h-1,m),now=at(2,11);
const fresh=()=>createWorld(now);
const storage=()=>{
  const data=new Map();
  return {get length(){return data.size},key:i=>[...data.keys()][i]??null,
    getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
};
const checkPlaces=w=>{
  for(const key of objects){
    const o=w.items[key];
    assert(Math.abs(o.x)<=1&&Math.abs(o.z)<=1);
    assert.equal(typeof o.active,'boolean');
  }
  assert.equal(Number(w.items.noisette.active)+Number(!!w.cache)+
    Number(!!(w.pending?.carrying&&w.pending.id==='noisette')),1);
};
const roundTrip=w=>readWorld(JSON.stringify(w),now);

test('La première fenêtre de jour est habitée, même après une première nuit',()=>{
  const db=storage(),memory=new BalconyMemory(now,()=>db);
  assert.equal(memory.world.bird.site,'fer');
  // La même clé de position désigne le bord extérieur dans les anciens carnets.
  memory.world.bird={site:'fer',x:.21,z:0,face:-1};
  assert(memory.save(now));
  const restored=new BalconyMemory(now+1300,()=>db).world;
  assert.deepEqual(restored.bird,memory.world.bird);
  for(const frame of [frameOf(390,844),frameOf(1600,900)]){
    const edge=frame.at(restored.bird);
    assert(edge.y>frame.seam&&edge.y<frame.mid);
    assert(Math.abs(edge.y-frame.barY(edge.x)-3.6*frame.sy)<1e-7);
  }
  let empty=0;
  for(let i=0;i<130;i++){
    const morning=at(2+i,11);
    for(const created of [at(2+i,1),morning]){
      const w=createWorld(created);
      if(w.mode==='absent')empty++;
      assert.equal(arrive(w,morning),'balcon');
      assert.equal(w.firstDay,morning);
      for(const dt of [0,19,70,120]){
        assert.equal(whereabouts(w,morning+1000*dt),'balcon');
      }
    }
  }
  assert(empty>0);
});

test('Le même abri de part et d’autre de minuit, y compris au nouvel an',()=>{
  const w=fresh();
  let here=0,away=0;
  for(let i=0;i<365;i++){
    const evening=Date.UTC(2026,0,i+1,22,41);
    const start=whereabouts(w,evening);
    assert.equal(whereabouts(w,Date.UTC(2026,0,i+2,-1,9)),start);
    assert.equal(whereabouts(w,Date.UTC(2026,0,i+2,3,0)),start);
    if(start==='repos')here++;
    else if(start==='absent')away++;
  }
  assert(here>315&&away>3&&away<50);
  assert.equal(here+away,365);
});

test('Vols diurnes reproductibles dans deux fenêtres, sans départ à la tombée du jour',()=>{
  const w=fresh(),copy=roundTrip(w);
  let here=0,away=0,flights=0,prior;
  for(let i=0;i<8*60;i++){
    const t=at(3,8,i);
    const a=whereabouts(w,t);
    assert.equal(a,whereabouts(copy,t));
    if(a==='absent')away++;
    else if(a==='balcon')here++;
    if(prior==='balcon'&&a==='absent')flights++;
    prior=a;
  }
  assert(here>230&&away>50&&flights>12);
  for(const d of [1,24,61,97,128,171,202,313]){
    const {sunrise,sunset}=sun(Date.UTC(2026,1,d,12));
    for(const event of [sunrise,sunset]){
      const t=Math.floor(event/60000)*60000;
      assert.equal(whereabouts(w,t),'balcon');
    }
  }
});

test('Un an loin du balcon laisse des traces bornées et garde la confiance',()=>{
  const a=fresh();
  notice(a,now);
  const old=structuredClone(a),b=roundTrip(a);
  for(const w of [a,b])assert.equal(absence(w,now+365*24*hour),365*86400);
  assert.deepEqual(a,b);
  assert.equal(a.bond.visits,2);
  assert.equal(a.bond.trust,old.bond.trust);
  assert.equal(a.bond.history.filter(m=>m.kind==='regard').length,1);
  assert(a.recent.length>0&&a.recent.length<=5);
  assert.notDeepEqual(a.items,old.items);
  checkPlaces(a);
  assert(!/hunger|health|score|danger|punition/.test(JSON.stringify(a)));
  assert(a.bond.history.every(m=>['visite','regard'].includes(m.kind)));
  assert.deepEqual(roundTrip(a),a);
});

test('Un court retour, une horloge reculée et une pause ne créent pas de visites',()=>{
  const a=fresh(),before=structuredClone(a);
  assert.equal(absence(a,now+12000),12);
  assert.equal(absence(a,now-2000),0);
  assert.equal(a.bond.visits,1);
  a.paused=true;
  assert.equal(absence(a,now+23*hour),0);
  assert.deepEqual(a.bond,before.bond);
  assert.deepEqual(a.items,before.items);
  assert.equal(a.mode,before.mode);
});

test('Trace de cache, dégagement et arrêt au milieu du transport',()=>{
  for(const kind of ['cache','reprise','transport']){
    const w=fresh();
    const p=intention(kind,now,()=>.29,w);
    const o=w.items[p.id];
    o.active=false;
    w.pending={...p,carrying:true};
    const back=roundTrip(w);
    assert.deepEqual(back.pending,w.pending);
    assert(!back.items[p.id].active);
    checkPlaces(back);
    const later=roundTrip(back);
    absence(later,now+96000);
    assert.equal(later.pending,null);
    assert.deepEqual(place(later.items[p.id].x,later.items[p.id].z),p.dest);
    assert.equal(later.recent[0],kind);
    settle(w,w.pending);
    w.pending=null;
    assert.deepEqual(later.items,w.items);
    assert.equal(later.items[p.id].active,kind!=='cache');
    checkPlaces(later);
  }
});

test('Seuls les souvenirs compatibles du premier carnet d’Odilon sont repris',()=>{
  const db=storage();
  const former={version:1,saved:now-30000,bond:{visits:21,trust:.91,side:-1,
    history:[{kind:'regard',at:now-44000},{kind:'lune',at:now-81000}]},
    items:{noix:{x:.8,z:.17,seat:'loge'}},left:1,spot:{x:.7,z:-.2},
    settings:{sound:false,contrast:true,motion:'oui',descriptions:true}};
  const key='ancien/'+formerKey;
  db.setItem(key,JSON.stringify(former));
  const second=new BalconyMemory(now,()=>db);
  assert.equal(second.absent,null);
  const b=second.world;
  assert.equal(b.bond.visits,22);
  assert.equal(b.bond.trust,.91);
  assert.equal(b.items.noisette.x,.8);
  assert.deepEqual(b.settings,{...former.settings,quality:'ultra'});
  assert.equal(b.preferred,-1);
  assert.deepEqual(b.bond.history.map(h=>h.kind),['visite','regard']);
  assert(second.save(now));
  checkPlaces(b);
  assert(!/loge|lune|spot/.test(JSON.stringify(b)));
  const third=new BalconyMemory(now,()=>db);
  assert.equal(third.absent,0);
  assert.equal(third.world.bond.visits,22);
  assert.deepEqual(third.world,b);
  assert.equal(db.getItem(key),JSON.stringify(former));
});

test('Le carnet du balcon change de clé sans perdre les réglages ni annuler un effacement',()=>{
  const db=storage(),key='ancien/odilon-balcon-v2',w=fresh();
  w.settings.localWeather=true;
  w.settings.sound=false;
  w.bond.visits=12;
  notice(w,now);
  const old=structuredClone(w);
  old.bond.history.push({kind:'main',at:now-12000});
  db.setItem(key,JSON.stringify(old));
  const a=new BalconyMemory(now,()=>db),b=new BalconyMemory(now,()=>db);
  assert.deepEqual(a.world,w);
  assert(a.save(now));
  assert.equal(worldKey,'odilon-balcon-v2');
  assert.deepEqual(JSON.parse(db.getItem(worldKey)),w);
  assert(!b.save(now));
  a.world=fresh();
  assert(a.save(now));
  assert.deepEqual(new BalconyMemory(now,()=>db).world,a.world);
  assert.equal(db.getItem(key),JSON.stringify(old));
});

test('Aucune lecture des valeurs étrangères ou de carnets ambigus sur la même origine',()=>{
  const db=storage(),reads=[],get=db.getItem;
  db.getItem=key=>{reads.push(key);return get(key)};
  for(const key of ['autre/jeu-v1','ancien/archives/'+worldKey,'a/'+worldKey,'b/'+worldKey]){
    db.setItem(key,JSON.stringify(fresh()));
  }
  const memory=new BalconyMemory(now,()=>db);
  assert.equal(memory.absent,null);
  assert.deepEqual(reads,[worldKey,formerKey]);
  assert(memory.save(now));
  assert.equal(db.length,5);
});

test('Une écriture concurrente ne remplace ni les réglages ni un effacement ailleurs',()=>{
  const db=storage(),a=new BalconyMemory(now,()=>db);
  notice(a.world,now);
  assert(a.save(now));
  const b=new BalconyMemory(now+1600,()=>db);
  b.world.settings.sound=false;
  assert(b.save(now+1900));
  assert(!a.save(now+2100));
  assert(a.refresh(now+2100,{playing:true}));
  assert.equal(a.world.settings.sound,false);
  b.world.bird.x=.27;
  assert(b.save(now+2440));
  assert(!a.refresh(now+2500,{playing:true}));
  assert.notEqual(a.world.bird.x,.27);
  db.removeItem(worldKey);
  assert(!b.save(now+4600));
  assert(b.refresh(now+4900));
  assert.deepEqual(b.world.bond.history,[]);
  assert.equal(b.world.settings.sound,true);
});

test('Les entrées inconnues, les dates invalides et le stockage privé restent inoffensifs',()=>{
  for(const data of ['[]','null','[','3','{"version":2}',' '.repeat(40000)])assert(!readWorld(data,now));
  const w=fresh();
  w.bond={visits:-22,trust:16,history:[{kind:'regard',at:1e28},null,{}]};
  w.items.noisette={active:true,x:601,z:-83};
  w.items.brindille=null;
  w.pending={kind:'constructor',id:'feuille',dest:place(.2,.3),carrying:true};
  w.recent=['__proto__',null,7,'constructor','appel','guet'];
  const b=roundTrip(w);
  assert.equal(b.bond.visits,1);
  assert.equal(b.bond.trust,1);
  assert.equal(b.bond.history.length,0);
  assert.deepEqual(b.recent,['appel','guet']);
  assert.equal(b.pending,null);
  assert(!readTask({kind:'transport',id:'noisette',dest:place(0,0)}));
  assert(!readTask({kind:'cache',id:'noisette',carrying:true}));
  checkPlaces(b);
  const mem=new BalconyMemory(now,()=>{throw new Error('refus')});
  assert(!mem.persistent);
  assert(!mem.save(now));
  assert(!mem.refresh(now));
  assert.equal(mem.world.bond.visits,1);
});

test('Une visite rouverte après une pause suit la nuit réelle',()=>{
  const data=storage(),mem=new BalconyMemory(now,()=>data);
  const a=mem.world;
  let late=now+12*hour;
  while(whereabouts(a,late)!=='repos')late+=24*hour;
  assert(mem.save(now,true));
  assert.equal(appearance(late).mode,'repos');
  function appearance(at){
    const b=new BalconyMemory(at,()=>data);
    assert(b.absent>12*3600-1);
    assert(!b.world.paused);
    assert.equal(b.world.bond.visits,2);
    return b.world;
  }
});

test('Les trouvailles apparaissent pendant les absences et restent au même endroit à la réouverture',()=>{
  const days=[];
  for(let i=0;i<60;i++){
    const a=fresh(),later=now+(i+1)*24*hour;
    absence(a,later);
    if(!a.items.cerneau.active)continue;
    days.push(i);
    const copy=roundTrip(a);
    absence(copy,later+4000);
    assert.deepEqual(copy.items.cerneau,a.items.cerneau);
  }
  assert(days.length>0&&days.length<60);
});

test('La première visite ne réduit jamais une sortie à quelques secondes',()=>{
  let sorties=0;
  // Les premiers départs peuvent chevaucher la première visite, le lever
  // du jour ou le crépuscule. Contrôler les transitions au pas de 3 s.
  for(let i=0;i<78;i++){
    const noon=at(2+i,12),{dawn,dusk}=sun(noon);
    const opening=i%3===0?noon+60000*i:i%3===1?
      noon-Math.round((12-dawn)*hour):noon+Math.round((dusk-12-1.48)*hour);
    const w=createWorld(opening);
    let departed;
    for(let s=0;s<3600;s+=3){
      const mode=whereabouts(w,opening+s*1000);
      if(mode==='absent')departed??=s;
      else if(departed!=null){
        assert(s-departed>=90,'Sortie trop brève · '+(s-departed)+' s');
        assert(departed>=145);
        sorties++;
        departed=null;
      }
    }
  }
  assert(sorties>74);
});

test('Il garde la place où il s’est endormi jusqu’au matin, même le 1er janvier',()=>{
  const evening=Date.UTC(2026,11,31,22,48);
  const w=createWorld(evening);
  while(whereabouts(w,evening)!=='repos')w.seed++;
  w.mode='repos';
  // Il peut avoir lui-même choisi un autre endroit que le point d’arrivée.
  w.bird={x:-.217,z:-.28,site:'pierre',face:1};
  const {bird,items}=structuredClone(w);
  for(const time of [Date.UTC(2027,0,1,-1,22),Date.UTC(2027,0,1,3,36)]){
    absence(w,time);
    assert.equal(w.mode,'repos');
    assert.deepEqual(w.bird,bird);
    assert.deepEqual(w.items,items);
  }
  assert.equal(w.bond.visits,3);
  assert(w.bond.history.every(e=>e.kind==='visite'));
});
