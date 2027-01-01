import test from 'node:test';
import assert from 'node:assert/strict';
import {VisualQuality} from '../docs/odilon-qualite.js';
import {BalconyMemory,createWorld,readWorld} from '../docs/odilon-world.js';

const now=Date.UTC(2026,3,14,12);
const frames=(q,n,work,dt,reduced=false)=>{
  for(let i=0;i<n;++i)q.observe(work,dt,reduced);
};

test('Choix local, migration et validation du niveau de détail',()=>{
  let raw=null;
  const storage=()=>({getItem:()=>raw,setItem:(_,s)=>raw=s});
  const m=new BalconyMemory(now,storage);
  assert.equal(m.world.settings.quality,'ultra');
  Object.assign(m.world.settings,{quality:'standard',motion:'oui'});
  m.save(now);
  const loaded=new BalconyMemory(now+130,storage).world;
  assert.equal(loaded.settings.quality,'standard');
  assert.equal(loaded.settings.motion,'oui');
  const w=createWorld(now);
  Object.assign(w.settings,{motion:'oui',sound:false,contrast:true,descriptions:true});
  for(const quality of ['auto','ultra','Ultra','oui',null,1,{},['ultra'],undefined]){
    w.settings.quality=quality;
    const saved=readWorld(JSON.stringify(w),now);
    assert.deepEqual(saved.settings,{...w.settings,quality:'ultra'});
    assert.deepEqual(saved.bond,w.bond);
  }
});

test('La rue cède avant le plumage, puis le détail revient par étapes',()=>{
  const q=new VisualQuality('standard');
  frames(q,1,120,125);
  frames(q,20,7,17);
  assert.equal(q.detail,1);
  frames(q,6,36,39);
  assert(q.detail<1&&q.detail>0&&!q.compact);
  frames(q,10,36,39);
  assert.equal(q.detail,0);
  assert(!q.compact);
  frames(q,6,36,39);
  assert(q.compact);
  frames(q,35,10,17);
  assert(q.compact);
  frames(q,62,10,17);
  assert(!q.compact&&q.detail>0&&q.detail<.25);
  for(let i=0;i<110;++i){
    const before=q.detail;
    q.observe(10,17);
    assert(q.detail>=before&&q.detail-before<.01);
  }
  assert.equal(q.detail,1);
});

test('Les retards de composition comptent, les poses, la pause et la cadence réduite ne dégradent rien',()=>{
  const q=new VisualQuality('standard');
  frames(q,40,120,0);
  frames(q,60,8,66,true);
  frames(q,90,8,33);
  assert.equal(q.detail,1);
  frames(q,45,7,45);
  assert(q.compact&&q.detail===0);
  q.reset('ultra');
  frames(q,50,82,96);
  assert(q.detail===1&&!q.compact);
  q.reset();
  assert.equal(q.mode,'ultra');
  assert.equal(new VisualQuality('autre').mode,'ultra');
});

test('Une copie WebGL lente peut se reposer sans sacrifier le premier battement du retour',()=>{
  const q=new VisualQuality('standard');
  for(let i=0;i<5;i++)q.observe(230,250,false,169);
  assert(q.compact&&q.software&&q.detail===0);
  frames(q,260,8,17);
  assert(q.software&&q.detail===1);
  q.observe(46,50,false,35);
  assert(q.software);
  for(let i=0;i<160;i++)q.observe(15,17,false,9);
  assert(!q.software&&!q.compact&&q.detail===1);
});

test('Performance · choix persistant sans réduction des détails',()=>{
  const world=createWorld(now);
  world.settings.quality='performance';
  const q=new VisualQuality(readWorld(JSON.stringify(world),now).settings.quality);
  frames(q,100,90,100);
  assert.equal(q.mode,'performance');
  assert.equal(q.detail,1);
  assert.equal(q.compact,false);
  q.reset('standard');
  assert.equal(q.mode,'standard');
});
