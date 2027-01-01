import test from 'node:test';
import assert from 'node:assert/strict';
import {PARIS,LIMITS,normalizeProfile} from '../atelier/vie/profile.js';
import {makeReplay} from '../atelier/vie/replay.js';
import {seed,since,prises} from '../atelier/voisins/prises.js';
import {quartier} from '../docs/odilon-quartier.js';
import {departs} from '../docs/odilon-departs.js';
import {programme} from '../docs/odilon-routines.js';
import {memoire} from '../docs/odilon-voisins.js';
import {calendrier,jourLocal} from '../docs/odilon-adresses.js';

const t=prises[3].at,weather={rain:0},at=t+25;

test('Paris · profils immuables, bornes explicites et refus des entrées invalides',()=>{
  assert.deepEqual(normalizeProfile(),PARIS);
  const p=normalizeProfile({name:'  Atelier  ',flowScale:.98});
  assert(Object.isFrozen(p)&&Object.isFrozen(PARIS));
  assert.deepEqual(p,{...PARIS,name:'Atelier',flowScale:.98});
  for(const [key,[min,max]] of Object.entries(LIMITS)){
    for(const n of [min,max])assert.equal(normalizeProfile({[key]:n})[key],n);
    for(const n of [min-1,max+1,null,NaN,Infinity,'1',false,{}])
      assert.throws(()=>normalizeProfile({[key]:n}),RangeError);
  }
  for(const bad of [null,[],1,'x',{name:'  '},{name:'x\n'},{name:'x'.repeat(81)},
    {gateM:300.7},{soleneDelaySeconds:1.5},{extra:1},JSON.parse('{"__proto__":{}}')])
    assert.throws(()=>normalizeProfile(bad));
});

test('Paris · une variation du décalage se propage à la mémoire et au calendrier sans modifier la rue par défaut',()=>{
  const base=programme(seed,t,since),p=normalizeProfile({soleneDelaySeconds:300});
  const after=programme(seed,t,since,undefined,p);
  assert.deepEqual(after.histoire.courses.solene,base.histoire.courses.solene.map(v=>v+300));
  assert.deepEqual(after.histoire.courses.emile,base.histoire.courses.emile);
  assert(after.histoire.rencontres<base.histoire.rencontres);
  assert.equal(programme(seed,t,since,undefined,PARIS),base);
  const ab=quartier(seed,undefined,since,undefined,p)(at,weather);
  const aa=quartier(seed,undefined,since)(at,weather);
  assert(aa.actors.some(a=>a.resident==='emile'&&a.leftTogether));
  assert(!ab.actors.some(a=>a.resident==='emile'&&a.leftTogether));
  assert.deepEqual(quartier(seed,undefined,since,undefined,PARIS)(at,weather),aa);
});

test('Paris · le balayage des seuls horaires reproduit les trois points de référence',()=>{
  const day=jourLocal(since+56*86400),first=jourLocal(since);
  const count=[0,300,360].map(soleneDelaySeconds=>{
    let n=0;
    for(let i=1;i<=100;i++)if(memoire(calendrier(i,day),first,{soleneDelaySeconds}).niveau===4)n++;
    return n;
  });
  assert.deepEqual(count,[94,22,1]);
});

test('Paris · davantage de passants sans décaler les autres départs',()=>{
  const m=Math.floor(t/60);
  const departures=flowScale=>Array.from({length:60},(_,i)=>
    departs(seed,m+i,since,undefined,{flowScale})).flat();
  const a=departures(0),b=departures(1),c=departures(2);
  assert(a.length<b.length&&b.length<c.length);
  assert.deepEqual(a,b.filter(p=>p.type||p.resident));
  assert.deepEqual(a,c.filter(p=>p.type||p.resident));
  const known=new Set(b.map(p=>p.id));
  assert.equal(c.length,new Set(c.map(p=>p.id)).size);
  assert.deepEqual(c.filter(p=>known.has(p.id)),b);
  assert(c.every(p=>p.at>=m*60&&p.at<(m+60)*60));
});

test('Paris · allure préférée appliquée une seule fois, réglages pris à la création de la rue',()=>{
  const m=Math.floor(t/60);
  const single=(_,minute)=>minute===m?[
    {id:123,at:m*60,x:315,speed:1.4,dir:1,side:-1},
    {id:124,at:m*60,x:315,speed:2.7,dir:1,side:1,kind:'run'}
  ]:[];
  const settings={speedScale:.8};
  const q=quartier(seed,single,since,undefined,settings);
  settings.speedScale=1.2;
  const a=q(m*60+2,weather),b=q(m*60+5,weather);
  for(const frame of [a,b]){
    assert.equal(frame.actors.find(p=>p.id===123).preferred,1.4*.8);
    assert.equal(frame.actors.find(p=>p.id===124).preferred,2.7);
  }
  assert(b.actors[0].x>a.actors[0].x);
});

test('Paris · la bande rejouée suit les passages mesurés, même avec une dernière demi-seconde incomplète',()=>{
  const replay=makeReplay({profile:PARIS,seed,since,at:t,durationS:32.25});
  assert.deepEqual(JSON.parse(JSON.stringify(replay)),replay);
  assert.equal(replay.frames[0].t,0);
  assert.equal(replay.frames.at(-1).t,replay.durationS);
  assert.equal(replay.passages.length,replay.crossings);
  assert(replay.crossings>0);
  for(const p of replay.passages){
    const i=replay.frames.findIndex(frame=>t+frame.t>=p.at);
    const x=j=>replay.frames[j].actors.find(a=>a[0]===p.id&&a[1]==='walk')[2];
    assert((x(i-1)-PARIS.gateM)*p.direction<=0);
    assert((x(i)-PARIS.gateM)*p.direction>=0);
  }
});
